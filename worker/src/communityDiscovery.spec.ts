import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { URL as NodeURL } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { handleFirebaseBackend } from './firebaseBackend'

const auth = vi.hoisted(() => ({ uid: 'owner', verified: true }))
vi.mock('jose', async (importOriginal) => ({
  ...await importOriginal<typeof import('jose')>(),
  jwtVerify: vi.fn(async () => ({ payload: { sub: auth.uid, email_verified: auth.verified } })),
}))

function setup() {
  auth.uid = 'owner'
  auth.verified = true
  const db = new DatabaseSync(':memory:')
  db.exec(`
    CREATE TABLE communities (id TEXT PRIMARY KEY, owner_uid TEXT, community_json TEXT, created_at TEXT, updated_at TEXT);
    CREATE TABLE community_members (community_id TEXT, firebase_uid TEXT, display_name TEXT, username TEXT, role_ids_json TEXT, joined_at TEXT, PRIMARY KEY (community_id, firebase_uid));
    CREATE TABLE community_bans (community_id TEXT, firebase_uid TEXT, PRIMARY KEY (community_id, firebase_uid));
    CREATE TABLE community_server_settings (server_id TEXT, welcome_settings TEXT, farewell_settings TEXT, ticket_settings TEXT, suggestion_settings TEXT, log_settings TEXT, moderation_settings TEXT, automation_settings TEXT, security_settings TEXT, customization_settings TEXT, updated_at TEXT);
    CREATE TABLE native_bots (id TEXT, community_id TEXT);
    CREATE TABLE native_bot_modules (bot_id TEXT, community_id TEXT, module_id TEXT, enabled INTEGER);
    CREATE TABLE community_audit_logs (id TEXT, community_id TEXT, actor_uid TEXT, action TEXT, target_uid TEXT, details TEXT, created_at TEXT);
    CREATE TABLE community_boost_allocations (community_id TEXT);
  `)
  db.exec(readFileSync(new NodeURL('../migrations/0028_community_directory_ai.sql', import.meta.url), 'utf8'))
  const prepare = (sql: string) => ({
    bind: (...params: SQLInputValue[]) => ({
      first: async () => db.prepare(sql).get(...params) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...params) }),
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...params).changes) } }),
    }),
  })
  const blueprint = {
    categories: [{ name: 'Accueil' }],
    channels: [{ name: 'général', type: 'text', category: 0 }],
    roles: [{ name: 'Joueur' }],
  }
  const run = vi.fn(async () => ({ response: blueprint }))
  const env = {
    FIREBASE_PROJECT_ID: 'test',
    DB: { prepare, batch: async (statements: { run: () => Promise<unknown> }[]) => Promise.all(statements.map((statement) => statement.run())) },
    AI: { run },
  } as unknown as Parameters<typeof handleFirebaseBackend>[1]
  const call = (action: string, input: Record<string, unknown> = {}) => handleFirebaseBackend(
    new Request('https://example.test/api/backend/community', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...input }),
    }), env,
  )
  const community = (id: string, requireVerifiedEmail = false) => ({
    id, name: id, color: '#806cff',
    channels: [{ id: `${id}-general`, name: 'général', type: 'text' }],
    roles: [{ id: `${id}-everyone`, name: '@everyone', color: '#aeb2bf', permissions: [] }],
    access: { requireVerifiedEmail },
  })
  const insert = (id: string, requireVerifiedEmail = false) => {
    db.prepare('INSERT INTO communities VALUES (?, ?, ?, ?, ?)').run(id, 'owner', JSON.stringify(community(id, requireVerifiedEmail)), '2026', '2026')
  }
  return { db, call, insert, blueprint, run }
}

describe('public server directory', () => {
  it('automatically publishes newly created servers so other users can discover and join them', async () => {
    const { db, call } = setup()
    const server = {
      id: 'new-server',
      name: 'Nouveau serveur',
      color: '#806cff',
      channels: [{ id: 'general', name: 'général', type: 'text' }],
      roles: [{ id: 'everyone', name: '@everyone', color: '#aeb2bf', permissions: [] }],
    }

    expect((await call('create', {
      community: server,
      displayName: 'Owner',
      username: 'owner',
    }))?.status).toBe(200)
    auth.uid = 'visitor'
    const result = await call('public-directory', { query: '', offset: 0 })
    const body = await result?.json() as { communities: { id: string; name: string }[] }

    expect(body.communities.map(({ id, name }) => ({ id, name }))).toEqual([
      { id: 'new-server', name: 'Nouveau serveur' },
    ])
    expect((await call('join-public', { communityId: 'new-server' }))?.status).toBe(200)
    db.close()
  })

  it('only publishes with the owner’s consent and returns minimal public information', async () => {
    const { db, call, insert } = setup()
    insert('public')
    insert('private')
    auth.uid = 'other'
    expect((await call('directory-settings', { communityId: 'private', published: true }))?.status).toBe(403)
    auth.uid = 'owner'
    expect((await call('directory-settings', { communityId: 'public', published: true }))?.status).toBe(200)
    auth.uid = 'other'
    const result = await call('public-directory', { query: '', offset: 0 })
    const body = await result?.json() as { communities: Record<string, unknown>[] }
    expect(body.communities.map((item) => item.id)).toEqual(['public'])
    expect(body.communities[0]).not.toHaveProperty('channels')
    expect(body.communities[0]).not.toHaveProperty('ownerUid')
    auth.uid = 'owner'
    await call('directory-settings', { communityId: 'public', published: false })
    auth.uid = 'other'
    expect((await call('join-public', { communityId: 'public' }))?.status).toBe(404)
    db.close()
  })

  it('enforces bans and verified email, and joins with the default role', async () => {
    const { db, call, insert } = setup()
    insert('public', true)
    await call('directory-settings', { communityId: 'public', published: true })
    auth.uid = 'visitor'
    auth.verified = false
    expect((await call('join-public', { communityId: 'public' }))?.status).toBe(403)
    auth.verified = true
    db.prepare('INSERT INTO community_bans VALUES (?, ?)').run('public', 'visitor')
    expect((await call('join-public', { communityId: 'public' }))?.status).toBe(403)
    db.prepare('DELETE FROM community_bans WHERE community_id = ? AND firebase_uid = ?').run('public', 'visitor')
    expect((await call('join-public', { communityId: 'public', displayName: 'Alice', username: 'alice' }))?.status).toBe(200)
    const member = db.prepare('SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?').get('public', 'visitor')
    expect(JSON.parse(String(member?.role_ids_json))).toEqual(['public-everyone'])
    expect((await call('join-public', { communityId: 'public' }))?.status).toBe(200)
    db.close()
  })

  it('paginates only published servers and can search their names', async () => {
    const { db, call, insert } = setup()
    for (let i = 0; i < 32; i += 1) {
      const id = `server-${i}`
      insert(id)
      db.prepare('INSERT INTO community_directory VALUES (?, ?)').run(id, '2026')
    }
    const first = await (await call('public-directory', { query: '', offset: 0 }))?.json() as { communities: unknown[]; hasMore: boolean }
    const second = await (await call('public-directory', { query: '', offset: 30 }))?.json() as { communities: unknown[]; hasMore: boolean }
    expect([first.communities.length, first.hasMore, second.communities.length, second.hasMore]).toEqual([30, true, 2, false])
    const search = await (await call('public-directory', { query: 'server-31', offset: 0 }))?.json() as { communities: { id: string }[] }
    expect(search.communities.map((entry) => entry.id)).toEqual(['server-31'])
    db.close()
  })
})

describe('channel structure synchronization', () => {
  it('returns current channels and categories only to members who can view channels', async () => {
    const { db, call, insert } = setup()
    insert('server')
    const stored = JSON.parse(String(db.prepare('SELECT community_json FROM communities WHERE id = ?').get('server')?.community_json))
    stored.categories = [{ id: 'category', name: 'Accueil' }]
    stored.channels.push({ id: 'vocal', name: 'Vocal', type: 'voice' })
    stored.roles[0].permissions = ['channels.view']
    db.prepare('UPDATE communities SET community_json = ? WHERE id = ?').run(JSON.stringify(stored), 'server')
    auth.uid = 'visitor'
    expect((await call('channel-structure', { communityId: 'server' }))?.status).toBe(403)
    db.prepare('INSERT INTO community_members VALUES (?, ?, ?, ?, ?, ?)').run('server', 'visitor', 'Visitor', 'visitor', '["server-everyone"]', '2026')
    const result = await call('channel-structure', { communityId: 'server' })
    expect(result?.status).toBe(200)
    expect(await result?.json()).toEqual({ channels: stored.channels, categories: stored.categories })
    stored.roles[0].permissions = []
    db.prepare('UPDATE communities SET community_json = ? WHERE id = ?').run(JSON.stringify(stored), 'server')
    expect((await call('channel-structure', { communityId: 'server' }))?.status).toBe(403)
    db.close()
  })
})

describe('category deletion permissions', () => {
  it('allows a category manager to detach channels while preserving inherited permissions, but not change channels otherwise', async () => {
    const { db, call, insert } = setup()
    insert('server')
    const stored = JSON.parse(String(db.prepare('SELECT community_json FROM communities WHERE id = ?').get('server')?.community_json))
    const restriction = { id: 'server-everyone', type: 'role', allow: [], deny: ['view'] }
    stored.roles[0].permissions = ['channels.view', 'channels.manage_categories']
    stored.categories = [{ id: 'private', name: 'Privé', overwrites: [restriction] }]
    stored.channels[0].categoryId = 'private'
    db.prepare('UPDATE communities SET community_json = ? WHERE id = ?').run(JSON.stringify(stored), 'server')
    db.prepare('INSERT INTO community_members VALUES (?, ?, ?, ?, ?, ?)').run('server', 'manager', 'Manager', 'manager', '["server-everyone"]', '2026')
    auth.uid = 'manager'
    const detached = { ...stored.channels[0], categoryId: undefined, overwrites: [restriction] }
    expect((await call('update', { community: { ...stored, categories: [], channels: [{ ...detached, overwrites: [] }] } }))?.status).toBe(403)
    expect((await call('update', { community: { ...stored, categories: [], channels: [{ ...detached, name: 'renamed' }] } }))?.status).toBe(403)
    expect((await call('update', { community: { ...stored, categories: [], channels: [detached] } }))?.status).toBe(200)
    const saved = JSON.parse(String(db.prepare('SELECT community_json FROM communities WHERE id = ?').get('server')?.community_json))
    expect(saved.categories).toEqual([])
    expect(saved.channels[0]).toEqual(detached)
    db.close()
  })
})

describe('AI server blueprint', () => {
  it('validates generated plans and enforces the daily per-user quota', async () => {
    const { db, call, blueprint, run } = setup()
    const prompt = 'Un serveur de jeux pour mes amis'
    const response = await call('generate-community-blueprint', { prompt })
    expect(response?.status).toBe(200)
    expect(await response?.json()).toEqual({ blueprint })
    expect(run).toHaveBeenCalledOnce()
    run.mockResolvedValueOnce({ response: { ...blueprint, channels: [{ name: 'secret', type: 'text', category: 9 }] } })
    expect((await call('generate-community-blueprint', { prompt }))?.status).toBe(502)
    for (let i = 0; i < 3; i += 1) expect((await call('generate-community-blueprint', { prompt }))?.status).toBe(200)
    expect((await call('generate-community-blueprint', { prompt }))?.status).toBe(429)
    expect(run).toHaveBeenCalledTimes(5)
    db.close()
  })

  it('rejects short requests and reserved roles without creating anything', async () => {
    const { db, call, blueprint, run } = setup()
    expect((await call('generate-community-blueprint', { prompt: 'court' }))?.status).toBe(400)
    expect(run).not.toHaveBeenCalled()
    run.mockResolvedValueOnce({ response: { ...blueprint, roles: [{ name: '@everyone' }] } })
    expect((await call('generate-community-blueprint', { prompt: 'Un serveur de jeux pour mes amis' }))?.status).toBe(502)
    expect(db.prepare('SELECT COUNT(*) AS count FROM communities').get()?.count).toBe(0)
    db.close()
  })

  it('enforces the application-wide daily limit', async () => {
    const { db, call, run } = setup()
    db.prepare('INSERT INTO community_ai_usage VALUES (?, ?, ?)').run('global', new Date().toISOString().slice(0, 10), 200)
    expect((await call('generate-community-blueprint', { prompt: 'Un serveur de jeux pour mes amis' }))?.status).toBe(429)
    expect(run).not.toHaveBeenCalled()
    db.close()
  })
})

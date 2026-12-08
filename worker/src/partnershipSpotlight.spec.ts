import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { URL as NodeURL } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { handleFirebaseBackend } from './firebaseBackend'

const auth = vi.hoisted(() => ({ uid: '60Px00unZucT52b2DDAONEsqNj32', verified: true }))
vi.mock('jose', async (importOriginal) => ({
  ...await importOriginal<typeof import('jose')>(),
  jwtVerify: vi.fn(async () => ({ payload: { sub: auth.uid, email_verified: auth.verified } })),
}))

function setup() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new NodeURL('../migrations/0032_partnership_spotlight.sql', import.meta.url), 'utf8'))
  const objects = new Map<string, { contentType: string; body: Uint8Array }>()
  const statement = (sql: string, params: SQLInputValue[] = []) => ({
    bind: (...bound: SQLInputValue[]) => statement(sql, bound),
    first: async <T>() => (db.prepare(sql).get(...params) as T | undefined) ?? null,
    all: async <T>() => ({ results: db.prepare(sql).all(...params) as T[] }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...params).changes) } }),
  })
  const prepare = (sql: string) => statement(sql)
  const env = {
    FIREBASE_PROJECT_ID: 'test',
    DB: { prepare },
    ATTACHMENTS: {
      head: async (key: string) => objects.has(key) ? {} : null,
      put: async (key: string, value: ReadableStream | ArrayBuffer | ArrayBufferView, options?: { httpMetadata?: { contentType?: string } }) => {
        const body = value instanceof ReadableStream
          ? new Uint8Array(await new Response(value).arrayBuffer())
          : value instanceof ArrayBuffer
            ? new Uint8Array(value)
            : new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
        objects.set(key, { contentType: options?.httpMetadata?.contentType ?? 'application/octet-stream', body })
      },
      get: async (key: string) => {
        const object = objects.get(key)
        return object ? {
          body: new Blob([object.body]).stream(),
          size: object.body.byteLength,
          httpMetadata: { contentType: object.contentType },
        } : null
      },
      delete: async (key: string) => { objects.delete(key) },
    },
  } as unknown as Parameters<typeof handleFirebaseBackend>[1]
  const call = (path: string, input: Record<string, unknown>, token = true) => handleFirebaseBackend(
    new Request(`https://example.test${path}`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: 'Bearer token' } : {}),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    }),
    env,
  )
  const uploadAsset = (form: FormData) => handleFirebaseBackend(
    new Request('https://example.test/api/backend/partnership-assets', {
      method: 'POST',
      headers: { Authorization: 'Bearer token' },
      body: form,
    }),
    env,
  )
  const seedEligible = (id: string, createdAt: string) => {
    const keys = [`${id}/logo`, `${id}/banner`, `${id}/presentation`]
    for (const key of keys) objects.set(key, { contentType: 'image/png', body: new Uint8Array([1]) })
    db.prepare(
      `INSERT INTO partnerships
       (id, name, description, website_url, discord_invite_url, logo_key, banner_key, presentation_key, enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, NULL, ?, ?, ?, 1, ?, ?)`,
    ).run(id, id, `${id} description`, 'https://example.test', ...keys, createdAt, createdAt)
  }
  return { db, call, uploadAsset, seedEligible }
}

describe('partnership spotlight rotation', () => {
  it('returns an empty spotlight when no eligible partnership exists', async () => {
    const { db, call } = setup()
    const response = await call('/api/backend/partnerships', { action: 'featured' })
    expect(response?.status).toBe(200)
    expect(await response?.json()).toEqual({ partnership: null })
    db.close()
  })

  it('keeps the shared 24-hour window on refresh and advances without repeating the previous partner', async () => {
    const { db, call, seedEligible } = setup()
    seedEligible('partner-a', '2026-01-01T00:00:00.000Z')
    seedEligible('partner-b', '2026-01-02T00:00:00.000Z')
    seedEligible('partner-c', '2026-01-03T00:00:00.000Z')

    const first = await (await call('/api/backend/partnerships', { action: 'featured' }))?.json() as {
      partnership: { id: string; startedAt: string; expiresAt: string }
    }
    const refreshed = await (await call('/api/backend/partnerships', { action: 'featured' }))?.json() as {
      partnership: { id: string; startedAt: string; expiresAt: string }
    }
    expect(refreshed.partnership).toEqual(first.partnership)
    expect(Date.parse(first.partnership.expiresAt) - Date.parse(first.partnership.startedAt)).toBe(24 * 60 * 60 * 1000)

    db.prepare('UPDATE partnership_rotation SET expires_at = ? WHERE id = 1').run('2000-01-01T00:00:00.000Z')
    const next = await (await call('/api/backend/partnerships', { action: 'featured' }))?.json() as {
      partnership: { id: string; startedAt: string; expiresAt: string }
    }
    expect(next.partnership.id).not.toBe(first.partnership.id)
    expect(Date.parse(next.partnership.expiresAt) - Date.parse(next.partnership.startedAt)).toBe(24 * 60 * 60 * 1000)
    db.close()
  })

  it('requires an authenticated owner for partnership administration', async () => {
    const { db, call } = setup()
    expect((await call('/api/backend/partnerships', { action: 'list' }, false))?.status).toBe(401)
    const saved = await call('/api/backend/partnerships', {
      action: 'save',
      partnership: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        name: 'Communauté partenaire',
        description: 'Une communauté de jeux.',
        websiteUrl: 'https://example.test',
        discordInviteUrl: null,
        enabled: false,
      },
    })
    expect(saved?.status).toBe(200)
    const listing = await (await call('/api/backend/partnerships', { action: 'list' }))?.json() as {
      partnerships: { id: string; enabled: boolean }[]
    }
    expect(listing.partnerships).toEqual([
      expect.objectContaining({ id: '550e8400-e29b-41d4-a716-446655440000', enabled: false }),
    ])
    const removed = await call('/api/backend/partnerships', {
      action: 'delete',
      id: '550e8400-e29b-41d4-a716-446655440000',
    })
    expect(await removed?.json()).toEqual({ deleted: true })
    db.close()
  })

  it('only publishes after all three images have been imported', async () => {
    const { db, call, uploadAsset } = setup()
    const id = '550e8400-e29b-41d4-a716-446655440000'
    const input = {
      id,
      name: 'Communauté partenaire',
      description: 'Une communauté de jeux.',
      websiteUrl: 'https://example.test',
      discordInviteUrl: null,
    }
    expect((await call('/api/backend/partnerships', {
      action: 'save',
      partnership: { ...input, enabled: true },
    }))?.status).toBe(400)
    expect((await call('/api/backend/partnerships', {
      action: 'save',
      partnership: { ...input, enabled: false },
    }))?.status).toBe(200)

    for (const asset of ['logo', 'banner', 'presentation']) {
      const form = new FormData()
      form.set('partnershipId', id)
      form.set('asset', asset)
      form.set('file', new File([new Uint8Array([1, 2, 3])], `${asset}.png`, { type: 'image/png' }))
      expect((await uploadAsset(form))?.status).toBe(200)
    }

    expect((await call('/api/backend/partnerships', {
      action: 'save',
      partnership: { ...input, enabled: true },
    }))?.status).toBe(200)
    const featured = await (await call('/api/backend/partnerships', { action: 'featured' }))?.json() as {
      partnership: { id: string; logoUrl: string; bannerUrl: string; presentationUrl: string }
    }
    expect(featured.partnership).toMatchObject({
      id,
      logoUrl: expect.stringContaining('/api/backend/partnership-asset'),
      bannerUrl: expect.stringContaining('/api/backend/partnership-asset'),
      presentationUrl: expect.stringContaining('/api/backend/partnership-asset'),
    })
    db.close()
  })
})

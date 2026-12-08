import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from './index'

vi.mock('jose', async (importOriginal) => ({
  ...await importOriginal<typeof import('jose')>(),
  jwtVerify: vi.fn().mockResolvedValue({ payload: { sub: 'test-user' } }),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function setup(state: { provider: string; firebase_uid: string; expires_at: string } | null = {
  provider: 'spotify', firebase_uid: 'test-user', expires_at: new Date(Date.now() + 60_000).toISOString(),
}) {
  const writes: string[] = []
  const env = {
    APP_ORIGIN: 'https://www.novacord.fr',
    WORKER_PUBLIC_URL: 'https://api.example.test',
    SPOTIFY_CLIENT_ID: 'test-id',
    SPOTIFY_CLIENT_SECRET: 'test-secret',
    DB: {
      prepare: (sql: string) => ({
        bind: () => ({
          first: async () => state,
          run: async () => { writes.push(sql) },
        }),
      }),
    },
  } as unknown as Parameters<typeof worker.fetch>[1]
  const callback = (params = 'state=test-state&code=test-code') => worker.fetch(
    new Request(`https://api.example.test/api/oauth/spotify/callback?${params}`), env,
  )
  return { callback, writes }
}

describe('Spotify OAuth callback', () => {
  it('requests only the playback permissions and uses the configured callback', async () => {
    const env = {
      APP_ORIGIN: 'https://www.novacord.fr',
      FIREBASE_PROJECT_ID: 'test',
      WORKER_PUBLIC_URL: 'https://api.example.test',
      SPOTIFY_CLIENT_ID: 'test-id',
      SPOTIFY_CLIENT_SECRET: 'test-secret',
      DB: { prepare: () => ({ bind: () => ({ run: async () => {} }) }) },
    } as unknown as Parameters<typeof worker.fetch>[1]
    const response = await worker.fetch(new Request('https://api.example.test/api/backend/community', {
      method: 'POST',
      headers: { Origin: 'https://www.novacord.fr', Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'start-external-oauth', provider: 'spotify' }),
    }), env)
    const result = await response.json() as { authorizeUrl: string }
    const url = new URL(result.authorizeUrl)
    expect(url.searchParams.get('scope')).toBe('user-read-currently-playing user-read-playback-state')
    expect(url.searchParams.get('redirect_uri')).toBe('https://api.example.test/api/oauth/spotify/callback')
  })

  it('refuses to start when Spotify credentials are missing', async () => {
    const env = {
      APP_ORIGIN: 'https://www.novacord.fr',
      FIREBASE_PROJECT_ID: 'test',
    } as unknown as Parameters<typeof worker.fetch>[1]
    const response = await worker.fetch(new Request('https://api.example.test/api/backend/community', {
      method: 'POST',
      headers: { Origin: 'https://www.novacord.fr', Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'start-external-oauth', provider: 'spotify' }),
    }), env)
    expect(response.status).toBe(503)
  })

  it('saves a successfully connected account and redirects to the site', async () => {
    const { callback, writes } = setup()
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json({ access_token: 'test-token', refresh_token: 'test-refresh', expires_in: 3600 }))
      .mockResolvedValueOnce(Response.json({ id: 'spotify-user', display_name: 'Test' })))
    const response = await callback()
    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe('https://www.novacord.fr/?external_connection=spotify&status=connected')
    expect(writes.some((sql) => sql.includes('INSERT INTO external_profile_connections'))).toBe(true)
    expect(writes.some((sql) => sql.includes('DELETE FROM external_oauth_states'))).toBe(true)
  })

  it.each([
    ['User not registered in the Developer Dashboard', 'spotify-forbidden'],
    ['Active premium subscription required', 'spotify-premium-required'],
  ])('reports a Spotify 403 without exposing provider details: %s', async (message, reason) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { callback, writes } = setup()
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json({ access_token: 'test-token' }))
      .mockResolvedValueOnce(Response.json({ error: { message } }, { status: 403 })))
    const response = await callback()
    const location = new URL(response.headers.get('Location')!)
    expect(location.searchParams.get('reason')).toBe(reason)
    expect(location.search).not.toContain('test-token')
    expect(writes).toEqual([])
  })

  it('accepts a Spotify account ID when the legacy profile ID is absent', async () => {
    const { callback, writes } = setup()
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json({ access_token: 'test-token' }))
      .mockResolvedValueOnce(Response.json({ account_id: 'stable-id', display_name: 'Test' })))
    const response = await callback()
    expect(new URL(response.headers.get('Location')!).searchParams.get('status')).toBe('connected')
    expect(writes.some((sql) => sql.includes('INSERT INTO external_profile_connections'))).toBe(true)
  })

  it('distinguishes invalid state, cancellation and token exchange failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(new URL((await setup(null).callback()).headers.get('Location')!).searchParams.get('reason')).toBe('expired')
    expect(new URL((await setup().callback('state=test-state&error=access_denied')).headers.get('Location')!).searchParams.get('reason')).toBe('cancelled')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error: 'invalid_client' }, { status: 401 })))
    expect(new URL((await setup().callback()).headers.get('Location')!).searchParams.get('reason')).toBe('spotify-token-refused')
  })

  it('keeps the connected account visible when Spotify activity is unavailable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 403 })))
    const env = {
      APP_ORIGIN: 'https://www.novacord.fr',
      FIREBASE_PROJECT_ID: 'test',
      DB: {
        prepare: () => ({ bind: () => ({
          run: async () => {},
          all: async () => ({ results: [{
            provider: 'spotify', provider_user_id: 'spotify-user', username: 'test',
            display_name: 'Test', avatar_url: null, connected_at: 'now', updated_at: 'now',
          }] }),
          first: async () => ({ access_token: 'test-token', refresh_token: null, token_expires_at: null }),
        }) }),
      },
    } as unknown as Parameters<typeof worker.fetch>[1]
    const response = await worker.fetch(new Request('https://api.example.test/api/backend/community', {
      method: 'POST',
      headers: { Origin: 'https://www.novacord.fr', Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'list-external-connections' }),
    }), env)
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      connections: [{ provider: 'spotify', activity: null, activityError: 'Impossible de récupérer l’activité Spotify.' }],
    })
  })
})

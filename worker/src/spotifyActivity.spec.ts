import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from './index'

vi.mock('jose', async (importOriginal) => ({
  ...await importOriginal<typeof import('jose')>(),
  jwtVerify: vi.fn().mockResolvedValue({ payload: { sub: 'user-1' } }),
}))

afterEach(() => vi.unstubAllGlobals())

describe('Spotify activity endpoint', () => {
  it('returns the current track on each request, clears paused playback and reports rate limits', async () => {
    const env = {
      APP_ORIGIN: 'https://www.novacord.fr',
      FIREBASE_PROJECT_ID: 'test',
      DB: { prepare: () => ({ bind: () => ({ first: async () => ({
        access_token: 'test-token', refresh_token: null, token_expires_at: null,
      }) }) }) },
    } as unknown as Parameters<typeof worker.fetch>[1]
    const track = (name: string) => new Response(JSON.stringify({
      is_playing: true, item: { name, artists: [{ name: 'Artiste' }] },
    }), { status: 200 })
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(track('Premier'))
      .mockResolvedValueOnce(track('Deuxième'))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 429 })))
    const request = () => worker.fetch(new Request('https://api.example.test/api/backend/community', {
      method: 'POST',
      headers: { Origin: 'https://www.novacord.fr', Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'public-external-activity', providerUserUid: 'user-1' }),
    }), env)
    expect(await (await request()).json()).toMatchObject({ activity: { title: 'Premier' } })
    expect(await (await request()).json()).toMatchObject({ activity: { title: 'Deuxième' } })
    expect(await (await request()).json()).toEqual({ activity: null })
    expect((await request()).status).toBe(429)
  })
})

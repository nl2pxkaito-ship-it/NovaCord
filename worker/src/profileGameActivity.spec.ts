import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleFirebaseBackend } from './firebaseBackend'

vi.mock('jose', async (importOriginal) => ({
  ...await importOriginal<typeof import('jose')>(),
  jwtVerify: vi.fn().mockResolvedValue({ payload: { sub: 'user-1' } }),
  importPKCS8: vi.fn().mockResolvedValue({}),
  SignJWT: class {
    setProtectedHeader() { return this }
    setIssuer() { return this }
    setAudience() { return this }
    setIssuedAt() { return this }
    setExpirationTime() { return this }
    sign() { return Promise.resolve('assertion') }
  },
}))

describe('game activity during profile saves', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('does not overwrite a game selected concurrently on another device', async () => {
    let updateUrl: URL | undefined
    let updateBody: { fields: Record<string, unknown> } | undefined
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = new URL(input)
      if (url.hostname === 'oauth2.googleapis.com') {
        return Response.json({ access_token: 'test-token', expires_in: 3600 })
      }
      if (init?.method === 'PATCH') {
        updateUrl = url
        updateBody = JSON.parse(String(init.body))
        return Response.json({})
      }
      return Response.json({ fields: { gameId: { stringValue: 'minecraft' }, gameName: { stringValue: 'Minecraft' } } })
    }))
    const env = {
      FIREBASE_PROJECT_ID: 'test',
      GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'test@example.test', private_key: 'test' }),
      DB: { prepare: () => ({ bind: () => ({ first: async () => ({ plan: 'perqui', status: 'active', current_period_end: null }) }) }) },
    } as unknown as Parameters<typeof handleFirebaseBackend>[1]
    const result = await handleFirebaseBackend(new Request('https://example.test/api/backend/community', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-public-profile', profile: { name: 'Alice' } }),
    }), env)

    expect(result?.status).toBe(200)
    expect(updateUrl?.searchParams.getAll('updateMask.fieldPaths')).not.toContain('gameId')
    expect(updateUrl?.searchParams.getAll('updateMask.fieldPaths')).not.toContain('gameName')
    expect(updateBody?.fields).not.toHaveProperty('gameId')
    expect(updateBody?.fields).not.toHaveProperty('gameName')
    expect(updateUrl?.searchParams.getAll('updateMask.fieldPaths')).not.toContain('voiceDisplayMode')
    expect(updateBody?.fields).not.toHaveProperty('voiceDisplayMode')
  })

  it('stores a valid voice appearance and rejects an invalid one', async () => {
    let updateUrl: URL | undefined
    let updateBody: { fields: Record<string, unknown> } | undefined
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = new URL(input)
      if (url.hostname === 'oauth2.googleapis.com') return Response.json({ access_token: 'test-token', expires_in: 3600 })
      if (init?.method === 'PATCH') {
        updateUrl = url
        updateBody = JSON.parse(String(init.body))
        return Response.json({})
      }
      return Response.json({ fields: {} })
    }))
    const env = {
      FIREBASE_PROJECT_ID: 'test',
      GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'test@example.test', private_key: 'test' }),
      DB: { prepare: () => ({ bind: () => ({ first: async () => ({ plan: 'perqui', status: 'active', current_period_end: null }) }) }) },
    } as unknown as Parameters<typeof handleFirebaseBackend>[1]
    const request = (voiceDisplayMode: string) => handleFirebaseBackend(new Request('https://example.test/api/backend/community', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-public-profile', profile: { name: 'Alice', voiceDisplayMode } }),
    }), env)
    expect((await request('avatar'))?.status).toBe(200)
    expect(updateUrl?.searchParams.getAll('updateMask.fieldPaths')).toContain('voiceDisplayMode')
    expect(updateBody?.fields.voiceDisplayMode).toEqual({ stringValue: 'avatar' })
    expect((await request('invalid'))?.status).toBe(400)
  })
})

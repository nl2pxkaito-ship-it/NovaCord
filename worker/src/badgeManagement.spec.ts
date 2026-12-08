import { beforeEach, describe, expect, it, vi } from 'vitest'

const joseMocks = vi.hoisted(() => ({
  jwtVerify: vi.fn(),
}))

vi.mock('jose', () => ({
  createRemoteJWKSet: vi.fn(() => ({})),
  importPKCS8: vi.fn().mockResolvedValue({}),
  jwtVerify: joseMocks.jwtVerify,
  SignJWT: class {
    setProtectedHeader() { return this }
    setIssuer() { return this }
    setAudience() { return this }
    setIssuedAt() { return this }
    setExpirationTime() { return this }
    sign() { return Promise.resolve('service-account-assertion') }
  },
}))

type BackendEnv = Parameters<typeof import('./firebaseBackend').handleFirebaseBackend>[1]

function createEnv(): BackendEnv {
  const statement = {
    bind: vi.fn(),
    first: vi.fn().mockResolvedValue(null),
    run: vi.fn().mockResolvedValue({}),
  }
  statement.bind.mockReturnValue(statement)
  return {
    DB: { prepare: vi.fn(() => statement) } as unknown as D1Database,
    ATTACHMENTS: {} as R2Bucket,
    FIREBASE_PROJECT_ID: 'test-project',
    APP_ORIGIN: 'https://novacord.example',
    GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      client_email: 'service@example.com',
      private_key: 'test-private-key',
    }),
    LIVEKIT_URL: '',
    LIVEKIT_API_KEY: '',
    LIVEKIT_API_SECRET: '',
    WORKER_PUBLIC_URL: '',
    SPOTIFY_CLIENT_ID: '',
    SPOTIFY_CLIENT_SECRET: '',
    GITHUB_CLIENT_ID: '',
    GITHUB_CLIENT_SECRET: '',
    GOOGLE_OAUTH_CLIENT_ID: '',
    GOOGLE_OAUTH_CLIENT_SECRET: '',
    TWITCH_CLIENT_ID: '',
    TWITCH_CLIENT_SECRET: '',
    BOT_RUNNER_URL: '',
    BOT_RUNNER_SECRET: '',
    HOSTING_PROVIDER_URL: '',
    HOSTING_PROVIDER_SECRET: '',
  }
}

describe('badge removal endpoint', () => {
  beforeEach(() => {
    vi.resetModules()
    joseMocks.jwtVerify.mockReset().mockResolvedValue({
      payload: { sub: '60Px00unZucT52b2DDAONEsqNj32' },
    })
  })

  it('removes only the selected badge and preserves other assignments', async () => {
    const updatedDocuments: Record<string, unknown>[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === 'https://oauth2.googleapis.com/token') {
        return new Response(JSON.stringify({ access_token: 'admin-token', expires_in: 3600 }))
      }
      if (url.includes(':runQuery')) {
        return new Response(JSON.stringify([{
          document: {
            name: 'projects/test-project/databases/(default)/documents/users/target-uid',
            fields: { publicId: { stringValue: '123456789012345678' } },
          },
        }]))
      }
      if (url.endsWith('/badgeAssignments/target-uid') && init?.method === 'PATCH') {
        updatedDocuments.push(JSON.parse(String(init.body)) as Record<string, unknown>)
        return new Response('{}')
      }
      if (url.endsWith('/badgeAssignments/target-uid')) {
        return new Response(JSON.stringify({
          fields: {
            publicId: { stringValue: '123456789012345678' },
            badges: { arrayValue: { values: [
              { stringValue: 'bot' },
              { stringValue: 'partner' },
              { stringValue: 'event' },
            ] } },
          },
        }))
      }
      return new Response(null, { status: 404 })
    }))

    const { handleFirebaseBackend } = await import('./firebaseBackend')
    const result = await handleFirebaseBackend(
      new Request('https://novacord.example/api/backend/remove-badge', {
        method: 'POST',
        headers: { Authorization: 'Bearer user-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPublicId: '123456789012345678', badgeId: 'partner' }),
      }),
      createEnv(),
    )

    expect(result?.status).toBe(200)
    await expect(result?.json()).resolves.toEqual({ removed: true })
    expect(updatedDocuments).toHaveLength(1)
    expect(updatedDocuments[0].fields).toMatchObject({
      badges: { arrayValue: { values: [{ stringValue: 'bot' }, { stringValue: 'event' }] } },
    })
  })

  it('does not let Manager Staff remove Owner badges', async () => {
    joseMocks.jwtVerify.mockResolvedValue({ payload: { sub: 'manager-uid' } })
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === 'https://oauth2.googleapis.com/token') {
        return new Response(JSON.stringify({ access_token: 'admin-token', expires_in: 3600 }))
      }
      if (url.endsWith('/badgeAssignments/manager-uid')) {
        return new Response(JSON.stringify({
          fields: { badges: { arrayValue: { values: [{ stringValue: 'manager-staff' }] } } },
        }))
      }
      return new Response(null, { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const { handleFirebaseBackend } = await import('./firebaseBackend')
    const result = await handleFirebaseBackend(
      new Request('https://novacord.example/api/backend/remove-badge', {
        method: 'POST',
        headers: { Authorization: 'Bearer user-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPublicId: '123456789012345678', badgeId: 'owner' }),
      }),
      createEnv(),
    )

    expect(result?.status).toBe(403)
    await expect(result?.json()).resolves.toMatchObject({ error: expect.stringContaining('Manager Staff') })
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining(':runQuery'),
      expect.anything(),
    )
  })
})

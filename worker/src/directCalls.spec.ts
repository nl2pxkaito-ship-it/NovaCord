import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from './index'

const auth = vi.hoisted(() => ({ uid: 'user-a' }))
vi.mock('jose', async (importOriginal) => ({
  ...await importOriginal<typeof import('jose')>(),
  jwtVerify: vi.fn(async () => ({ payload: { sub: auth.uid } })),
  importPKCS8: vi.fn(async () => ({})),
  SignJWT: class {
    setProtectedHeader() { return this }
    setIssuer() { return this }
    setAudience() { return this }
    setIssuedAt() { return this }
    setExpirationTime() { return this }
    async sign() { return 'assertion' }
  },
}))

afterEach(() => vi.unstubAllGlobals())

const roomName = '1234567890abcdef1234567890abcdef'
const env = {
  APP_ORIGIN: 'https://www.novacord.fr',
  FIREBASE_PROJECT_ID: 'test',
  GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'test@example.test', private_key: 'test' }),
  LIVEKIT_URL: 'wss://livekit.example.test',
  LIVEKIT_API_KEY: 'test-key',
  LIVEKIT_API_SECRET: 'test-secret',
} as unknown as Parameters<typeof worker.fetch>[1]

function setupFirestore(options: { status?: string; blocked?: boolean; old?: boolean; conflict?: boolean } = {}) {
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
    if (url.hostname === 'oauth2.googleapis.com') {
      return Response.json({ access_token: 'admin-token', expires_in: 3600 })
    }
    if (init?.method === 'PATCH') {
      expect(url.searchParams.get('currentDocument.updateTime')).toBe('2026-01-01T00:00:00.000000Z')
      return new Response(null, { status: options.conflict ? 412 : 200 })
    }
    if (url.pathname.includes('/blocked/')) {
      return options.blocked ? Response.json({ fields: {} }) : new Response(null, { status: 404 })
    }
    if (url.pathname.endsWith('/directCalls/user-a__user-b')) {
      return Response.json({
        updateTime: '2026-01-01T00:00:00.000000Z',
        fields: {
          callerUid: { stringValue: 'user-a' },
          calleeUid: { stringValue: 'user-b' },
          callerName: { stringValue: 'Alice' },
          memberUids: { arrayValue: { values: [{ stringValue: 'user-a' }, { stringValue: 'user-b' }] } },
          roomName: { stringValue: roomName },
          status: { stringValue: options.status ?? 'ringing' },
          createdAt: { timestampValue: new Date(Date.now() - (options.old ? 61_000 : 1000)).toISOString() },
        },
      })
    }
    throw new Error(`Unexpected request: ${url.pathname}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function request(path: string, data: Record<string, unknown>) {
  return worker.fetch(new Request(`https://api.example.test${path}`, {
    method: 'POST',
    headers: { Origin: 'https://www.novacord.fr', Authorization: 'Bearer token', 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }), env)
}

const change = (status: string, room = roomName) => request('/api/backend/community', {
  action: 'update-direct-call', callId: 'user-a__user-b', roomName: room, status,
})

describe('private call authorization', () => {
  it('only lets the recipient accept a fresh, unblocked call', async () => {
    const fetchMock = setupFirestore()
    auth.uid = 'user-a'
    expect((await change('accepted')).status).toBe(409)
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(false)
    auth.uid = 'user-b'
    expect((await change('accepted')).status).toBe(200)
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true)
    setupFirestore({ blocked: true })
    expect((await change('accepted')).status).toBe(403)
    setupFirestore({ old: true })
    expect((await change('accepted')).status).toBe(409)
  })

  it('rejects stale room actions and concurrent changes', async () => {
    auth.uid = 'user-b'
    setupFirestore()
    expect((await change('accepted', 'ffffffffffffffffffffffffffffffff')).status).toBe(403)
    setupFirestore({ conflict: true })
    expect((await change('accepted')).status).toBe(409)
    setupFirestore({ status: 'accepted' })
    expect((await change('accepted')).status).toBe(409)
    expect((await change('ended')).status).toBe(200)
  })

  it('issues media permissions only to participants of an accepted, unblocked call', async () => {
    auth.uid = 'user-b'
    setupFirestore()
    expect((await request('/api/backend/direct-call-voice-token', { callId: 'user-a__user-b' })).status).toBe(403)
    setupFirestore({ status: 'accepted', blocked: true })
    expect((await request('/api/backend/direct-call-voice-token', { callId: 'user-a__user-b' })).status).toBe(403)
    setupFirestore({ status: 'accepted' })
    const result = await request('/api/backend/direct-call-voice-token', { callId: 'user-a__user-b' })
    expect(result.status).toBe(200)
    const { token } = await result.json() as { token: string }
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    expect(payload.video).toMatchObject({ room: roomName, canPublish: true, canSubscribe: true })
    expect(payload.video.canPublishSources).toBeUndefined()
    auth.uid = 'stranger'
    expect((await request('/api/backend/direct-call-voice-token', { callId: 'user-a__user-b' })).status).toBe(403)
  })
})

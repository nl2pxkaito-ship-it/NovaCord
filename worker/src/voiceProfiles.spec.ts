import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from './index'

const auth = vi.hoisted(() => ({ uid: 'user-a' }))
vi.mock('jose', async (importOriginal) => ({
  ...await importOriginal<typeof import('jose')>(),
  jwtVerify: vi.fn(async () => ({ payload: { sub: auth.uid } })),
}))

afterEach(() => vi.unstubAllGlobals())

describe('server voice profile identity', () => {
  it('includes the authenticated profile identity only in an authorized voice token', async () => {
    const community = {
      id: 'test-community', name: 'Test', color: '#34314e',
      channels: [{ id: 'voice', name: 'Général', type: 'voice' }], roles: [],
    }
    const env = {
      APP_ORIGIN: 'https://www.novacord.fr',
      FIREBASE_PROJECT_ID: 'test',
      LIVEKIT_URL: 'wss://livekit.example.test',
      LIVEKIT_API_KEY: 'test-key',
      LIVEKIT_API_SECRET: 'test-secret',
      DB: {
        prepare: (sql: string) => ({
          bind: () => ({
            first: async () => sql.includes('FROM communities')
              ? { id: community.id, owner_uid: 'user-a', community_json: JSON.stringify(community), created_at: '' }
              : null,
          }),
        }),
      },
    } as unknown as Parameters<typeof worker.fetch>[1]
    const request = () => worker.fetch(new Request('https://api.example.test/api/backend/voice-token', {
      method: 'POST',
      headers: { Origin: 'https://www.novacord.fr', Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomName: 'voice_6d4c6a69_6a7abb5f', displayName: 'Alice', communityId: community.id, channelId: 'voice' }),
    }), env)

    auth.uid = 'user-a'
    const result = await request()
    expect(result.status).toBe(200)
    const { token } = await result.json() as { token: string }
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('user-a')))
    const expectedKey = `u_${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
    expect(payload.attributes).toEqual({ firebaseUid: 'user-a' })
    expect(payload.metadata).toBe(expectedKey)

    auth.uid = 'stranger'
    expect((await request()).status).toBe(403)
  })
})

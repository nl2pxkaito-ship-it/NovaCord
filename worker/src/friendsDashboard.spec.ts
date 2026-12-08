import { describe, expect, it, vi } from 'vitest'
import { handleFirebaseBackend } from './firebaseBackend'
import worker from './index'

vi.mock('jose', async (importOriginal) => ({
  ...await importOriginal<typeof import('jose')>(),
  jwtVerify: vi.fn().mockResolvedValue({ payload: { sub: 'user-1' } }),
}))
vi.mock('./ownerNitro', () => ({
  rootOwnerUid: 'owner',
  hasFreeNitroEntitlement: vi.fn().mockResolvedValue(false),
}))

function dashboardBackend(activeNitro: boolean) {
  let saved: string | null = null
  const db = {
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          return {
            async first() {
              if (sql.includes('user_friends_dashboard_preferences')) return saved === null ? null : { layout_json: saved }
              if (sql.includes('nitro_subscriptions')) return activeNitro ? { plan: 'perqui', status: 'active', current_period_end: null } : null
              throw new Error(`Unexpected query: ${sql}`)
            },
            async run() {
              saved = String(args[1])
            },
          }
        },
      }
    },
  }
  const env = { DB: db, FIREBASE_PROJECT_ID: 'test' } as unknown as Parameters<typeof handleFirebaseBackend>[1]
  return {
    setNitro(active: boolean) { activeNitro = active },
    request: async (action: 'get' | 'save', widgets?: unknown) => handleFirebaseBackend(
      new Request(`https://example.test/api/backend/friends-dashboard/${action}`, {
        method: 'POST',
        headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ widgets }),
      }),
      env,
    ),
  }
}

describe('friends dashboard backend', () => {
  it('lets non-Nitro users save and load layouts but rejects appearance changes', async () => {
    const { request } = dashboardBackend(false)
    const widgets = [{ id: 'friends', size: 'wide' }, { id: 'activity', size: 'normal' }]
    await expect(request('save', widgets)).resolves.toMatchObject({ status: 200 })
    const result = await request('get')
    expect(await result?.json()).toEqual({ widgets })
    await expect(request('save', [{ ...widgets[0], color: '#123456' }]))
      .rejects.toMatchObject({ status: 403 })
    await expect(request('save', [{ ...widgets[0], appearance: 'outlined' }]))
      .rejects.toMatchObject({ status: 403 })
    await expect(request('save', [{ ...widgets[0], gradientEndColor: '#abcdef' }]))
      .rejects.toMatchObject({ status: 403 })
    await expect(request('save', [{ ...widgets[0], color: 'red' }]))
      .rejects.toMatchObject({ status: 400 })
  })

  it('saves Nitro appearance and allows it to be changed', async () => {
    const { request, setNitro } = dashboardBackend(true)
    const widgets = [{ id: 'friends', size: 'wide', color: '#123456', gradientEndColor: '#abcdef', appearance: 'soft' }]
    await expect(request('save', widgets)).resolves.toMatchObject({ status: 200 })
    const result = await request('get')
    expect(await result?.json()).toEqual({ widgets })
    setNitro(false)
    await expect(request('save', [{ ...widgets[0], size: 'normal' }])).resolves.toMatchObject({ status: 200 })
    await expect(request('save', [{ id: 'friends', size: 'normal' }])).rejects.toMatchObject({ status: 403 })
    setNitro(true)
    await expect(request('save', [{ id: 'friends', size: 'normal' }])).resolves.toMatchObject({ status: 200 })
  })

  it('returns the Nitro restriction as an HTTP 403 through the Worker', async () => {
    const env = {
      APP_ORIGIN: 'https://www.novacord.fr',
      FIREBASE_PROJECT_ID: 'test',
      DB: { prepare: () => ({ bind: () => ({ first: async () => null }) }) },
    } as unknown as Parameters<typeof worker.fetch>[1]
    const result = await worker.fetch(new Request('https://example.test/api/backend/friends-dashboard/save', {
      method: 'POST',
      headers: { Origin: 'https://www.novacord.fr', Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ widgets: [{ id: 'friends', size: 'wide', color: '#123456' }] }),
    }), env)
    expect(result.status).toBe(403)
    expect(await result.json()).toEqual({ error: 'NovaCord Nitro est nécessaire pour changer l’apparence des widgets.' })
  })
})

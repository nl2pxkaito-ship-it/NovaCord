import { afterEach, describe, expect, it, vi } from 'vitest'
import { hasFreeNitroEntitlement } from './ownerNitro'

describe('free Nitro Owner entitlement', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('grants the configured owner free Nitro without a Firestore lookup', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(hasFreeNitroEntitlement(
      '60Px00unZucT52b2DDAONEsqNj32',
      'firebase-token',
      'novacord-f3906',
    )).resolves.toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('grants free Nitro to a user with the Owner badge in Firestore', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      fields: { badges: { arrayValue: { values: [{ stringValue: 'owner' }] } } },
    })))
    vi.stubGlobal('fetch', fetchMock)

    await expect(hasFreeNitroEntitlement('delegate-uid', 'firebase-token', 'novacord-f3906'))
      .resolves.toBe(true)
    const [url, options] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(url.toString()).toBe(
      'https://firestore.googleapis.com/v1/projects/novacord-f3906/databases/(default)/documents/badgeAssignments/delegate-uid',
    )
    expect(options.headers).toEqual({ Authorization: 'Bearer firebase-token' })
  })

  it('does not grant free Nitro when no badge assignment exists', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))

    await expect(hasFreeNitroEntitlement('regular-uid', 'firebase-token', 'novacord-f3906'))
      .resolves.toBe(false)
  })

  it('surfaces Firestore lookup failures instead of treating them as a paid account', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 403 })))

    await expect(hasFreeNitroEntitlement('delegate-uid', 'firebase-token', 'novacord-f3906'))
      .rejects.toThrow('Firestore n’a pas pu vérifier le badge Owner (403).')
  })
})

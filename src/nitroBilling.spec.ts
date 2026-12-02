import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./firebaseAuth', () => ({
  getFirebaseIdToken: vi.fn().mockResolvedValue('firebase-id-token'),
}))

describe('Nitro billing API client', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('loads the subscription with the Firebase token and validates the server entitlement', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com/')
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      plan: 'deluxe',
      active: true,
      free: false,
      hasStripeCustomer: false,
      currentPeriodEnd: 1_800_000_000,
    })))
    vi.stubGlobal('fetch', fetchMock)
    const { fetchNitroSubscription } = await import('./nitroBilling')

    await expect(fetchNitroSubscription()).resolves.toEqual({
      plan: 'deluxe',
      active: true,
      free: false,
      hasStripeCustomer: false,
      currentPeriodEnd: 1_800_000_000,
    })
    expect(fetchMock).toHaveBeenCalledWith('https://api.example.com/api/nitro/status', expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer firebase-id-token' },
    }))
  })

  it('accepts a free Owner entitlement and reports whether a paid Stripe account still exists', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      plan: 'perqui',
      active: true,
      free: true,
      hasStripeCustomer: true,
      currentPeriodEnd: null,
    }))))
    const { fetchNitroSubscription } = await import('./nitroBilling')

    await expect(fetchNitroSubscription()).resolves.toEqual({
      plan: 'perqui',
      active: true,
      free: true,
      hasStripeCustomer: true,
      currentPeriodEnd: null,
    })
  })

  it('starts checkout only for a valid Stripe checkout URL', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com')
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      url: 'https://checkout.stripe.com/c/pay/cs_test_example',
    })))
    vi.stubGlobal('fetch', fetchMock)
    const { startNitroCheckout } = await import('./nitroBilling')

    await expect(startNitroCheckout('perqui')).resolves.toBe('https://checkout.stripe.com/c/pay/cs_test_example')
    expect(fetchMock).toHaveBeenCalledWith('https://api.example.com/api/nitro/checkout', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ plan: 'perqui' }),
    }))
  })

  it('rejects malformed or non-Stripe checkout URLs', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ url: 'https://example.com/pay' }))))
    const { startNitroCheckout } = await import('./nitroBilling')

    await expect(startNitroCheckout('kaitoune')).rejects.toThrow('URL de paiement valide')
  })
})

import { describe, expect, it, vi } from 'vitest'
import worker from './index'

vi.mock('jose', async (importOriginal) => ({
  ...await importOriginal<typeof import('jose')>(),
  jwtVerify: vi.fn().mockResolvedValue({ payload: { sub: 'user-1' } }),
}))

describe('animated profile banners', () => {
  it('stores the GIF unchanged and serves it publicly without an Origin header', async () => {
    const bytes = new Uint8Array([71, 73, 70, 56, 57, 97, 1, 2, 3])
    let stored: { data: ArrayBuffer; contentType: string } | null = null
    const env = {
      APP_ORIGIN: 'https://www.novacord.fr',
      FIREBASE_PROJECT_ID: 'test',
      ATTACHMENTS: {
        put: async (key: string, body: ReadableStream, options: { httpMetadata: { contentType: string } }) => {
          expect(key).toBe('profiles/user-1/banner')
          stored = { data: await new Response(body).arrayBuffer(), contentType: options.httpMetadata.contentType }
        },
        get: async (key: string) => {
          expect(key).toBe('profiles/user-1/banner')
          return stored && { body: new Response(stored.data).body, httpMetadata: { contentType: stored.contentType } }
        },
      },
    } as unknown as Parameters<typeof worker.fetch>[1]
    const form = new FormData()
    form.set('file', new File([bytes], 'banner.gif', { type: 'image/gif' }))
    const upload = await worker.fetch(new Request('https://api.example.test/api/backend/profile-banner', {
      method: 'POST',
      headers: { Origin: 'https://www.novacord.fr', Authorization: 'Bearer token' },
      body: form,
    }), env)
    expect(upload.status).toBe(200)
    const { url } = await upload.json() as { url: string }
    const image = await worker.fetch(new Request(url), env)
    expect(image.status).toBe(200)
    expect(image.headers.get('Content-Type')).toBe('image/gif')
    expect(image.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect(image.headers.get('Cross-Origin-Resource-Policy')).toBe('cross-origin')
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(bytes)
  })

  it('returns a clear error for a missing public banner and keeps uploads authenticated', async () => {
    const env = {
      APP_ORIGIN: 'https://www.novacord.fr',
      ATTACHMENTS: { get: async () => null },
    } as unknown as Parameters<typeof worker.fetch>[1]
    const missing = await worker.fetch(new Request('https://api.example.test/api/backend/profile-banner?uid=user-1'), env)
    expect(missing.status).toBe(404)
    const upload = await worker.fetch(new Request('https://api.example.test/api/backend/profile-banner', {
      method: 'POST',
      headers: { Origin: 'https://www.novacord.fr' },
    }), env)
    expect(upload.status).toBe(401)
  })
})

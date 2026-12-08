import { describe, expect, it } from 'vitest'
import { externalOAuthResultMessage, readExternalOAuthResult } from './externalOAuth'

describe('external connection return', () => {
  it('recognizes a Spotify failure and explains a forbidden account', () => {
    const result = readExternalOAuthResult('?external_connection=spotify&status=failed&reason=spotify-forbidden')
    expect(result).not.toBeNull()
    expect(externalOAuthResultMessage(result!)).toContain('utilisateurs autorisés')
  })

  it('distinguishes expired, cancelled and successful returns', () => {
    expect(externalOAuthResultMessage(readExternalOAuthResult('?external_connection=spotify&status=failed&reason=expired')!)).toContain('expiré')
    expect(externalOAuthResultMessage(readExternalOAuthResult('?external_connection=spotify&status=failed&reason=cancelled')!)).toContain('annulée')
    expect(externalOAuthResultMessage(readExternalOAuthResult('?external_connection=spotify&status=connected')!)).toContain('connecté')
  })

  it('ignores unrelated or invalid query parameters', () => {
    expect(readExternalOAuthResult('?invite=abc')).toBeNull()
    expect(readExternalOAuthResult('?external_connection=other&status=failed')).toBeNull()
    expect(readExternalOAuthResult('?external_connection=spotify&status=unknown')).toBeNull()
  })
})

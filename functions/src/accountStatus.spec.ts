import { describe, expect, it } from 'vitest'
import { getAccountStatusLevel } from './accountStatus.js'

describe('account status levels', () => {
  it('moves through the warning ladder and suspends at four active warnings', () => {
    expect(getAccountStatusLevel(0, false)).toBe('good')
    expect(getAccountStatusLevel(1, false)).toBe('limited')
    expect(getAccountStatusLevel(2, false)).toBe('very-limited')
    expect(getAccountStatusLevel(3, false)).toBe('at-risk')
    expect(getAccountStatusLevel(4, false)).toBe('suspended')
  })

  it('keeps permanent suspension after warnings have expired', () => {
    expect(getAccountStatusLevel(0, true)).toBe('suspended')
  })
})

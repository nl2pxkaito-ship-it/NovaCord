import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCurrentLocalAccount, registerLocalAccount, signInLocal, signOutLocal } from './localAuth'

function createMemoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => Array.from(values.keys())[index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, String(value)),
  }
}

describe('local account authentication', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('registers, restores, signs out and signs in without storing the password', async () => {
    const account = await registerLocalAccount({
      email: '  Alex@example.com ',
      username: 'Alex_01',
      nickname: 'Alex',
      password: 'a-strong-password',
    })

    expect(account.email).toBe('alex@example.com')
    expect(getCurrentLocalAccount()).toEqual(account)

    const storedAccounts = JSON.parse(localStorage.getItem('aura-local-accounts') ?? '[]') as Array<Record<string, string>>
    expect(storedAccounts[0].passwordHash).not.toBe('a-strong-password')
    expect(storedAccounts[0]).not.toHaveProperty('password')

    signOutLocal()
    expect(getCurrentLocalAccount()).toBeNull()
    await expect(signInLocal('ALEX@example.com', 'a-strong-password')).resolves.toEqual(account)
  })

  it('rejects duplicate usernames and incorrect passwords', async () => {
    await registerLocalAccount({
      email: 'first@example.com',
      username: 'Unique_Name',
      nickname: 'First',
      password: 'a-strong-password',
    })

    await expect(registerLocalAccount({
      email: 'second@example.com',
      username: 'unique_name',
      nickname: 'Second',
      password: 'another-strong-password',
    })).rejects.toThrow('Ce nom d’utilisateur est déjà pris')

    signOutLocal()
    await expect(signInLocal('first@example.com', 'wrong-password')).rejects.toThrow('Adresse e-mail ou mot de passe incorrect.')
  })
})

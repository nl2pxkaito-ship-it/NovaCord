export type LocalAccount = {
  id: string
  authUid?: string
  publicId?: string
  email: string
  username: string
  nickname: string
  createdAt: string
}

type StoredAccount = LocalAccount & {
  passwordSalt: string
  passwordHash: string
}

const accountsKey = 'aura-local-accounts'
const sessionKey = 'aura-local-session'
const iterations = 120_000

function isStoredAccount(value: unknown): value is StoredAccount {
  if (typeof value !== 'object' || value === null) return false
  return 'id' in value && typeof value.id === 'string'
    && 'email' in value && typeof value.email === 'string'
    && 'username' in value && typeof value.username === 'string'
    && 'nickname' in value && typeof value.nickname === 'string'
    && 'createdAt' in value && typeof value.createdAt === 'string'
    && 'passwordSalt' in value && typeof value.passwordSalt === 'string'
    && 'passwordHash' in value && typeof value.passwordHash === 'string'
}

function readAccounts(): StoredAccount[] {
  const saved = localStorage.getItem(accountsKey)
  if (!saved) return []

  let parsed: unknown
  try {
    parsed = JSON.parse(saved)
  } catch (error) {
    console.error('Les comptes locaux enregistrés sont illisibles.', error)
    throw new Error('Les comptes locaux sont illisibles. Les données enregistrées dans ce navigateur sont peut-être endommagées.')
  }

  if (!Array.isArray(parsed) || !parsed.every(isStoredAccount)) {
    throw new Error('Les comptes locaux enregistrés ne sont pas valides.')
  }
  return parsed
}

function encodeHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return copy.buffer
}

async function hashPassword(password: string, salt: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Le navigateur ne permet pas de protéger le mot de passe. Essaie avec un navigateur récent en HTTPS ou sur localhost.')
  }

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: copyToArrayBuffer(salt), iterations },
    key,
    256,
  )
  return encodeHex(new Uint8Array(bits))
}

function decodeHex(value: string): Uint8Array {
  return Uint8Array.from(value.match(/.{2}/g) ?? [], (byte) => Number.parseInt(byte, 16))
}

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index]
  }
  return difference === 0
}

function publicAccount({ passwordHash: _passwordHash, passwordSalt: _passwordSalt, ...account }: StoredAccount): LocalAccount {
  return account
}

export async function registerLocalAccount(input: {
  email: string
  username: string
  nickname: string
  password: string
}): Promise<LocalAccount> {
  const email = input.email.trim().toLowerCase()
  const username = input.username.trim()
  const nickname = input.nickname.trim()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Saisis une adresse e-mail valide.')
  }
  if (!/^[a-zA-Z0-9._]{3,24}$/.test(username)) {
    throw new Error('Le nom d’utilisateur doit contenir 3 à 24 lettres, chiffres, points ou tirets bas.')
  }
  if (nickname.length < 2 || nickname.length > 32) {
    throw new Error('Le pseudo doit contenir entre 2 et 32 caractères.')
  }
  if (input.password.length < 8) {
    throw new Error('Le mot de passe doit contenir au moins 8 caractères.')
  }

  const accounts = readAccounts()
  if (accounts.some((account) => account.email === email)) {
    throw new Error('Cette adresse e-mail est déjà utilisée sur ce navigateur.')
  }
  if (accounts.some((account) => account.username.toLowerCase() === username.toLowerCase())) {
    throw new Error('Ce nom d’utilisateur est déjà pris sur ce navigateur.')
  }

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const account: StoredAccount = {
    id: crypto.randomUUID(),
    email,
    username,
    nickname,
    createdAt: new Date().toISOString(),
    passwordSalt: encodeHex(salt),
    passwordHash: await hashPassword(input.password, salt),
  }

  localStorage.setItem(accountsKey, JSON.stringify([...accounts, account]))
  if (accounts.length === 0) localStorage.setItem('aura-owner-id', account.id)
  localStorage.setItem(sessionKey, account.id)
  return publicAccount(account)
}

export async function signInLocal(emailInput: string, password: string): Promise<LocalAccount> {
  const email = emailInput.trim().toLowerCase()
  const account = readAccounts().find((item) => item.email === email)
  if (!account) throw new Error('Adresse e-mail ou mot de passe incorrect.')

  const candidateHash = await hashPassword(password, decodeHex(account.passwordSalt))
  if (!sameBytes(decodeHex(account.passwordHash), decodeHex(candidateHash))) {
    throw new Error('Adresse e-mail ou mot de passe incorrect.')
  }

  localStorage.setItem(sessionKey, account.id)
  return publicAccount(account)
}

export function getCurrentLocalAccount(): LocalAccount | null {
  const accountId = localStorage.getItem(sessionKey)
  if (!accountId) return null
  const account = readAccounts().find((item) => item.id === accountId)
  if (!account) {
    localStorage.removeItem(sessionKey)
    return null
  }
  return publicAccount(account)
}

export function signOutLocal(): void {
  localStorage.removeItem(sessionKey)
}

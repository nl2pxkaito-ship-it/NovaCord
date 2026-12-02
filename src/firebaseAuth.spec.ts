import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const firebaseMocks = vi.hoisted(() => ({
  auth: { currentUser: null as unknown },
  createUser: vi.fn(),
  signIn: vi.fn(),
  updateProfile: vi.fn(),
  sendVerification: vi.fn(),
  onAuthStateChanged: vi.fn(),
  getAuth: vi.fn(),
}))

vi.mock('firebase/app', () => ({
  getApp: vi.fn(() => ({})),
  getApps: vi.fn(() => []),
  initializeApp: vi.fn(() => ({})),
}))

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: firebaseMocks.createUser,
  getAuth: firebaseMocks.getAuth,
  onAuthStateChanged: firebaseMocks.onAuthStateChanged,
  reload: vi.fn(),
  sendEmailVerification: firebaseMocks.sendVerification,
  signInWithEmailAndPassword: firebaseMocks.signIn,
  signOut: vi.fn(),
  updateProfile: firebaseMocks.updateProfile,
}))

function createLocalStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  }
}

describe('Firebase email verification', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-api-key')
    vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'test.firebaseapp.com')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'test-project')
    vi.stubEnv('VITE_FIREBASE_APP_ID', 'test-app')
    vi.stubGlobal('window', {})
    vi.stubGlobal('localStorage', createLocalStorage())
    firebaseMocks.auth.currentUser = null
    firebaseMocks.getAuth.mockReturnValue(firebaseMocks.auth)
    firebaseMocks.createUser.mockReset()
    firebaseMocks.signIn.mockReset()
    firebaseMocks.updateProfile.mockReset().mockResolvedValue(undefined)
    firebaseMocks.sendVerification.mockReset().mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('sends a verification email when registering a new account', async () => {
    const user = {
      uid: 'firebase-user-id',
      email: 'member@example.com',
      emailVerified: false,
      displayName: null,
      metadata: { creationTime: '2026-12-02T00:00:00.000Z' },
    }
    firebaseMocks.createUser.mockResolvedValue({ user })

    const { registerFirebaseAccount } = await import('./firebaseAuth')
    const result = await registerFirebaseAccount({
      email: 'member@example.com',
      username: 'member01',
      nickname: 'Member',
      password: 'a-secure-password',
    })

    expect(result).toEqual({ status: 'verification-required', email: 'member@example.com' })
    expect(firebaseMocks.updateProfile).toHaveBeenCalledWith(user, { displayName: 'Member' })
    expect(firebaseMocks.sendVerification).toHaveBeenCalledWith(user)
    const savedProfiles = JSON.parse(localStorage.getItem('novacord-firebase-profiles') ?? '{}') as Record<string, { publicId: string }>
    expect(savedProfiles[user.uid].publicId).toMatch(/^\d{18}$/)
  })

  it('generates a stable 18-digit public ID for each Firebase UID', async () => {
    const { generatePublicAccountId } = await import('./firebaseAuth')

    const publicId = await generatePublicAccountId('firebase-user-id')

    expect(publicId).toMatch(/^\d{18}$/)
    await expect(generatePublicAccountId('firebase-user-id')).resolves.toBe(publicId)
  })

  it('does not authenticate an account until its email is verified', async () => {
    firebaseMocks.signIn.mockResolvedValue({
      user: {
        uid: 'firebase-user-id',
        email: 'member@example.com',
        emailVerified: false,
        displayName: 'Member',
        metadata: { creationTime: '2026-12-02T00:00:00.000Z' },
      },
    })

    const { signInFirebaseAccount } = await import('./firebaseAuth')
    const result = await signInFirebaseAccount('member@example.com', 'a-secure-password')

    expect(result).toEqual({ status: 'verification-required', email: 'member@example.com' })
  })

  it('explains how to correct an invalid Firebase API key', async () => {
    firebaseMocks.signIn.mockRejectedValue({ code: 'auth/api-key-not-valid' })

    const { signInFirebaseAccount } = await import('./firebaseAuth')

    await expect(signInFirebaseAccount('member@example.com', 'a-secure-password'))
      .rejects.toThrow('VITE_FIREBASE_API_KEY dans .env.local')
  })

  it('explains that Firestore rules may block the account profile after sign-in', async () => {
    firebaseMocks.signIn.mockRejectedValue({ code: 'permission-denied' })

    const { signInFirebaseAccount } = await import('./firebaseAuth')

    await expect(signInFirebaseAccount('member@example.com', 'a-secure-password'))
      .rejects.toThrow('firestore.rules est déployé')
  })

  it('explains how to diagnose an internal account-status function error', async () => {
    const { formatFirebaseAccountStatusError } = await import('./firebaseAuth')

    expect(formatFirebaseAccountStatusError({ code: 'functions/internal', message: 'internal' }))
      .toContain('Firestore est créé dans le même projet Firebase')
    expect(formatFirebaseAccountStatusError({ code: 'functions/not-found', message: 'not found' }))
      .toContain('déploie les fonctions')
  })

  it('explains how to configure LiveKit after an internal callable error', async () => {
    const { formatLiveKitVoiceError } = await import('./firebaseAuth')

    expect(formatLiveKitVoiceError({ code: 'functions/internal', message: 'internal [0]' }))
      .toContain('LIVEKIT_API_KEY et LIVEKIT_API_SECRET')
    expect(formatLiveKitVoiceError({ message: 'internal [0]' }))
      .toContain('LIVEKIT_API_KEY et LIVEKIT_API_SECRET')
    expect(formatLiveKitVoiceError({ code: 'functions/not-found', message: 'not found' }))
      .toContain('createVoiceToken est introuvable')
  })
})

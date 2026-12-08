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

const firestoreMocks = vi.hoisted(() => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  getFirestore: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(),
  setDoc: vi.fn(),
  transactionGet: vi.fn(),
  transactionSet: vi.fn(),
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

vi.mock('firebase/firestore', () => ({
  Timestamp: class MockTimestamp {
    toDate() {
      return new Date('2026-12-01T00:00:00.000Z')
    }
  },
  collection: firestoreMocks.collection,
  doc: firestoreMocks.doc,
  getDoc: firestoreMocks.getDoc,
  getDocs: firestoreMocks.getDocs,
  getFirestore: firestoreMocks.getFirestore,
  orderBy: firestoreMocks.orderBy,
  query: firestoreMocks.query,
  runTransaction: firestoreMocks.runTransaction,
  serverTimestamp: firestoreMocks.serverTimestamp,
  setDoc: firestoreMocks.setDoc,
}))

vi.mock('firebase/functions', () => ({
  getFunctions: vi.fn(),
  httpsCallable: vi.fn(),
}))

function createLocalStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  }
}

describe('Firebase account flows', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-api-key')
    vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'test.firebaseapp.com')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'test-project')
    vi.stubEnv('VITE_FIREBASE_APP_ID', 'test-app')
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com')
    vi.stubGlobal('window', {})
    vi.stubGlobal('localStorage', createLocalStorage())
    vi.stubGlobal('fetch', vi.fn())
    firebaseMocks.auth.currentUser = null
    firebaseMocks.getAuth.mockReturnValue(firebaseMocks.auth)
    firebaseMocks.createUser.mockReset()
    firebaseMocks.signIn.mockReset()
    firebaseMocks.updateProfile.mockReset().mockResolvedValue(undefined)
    firebaseMocks.sendVerification.mockReset().mockResolvedValue(undefined)
    firestoreMocks.collection.mockReset().mockReturnValue({})
    firestoreMocks.doc.mockReset().mockReturnValue({})
    firestoreMocks.getDoc.mockReset().mockResolvedValue({
      data: () => ({ activeWarnings: 2, permanentlySuspended: false }),
    })
    firestoreMocks.getDocs.mockReset().mockResolvedValue({ docs: [] })
    firestoreMocks.getFirestore.mockReset().mockReturnValue({})
    firestoreMocks.orderBy.mockReset().mockReturnValue({})
    firestoreMocks.query.mockReset().mockReturnValue({})
    firestoreMocks.runTransaction.mockReset()
    firestoreMocks.serverTimestamp.mockReset().mockReturnValue('server-timestamp')
    firestoreMocks.setDoc.mockReset().mockResolvedValue(undefined)
    firestoreMocks.transactionGet.mockReset()
    firestoreMocks.transactionSet.mockReset()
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

  it('chooses and saves an available username when the saved name is already reserved', async () => {
    const uid = 'firebase-user-id'
    const savedAccount = {
      id: uid,
      publicId: '321883390113919495',
      email: 'member@example.com',
      username: '5x30',
      nickname: "L'Aiglze",
      createdAt: '2026-12-08T19:56:31.000Z',
    }
    localStorage.setItem('novacord-firebase-profiles', JSON.stringify({ [uid]: savedAccount }))
    firebaseMocks.signIn.mockResolvedValue({
      user: {
        uid,
        email: savedAccount.email,
        emailVerified: true,
        displayName: savedAccount.nickname,
        metadata: { creationTime: savedAccount.createdAt },
      },
    })
    firestoreMocks.doc.mockImplementation((_db, ...segments: string[]) => ({ path: segments.join('/') }))
    firestoreMocks.runTransaction.mockImplementation(async (_db, operation) => operation({
      get: firestoreMocks.transactionGet,
      set: firestoreMocks.transactionSet,
    }))
    firestoreMocks.transactionGet.mockImplementation(async (reference: { path: string }) => {
      if (reference.path === 'users/firebase-user-id') {
        return { exists: () => false, data: () => undefined }
      }
      if (reference.path === 'usernames/5x30') {
        return { exists: () => true, data: () => ({ uid: 'another-user' }) }
      }
      return { exists: () => false, data: () => undefined }
    })

    const { signInFirebaseAccount } = await import('./firebaseAuth')
    const result = await signInFirebaseAccount('member@example.com', 'a-secure-password')
    const selectedUsername = '5x30.3901139194950'

    expect(result).toMatchObject({
      status: 'authenticated',
      account: { username: selectedUsername },
    })
    expect(firestoreMocks.transactionSet).toHaveBeenCalledWith(
      { path: 'users/firebase-user-id' },
      expect.objectContaining({ username: selectedUsername, usernameLower: selectedUsername }),
    )
    expect(firestoreMocks.transactionSet).toHaveBeenCalledWith(
      { path: `usernames/${selectedUsername}` },
      { uid, createdAt: 'server-timestamp' },
    )
    expect(JSON.parse(localStorage.getItem('novacord-firebase-profiles') ?? '{}')[uid].username)
      .toBe(selectedUsername)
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

  it('stores terms acceptance separately from the account profile', async () => {
    const { acceptFirebaseTerms } = await import('./firebaseAuth')

    await acceptFirebaseTerms('firebase-user-id', '2026-12-05')

    expect(firestoreMocks.doc).toHaveBeenCalledWith(
      expect.anything(),
      'users',
      'firebase-user-id',
      'legal',
      'terms',
    )
    expect(firestoreMocks.setDoc).toHaveBeenCalledWith(expect.anything(), {
      version: '2026-12-05',
      acceptedAt: 'server-timestamp',
    })
  })

  it('explains how to diagnose an internal account-status function error', async () => {
    const { formatFirebaseAccountStatusError } = await import('./firebaseAuth')

    expect(formatFirebaseAccountStatusError({ code: 'functions/internal', message: 'internal' }))
      .toBe('internal')
    expect(formatFirebaseAccountStatusError({ code: 'functions/not-found', message: 'not found' }))
      .toBe('not found')
  })

  it('loads the account status through the authenticated free Worker API', async () => {
    firebaseMocks.auth.currentUser = { uid: 'firebase-user-id', getIdToken: vi.fn().mockResolvedValue('firebase-id-token') }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      level: 'very-limited',
      activeWarnings: 2,
      permanentlySuspended: false,
      infractions: [],
    })))
    vi.stubGlobal('fetch', fetchMock)

    const { fetchFirebaseAccountStatus } = await import('./firebaseAuth')

    await expect(fetchFirebaseAccountStatus()).resolves.toMatchObject({
      level: 'very-limited',
      activeWarnings: 2,
      permanentlySuspended: false,
      infractions: [],
    })
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/api/backend/account-status',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: 'Bearer firebase-id-token',
          'Content-Type': 'application/json',
        },
        body: '{}',
      }),
    )
  })

  it('removes a badge through the authenticated Worker API', async () => {
    firebaseMocks.auth.currentUser = { uid: 'firebase-user-id', getIdToken: vi.fn().mockResolvedValue('firebase-id-token') }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ removed: true })))
    vi.stubGlobal('fetch', fetchMock)
    const { removeFirebaseBadge } = await import('./firebaseAuth')

    await expect(removeFirebaseBadge('123456789012345678', 'partner')).resolves.toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/api/backend/remove-badge',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ targetPublicId: '123456789012345678', badgeId: 'partner' }),
      }),
    )
  })

  it('loads the channel structure and rejects invalid responses', async () => {
    firebaseMocks.auth.currentUser = { uid: 'firebase-user-id', getIdToken: vi.fn().mockResolvedValue('firebase-id-token') }
    const structure = {
      channels: [{ id: 'vocal', name: 'Vocal', type: 'voice' }],
      categories: [{ id: 'category', name: 'Accueil' }],
    }
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(structure)))
      .mockResolvedValueOnce(new Response(JSON.stringify({ channels: 'invalid', categories: [] })))
    vi.stubGlobal('fetch', fetchMock)
    const { fetchFirebaseCommunityChannelStructure } = await import('./firebaseAuth')
    await expect(fetchFirebaseCommunityChannelStructure('server')).resolves.toEqual(structure)
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({ action: 'channel-structure', communityId: 'server' })
    await expect(fetchFirebaseCommunityChannelStructure('server')).rejects.toThrow('liste des salons reçue est invalide')
  })

  it('validates featured partnership data returned by the Worker', async () => {
    firebaseMocks.auth.currentUser = { uid: 'firebase-user-id', getIdToken: vi.fn().mockResolvedValue('firebase-id-token') }
    const partnership = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Communauté partenaire',
      description: 'Une communauté de jeux.',
      websiteUrl: 'https://example.test',
      discordInviteUrl: null,
      logoUrl: 'https://api.example.com/logo.png',
      bannerUrl: 'https://api.example.com/banner.png',
      presentationUrl: 'https://api.example.com/presentation.png',
      enabled: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      startedAt: '2026-01-01T00:00:00.000Z',
      expiresAt: '2026-01-02T00:00:00.000Z',
    }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ partnership })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ partnership: { ...partnership, expiresAt: 'invalid' } })))
    vi.stubGlobal('fetch', fetchMock)
    const { fetchFeaturedPartnership } = await import('./firebaseAuth')

    await expect(fetchFeaturedPartnership()).resolves.toEqual(partnership)
    await expect(fetchFeaturedPartnership()).rejects.toThrow('partenariat à la une reçu est invalide')
  })

  it('surfaces Worker errors and rejects malformed status responses', async () => {
    firebaseMocks.auth.currentUser = { uid: 'firebase-user-id', getIdToken: vi.fn().mockResolvedValue('firebase-id-token') }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'Permission refusée.' }), { status: 403 })))
    const { fetchFirebaseAccountStatus } = await import('./firebaseAuth')

    await expect(fetchFirebaseAccountStatus()).rejects.toThrow('Permission refusée.')

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ activeWarnings: 0 }))))
    await expect(fetchFirebaseAccountStatus()).rejects.toThrow('réponse du statut du compte est invalide')
  })

  it('requests LiveKit credentials from the authenticated Worker endpoint', async () => {
    firebaseMocks.auth.currentUser = { uid: 'firebase-user-id', getIdToken: vi.fn().mockResolvedValue('firebase-id-token') }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      serverUrl: 'wss://livekit.example.com',
      token: 'signed-livekit-token',
    })))
    vi.stubGlobal('fetch', fetchMock)
    const { fetchLiveKitVoiceCredentials } = await import('./firebaseAuth')

    await expect(fetchLiveKitVoiceCredentials('room-name_12345678', 'Member', 'community-id', 'voice-channel')).resolves.toEqual({
      serverUrl: 'wss://livekit.example.com',
      token: 'signed-livekit-token',
    })
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/api/backend/voice-token',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          roomName: 'room-name_12345678',
          displayName: 'Member',
          communityId: 'community-id',
          channelId: 'voice-channel',
        }),
      }),
    )
  })

  it('surfaces Worker errors for LiveKit setup', async () => {
    const { formatLiveKitVoiceError } = await import('./firebaseAuth')

    expect(formatLiveKitVoiceError({ code: 'functions/internal', message: 'internal [0]' }))
      .toBe('internal [0]')
    expect(formatLiveKitVoiceError({ message: 'internal [0]' }))
      .toBe('internal [0]')
    expect(formatLiveKitVoiceError({ code: 'functions/not-found', message: 'not found' }))
      .toBe('not found')
  })

  it('explains camera device failures in French', async () => {
    const { formatLiveKitCameraError } = await import('./firebaseAuth')

    expect(formatLiveKitCameraError(new Error('Requested device not found')))
      .toContain('Aucune caméra')
    expect(formatLiveKitCameraError({ name: 'NotAllowedError', message: 'Permission denied' }))
      .toContain('accès à la caméra est refusé')
    expect(formatLiveKitCameraError({ name: 'NotReadableError', message: 'Track start failed' }))
      .toContain('autre application')
  })
})

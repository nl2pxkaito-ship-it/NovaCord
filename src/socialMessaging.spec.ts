import { beforeEach, describe, expect, it, vi } from 'vitest'

const firestoreMocks = vi.hoisted(() => ({
  db: {},
  authUid: 'uid',
  collection: vi.fn((...parts: unknown[]) => ({ parts })),
  doc: vi.fn((...parts: unknown[]) => ({ parts })),
  getDocs: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn(),
  orderBy: vi.fn(),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(() => 'server-timestamp'),
  transactionGet: vi.fn(),
  transactionUpdate: vi.fn(),
  transactionSet: vi.fn(),
  transactionDelete: vi.fn(),
  updateDoc: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  Timestamp: class MockTimestamp {
    toMillis() {
      return Date.now()
    }
  },
  addDoc: vi.fn(),
  collection: firestoreMocks.collection,
  doc: firestoreMocks.doc,
  getDoc: vi.fn(),
  getDocs: firestoreMocks.getDocs,
  limit: firestoreMocks.limit,
  onSnapshot: firestoreMocks.onSnapshot,
  orderBy: firestoreMocks.orderBy,
  query: vi.fn(),
  runTransaction: firestoreMocks.runTransaction,
  serverTimestamp: firestoreMocks.serverTimestamp,
  updateDoc: firestoreMocks.updateDoc,
  where: vi.fn(),
  writeBatch: vi.fn(),
}))

vi.mock('./firebaseAuth', () => ({
  getFirebaseAuthUid: () => firestoreMocks.authUid,
  getFirebaseFirestore: () => firestoreMocks.db,
  getFirebaseIdToken: vi.fn().mockResolvedValue('firebase-id-token'),
}))

describe('direct-message rate limit', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    firestoreMocks.serverTimestamp.mockReturnValue('server-timestamp')
    firestoreMocks.runTransaction.mockImplementation(async (_db, operation) => operation({
      get: firestoreMocks.transactionGet,
      update: firestoreMocks.transactionUpdate,
      set: firestoreMocks.transactionSet,
    }))
  })

  it('rejects a second message within one second without writing', async () => {
    firestoreMocks.transactionGet.mockResolvedValue({
      exists: () => true,
      data: () => ({
        members: ['friend-uid', 'sender-uid'],
        lastMessageAt: { toDate: () => new Date(Date.now() - 500) },
      }),
    })
    const { sendFirebaseDirectMessage } = await import('./socialMessaging')

    await expect(sendFirebaseDirectMessage('sender-uid', 'friend-uid', 'Sender', 'Hello'))
      .rejects.toThrow('Attends une seconde')

    expect(firestoreMocks.transactionUpdate).not.toHaveBeenCalled()
    expect(firestoreMocks.transactionSet).not.toHaveBeenCalled()
  })

  it('updates the rate marker and writes the message in the same transaction', async () => {
    firestoreMocks.transactionGet.mockResolvedValue({
      exists: () => true,
      data: () => ({ members: ['friend-uid', 'sender-uid'] }),
    })
    const { sendFirebaseDirectMessage } = await import('./socialMessaging')

    await sendFirebaseDirectMessage('sender-uid', 'friend-uid', 'Sender', 'Hello')

    expect(firestoreMocks.transactionUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ parts: expect.arrayContaining(['conversations']) }),
      { lastMessageAt: 'server-timestamp' },
    )
    expect(firestoreMocks.transactionSet).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        senderUid: 'sender-uid',
        author: 'Sender',
        text: 'Hello',
        sentAt: 'server-timestamp',
      }),
    )
  })

  it('sends an attachment-only direct message', async () => {
    firestoreMocks.transactionGet.mockResolvedValue({
      exists: () => true,
      data: () => ({ members: ['friend-uid', 'sender-uid'] }),
    })
    const { sendFirebaseDirectMessage } = await import('./socialMessaging')
    const attachment = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'photo.png',
      type: 'image/png',
      size: 1024,
    }

    await sendFirebaseDirectMessage('sender-uid', 'friend-uid', 'Sender', '', [attachment])

    expect(firestoreMocks.transactionSet).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ text: '', attachments: [attachment] }),
    )
  })
})

describe('Firebase private calls', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    firestoreMocks.serverTimestamp.mockReturnValue('server-timestamp')
    firestoreMocks.runTransaction.mockImplementation(async (_db, operation) => operation({
      get: firestoreMocks.transactionGet,
      set: firestoreMocks.transactionSet,
      delete: firestoreMocks.transactionDelete,
    }))
  })

  it('creates a ringing call with a unique room and both participants', async () => {
    firestoreMocks.transactionGet.mockResolvedValue({ exists: () => false })
    const { createFirebaseDirectCall } = await import('./socialMessaging')

    const call = await createFirebaseDirectCall('caller-uid', 'callee-uid', 'Caller')

    expect(call.status).toBe('ringing')
    expect(call.roomName).toMatch(/^[a-f0-9]{32}$/)
    expect(firestoreMocks.transactionSet).toHaveBeenCalledWith(
      expect.objectContaining({ parts: expect.arrayContaining(['directCalls', 'callee-uid__caller-uid']) }),
      expect.objectContaining({
        callerUid: 'caller-uid',
        calleeUid: 'callee-uid',
        callerName: 'Caller',
        memberUids: ['callee-uid', 'caller-uid'],
        status: 'ringing',
        createdAt: 'server-timestamp',
      }),
    )
  })

  it('rejects another call while a call is ringing', async () => {
    firestoreMocks.transactionGet.mockResolvedValue({
      exists: () => true,
      data: () => ({ status: 'ringing' }),
    })
    const { createFirebaseDirectCall } = await import('./socialMessaging')

    await expect(createFirebaseDirectCall('caller-uid', 'callee-uid', 'Caller'))
      .rejects.toThrow('déjà en cours')
    expect(firestoreMocks.transactionSet).not.toHaveBeenCalled()
  })
})

describe('Firebase username normalization', () => {
  it('trims whitespace and an optional @ while retaining a lowercase search key', async () => {
    const { normalizeFirebaseUsername } = await import('./socialMessaging')

    expect(normalizeFirebaseUsername('  @Nova_Cord.1  ')).toEqual({
      username: 'Nova_Cord.1',
      usernameLower: 'nova_cord.1',
    })
  })

  it.each(['ab', 'user name', 'user/name', 'a'.repeat(25)])('rejects invalid username %s', async (username) => {
    const { normalizeFirebaseUsername } = await import('./socialMessaging')

    expect(() => normalizeFirebaseUsername(username)).toThrow('3 à 24')
  })
})

describe('Firebase username updates', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    firestoreMocks.serverTimestamp.mockReturnValue('server-timestamp')
    firestoreMocks.runTransaction.mockImplementation(async (_db, operation) => operation({
      get: firestoreMocks.transactionGet,
      update: firestoreMocks.transactionUpdate,
      set: firestoreMocks.transactionSet,
      delete: firestoreMocks.transactionDelete,
    }))
  })

  it('reserves the new name and releases the old one in the profile transaction', async () => {
    firestoreMocks.getDocs.mockResolvedValue({ docs: [{ id: 'my-uid' }] })
    firestoreMocks.transactionGet.mockImplementation(async (reference: { parts: unknown[] }) => {
      const path = reference.parts.slice(1).join('/')
      if (path === 'users/my-uid') {
        return { exists: () => true, data: () => ({ username: 'OldName', usernameLower: 'oldname' }) }
      }
      if (path === 'usernames/oldname') {
        return { exists: () => true, data: () => ({ uid: 'my-uid' }) }
      }
      return { exists: () => false, data: () => undefined }
    })
    const { updateFirebaseUsername } = await import('./socialMessaging')

    await expect(updateFirebaseUsername('my-uid', 'NewName')).resolves.toBe('NewName')

    expect(firestoreMocks.transactionUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ parts: expect.arrayContaining(['users', 'my-uid']) }),
      { username: 'NewName', usernameLower: 'newname' },
    )
    expect(firestoreMocks.transactionSet).toHaveBeenCalledWith(
      expect.objectContaining({ parts: expect.arrayContaining(['usernames', 'newname']) }),
      { uid: 'my-uid', createdAt: 'server-timestamp' },
    )
    expect(firestoreMocks.transactionDelete).toHaveBeenCalledWith(
      expect.objectContaining({ parts: expect.arrayContaining(['usernames', 'oldname']) }),
    )
  })

  it('rejects a username already owned by another public profile', async () => {
    firestoreMocks.getDocs.mockResolvedValue({ docs: [{ id: 'other-uid' }] })
    const { updateFirebaseUsername } = await import('./socialMessaging')

    await expect(updateFirebaseUsername('my-uid', 'TakenName')).rejects.toThrow('déjà pris')
    expect(firestoreMocks.runTransaction).not.toHaveBeenCalled()
  })
})

describe('profile avatar upload limits', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    firestoreMocks.authUid = 'uid'
  })

  const profileWithAvatar = (
    avatar: string,
    nameStyle: 'normal' | 'bold' | 'italic' | 'bold-italic' | 'underline' | 'strike' | 'small-caps' | 'monospace' | 'serif' | 'spaced' = 'normal',
  ) => ({
    name: 'Nova',
    avatar,
    about: '',
    banner: '',
    bannerColor: '#34314e',
    avatarOverlay: '',
    avatarFrame: 'none' as const,
    avatarEffect: 'none' as const,
    effectColor: '#8e7bff',
    avatarScale: 1.15,
    avatarPositionX: 42,
    avatarPositionY: 61,
    bannerScale: 1.2,
    bannerPositionX: 37,
    bannerPositionY: 58,
    nameColor: '#202127',
    nameStyle,
    nameSize: 28,
    nameWeight: 800,
    nameEffect: 'gradient' as const,
    nameGradientEnd: '#ff8cb4',
    nameDecoration: 'none' as const,
    badgeStyle: 'subtle' as const,
    statsStyle: 'pills' as const,
    themeColor: '#d6cdd1',
    textColor: '#29272b',
    cardGradientStart: '#231d32',
    cardGradientEnd: '#251c28',
    cardBorderColor: '#806cff',
    cardBorderWidth: 1,
    cardRadius: 18,
    cardOpacity: 100,
    cardShadow: 'soft' as const,
    status: 'Disponible',
    accountLevel: 12,
  })

  it('accepts a normal avatar up to the Firestore profile limit', async () => {
    const { updateFirebasePublicProfile } = await import('./socialMessaging')

    await expect(updateFirebasePublicProfile(profileWithAvatar('a'.repeat(400_000), 'bold-italic')))
      .resolves.toBeUndefined()

    expect(firestoreMocks.updateDoc).toHaveBeenCalledWith(
      expect.objectContaining({ parts: expect.arrayContaining(['users', 'uid']) }),
      expect.objectContaining({
        nameStyle: 'bold-italic',
        avatarScale: 1.15,
        avatarPositionX: 42,
        bannerScale: 1.2,
        cardGradientEnd: '#251c28',
        cardOpacity: 100,
        nameGradientEnd: '#ff8cb4',
        badgeStyle: 'subtle',
        statsStyle: 'pills',
      }),
    )
  })

  it('writes to the currently authenticated Firebase user document', async () => {
    firestoreMocks.authUid = 'current-auth-uid'
    const { updateFirebasePublicProfile } = await import('./socialMessaging')

    await updateFirebasePublicProfile(profileWithAvatar('avatar'))

    expect(firestoreMocks.doc).toHaveBeenCalledWith(firestoreMocks.db, 'users', 'current-auth-uid')
  })

  it('rejects avatars above the profile limit', async () => {
    const { updateFirebasePublicProfile } = await import('./socialMessaging')

    await expect(updateFirebasePublicProfile(profileWithAvatar('a'.repeat(500_001))))
      .rejects.toThrow('avatar est trop volumineux')
    expect(firestoreMocks.updateDoc).not.toHaveBeenCalled()
  })

  it('rejects invalid crop values before writing the profile', async () => {
    const { updateFirebasePublicProfile } = await import('./socialMessaging')
    const profile = profileWithAvatar('avatar')
    profile.avatarScale = 2.6

    await expect(updateFirebasePublicProfile(profile)).rejects.toThrow('cadrage')
    expect(firestoreMocks.updateDoc).not.toHaveBeenCalled()
  })

  it('enforces the combined image storage limit', async () => {
    const { updateFirebasePublicProfile } = await import('./socialMessaging')
    const profile = profileWithAvatar('a'.repeat(400_000))
    profile.banner = 'b'.repeat(400_000)
    profile.avatarOverlay = 'c'.repeat(60_000)

    await expect(updateFirebasePublicProfile(profile)).rejects.toThrow('dépassent la limite')
    expect(firestoreMocks.updateDoc).not.toHaveBeenCalled()
  })
})

describe('Nitro public profile visibility', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('updates the shared public-search visibility setting', async () => {
    const { updateFirebasePublicProfileSearchVisibility } = await import('./socialMessaging')

    await updateFirebasePublicProfileSearchVisibility('uid', true)

    expect(firestoreMocks.updateDoc).toHaveBeenCalledWith(
      expect.objectContaining({ parts: expect.arrayContaining(['users', 'uid']) }),
      { hideFromSearch: true },
    )
  })

  it('omits hidden profiles from public user search results', async () => {
    firestoreMocks.getDocs.mockResolvedValue({
      docs: [
        { id: 'visible', data: () => ({ nickname: 'Visible', username: 'Visible', publicId: '111111111111111111' }) },
        { id: 'hidden', data: () => ({ nickname: 'Hidden', username: 'Hidden', publicId: '222222222222222222', hideFromSearch: true }) },
        { id: 'current', data: () => ({ nickname: 'Current', username: 'Current', publicId: '333333333333333333' }) },
      ],
    })
    const { searchFirebaseUsers } = await import('./socialMessaging')

    await expect(searchFirebaseUsers('no', 'current')).resolves.toEqual([
      { id: 'visible', name: 'Visible', handle: 'Visible', publicId: '111111111111111111' },
    ])
  })

  it('streams recent public accounts for the staff directory', async () => {
    let emitSnapshot: ((snapshot: { docs: { id: string; data: () => Record<string, unknown> }[] }) => void) | undefined
    const unsubscribe = vi.fn()
    firestoreMocks.onSnapshot.mockImplementation((_query, onNext) => {
      emitSnapshot = onNext
      return unsubscribe
    })
    const { subscribeFirebaseRecentUsers } = await import('./socialMessaging')
    const onUsers = vi.fn()
    const onError = vi.fn()

    expect(subscribeFirebaseRecentUsers(onUsers, onError)).toBe(unsubscribe)
    expect(firestoreMocks.orderBy).toHaveBeenCalledWith('createdAt', 'desc')
    expect(firestoreMocks.limit).toHaveBeenCalledWith(100)

    emitSnapshot?.({
      docs: [
        { id: 'new-user', data: () => ({ nickname: 'New User', username: 'new-user', publicId: '111111111111111111' }) },
        { id: 'novacord-system', data: () => ({ nickname: 'NovaCord', username: 'novacord', publicId: 'NOVACORD-SYSTEM' }) },
      ],
    })

    expect(onUsers).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'new-user', name: 'New User', handle: 'new-user' }),
    ])
    expect(onError).not.toHaveBeenCalled()
  })
})

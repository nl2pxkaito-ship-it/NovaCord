import { beforeEach, describe, expect, it, vi } from 'vitest'

const firestoreMocks = vi.hoisted(() => ({
  db: {},
  collection: vi.fn((...parts: unknown[]) => ({ parts })),
  doc: vi.fn((...parts: unknown[]) => ({ parts })),
  getDocs: vi.fn(),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(() => 'server-timestamp'),
  transactionGet: vi.fn(),
  transactionUpdate: vi.fn(),
  transactionSet: vi.fn(),
  transactionDelete: vi.fn(),
  updateDoc: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  addDoc: vi.fn(),
  collection: firestoreMocks.collection,
  doc: firestoreMocks.doc,
  getDoc: vi.fn(),
  getDocs: firestoreMocks.getDocs,
  limit: vi.fn(),
  onSnapshot: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  runTransaction: firestoreMocks.runTransaction,
  serverTimestamp: firestoreMocks.serverTimestamp,
  updateDoc: firestoreMocks.updateDoc,
  where: vi.fn(),
  writeBatch: vi.fn(),
}))

vi.mock('./firebaseAuth', () => ({
  getFirebaseFirestore: () => firestoreMocks.db,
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
  })

  const profileWithAvatar = (avatar: string) => ({
    name: 'Nova',
    avatar,
    about: '',
    banner: '',
    bannerColor: '#34314e',
    avatarOverlay: '',
    avatarFrame: 'none' as const,
    avatarEffect: 'none' as const,
    effectColor: '#8e7bff',
    nameColor: '#202127',
    themeColor: '#d6cdd1',
    textColor: '#29272b',
  })

  it('accepts a normal avatar up to the Firestore profile limit', async () => {
    const { updateFirebasePublicProfile } = await import('./socialMessaging')

    await expect(updateFirebasePublicProfile('uid', profileWithAvatar('a'.repeat(400_000))))
      .resolves.toBeUndefined()

    expect(firestoreMocks.updateDoc).toHaveBeenCalled()
  })

  it('rejects avatars above the profile limit', async () => {
    const { updateFirebasePublicProfile } = await import('./socialMessaging')

    await expect(updateFirebasePublicProfile('uid', profileWithAvatar('a'.repeat(500_001))))
      .rejects.toThrow('avatar est trop volumineux')
    expect(firestoreMocks.updateDoc).not.toHaveBeenCalled()
  })
})

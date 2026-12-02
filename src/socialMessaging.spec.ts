import { beforeEach, describe, expect, it, vi } from 'vitest'

const firestoreMocks = vi.hoisted(() => ({
  db: {},
  collection: vi.fn((...parts: unknown[]) => ({ parts })),
  doc: vi.fn((...parts: unknown[]) => ({ parts })),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(() => 'server-timestamp'),
  transactionGet: vi.fn(),
  transactionUpdate: vi.fn(),
  transactionSet: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  addDoc: vi.fn(),
  collection: firestoreMocks.collection,
  doc: firestoreMocks.doc,
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  runTransaction: firestoreMocks.runTransaction,
  serverTimestamp: firestoreMocks.serverTimestamp,
  updateDoc: vi.fn(),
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

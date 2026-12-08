import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { deleteApp, initializeApp } from 'firebase/app'
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, query, where, type Firestore } from 'firebase/firestore'
import { acceptFirebaseFriendRequest, sendFirebaseFriendRequest } from './socialMessaging'

const runtime = vi.hoisted(() => ({ db: null as Firestore | null }))
vi.mock('./firebaseAuth', () => ({
  getFirebaseFirestore: () => {
    if (!runtime.db) throw new Error('Firestore test client is not configured')
    return runtime.db
  },
  getFirebaseAuthUid: () => '',
  getFirebaseIdToken: vi.fn(),
  requestFirebaseBackend: vi.fn(),
}))

const emulator = process.env.FIRESTORE_EMULATOR_HOST

describe.skipIf(!emulator)('server member friend requests with Firestore rules', () => {
  const projectId = 'demo-novacord'
  const appA = initializeApp({ projectId, apiKey: 'test' }, 'friend-rules-a')
  const appB = initializeApp({ projectId, apiKey: 'test' }, 'friend-rules-b')
  const a = getFirestore(appA)
  const b = getFirestore(appB)
  const account = { id: 'alice', email: '', username: 'alice', nickname: 'Alice', createdAt: '' }
  const seed = async (path: string, fields: Record<string, unknown>) => {
    const response = await fetch(`http://${emulator}/v1/projects/${projectId}/databases/(default)/documents/${path}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields }),
    })
    if (!response.ok) throw new Error(`Failed to seed ${path}: ${response.status}`)
  }

  beforeAll(async () => {
    const [host, port] = emulator!.split(':')
    connectFirestoreEmulator(a, host, Number(port), { mockUserToken: { sub: 'alice' } })
    connectFirestoreEmulator(b, host, Number(port), { mockUserToken: { sub: 'bob' } })
    await Promise.all(['alice', 'bob', 'carol'].map((uid) => seed(`users/${uid}`, {
      nickname: { stringValue: uid[0].toUpperCase() + uid.slice(1) },
      username: { stringValue: uid },
    })))
  })

  afterAll(async () => {
    runtime.db = null
    await Promise.all([deleteApp(appA), deleteApp(appB)])
  })

  it('sends and accepts a request between server members', async () => {
    runtime.db = a
    await sendFirebaseFriendRequest(account, { id: 'bob' })
    const sent = await getDocs(query(collection(a, 'friendRequests'), where('fromUid', '==', 'alice')))
    expect(sent.size).toBe(1)
    const incoming = await getDocs(query(collection(b, 'friendRequests'), where('toUid', '==', 'bob')))
    expect(incoming.size).toBe(1)
    runtime.db = b
    await acceptFirebaseFriendRequest('bob', incoming.docs[0].id)
    expect((await getDoc(doc(a, 'users', 'alice', 'friends', 'bob'))).exists()).toBe(true)
    expect((await getDoc(doc(b, 'users', 'bob', 'friends', 'alice'))).exists()).toBe(true)
  })

  it('rejects a request when either person has blocked the other', async () => {
    await seed('users/carol/blocked/alice', { targetUid: { stringValue: 'alice' } })
    runtime.db = a
    await expect(sendFirebaseFriendRequest(account, { id: 'carol' })).rejects.toMatchObject({ code: 'permission-denied' })
  })
})

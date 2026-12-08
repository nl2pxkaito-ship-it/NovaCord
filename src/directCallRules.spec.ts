import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { deleteApp, initializeApp } from 'firebase/app'
import {
  collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore,
  query, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore'

const emulator = process.env.FIRESTORE_EMULATOR_HOST

describe.skipIf(!emulator)('private call Firestore rules', () => {
  const projectId = 'demo-novacord'
  const appA = initializeApp({ projectId, apiKey: 'test' }, 'call-rules-a')
  const appB = initializeApp({ projectId, apiKey: 'test' }, 'call-rules-b')
  const appC = initializeApp({ projectId, apiKey: 'test' }, 'call-rules-c')
  const a = getFirestore(appA)
  const b = getFirestore(appB)
  const c = getFirestore(appC)

  const seed = async (path: string, fields: Record<string, unknown>, mask = '') => {
    const result = await fetch(`http://${emulator}/v1/projects/${projectId}/databases/(default)/documents/${path}${mask}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields }),
    })
    if (!result.ok) throw new Error(`Failed to seed ${path}: ${result.status}`)
  }
  const call = (callerUid: string, calleeUid: string, callerName: string) => ({
    callerUid, calleeUid, callerName,
    memberUids: [callerUid, calleeUid].sort(),
    roomName: '1234567890abcdef1234567890abcdef',
    status: 'ringing',
    createdAt: serverTimestamp(),
  })

  beforeAll(async () => {
    const [host, port] = emulator!.split(':')
    connectFirestoreEmulator(a, host, Number(port), { mockUserToken: { sub: 'user-a' } })
    connectFirestoreEmulator(b, host, Number(port), { mockUserToken: { sub: 'user-b' } })
    connectFirestoreEmulator(c, host, Number(port), { mockUserToken: { sub: 'user-c' } })
    await Promise.all(['a', 'b', 'c'].map((suffix) => seed(`users/user-${suffix}`, {
      nickname: { stringValue: suffix.toUpperCase() },
    })))
  })
  afterAll(async () => { await Promise.all([deleteApp(appA), deleteApp(appB), deleteApp(appC)]) })

  it('lets non-friends call and receive the invitation but not self-accept or let strangers read it', async () => {
    await setDoc(doc(a, 'directCalls', 'user-a__user-b'), call('user-a', 'user-b', 'A'))
    const incoming = await getDocs(query(collection(b, 'directCalls'), where('calleeUid', '==', 'user-b')))
    expect(incoming.size).toBe(1)
    await expect(getDoc(doc(c, 'directCalls', 'user-a__user-b'))).rejects.toMatchObject({ code: 'permission-denied' })
    await expect(updateDoc(doc(a, 'directCalls', 'user-a__user-b'), { status: 'accepted' })).rejects.toMatchObject({ code: 'permission-denied' })
    await expect(updateDoc(doc(b, 'directCalls', 'user-a__user-b'), { status: 'accepted' })).rejects.toMatchObject({ code: 'permission-denied' })
    await expect(setDoc(doc(b, 'directCalls', 'user-a__user-b'), call('user-b', 'user-a', 'B')))
      .rejects.toMatchObject({ code: 'permission-denied' })
  })

  it('allows the other participant to start a new call after one ends, but prevents blocked calls', async () => {
    await seed('directCalls/user-a__user-b', { status: { stringValue: 'ended' } }, '?updateMask.fieldPaths=status')
    await setDoc(doc(b, 'directCalls', 'user-a__user-b'), call('user-b', 'user-a', 'B'))
    await seed('users/user-c/blocked/user-a', { blocked: { booleanValue: true } })
    await expect(setDoc(doc(a, 'directCalls', 'user-a__user-c'), call('user-a', 'user-c', 'A')))
      .rejects.toMatchObject({ code: 'permission-denied' })
  })

  it('rejects spoofed caller names and permits replacing an expired invitation', async () => {
    await expect(setDoc(doc(c, 'directCalls', 'user-b__user-c'), call('user-c', 'user-b', 'A')))
      .rejects.toMatchObject({ code: 'permission-denied' })
    await seed('directCalls/user-a__user-b', { createdAt: { timestampValue: new Date(Date.now() - 70_000).toISOString() } }, '?updateMask.fieldPaths=createdAt')
    await setDoc(doc(a, 'directCalls', 'user-a__user-b'), call('user-a', 'user-b', 'A'))
  })
})

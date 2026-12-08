import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { deleteApp, initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, doc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore'

const emulator = process.env.FIRESTORE_EMULATOR_HOST

describe.skipIf(!emulator)('legal consent Firestore rules', () => {
  const projectId = 'demo-novacord'
  const app = initializeApp({ projectId, apiKey: 'test' }, 'legal-consent-rules')
  const db = getFirestore(app)

  beforeAll(() => {
    const [host, port] = emulator!.split(':')
    connectFirestoreEmulator(db, host, Number(port), { mockUserToken: { sub: 'legal-user-a' } })
  })

  afterAll(async () => { await deleteApp(app) })

  it('allows a user to record consent even when their profile document is absent', async () => {
    await setDoc(doc(db, 'users', 'legal-user-a', 'legal', 'terms'), {
      version: '2026-12-05',
      acceptedAt: serverTimestamp(),
    })
  })

  it('rejects consent writes for another user or with extra fields', async () => {
    await expect(setDoc(doc(db, 'users', 'legal-user-b', 'legal', 'terms'), {
      version: '2026-12-05',
      acceptedAt: serverTimestamp(),
    })).rejects.toMatchObject({ code: 'permission-denied' })

    await expect(setDoc(doc(db, 'users', 'legal-user-a', 'legal', 'terms'), {
      version: '2026-12-05',
      acceptedAt: serverTimestamp(),
      admin: true,
    })).rejects.toMatchObject({ code: 'permission-denied' })
  })
})

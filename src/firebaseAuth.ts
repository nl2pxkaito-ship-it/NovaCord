import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
  type Unsubscribe,
  type User,
} from 'firebase/auth'
import { getFunctions, httpsCallable } from 'firebase/functions'
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  type Firestore,
} from 'firebase/firestore'
import type { LocalAccount } from './localAuth'
import { ensureFirebasePublicProfile } from './socialMessaging'

export type AccountStatusLevel = 'good' | 'limited' | 'very-limited' | 'at-risk' | 'suspended'
export type AccountInfraction = {
  id: string
  type: 'warning' | 'suspension'
  reason: string
  active: boolean
  createdAt: string
  expiredAt: string
}
export type FirebaseAccountStatus = {
  level: AccountStatusLevel
  activeWarnings: number
  permanentlySuspended: boolean
  infractions: AccountInfraction[]
}
export type LiveKitVoiceCredentials = { serverUrl: string; token: string }

export type FirebaseAuthSnapshot =
  | { status: 'signed-out' }
  | { status: 'verification-required'; email: string }
  | { status: 'authenticated'; account: LocalAccount }
  | { status: 'error'; message: string }

export type FirebaseSignInResult =
  | { status: 'verification-required'; email: string }
  | { status: 'authenticated'; account: LocalAccount }

type FirebaseProfile = {
  id: string
  publicId?: string
  email: string
  username: string
  nickname: string
  createdAt: string
}

const profilesKey = 'novacord-firebase-profiles'
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const hasFirebaseConfig = Object.values(firebaseConfig).every((value) => typeof value === 'string' && value.length > 0)
const firebaseAuth: Auth | null = hasFirebaseConfig && typeof window !== 'undefined'
  ? getAuth(getApps().length ? getApp() : initializeApp(firebaseConfig))
  : null

function requireFirebaseFunctions() {
  if (!firebaseAuth) {
    throw new Error('Firebase Auth n’est pas configuré. Vérifie les variables VITE_FIREBASE_* dans .env.local.')
  }
  return getFunctions(firebaseAuth.app)
}

export async function fetchFirebaseAccountStatus(targetUid?: string): Promise<FirebaseAccountStatus> {
  const caller = requireFirebaseAuth().currentUser
  if (!caller) throw new Error('Connecte-toi pour consulter le statut de ton compte.')
  if (!targetUid || targetUid === caller.uid) {
    const db = getFirebaseFirestore()
    const accountRef = doc(db, 'accountStatuses', caller.uid)
    const [accountSnapshot, infractionsSnapshot] = await Promise.all([
      getDoc(accountRef),
      getDocs(query(collection(accountRef, 'infractions'), orderBy('createdAt', 'desc'))),
    ])
    const account = accountSnapshot.data()
    const activeWarnings = typeof account?.activeWarnings === 'number' && Number.isFinite(account.activeWarnings)
      ? Math.max(0, account.activeWarnings)
      : 0
    const permanentlySuspended = account?.permanentlySuspended === true
    const level: AccountStatusLevel = permanentlySuspended || activeWarnings >= 4
      ? 'suspended'
      : activeWarnings === 3
        ? 'at-risk'
        : activeWarnings === 2
          ? 'very-limited'
          : activeWarnings === 1
            ? 'limited'
            : 'good'
    return {
      level,
      activeWarnings,
      permanentlySuspended,
      infractions: infractionsSnapshot.docs.map((infractionDocument) => {
        const infraction = infractionDocument.data()
        return {
          id: infractionDocument.id,
          type: infraction.type === 'suspension' ? 'suspension' : 'warning',
          reason: typeof infraction.reason === 'string' ? infraction.reason : '',
          active: infraction.active === true,
          createdAt: infraction.createdAt instanceof Timestamp ? infraction.createdAt.toDate().toISOString() : '',
          expiredAt: infraction.expiredAt instanceof Timestamp ? infraction.expiredAt.toDate().toISOString() : '',
        }
      }),
    }
  }

  const getStatus = httpsCallable<{ targetUid?: string }, FirebaseAccountStatus>(requireFirebaseFunctions(), 'getAccountStatus')
  const result = await getStatus(targetUid ? { targetUid } : {})
  return result.data
}

export function formatFirebaseAccountStatusError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code
    : ''
  const message = error instanceof Error
    ? error.message
    : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message
      : ''

  switch (code) {
    case 'functions/internal':
    case 'internal':
      return 'La fonction de statut a échoué côté serveur (functions/internal). Vérifie que Firestore est créé dans le même projet Firebase que l’application et que le projet Firebase utilise le forfait Blaze, puis consulte les journaux Firebase Functions.'
    case 'functions/not-found':
      return 'La fonction getAccountStatus est introuvable. Les Cloud Functions exigent le forfait Blaze : active-le dans Firebase, puis déploie les fonctions dans le bon projet.'
    case 'functions/unauthenticated':
      return 'Ta session Firebase a expiré. Déconnecte-toi puis reconnecte-toi.'
    case 'functions/permission-denied':
      return 'Firebase a refusé l’accès au statut de ce compte.'
    default: {
      if (/^internal(?:\s*\[0\])?$/i.test(message.trim())) {
        return 'La fonction de statut a échoué côté serveur. Vérifie que Firestore est créé dans le même projet Firebase que l’application, puis consulte les journaux Firebase Functions.'
      }
      if (message) return code && !message.includes(code) ? `${message} (${code})` : message
      return code ? `Le statut du compte est indisponible (${code}).` : 'Le statut du compte est indisponible.'
    }
  }
}

export function formatLiveKitVoiceError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code
    : ''
  const message = error instanceof Error
    ? error.message
    : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message
      : ''

  if (
    code === 'functions/internal'
    || code === 'internal'
    || /^internal(?:\s*\[0\])?$/i.test(message.trim())
  ) {
    return 'Le service vocal a échoué côté serveur. Les Cloud Functions exigent le forfait Blaze. Vérifie aussi LIVEKIT_URL, LIVEKIT_API_KEY et LIVEKIT_API_SECRET dans le projet Firebase, puis consulte les journaux de createVoiceToken.'
  }

  switch (code) {
    case 'functions/not-found':
      return 'La fonction createVoiceToken est introuvable. Active le forfait Blaze, configure les paramètres LiveKit, puis déploie les fonctions Firebase.'
    case 'functions/unauthenticated':
      return 'Ta session Firebase a expiré. Déconnecte-toi puis reconnecte-toi avant de rejoindre le vocal.'
    default:
      if (message) return code && !message.includes(code) ? `${message} (${code})` : message
      return code ? `Impossible de rejoindre le vocal (${code}).` : 'Impossible de rejoindre ce salon vocal.'
  }
}

export async function submitFirebaseModerationAction(input: {
  targetUid: string
  action: 'warning' | 'suspend' | 'expire-warning'
  reason: string
  infractionId?: string
}): Promise<{ level: AccountStatusLevel; permanentlySuspended: boolean }> {
  const moderate = httpsCallable<typeof input, { level: AccountStatusLevel; permanentlySuspended: boolean }>(
    requireFirebaseFunctions(),
    'moderateAccount',
  )
  const result = await moderate(input)
  return result.data
}

export async function fetchLiveKitVoiceCredentials(roomName: string, displayName: string): Promise<LiveKitVoiceCredentials> {
  const createVoiceToken = httpsCallable<
    { roomName: string; displayName: string },
    LiveKitVoiceCredentials
  >(requireFirebaseFunctions(), 'createVoiceToken')
  const result = await createVoiceToken({ roomName, displayName })
  return result.data
}

export async function getFirebaseIdToken(): Promise<string> {
  const user = requireFirebaseAuth().currentUser
  if (!user) throw new Error('Connecte-toi pour continuer.')
  return user.getIdToken()
}

function requireFirebaseAuth(): Auth {
  if (!firebaseAuth) {
    throw new Error('Firebase Auth n’est pas configuré. Vérifie les variables VITE_FIREBASE_* dans .env.local.')
  }
  return firebaseAuth
}

export function getFirebaseFirestore(): Firestore {
  return getFirestore(requireFirebaseAuth().app)
}

function isProfile(value: unknown): value is LocalAccount {
  if (typeof value !== 'object' || value === null) return false
  return 'id' in value && typeof value.id === 'string'
    && 'email' in value && typeof value.email === 'string'
    && 'username' in value && typeof value.username === 'string'
    && 'nickname' in value && typeof value.nickname === 'string'
    && 'createdAt' in value && typeof value.createdAt === 'string'
}

function readFirebaseProfiles(): Record<string, LocalAccount> {
  const saved = localStorage.getItem(profilesKey)
  if (!saved) return {}
  try {
    const parsed: unknown = JSON.parse(saved)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new Error('Les profils Firebase enregistrés ne sont pas valides.')
    }
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, LocalAccount] => isProfile(entry[1])))
  } catch (error) {
    console.error('Impossible de lire les profils Firebase locaux.', error)
    throw new Error('Les profils locaux sont illisibles. Les données de ce navigateur sont peut-être endommagées.')
  }
}

function readLegacyProfiles(): FirebaseProfile[] {
  const saved = localStorage.getItem('aura-local-accounts')
  if (!saved) return []
  try {
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) throw new Error('Les anciens comptes locaux ne sont pas valides.')
    return parsed.filter(isProfile)
  } catch (error) {
    console.error('Impossible de lire les anciens profils locaux.', error)
    throw new Error('Les anciens profils locaux sont illisibles.')
  }
}

function saveFirebaseProfile(uid: string, account: LocalAccount): void {
  const profiles = readFirebaseProfiles()
  localStorage.setItem(profilesKey, JSON.stringify({ ...profiles, [uid]: account }))
  if (!localStorage.getItem('aura-owner-id')) {
    localStorage.setItem('aura-owner-id', account.id)
  }
}

export async function generatePublicAccountId(uid: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Ce navigateur ne permet pas de générer un identifiant sécurisé.')
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid))
  const hex = Array.from(new Uint8Array(digest).slice(0, 8), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const value = BigInt(`0x${hex}`)
  return (100_000_000_000_000_000n + value % 900_000_000_000_000_000n).toString()
}

async function accountForUser(user: User): Promise<LocalAccount> {
  const savedProfile = readFirebaseProfiles()[user.uid]
  if (savedProfile?.publicId) {
    const account = { ...savedProfile, authUid: user.uid, email: user.email ?? savedProfile.email }
    await ensureFirebasePublicProfile(user.uid, account)
    return account
  }

  const email = user.email ?? ''
  const legacyProfile = readLegacyProfiles().find((profile) => profile.email.toLowerCase() === email.toLowerCase())
  const fallbackName = email.split('@')[0].replace(/[^a-zA-Z0-9._]/g, '').slice(0, 24) || 'novacord'
  const publicId = savedProfile?.publicId ?? legacyProfile?.publicId ?? await generatePublicAccountId(user.uid)
  const account: LocalAccount = legacyProfile
    ? { ...legacyProfile, authUid: user.uid, email, publicId }
    : {
        id: user.uid,
        authUid: user.uid,
        publicId,
        email,
        username: fallbackName,
        nickname: user.displayName || fallbackName,
        createdAt: user.metadata.creationTime ?? new Date().toISOString(),
      }
  saveFirebaseProfile(user.uid, account)
  await ensureFirebasePublicProfile(user.uid, account)
  return account
}

function firebaseError(error: unknown): Error {
  if (typeof error !== 'object' || error === null || !('code' in error) || typeof error.code !== 'string') {
    return error instanceof Error ? error : new Error('Une erreur inattendue est survenue avec Firebase Auth.')
  }

  const messages: Record<string, string> = {
    'auth/email-already-in-use': 'Cette adresse e-mail possède déjà un compte. Connecte-toi plutôt.',
    'auth/invalid-email': 'Saisis une adresse e-mail valide.',
    'auth/invalid-credential': 'Adresse e-mail ou mot de passe incorrect.',
    'auth/user-disabled': 'Ce compte a été désactivé.',
    'auth/weak-password': 'Le mot de passe doit contenir au moins 8 caractères.',
    'auth/too-many-requests': 'Trop de tentatives. Réessaie plus tard.',
    'auth/network-request-failed': 'Connexion impossible à Firebase. Vérifie ta connexion Internet.',
    'auth/operation-not-allowed': 'Active le fournisseur E-mail/Mot de passe dans Firebase Console > Authentication.',
    'auth/unauthorized-domain': 'Ajoute ce domaine dans Firebase Console > Authentication > Domaines autorisés.',
    'auth/api-key-not-valid': 'La clé API Firebase est refusée. Vérifie VITE_FIREBASE_API_KEY dans .env.local et les restrictions de cette clé dans Google Cloud Console.',
    'auth/expired-action-code': 'Ce lien de vérification a expiré. Demande un nouvel e-mail.',
    'permission-denied': 'Accès Firestore refusé. Vérifie que firestore.rules est déployé sur le même projet que VITE_FIREBASE_PROJECT_ID.',
  }
  return new Error(messages[error.code] ?? `Firebase Auth : ${error.code}`)
}

function validateCredentials(input: { email: string; username: string; nickname: string; password: string }): {
  email: string
  username: string
  nickname: string
} {
  const email = input.email.trim().toLowerCase()
  const username = input.username.trim()
  const nickname = input.nickname.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Saisis une adresse e-mail valide.')
  if (!/^[a-zA-Z0-9._]{3,24}$/.test(username)) {
    throw new Error('Le nom d’utilisateur doit contenir 3 à 24 lettres, chiffres, points ou tirets bas.')
  }
  if (nickname.length < 2 || nickname.length > 32) throw new Error('Le pseudo doit contenir entre 2 et 32 caractères.')
  if (input.password.length < 8) throw new Error('Le mot de passe doit contenir au moins 8 caractères.')

  const existingProfiles = [...Object.values(readFirebaseProfiles()), ...readLegacyProfiles()]
  if (existingProfiles.some((profile) => profile.email.toLowerCase() !== email && profile.username.toLowerCase() === username.toLowerCase())) {
    throw new Error('Ce nom d’utilisateur est déjà pris sur ce navigateur.')
  }
  return { email, username, nickname }
}

export async function registerFirebaseAccount(input: {
  email: string
  username: string
  nickname: string
  password: string
}): Promise<FirebaseSignInResult> {
  try {
    const { email, username, nickname } = validateCredentials(input)
    const credential = await createUserWithEmailAndPassword(requireFirebaseAuth(), email, input.password)
    await updateProfile(credential.user, { displayName: nickname })
    const legacyProfile = readLegacyProfiles().find((profile) => profile.email.toLowerCase() === email)
    const account: LocalAccount = {
      id: legacyProfile?.id ?? credential.user.uid,
      authUid: credential.user.uid,
      publicId: legacyProfile?.publicId ?? await generatePublicAccountId(credential.user.uid),
      email,
      username: legacyProfile?.username ?? username,
      nickname,
      createdAt: legacyProfile?.createdAt ?? credential.user.metadata.creationTime ?? new Date().toISOString(),
    }
    saveFirebaseProfile(credential.user.uid, account)
    await sendEmailVerification(credential.user)
    return { status: 'verification-required', email }
  } catch (error) {
    throw firebaseError(error)
  }
}

export async function signInFirebaseAccount(emailInput: string, password: string): Promise<FirebaseSignInResult> {
  try {
    const credential = await signInWithEmailAndPassword(requireFirebaseAuth(), emailInput.trim().toLowerCase(), password)
    if (!credential.user.emailVerified) {
      return { status: 'verification-required', email: credential.user.email ?? emailInput.trim() }
    }
    return { status: 'authenticated', account: await accountForUser(credential.user) }
  } catch (error) {
    throw firebaseError(error)
  }
}

export async function resendFirebaseVerification(): Promise<void> {
  try {
    const user = requireFirebaseAuth().currentUser
    if (!user || user.emailVerified) throw new Error('Aucun compte en attente de vérification.')
    await sendEmailVerification(user)
  } catch (error) {
    throw firebaseError(error)
  }
}

export async function refreshFirebaseVerification(): Promise<LocalAccount | null> {
  try {
    const user = requireFirebaseAuth().currentUser
    if (!user) throw new Error('Reconnecte-toi pour vérifier ton adresse e-mail.')
    await reload(user)
    return user.emailVerified ? await accountForUser(user) : null
  } catch (error) {
    throw firebaseError(error)
  }
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(requireFirebaseAuth())
  } catch (error) {
    throw firebaseError(error)
  }
}

export function observeFirebaseAuth(onSnapshot: (snapshot: FirebaseAuthSnapshot) => void): Unsubscribe {
  if (!firebaseAuth) {
    onSnapshot({
      status: 'error',
      message: 'Firebase Auth n’est pas configuré. Vérifie les variables VITE_FIREBASE_* dans .env.local.',
    })
    return () => undefined
  }

  let latestChange = 0
  return onAuthStateChanged(firebaseAuth, (user) => {
    const change = ++latestChange
    if (!user) {
      onSnapshot({ status: 'signed-out' })
      return
    }
    if (!user.emailVerified) {
      onSnapshot({ status: 'verification-required', email: user.email ?? '' })
      return
    }

    void accountForUser(user).then((account) => {
      if (change === latestChange) onSnapshot({ status: 'authenticated', account })
    }).catch((error: unknown) => {
      if (change === latestChange) {
        onSnapshot({ status: 'error', message: error instanceof Error ? error.message : 'Impossible de charger le profil.' })
      }
    })
  }, (error) => {
    onSnapshot({ status: 'error', message: firebaseError(error).message })
  })
}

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
import {
  getFirestore,
  type Firestore,
} from 'firebase/firestore'
import type { LocalAccount } from './localAuth'
import { ensureFirebasePublicProfile } from './socialMessaging'
import { isCommunityPermission, type CommunityPermission } from '../shared/communityPermissions'
import {
  isCommunity,
  isCommunityAuditLog,
  isCommunityBan,
  isCommunityChatMessage,
  isCommunityBoostStatus,
  isCommunityInvite,
  isCommunityInvitePreview,
  isCommunityMember,
  isMessageAttachment,
  type Community,
  type CommunityAuditLog,
  type CommunityBan,
  type CommunityBoostStatus,
  type CommunityChatMessage,
  type CommunityInvite,
  type CommunityInvitePreview,
  type CommunityMember,
  type MessageAttachment,
} from './serverCommunities'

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
export type FirebaseStaffAccountDetails = { email: string; lastIp: string | null; ipUpdatedAt: string | null }
export type FirebaseCommunityPermissionContext = { roleIds: string[]; permissions: CommunityPermission[] }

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
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isAccountStatusLevel(value: unknown): value is AccountStatusLevel {
  return value === 'good'
    || value === 'limited'
    || value === 'very-limited'
    || value === 'at-risk'
    || value === 'suspended'
}

async function requestFirebaseBackend(path: string, input: unknown): Promise<unknown> {
  if (!apiBaseUrl) {
    throw new Error('Le backend gratuit n’est pas configuré. Ajoute VITE_API_BASE_URL dans les variables du site.')
  }
  const token = await getFirebaseIdToken()
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  })
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = isRecord(result) && typeof result.error === 'string'
      ? result.error
      : `Le backend a répondu avec le code ${response.status}.`
    throw new Error(message)
  }
  if (!isRecord(result)) throw new Error('La réponse du backend est invalide.')
  return result
}

export async function fetchFirebaseAccountStatus(targetUid?: string): Promise<FirebaseAccountStatus> {
  const result = await requestFirebaseBackend('/api/backend/account-status', targetUid ? { targetUid } : {})
  if (
    !isRecord(result)
    || !isAccountStatusLevel(result.level)
    || typeof result.activeWarnings !== 'number'
    || typeof result.permanentlySuspended !== 'boolean'
    || !Array.isArray(result.infractions)
  ) {
    throw new Error('La réponse du statut du compte est invalide.')
  }
  const infractions: AccountInfraction[] = []
  for (const entry of result.infractions) {
    if (
      !isRecord(entry)
      || typeof entry.id !== 'string'
      || (entry.type !== 'warning' && entry.type !== 'suspension')
      || typeof entry.reason !== 'string'
      || typeof entry.active !== 'boolean'
      || typeof entry.createdAt !== 'string'
      || typeof entry.expiredAt !== 'string'
    ) {
      throw new Error('La réponse du statut du compte est invalide.')
    }
    infractions.push({
      id: entry.id,
      type: entry.type,
      reason: entry.reason,
      active: entry.active,
      createdAt: entry.createdAt,
      expiredAt: entry.expiredAt,
    })
  }
  return {
    level: result.level,
    activeWarnings: result.activeWarnings,
    permanentlySuspended: result.permanentlySuspended,
    infractions,
  }
}

async function requestCommunityAction(action: string, input: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const result = await requestFirebaseBackend('/api/backend/community', { action, ...input })
  if (!isRecord(result)) throw new Error('La réponse du serveur est invalide.')
  return result
}

function parseCommunityResult(value: unknown): Community {
  if (!isRecord(value) || !isCommunity(value.community)) {
    throw new Error('La réponse du serveur est invalide.')
  }
  return value.community
}

export async function fetchFirebaseCommunities(): Promise<Community[]> {
  const result = await requestCommunityAction('list')
  if (!Array.isArray(result.communities) || !result.communities.every(isCommunity)) {
    throw new Error('La liste des serveurs reçue est invalide.')
  }
  return result.communities
}

export async function createFirebaseCommunity(
  community: Community,
  profile: { displayName: string; username: string },
): Promise<Community> {
  return parseCommunityResult(await requestCommunityAction('create', { community, ...profile }))
}

export async function updateFirebaseCommunity(community: Community): Promise<Community> {
  return parseCommunityResult(await requestCommunityAction('update', { community }))
}

export async function deleteFirebaseCommunity(communityId: string): Promise<void> {
  const result = await requestCommunityAction('delete', { communityId })
  if (result.deleted !== true) throw new Error('Le serveur n’a pas confirmé sa suppression.')
}

export async function searchFirebaseCommunities(search: string): Promise<Community[]> {
  const result = await requestCommunityAction('search-all', { query: search })
  if (!Array.isArray(result.communities) || !result.communities.every(isCommunity)) {
    throw new Error('La liste des serveurs reçue est invalide.')
  }
  return result.communities
}

export async function fetchFirebaseOfficialCommunityInvite(): Promise<string> {
  const result = await requestCommunityAction('official-invite')
  if (typeof result.code !== 'string' || !/^[A-F0-9]{16}$/.test(result.code)) {
    throw new Error('Le lien du serveur officiel est invalide.')
  }
  return result.code
}

export async function sendFirebaseCommunityInviteMessage(
  communityId: string,
  inviteCode: string,
  targetUid: string,
): Promise<void> {
  const result = await requestCommunityAction('send-invite-message', { communityId, inviteCode, targetUid })
  if (result.sent !== true) throw new Error('Le bot n’a pas confirmé l’envoi de l’invitation.')
}

export async function joinFirebaseCommunity(
  code: string,
  profile: { displayName: string; username: string },
): Promise<Community> {
  return parseCommunityResult(await requestCommunityAction('join', { code, ...profile }))
}

export async function assignFirebaseBadge(targetPublicId: string, badgeId: string): Promise<void> {
  const result = await requestFirebaseBackend('/api/backend/assign-badge', { targetPublicId, badgeId })
  if (!isRecord(result) || result.assigned !== true) {
    throw new Error('Le serveur n’a pas confirmé l’attribution du badge.')
  }
}

export async function fetchFirebaseCommunityInvitePreview(code: string): Promise<CommunityInvitePreview> {
  const normalizedCode = code.toUpperCase()
  const result = await requestCommunityAction('preview-invite', { code: normalizedCode })
  if (!isCommunityInvitePreview(result.preview) || result.preview.code !== normalizedCode) {
    throw new Error('L’aperçu de cette invitation est invalide.')
  }
  return result.preview
}

export async function fetchFirebaseCommunityMembers(communityId: string): Promise<CommunityMember[]> {
  const result = await requestCommunityAction('list-members', { communityId })
  if (!Array.isArray(result.members) || !result.members.every(isCommunityMember)) {
    throw new Error('La liste des membres reçue est invalide.')
  }
  return result.members
}

export async function fetchFirebaseCommunityPermissionContext(
  communityId: string,
): Promise<FirebaseCommunityPermissionContext> {
  const result = await requestCommunityAction('my-permissions', { communityId })
  if (
    !Array.isArray(result.roleIds)
    || !result.roleIds.every((roleId) => typeof roleId === 'string')
    || !Array.isArray(result.permissions)
    || !result.permissions.every(isCommunityPermission)
  ) {
    throw new Error('Les permissions de ce serveur reçues sont invalides.')
  }
  return { roleIds: result.roleIds, permissions: result.permissions }
}

export async function fetchFirebaseCommunityMessages(
  communityId: string,
  channelId: string,
): Promise<CommunityChatMessage[]> {
  const result = await requestCommunityAction('list-messages', { communityId, channelId })
  if (!Array.isArray(result.messages) || !result.messages.every(isCommunityChatMessage)) {
    throw new Error('La liste des messages du serveur reçue est invalide.')
  }
  return result.messages
}

export async function sendFirebaseCommunityMessage(
  communityId: string,
  channelId: string,
  text: string,
  attachments: MessageAttachment[],
): Promise<CommunityChatMessage> {
  const result = await requestCommunityAction('send-message', {
    communityId,
    channelId,
    text,
    attachmentIds: attachments.map((attachment) => attachment.id),
  })
  if (!isRecord(result) || !isCommunityChatMessage(result.message)) {
    throw new Error('Le message envoyé par le serveur est invalide.')
  }
  return result.message
}

export async function fetchFirebaseCommunityInvites(communityId: string): Promise<CommunityInvite[]> {
  const result = await requestCommunityAction('list-invites', { communityId })
  if (!Array.isArray(result.invites) || !result.invites.every(isCommunityInvite)) {
    throw new Error('La liste des invitations reçue est invalide.')
  }
  return result.invites
}

export async function createFirebaseCommunityInvite(communityId: string): Promise<CommunityInvite> {
  const result = await requestCommunityAction('create-invite', { communityId })
  const invite = result.invite
  if (!isCommunityInvite(invite)) {
    throw new Error('La réponse de création d’invitation est invalide.')
  }
  return invite
}

export async function revokeFirebaseCommunityInvite(communityId: string, code: string): Promise<void> {
  const result = await requestCommunityAction('revoke-invite', { communityId, code })
  if (result.revoked !== true) throw new Error('L’invitation n’a pas été révoquée.')
}

export async function updateFirebaseCommunityMemberRoles(
  communityId: string,
  targetUid: string,
  roleIds: string[],
): Promise<void> {
  const result = await requestCommunityAction('update-member-roles', { communityId, targetUid, roleIds })
  if (result.updated !== true) throw new Error('Les rôles du membre n’ont pas été enregistrés.')
}

export async function kickFirebaseCommunityMember(communityId: string, targetUid: string): Promise<void> {
  const result = await requestCommunityAction('kick-member', { communityId, targetUid })
  if (result.kicked !== true) throw new Error('Le membre n’a pas été expulsé.')
}

export async function banFirebaseCommunityMember(
  communityId: string,
  targetUid: string,
  reason: string,
): Promise<void> {
  const result = await requestCommunityAction('ban-member', { communityId, targetUid, reason })
  if (result.banned !== true) throw new Error('Le membre n’a pas été banni.')
}

export async function fetchFirebaseCommunityBans(communityId: string): Promise<CommunityBan[]> {
  const result = await requestCommunityAction('list-bans', { communityId })
  if (!Array.isArray(result.bans) || !result.bans.every(isCommunityBan)) {
    throw new Error('La liste des bannissements reçue est invalide.')
  }
  return result.bans
}

export async function unbanFirebaseCommunityMember(communityId: string, targetUid: string): Promise<void> {
  const result = await requestCommunityAction('unban-member', { communityId, targetUid })
  if (result.unbanned !== true) throw new Error('Le bannissement n’a pas été retiré.')
}

export async function fetchFirebaseCommunityAuditLogs(communityId: string): Promise<CommunityAuditLog[]> {
  const result = await requestCommunityAction('list-audit', { communityId })
  if (!Array.isArray(result.logs) || !result.logs.every(isCommunityAuditLog)) {
    throw new Error('Le journal du serveur reçu est invalide.')
  }
  return result.logs
}

export async function fetchFirebaseCommunityBoostStatus(
  communityId: string,
): Promise<CommunityBoostStatus> {
  const result = await requestCommunityAction('boost-status', { communityId })
  if (!isCommunityBoostStatus(result)) {
    throw new Error('Les informations de boost reçues sont invalides.')
  }
  return result
}

export async function setFirebaseCommunityBoost(
  communityId: string,
  boosted: boolean,
): Promise<CommunityBoostStatus> {
  const result = await requestCommunityAction('toggle-boost', { communityId, boosted })
  if (!isCommunityBoostStatus(result)) {
    throw new Error('Le statut du boost reçu est invalide.')
  }
  return result
}

export function formatFirebaseAccountStatusError(error: unknown): string {
  const message = error instanceof Error
    ? error.message
    : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message
      : ''

  return message || 'Le statut du compte est indisponible.'
}

export function formatLiveKitVoiceError(error: unknown): string {
  const message = error instanceof Error
    ? error.message
    : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message
      : ''

  return message || 'Impossible de rejoindre le vocal.'
}

export function formatLiveKitCameraError(error: unknown): string {
  const message = formatLiveKitVoiceError(error)
  const name = typeof error === 'object' && error !== null && 'name' in error && typeof error.name === 'string'
    ? error.name
    : ''
  const details = `${name} ${message}`.toLowerCase()

  if (details.includes('requested device not found') || details.includes('notfounderror') || details.includes('devicesnotfounderror')) {
    return 'Aucune caméra n’a été détectée. Vérifie qu’elle est branchée et active, puis réessaie.'
  }
  if (details.includes('notallowederror') || details.includes('permissiondeniederror') || details.includes('permission denied')) {
    return 'L’accès à la caméra est refusé. Autorise-le dans les paramètres du navigateur, puis réessaie.'
  }
  if (details.includes('notreadableerror') || details.includes('trackstarterror')) {
    return 'La caméra est peut-être utilisée par une autre application. Ferme-la puis réessaie.'
  }
  return message === 'Impossible de rejoindre le vocal.' ? 'Impossible de démarrer la caméra.' : message
}

export async function submitFirebaseModerationAction(input: {
  targetUid: string
  action: 'warning' | 'suspend' | 'expire-warning'
  reason: string
  infractionId?: string
}): Promise<{ level: AccountStatusLevel; permanentlySuspended: boolean }> {
  const result = await requestFirebaseBackend('/api/backend/moderate-account', input)
  if (
    !isRecord(result)
    || !isAccountStatusLevel(result.level)
    || typeof result.permanentlySuspended !== 'boolean'
  ) {
    throw new Error('La réponse de modération est invalide.')
  }
  return {
    level: result.level,
    permanentlySuspended: result.permanentlySuspended,
  }
}

export async function fetchFirebaseStaffAccountDetails(targetUid: string): Promise<FirebaseStaffAccountDetails> {
  const result = await requestFirebaseBackend('/api/backend/staff-account-details', { targetUid })
  if (
    !isRecord(result)
    || typeof result.email !== 'string'
    || !(result.lastIp === null || typeof result.lastIp === 'string')
    || !(result.ipUpdatedAt === null || typeof result.ipUpdatedAt === 'string')
  ) {
    throw new Error('La réponse des informations staff est invalide.')
  }
  return {
    email: result.email,
    lastIp: result.lastIp,
    ipUpdatedAt: result.ipUpdatedAt,
  }
}

export async function recordFirebaseLoginIp(): Promise<void> {
  const result = await requestFirebaseBackend('/api/backend/record-login-ip', {})
  if (!isRecord(result) || result.recorded !== true) {
    throw new Error('Le backend n’a pas confirmé l’enregistrement de l’adresse IP.')
  }
}

export async function fetchLiveKitVoiceCredentials(
  roomName: string,
  displayName: string,
  communityId: string,
  channelId: string,
): Promise<LiveKitVoiceCredentials> {
  const result = await requestFirebaseBackend('/api/backend/voice-token', { roomName, displayName, communityId, channelId })
  if (!isRecord(result) || typeof result.serverUrl !== 'string' || typeof result.token !== 'string') {
    throw new Error('Le backend a renvoyé un jeton vocal invalide.')
  }
  return { serverUrl: result.serverUrl, token: result.token }
}

export async function uploadFirebaseMessageAttachment(
  file: File,
  scope: { type: 'dm'; peerUid: string } | { type: 'server'; communityId: string; channelId: string },
): Promise<MessageAttachment> {
  if (!apiBaseUrl) {
    throw new Error('Le backend gratuit n’est pas configuré. Ajoute VITE_API_BASE_URL dans les variables du site.')
  }
  const form = new FormData()
  form.set('file', file)
  form.set('scope', scope.type)
  if (scope.type === 'dm') form.set('peerUid', scope.peerUid)
  else {
    form.set('communityId', scope.communityId)
    form.set('channelId', scope.channelId)
  }
  const token = await getFirebaseIdToken()
  const response = await fetch(`${apiBaseUrl}/api/backend/attachment`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = isRecord(result) && typeof result.error === 'string'
      ? result.error
      : `Le backend a répondu avec le code ${response.status}.`
    throw new Error(message)
  }
  if (!isRecord(result) || !isMessageAttachment(result.attachment)) {
    throw new Error('Le backend a renvoyé une pièce jointe invalide.')
  }
  return result.attachment
}

export async function downloadFirebaseMessageAttachment(id: string): Promise<Blob> {
  if (!apiBaseUrl) {
    throw new Error('Le backend gratuit n’est pas configuré. Ajoute VITE_API_BASE_URL dans les variables du site.')
  }
  if (!/^[\da-f-]{36}$/i.test(id)) throw new Error('Identifiant de pièce jointe invalide.')
  const token = await getFirebaseIdToken()
  const response = await fetch(`${apiBaseUrl}/api/backend/attachment?id=${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    const result: unknown = await response.json().catch(() => null)
    const message = isRecord(result) && typeof result.error === 'string'
      ? result.error
      : `Le backend a répondu avec le code ${response.status}.`
    throw new Error(message)
  }
  return response.blob()
}

export async function fetchDirectCallVoiceCredentials(callId: string): Promise<LiveKitVoiceCredentials> {
  const result = await requestFirebaseBackend('/api/backend/direct-call-voice-token', { callId })
  if (!isRecord(result) || typeof result.serverUrl !== 'string' || typeof result.token !== 'string') {
    throw new Error('Le backend a renvoyé un jeton d’appel invalide.')
  }
  return { serverUrl: result.serverUrl, token: result.token }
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

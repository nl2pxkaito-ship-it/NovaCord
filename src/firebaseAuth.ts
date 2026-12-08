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
  doc,
  getFirestore,
  runTransaction,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore'
import type { LocalAccount } from './localAuth'
import { parseFriendsDashboard, type FriendWidget } from '../shared/friendsDashboard'
import { isCommunityPermission, type CommunityPermission } from '../shared/communityPermissions'
import { isCommunityBlueprint, type CommunityBlueprint } from '../shared/communityBlueprint'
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
export type FirebasePresenceStatus = 'online' | 'idle' | 'dnd' | 'invisible'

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

export async function requestFirebaseBackend(path: string, input: unknown): Promise<unknown> {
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

export async function fetchFirebaseCommunityChannelStructure(communityId: string): Promise<Pick<Community, 'channels' | 'categories'>> {
  const result = await requestCommunityAction('channel-structure', { communityId })
  const candidate = { id: communityId, name: 'Validation', color: '#000000', roles: [], channels: result.channels, categories: result.categories }
  if (!isCommunity(candidate)) throw new Error('La liste des salons reçue est invalide.')
  return { channels: candidate.channels, categories: candidate.categories }
}

export type PublicCommunitySummary = {
  id: string
  name: string
  color: string
  description: string
  icon: string
  memberCount: number
}

export type PartnershipRecord = {
  id: string
  name: string
  description: string
  websiteUrl: string
  discordInviteUrl: string | null
  logoUrl: string
  bannerUrl: string
  presentationUrl: string
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export type FeaturedPartnership = PartnershipRecord & {
  startedAt: string
  expiresAt: string
}

export type PartnershipInput = Pick<PartnershipRecord,
  'id' | 'name' | 'description' | 'websiteUrl' | 'discordInviteUrl' | 'enabled'>

export type PartnershipAsset = 'logo' | 'banner' | 'presentation'

function isPartnershipRecord(value: unknown): value is PartnershipRecord {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.name === 'string'
    && typeof value.description === 'string'
    && typeof value.websiteUrl === 'string'
    && (typeof value.discordInviteUrl === 'string' || value.discordInviteUrl === null)
    && typeof value.logoUrl === 'string'
    && typeof value.bannerUrl === 'string'
    && typeof value.presentationUrl === 'string'
    && typeof value.enabled === 'boolean'
    && typeof value.createdAt === 'string'
    && typeof value.updatedAt === 'string'
}

function isFeaturedPartnership(value: unknown): value is FeaturedPartnership {
  return isRecord(value)
    && typeof value.startedAt === 'string'
    && typeof value.expiresAt === 'string'
    && Number.isFinite(Date.parse(value.expiresAt))
    && isPartnershipRecord(value)
}

export async function fetchFeaturedPartnership(): Promise<FeaturedPartnership | null> {
  const result = await requestFirebaseBackend('/api/backend/partnerships', { action: 'featured' })
  if (!isRecord(result) || !(result.partnership === null || isFeaturedPartnership(result.partnership))) {
    throw new Error('Le partenariat à la une reçu est invalide.')
  }
  return result.partnership
}

export async function fetchFirebasePartnerships(): Promise<PartnershipRecord[]> {
  const result = await requestFirebaseBackend('/api/backend/partnerships', { action: 'list' })
  if (!isRecord(result) || !Array.isArray(result.partnerships) || !result.partnerships.every(isPartnershipRecord)) {
    throw new Error('La liste des partenariats reçue est invalide.')
  }
  return result.partnerships
}

export async function saveFirebasePartnership(partnership: PartnershipInput): Promise<PartnershipRecord> {
  const result = await requestFirebaseBackend('/api/backend/partnerships', { action: 'save', partnership })
  if (!isRecord(result) || !isPartnershipRecord(result.partnership)) {
    throw new Error('Le partenariat enregistré reçu est invalide.')
  }
  return result.partnership
}

export async function deleteFirebasePartnership(id: string): Promise<void> {
  const result = await requestFirebaseBackend('/api/backend/partnerships', { action: 'delete', id })
  if (!isRecord(result) || result.deleted !== true) throw new Error('La suppression du partenariat n’a pas été confirmée.')
}

export async function uploadFirebasePartnershipAsset(
  partnershipId: string,
  asset: PartnershipAsset,
  file: File,
): Promise<string> {
  if (!apiBaseUrl) throw new Error('Le backend NovaCord n’est pas configuré.')
  if (!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Formats acceptés : PNG, JPG, WEBP ou GIF.')
  if (file.size < 1 || file.size > 8 * 1024 * 1024) throw new Error('Chaque image doit faire au maximum 8 Mo.')
  const form = new FormData()
  form.set('partnershipId', partnershipId)
  form.set('asset', asset)
  form.set('file', file)
  const token = await getFirebaseIdToken()
  const response = await fetch(`${apiBaseUrl}/api/backend/partnership-assets`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = isRecord(result) && typeof result.error === 'string'
      ? result.error
      : 'Impossible d’importer cette image de partenariat.'
    throw new Error(message)
  }
  if (!isRecord(result) || typeof result.url !== 'string' || !result.url.startsWith('https://')) {
    throw new Error('L’image importée n’a pas été confirmée.')
  }
  return result.url
}

function isPublicCommunitySummary(item: unknown): item is PublicCommunitySummary {
  return isRecord(item)
    && typeof item.id === 'string' && typeof item.name === 'string'
    && typeof item.color === 'string' && typeof item.description === 'string'
    && typeof item.icon === 'string' && typeof item.memberCount === 'number'
}

export async function fetchPublicCommunityDirectory(query: string, offset: number): Promise<{ communities: PublicCommunitySummary[]; hasMore: boolean }> {
  const result = await requestCommunityAction('public-directory', { query, offset })
  if (!Array.isArray(result.communities) || typeof result.hasMore !== 'boolean'
    || !result.communities.every(isPublicCommunitySummary)) {
    throw new Error('L’annuaire des serveurs reçu est invalide.')
  }
  return { communities: result.communities, hasMore: result.hasMore }
}

export async function updateCommunityDirectorySettings(communityId: string, published?: boolean): Promise<boolean> {
  const result = await requestCommunityAction('directory-settings', { communityId, ...(published === undefined ? {} : { published }) })
  if (typeof result.published !== 'boolean') throw new Error('La visibilité du serveur reçue est invalide.')
  return result.published
}

export async function joinPublicFirebaseCommunity(communityId: string, profile: { displayName: string; username: string }): Promise<Community> {
  return parseCommunityResult(await requestCommunityAction('join-public', { communityId, ...profile }))
}

export async function generateFirebaseCommunityBlueprint(prompt: string): Promise<CommunityBlueprint> {
  const result = await requestCommunityAction('generate-community-blueprint', { prompt })
  if (!isCommunityBlueprint(result.blueprint)) throw new Error('Le plan de serveur reçu est invalide.')
  return result.blueprint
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

export async function leaveFirebaseCommunity(communityId: string): Promise<void> {
  const result = await requestCommunityAction('leave-community', { communityId })
  if (result.left !== true) throw new Error('Le serveur n’a pas confirmé votre départ.')
}

export async function warnFirebaseCommunity(communityId: string, reason: string): Promise<void> {
  const result = await requestCommunityAction('warn-community', { communityId, reason })
  if (result.warned !== true) throw new Error('Le serveur n’a pas confirmé l’avertissement.')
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

export async function forceJoinFirebaseCommunity(
  communityId: string,
  profile: { displayName: string; username: string },
): Promise<Community> {
  return parseCommunityResult(await requestCommunityAction('staff-force-join-community', { communityId, ...profile }))
}

export type FirebaseStaffCommunityMember = {
  uid: string
  displayName: string
  username: string
  roleIds: string[]
  joinedAt: string
}

export async function fetchFirebaseStaffCommunityMembers(communityId: string): Promise<FirebaseStaffCommunityMember[]> {
  const result = await requestCommunityAction('staff-list-community-members', { communityId })
  return Array.isArray(result.members) ? result.members as FirebaseStaffCommunityMember[] : []
}

export async function assignFirebaseBadge(targetPublicId: string, badgeId: string): Promise<void> {
  const result = await requestFirebaseBackend('/api/backend/assign-badge', { targetPublicId, badgeId })
  if (!isRecord(result) || result.assigned !== true) {
    throw new Error('Le serveur n’a pas confirmé l’attribution du badge.')
  }
}

export async function removeFirebaseBadge(targetPublicId: string, badgeId: string): Promise<boolean> {
  const result = await requestFirebaseBackend('/api/backend/remove-badge', { targetPublicId, badgeId })
  if (!isRecord(result) || typeof result.removed !== 'boolean') {
    throw new Error('Le serveur n’a pas confirmé le retrait du badge.')
  }
  return result.removed
}

export async function grantFirebaseNitro(
  targetPublicId: string,
  plan: 'perqui' | 'deluxe' | 'kaitoune',
  durationMonths: number | null,
): Promise<void> {
  const result = await requestCommunityAction('grant-nitro', { targetPublicId, plan, durationMonths })
  if (result.granted !== true) throw new Error('Le serveur n’a pas confirmé l’attribution du Nitro.')
}

export async function revokeAllFirebaseNitro(): Promise<void> {
  const result = await requestCommunityAction('revoke-nitro-all', {})
  if (result.revoked !== true) throw new Error('Le serveur n’a pas confirmé la suppression des Nitro.')
}

export async function revokeFirebaseNitro(targetPublicId: string): Promise<void> {
  const result = await requestCommunityAction('revoke-nitro', { targetPublicId })
  if (result.revoked !== true) throw new Error('Le serveur n’a pas confirmé la suppression du Nitro.')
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

export async function sendFirebasePresenceHeartbeat(status: FirebasePresenceStatus): Promise<void> {
  const result = await requestCommunityAction('presence-heartbeat', { status })
  if (result.updated !== true) throw new Error('Le serveur n’a pas confirmé la mise à jour de la présence.')
}

export async function fetchFirebaseOnlineCommunityMembers(communityId: string): Promise<string[]> {
  const result = await requestCommunityAction('list-online-members', { communityId })
  if (
    !Array.isArray(result.onlineUids)
    || !result.onlineUids.every((uid) => typeof uid === 'string' && uid.length > 0 && uid.length <= 128)
  ) {
    throw new Error('La liste des membres connectés reçue est invalide.')
  }
  return [...new Set(result.onlineUids)]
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

export async function deleteFirebaseCommunityMessage(
  communityId: string,
  channelId: string,
  messageId: string,
): Promise<void> {
  const result = await requestCommunityAction('delete-message', {
    communityId,
    channelId,
    messageId,
  })
  if (result.deleted !== true) throw new Error('Le serveur n’a pas confirmé la suppression du message.')
}

export type SupportTicket = {
  id: string
  humanId: string
  creatorUid: string
  reporterUid?: string
  targetUid?: string
  reportReason?: string
  resolutionDetails?: string
  title: string
  description: string
  category: string
  status: 'open' | 'claimed' | 'waiting_user' | 'waiting_staff' | 'resolved' | 'closed'
  assignedUid: string | null
  createdAt: string
  updatedAt: string
  closedAt: string | null
  closedByUid: string | null
}

export type SupportTicketParticipant = {
  uid: string
  participantRole: 'creator' | 'support' | 'responsible' | 'admin' | 'member' | 'report-target'
  addedByUid: string
  createdAt: string
}

export type SupportTicketMessage = {
  id: string
  senderUid: string
  body: string
  isInternal: boolean
  attachmentsJson: string
  createdAt: string
}

export type SupportNotification = {
  id: string
  ticketId: string | null
  type: string
  title: string
  body: string
  readAt: string | null
  createdAt: string
}

export async function saveFirebaseChannelPermission(
  communityId: string,
  channelId: string,
  targetType: 'role' | 'member',
  targetId: string,
  permission: string,
  state: 'allow' | 'deny' | 'inherit',
): Promise<boolean> {
  const result = await requestCommunityAction('save-channel-permissions', {
    communityId,
    channelId,
    targetType,
    targetId,
    permission,
    state,
  })
  return result.effective === true
}

export async function createFirebaseSupportTicket(
  communityId: string,
  title: string,
  description: string,
  category: string,
): Promise<SupportTicket> {
  const result = await requestCommunityAction('create-ticket', { communityId, title, description, category })
  return result.ticket as SupportTicket
}

export async function listFirebaseSupportTickets(
  communityId: string,
  filters: { status?: string; category?: string; assignedUid?: string } = {},
): Promise<{ tickets: SupportTicket[]; staff: boolean }> {
  const result = await requestCommunityAction('list-tickets', { communityId, ...filters })
  return { tickets: result.tickets as SupportTicket[], staff: result.staff === true }
}

export async function getFirebaseSupportTicket(
  communityId: string,
  ticketId: string,
): Promise<{ ticket: SupportTicket; participants: SupportTicketParticipant[] }> {
  const result = await requestCommunityAction('get-ticket', { communityId, ticketId })
  return { ticket: result.ticket as SupportTicket, participants: result.participants as SupportTicketParticipant[] }
}

export async function listFirebaseSupportTicketMessages(
  communityId: string,
  ticketId: string,
): Promise<SupportTicketMessage[]> {
  const result = await requestCommunityAction('list-ticket-messages', { communityId, ticketId })
  return (result.messages as Record<string, unknown>[]).map((message) => ({
    id: String(message.id),
    senderUid: String(message.senderUid),
    body: String(message.body),
    isInternal: Number(message.isInternal) === 1,
    attachmentsJson: typeof message.attachmentsJson === 'string' ? message.attachmentsJson : '[]',
    createdAt: String(message.createdAt),
  }))
}

export async function sendFirebaseSupportTicketMessage(
  communityId: string,
  ticketId: string,
  body: string,
  internal = false,
  attachmentIds: string[] = [],
): Promise<SupportTicketMessage> {
  const result = await requestCommunityAction('send-ticket-message', {
    communityId,
    ticketId,
    body,
    internal,
    attachmentIds,
  })
  return result.message as SupportTicketMessage
}

export async function ticketFirebaseSupportAction(
  communityId: string,
  ticketId: string,
  action: 'claim-ticket' | 'assign-ticket' | 'set-ticket-status' | 'close-ticket' | 'reopen-ticket'
    | 'remove-reported-profile-assets' | 'add-ticket-participant' | 'remove-ticket-participant' | 'delete-ticket',
  extra: Record<string, unknown> = {},
): Promise<unknown> {
  return requestCommunityAction(action, { communityId, ticketId, ...extra })
}

export async function fetchFirebaseSupportTicketDashboard(communityId: string): Promise<Record<string, unknown>> {
  const result = await requestCommunityAction('ticket-dashboard', { communityId })
  return result.dashboard as Record<string, unknown>
}

export async function fetchFirebaseSupportNotifications(communityId: string): Promise<SupportNotification[]> {
  const result = await requestCommunityAction('list-notifications', { communityId })
  return result.notifications as SupportNotification[]
}

export async function markFirebaseSupportNotificationRead(communityId: string, notificationId: string): Promise<void> {
  await requestCommunityAction('mark-notification-read', { communityId, notificationId })
}

export async function sendOwnerAnnouncement(kind: 'announcement' | 'update', title: string, message: string): Promise<number> {
  const result = await requestCommunityAction('owner-announcement', { kind, title, message })
  if (typeof result.sent !== 'boolean' || result.sent !== true || typeof result.recipients !== 'number') {
    throw new Error('Le bot n’a pas confirmé l’envoi de l’annonce.')
  }
  return result.recipients
}

export async function fetchFirebaseServerSettings(communityId: string): Promise<Record<string, unknown>> {
  const result = await requestCommunityAction('get-server-settings', { communityId })
  if (!isRecord(result.settings)) throw new Error('Les paramètres du serveur reçus sont invalides.')
  return result.settings
}

export async function saveFirebaseServerSettings(
  communityId: string,
  settings: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const result = await requestCommunityAction('save-server-settings', { communityId, settings })
  if (!isRecord(result.settings)) throw new Error('Les paramètres sauvegardés sont invalides.')
  return result.settings
}

export type NativeBot = {
  id: string
  name: string
  description: string
  avatarUrl: string
  accentColor: string
  enabled: boolean
  configuration: Record<string, unknown>
  codeLanguage: 'javascript' | 'python'
  codeSource: string
  codeStatus: 'draft' | 'ok' | 'error'
  lastExecutionAt: string | null
  lastExecutionResult: string
  createdAt: string
  updatedAt: string
}

export type NativeBotModule = {
  id: 'welcome' | 'farewell' | 'tickets' | 'suggestions' | 'moderation' | 'logs' | 'automations' | 'commands'
  enabled: boolean
  configuration: Record<string, unknown>
  updatedAt: string
}

export type NativeBotCommand = {
  id: string
  name: string
  description: string
  trigger: string
  response: string
  permissions: string[]
  conditions: Record<string, unknown>
  actions: unknown[]
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export type NativeBotAutomation = {
  id: string
  name: string
  triggerType: 'member_join' | 'member_leave' | 'message' | 'reaction' | 'schedule'
  triggerValue: string
  conditions: Record<string, unknown>
  actions: unknown[]
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export type NativeBotHistory = {
  id: string
  actorUid: string
  action: string
  changes: Record<string, unknown>
  createdAt: string
}

export type NativeBotPackageFile = {
  path: string
  contentType: string
  size: number
  sourceCode: boolean
}

export type NativeBotPackage = {
  fileName: string
  fileSize: number
  sha256: string
  fileCount: number
  entrypoint: string
  files: NativeBotPackageFile[]
}

export type UserOwnedBot = {
  id: string
  platform: 'discord' | 'novacord'
  communityId: string
  name: string
  description: string
  avatarUrl: string
  prefix: string
  applicationId: string
  guildId: string
  language: 'javascript' | 'python'
  templateId: string
  hostingProvider: 'manual' | 'pterodactyl' | 'docker' | 'vps' | 'novacord' | 'railway' | 'render' | 'fly' | 'local' | 'other'
  providerConfig: Record<string, unknown>
  codeSource: string
  projectVersion: number
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export type UserOwnedBotSecret = {
  key: string
  updatedAt: string
  importedAt: string
}

export type NativeBotHostingStatus =
  | 'unknown'
  | 'stopped'
  | 'starting'
  | 'running'
  | 'paused'
  | 'restarting'
  | 'redeploying'
  | 'stopping'
  | 'error'

export type NativeBotHosting = {
  processId: string | null
  deploymentId: string | null
  status: NativeBotHostingStatus
  health: 'unknown' | 'healthy' | 'degraded' | 'unhealthy'
  startedAt: string | null
  stoppedAt: string | null
  uptimeSeconds: number
  restartCount: number
  maxRestarts: number
  lastError: string
  cpuLimitPct: number
  memoryLimitMb: number
  diskLimitMb: number
  networkRestricted: boolean
  cpuUsagePct: number
  memoryUsageMb: number
  diskUsageMb: number
  commandsExecuted: number
  eventsProcessed: number
  messagesSent: number
  measuredAt: string | null
  updatedAt: string
  botCount: number
  bot: NativeBot
  consoleLines?: string[]
}

export type NativeBotHostLog = {
  id: string
  level: 'info' | 'warning' | 'error' | 'success'
  category: string
  message: string
  details: Record<string, unknown>
  createdAt: string
}

export type NativeBotHostQuota = {
  botCountLimit: number
  cpuLimitPct: number
  memoryLimitMb: number
  diskLimitMb: number
  tasksPerHour: number
  commandsPerHour: number
  eventsPerHour: number
  actionsPerHour: number
  maxLogLines: number
  maxLogSizeKb: number
  botCount: number
}

export type NativeBotDashboard = {
  bot: NativeBot | null
  package: NativeBotPackage | null
  modules: NativeBotModule[]
  commands: NativeBotCommand[]
  automations: NativeBotAutomation[]
  history: NativeBotHistory[]
}

export async function listFirebaseUserBots(): Promise<UserOwnedBot[]> {
  const result = await requestCommunityAction('list-user-bots')
  return Array.isArray(result.bots) ? result.bots as UserOwnedBot[] : []
}

export async function createFirebaseUserBot(input: {
  platform?: 'discord' | 'novacord'
  communityId?: string
  hostingProvider?: UserOwnedBot['hostingProvider']
  name: string
  description: string
  avatarUrl: string
  prefix: string
  applicationId: string
  guildId: string
  language: 'javascript' | 'python'
  templateId: string
}): Promise<{ bot: UserOwnedBot; projectFiles: Array<{ path: string; content: string; contentType: string }> }> {
  const result = await requestCommunityAction('create-user-bot', input)
  if (!isRecord(result.bot) || !Array.isArray(result.projectFiles)) {
    throw new Error('Le bot personnel n’a pas été créé.')
  }
  return {
    bot: result.bot as unknown as UserOwnedBot,
    projectFiles: result.projectFiles as Array<{ path: string; content: string; contentType: string }>,
  }
}

export async function getFirebaseUserBot(botId: string): Promise<{
  bot: UserOwnedBot
  files: Array<{ path: string; isDirectory: boolean; contentType: string; size: number; updatedAt: string }>
}> {
  const result = await requestCommunityAction('get-user-bot', { botId })
  if (!isRecord(result.bot) || !Array.isArray(result.files)) throw new Error('Le bot personnel est introuvable.')
  return {
    bot: result.bot as unknown as UserOwnedBot,
    files: result.files as Array<{ path: string; isDirectory: boolean; contentType: string; size: number; updatedAt: string }>,
  }
}

export async function saveFirebaseUserBot(bot: UserOwnedBot): Promise<number> {
  const result = await requestCommunityAction('save-user-bot', {
    botId: bot.id,
    name: bot.name,
    description: bot.description,
    avatarUrl: bot.avatarUrl,
    prefix: bot.prefix,
    applicationId: bot.applicationId,
    guildId: bot.guildId,
    language: bot.language,
    templateId: bot.templateId,
    hostingProvider: bot.hostingProvider,
    providerConfig: bot.providerConfig,
    codeSource: bot.codeSource,
    enabled: bot.enabled,
  })
  if (result.saved !== true) throw new Error('Le bot personnel n’a pas été enregistré.')
  return typeof result.projectVersion === 'number' ? result.projectVersion : bot.projectVersion
}

export async function deleteFirebaseUserBot(botId: string): Promise<void> {
  const result = await requestCommunityAction('delete-user-bot', { botId })
  if (result.deleted !== true) throw new Error('Le bot personnel n’a pas été supprimé.')
}

export async function diagnoseFirebaseUserBot(botId: string): Promise<{
  ok: boolean
  issues: Array<{ severity: 'error' | 'warning'; code: string; message: string; solution: string }>
}> {
  const result = await requestCommunityAction('diagnose-user-bot', { botId })
  return {
    ok: result.ok === true,
    issues: Array.isArray(result.issues) ? result.issues as Array<{ severity: 'error' | 'warning'; code: string; message: string; solution: string }> : [],
  }
}

export async function fetchFirebaseUserBotOAuthUrl(botId: string, targetGuildId?: string): Promise<string> {
  const result = await requestCommunityAction('oauth-user-bot', {
    botId,
    ...(targetGuildId ? { targetGuildId } : {}),
  })
  if (typeof result.url !== 'string') throw new Error('Le lien Discord n’a pas pu être généré.')
  return result.url
}

export async function verifyFirebaseUserBotToken(botId: string, token: string): Promise<{
  applicationId: string
  username: string
  avatarUrl: string
}> {
  const result = await requestCommunityAction('verify-user-bot-token', { botId, token })
  if (result.verified !== true || typeof result.applicationId !== 'string') {
    throw new Error('Discord n’a pas confirmé le token du bot.')
  }
  return {
    applicationId: result.applicationId,
    username: typeof result.username === 'string' ? result.username : '',
    avatarUrl: typeof result.avatarUrl === 'string' ? result.avatarUrl : '',
  }
}

export async function listFirebaseUserBotSecrets(botId: string): Promise<UserOwnedBotSecret[]> {
  const result = await requestCommunityAction('list-user-bot-secrets', { botId })
  return Array.isArray(result.secrets) ? result.secrets as UserOwnedBotSecret[] : []
}

export async function setFirebaseUserBotSecret(botId: string, key: string, value: string): Promise<void> {
  const result = await requestCommunityAction('set-user-bot-secret', { botId, key, value })
  if (result.saved !== true) throw new Error('La variable secrète n’a pas été enregistrée.')
}

export async function deleteFirebaseUserBotSecret(botId: string, key: string): Promise<void> {
  const result = await requestCommunityAction('delete-user-bot-secret', { botId, key })
  if (result.deleted !== true) throw new Error('La variable secrète n’a pas été supprimée.')
}

export async function provisionFirebaseUserBotRuntimeToken(botId: string, rotate = false): Promise<string> {
  const result = await requestCommunityAction('provision-user-bot-runtime-token', { botId, rotate })
  if (typeof result.token !== 'string' || result.token.length < 32) {
    throw new Error('NovaCord n’a pas confirmé le jeton d’accès. Réessaie.')
  }
  return result.token
}

export async function recordFirebaseUserBotDeployment(botId: string, provider: string, status: string, details: Record<string, unknown>): Promise<void> {
  const result = await requestCommunityAction('record-user-bot-deployment', { botId, provider, status, details })
  if (typeof result.deploymentId !== 'string') throw new Error('Le déploiement n’a pas été enregistré.')
}

export type UserOwnedBotHostingSnapshot = {
  status: 'stopped' | 'starting' | 'running' | 'paused' | 'restarting' | 'stopping' | 'error' | 'unknown'
  health: 'unknown' | 'healthy' | 'degraded' | 'unhealthy'
  processId?: string
  deploymentId?: string
  uptimeSeconds?: number
  cpuUsagePct?: number
  memoryUsageMb?: number
  diskUsageMb?: number
  lastError?: string
  consoleLines?: string[]
}

export async function hostFirebaseUserBotAction(
  botId: string,
  hostAction: 'start' | 'stop' | 'restart' | 'status',
): Promise<UserOwnedBotHostingSnapshot> {
  const result = await requestCommunityAction('host-user-bot', { botId, hostAction })
  if (!isRecord(result.hosting) || typeof result.hosting.status !== 'string') {
    throw new Error('L’hébergeur n’a pas confirmé le statut du bot.')
  }
  const statuses = new Set<UserOwnedBotHostingSnapshot['status']>([
    'stopped', 'starting', 'running', 'paused', 'restarting', 'stopping', 'error', 'unknown',
  ])
  if (!statuses.has(result.hosting.status as UserOwnedBotHostingSnapshot['status'])) {
    throw new Error('L’hébergeur a retourné un statut invalide.')
  }
  return result.hosting as UserOwnedBotHostingSnapshot
}

export async function fetchFirebaseNativeBot(communityId: string): Promise<NativeBotDashboard> {
  const result = await requestCommunityAction('get-native-bot', { communityId })
  return {
    bot: isRecord(result.bot) ? result.bot as unknown as NativeBot : null,
    package: isRecord(result.package) ? result.package as NativeBotPackage : null,
    modules: Array.isArray(result.modules) ? result.modules as NativeBotModule[] : [],
    commands: Array.isArray(result.commands) ? result.commands as NativeBotCommand[] : [],
    automations: Array.isArray(result.automations) ? result.automations as NativeBotAutomation[] : [],
    history: Array.isArray(result.history) ? result.history as NativeBotHistory[] : [],
  }
}

export async function saveFirebaseNativeBot(
  communityId: string,
  bot: { name: string; description: string; avatarUrl: string; accentColor: string; enabled: boolean; configuration: Record<string, unknown> },
): Promise<NativeBot> {
  const result = await requestCommunityAction('save-native-bot', { communityId, ...bot })
  if (!isRecord(result.bot)) throw new Error('Le bot NovaCord n’a pas été enregistré.')
  return result.bot as unknown as NativeBot
}

export async function deleteFirebaseNativeBot(communityId: string): Promise<void> {
  const result = await requestCommunityAction('delete-native-bot', { communityId })
  if (result.deleted !== true) throw new Error('Le bot NovaCord n’a pas été supprimé.')
}

export async function saveFirebaseNativeBotModule(
  communityId: string,
  moduleId: NativeBotModule['id'],
  enabled: boolean,
  configuration: Record<string, unknown>,
): Promise<void> {
  const result = await requestCommunityAction('save-native-bot-module', { communityId, moduleId, enabled, configuration })
  if (result.updated !== true) throw new Error('Le module du bot n’a pas été enregistré.')
}

export async function saveFirebaseNativeBotCommand(
  communityId: string,
  command: {
    commandId?: string
    name: string
    description: string
    trigger: string
    response: string
    permissions: string[]
    conditions: Record<string, unknown>
    actions: unknown[]
    enabled: boolean
  },
): Promise<{ id: string; name: string; trigger: string; response: string; enabled: boolean }> {
  const result = await requestCommunityAction('save-native-bot-command', { communityId, ...command })
  if (!isRecord(result.command)) throw new Error('La commande du bot n’a pas été enregistrée.')
  return result.command as unknown as { id: string; name: string; trigger: string; response: string; enabled: boolean }
}

export async function deleteFirebaseNativeBotCommand(communityId: string, commandId: string): Promise<void> {
  const result = await requestCommunityAction('delete-native-bot-command', { communityId, commandId })
  if (result.deleted !== true) throw new Error('La commande du bot n’a pas été supprimée.')
}

export async function saveFirebaseNativeBotAutomation(
  communityId: string,
  automation: {
    automationId?: string
    name: string
    triggerType: NativeBotAutomation['triggerType']
    triggerValue: string
    conditions: Record<string, unknown>
    actions: unknown[]
    enabled: boolean
  },
): Promise<Record<string, unknown>> {
  const result = await requestCommunityAction('save-native-bot-automation', { communityId, ...automation })
  if (!isRecord(result.automation)) throw new Error('L’automatisation n’a pas été enregistrée.')
  return result.automation
}

export async function deleteFirebaseNativeBotAutomation(communityId: string, automationId: string): Promise<void> {
  const result = await requestCommunityAction('delete-native-bot-automation', { communityId, automationId })
  if (result.deleted !== true) throw new Error('L’automatisation n’a pas été supprimée.')
}

export async function saveFirebaseNativeBotCode(
  communityId: string,
  language: 'javascript' | 'python',
  source: string,
): Promise<{ codeLanguage: 'javascript' | 'python'; codeStatus: 'draft'; updated: boolean }> {
  const result = await requestCommunityAction('save-native-bot-code', { communityId, language, source })
  if (result.updated !== true) throw new Error('Le code du bot n’a pas été enregistré.')
  return result as unknown as { codeLanguage: 'javascript' | 'python'; codeStatus: 'draft'; updated: boolean }
}

export async function testFirebaseNativeBotCode(
  communityId: string,
): Promise<{ status: 'ok' | 'error'; result: unknown; output: string }> {
  const result = await requestCommunityAction('test-native-bot-code', { communityId })
  if (result.status !== 'ok' && result.status !== 'error') throw new Error('Le runner n’a pas retourné un état valide.')
  return result as unknown as { status: 'ok' | 'error'; result: unknown; output: string }
}

export async function executeFirebaseNativeBotCode(
  communityId: string,
  event: Record<string, unknown>,
): Promise<{ status: 'ok' | 'error'; result: unknown; output: string }> {
  const result = await requestCommunityAction('execute-native-bot-code', { communityId, event })
  if (result.status !== 'ok' && result.status !== 'error') throw new Error('Le runner n’a pas retourné un état valide.')
  return result as unknown as { status: 'ok' | 'error'; result: unknown; output: string }
}

export async function fetchFirebaseNativeBotHosting(communityId: string): Promise<{
  hosting: NativeBotHosting | null
  logs: NativeBotHostLog[]
  quota: NativeBotHostQuota | null
}> {
  const result = await requestCommunityAction('get-native-bot-hosting', { communityId })
  return {
    hosting: isRecord(result.hosting) ? result.hosting as unknown as NativeBotHosting : null,
    logs: Array.isArray(result.logs) ? result.logs as NativeBotHostLog[] : [],
    quota: isRecord(result.quota) ? result.quota as NativeBotHostQuota : null,
  }
}

export async function hostFirebaseNativeBotAction(
  communityId: string,
  hostAction: 'start' | 'stop' | 'restart' | 'redeploy' | 'pause' | 'resume',
): Promise<void> {
  const result = await requestCommunityAction('native-bot-host-action', { communityId, hostAction })
  if (result.queued !== true) throw new Error('La commande d’hébergement n’a pas été mise en file d’attente.')
}

export async function updateFirebaseNativeBotHostingResources(
  communityId: string,
  resources: { cpuLimitPct: number; memoryLimitMb: number; diskLimitMb: number; networkRestricted: boolean },
): Promise<void> {
  const result = await requestCommunityAction('update-native-bot-hosting-resources', { communityId, ...resources })
  if (result.updated !== true) throw new Error('Les limites d’hébergement n’ont pas été enregistrées.')
}

export async function clearFirebaseNativeBotHostLogs(communityId: string): Promise<void> {
  const result = await requestCommunityAction('clear-native-bot-host-logs', { communityId })
  if (result.cleared !== true) throw new Error('Les journaux d’hébergement n’ont pas pu être effacés.')
}

export async function updateFirebaseNativeBotHostingQuota(
  communityId: string,
  quota: {
    botCountLimit: number
    cpuLimitPct: number
    memoryLimitMb: number
    diskLimitMb: number
    tasksPerHour: number
    commandsPerHour: number
    eventsPerHour: number
    actionsPerHour: number
    maxLogLines: number
    maxLogSizeKb: number
  },
): Promise<void> {
  const result = await requestCommunityAction('update-native-bot-hosting-quota', { communityId, ...quota })
  if (result.updated !== true) throw new Error('Les quotas d’hébergement n’ont pas été enregistrés.')
}

export async function fetchFirebaseNativeBotHostFiles(communityId: string): Promise<{
  path: string
  isDirectory: boolean
  contentType: string
  size: number
  source: 'package' | 'host'
  updatedAt: string | null
}[]> {
  const result = await requestCommunityAction('list-native-bot-host-files', { communityId })
  return Array.isArray(result.files) ? result.files as Array<{
    path: string
    isDirectory: boolean
    contentType: string
    size: number
    source: 'package' | 'host'
    updatedAt: string | null
  }> : []
}

export async function fetchFirebaseNativeBotHostFile(communityId: string, path: string): Promise<string> {
  const result = await requestCommunityAction('get-native-bot-host-file', { communityId, path })
  return typeof result.content === 'string' ? result.content : ''
}

export async function writeFirebaseNativeBotHostFile(communityId: string, path: string, content: string): Promise<void> {
  const result = await requestCommunityAction('write-native-bot-host-file', { communityId, path, content })
  if (result.written !== true) throw new Error('Le fichier n’a pas été enregistré.')
}

export async function deleteFirebaseNativeBotHostFile(communityId: string, path: string): Promise<void> {
  const result = await requestCommunityAction('delete-native-bot-host-file', { communityId, path })
  if (result.deleted !== true) throw new Error('Le fichier n’a pas été supprimé.')
}

export async function fetchFirebaseNativeBotHostVariables(communityId: string): Promise<{ key: string; secret: boolean; updatedAt: string }[]> {
  const result = await requestCommunityAction('list-native-bot-host-variables', { communityId })
  return Array.isArray(result.variables) ? result.variables as { key: string; secret: boolean; updatedAt: string }[] : []
}

export async function setFirebaseNativeBotHostVariable(communityId: string, key: string, value: string, secret: boolean): Promise<void> {
  const result = await requestCommunityAction('set-native-bot-host-variable', { communityId, key, value, secret })
  if (result.saved !== true) throw new Error('La variable n’a pas été enregistrée.')
}

export async function deleteFirebaseNativeBotHostVariable(communityId: string, key: string): Promise<void> {
  const result = await requestCommunityAction('delete-native-bot-host-variable', { communityId, key })
  if (result.deleted !== true) throw new Error('La variable n’a pas été supprimée.')
}

export async function fetchFirebaseNativeBotHostSchedules(communityId: string): Promise<Record<string, unknown>[]> {
  const result = await requestCommunityAction('list-native-bot-host-schedules', { communityId })
  return Array.isArray(result.schedules) ? result.schedules as Record<string, unknown>[] : []
}

export async function saveFirebaseNativeBotHostSchedule(
  communityId: string,
  schedule: { scheduleId?: string; name: string; cronExpression: string; payload: Record<string, unknown>; enabled: boolean },
): Promise<void> {
  const result = await requestCommunityAction('save-native-bot-host-schedule', { communityId, ...schedule })
  if (result.saved !== true) throw new Error('La planification n’a pas été enregistrée.')
}

export async function deleteFirebaseNativeBotHostSchedule(communityId: string, scheduleId: string): Promise<void> {
  const result = await requestCommunityAction('delete-native-bot-host-schedule', { communityId, scheduleId })
  if (result.deleted !== true) throw new Error('La planification n’a pas été supprimée.')
}

export async function createFirebaseNativeBotHostBackup(communityId: string): Promise<Record<string, unknown>> {
  const result = await requestCommunityAction('create-native-bot-host-backup', { communityId })
  if (!isRecord(result.backup)) throw new Error('La sauvegarde n’a pas été créée.')
  return result.backup
}

export async function fetchFirebaseNativeBotHostBackups(communityId: string): Promise<Record<string, unknown>[]> {
  const result = await requestCommunityAction('list-native-bot-host-backups', { communityId })
  return Array.isArray(result.backups) ? result.backups as Record<string, unknown>[] : []
}

export async function importFirebaseNativeBotPackage(
  communityId: string,
  file: File,
  manifest: Record<string, unknown>,
  language: 'javascript' | 'python',
  source: string,
  entrypoint: string,
): Promise<NativeBotPackage> {
  if (!apiBaseUrl) throw new Error('Le backend NovaCord n’est pas configuré.')
  const token = await getFirebaseIdToken()
  const form = new FormData()
  form.set('communityId', communityId)
  form.set('package', file)
  form.set('manifest', JSON.stringify(manifest))
  form.set('language', language)
  form.set('source', source)
  form.set('entrypoint', entrypoint)
  const response = await fetch(`${apiBaseUrl}/api/backend/native-bot-package`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  const result = await response.json().catch(() => null) as unknown
  if (!response.ok) {
    const message = isRecord(result) && typeof result.error === 'string'
      ? result.error
      : 'Impossible d’importer le package du bot.'
    throw new Error(message)
  }
  if (!isRecord(result) || !isRecord(result.package)) throw new Error('Le package du bot n’a pas été confirmé.')
  return result.package as unknown as NativeBotPackage
}

export type CommunitySuggestion = {
  id: string
  authorUid: string
  title: string
  description: string
  status: 'pending' | 'accepted' | 'rejected' | 'progress' | 'completed'
  positiveVotes: number
  negativeVotes: number
  createdAt: string
  updatedAt: string
}

export async function fetchFirebaseCommunitySuggestions(communityId: string): Promise<CommunitySuggestion[]> {
  const result = await requestCommunityAction('list-suggestions', { communityId })
  return Array.isArray(result.suggestions) ? result.suggestions as CommunitySuggestion[] : []
}

export async function createFirebaseCommunitySuggestion(
  communityId: string,
  title: string,
  description: string,
): Promise<CommunitySuggestion> {
  const result = await requestCommunityAction('create-suggestion', { communityId, title, description })
  return result.suggestion as CommunitySuggestion
}

export async function voteFirebaseCommunitySuggestion(
  communityId: string,
  suggestionId: string,
  vote: 1 | -1,
): Promise<{ positiveVotes: number; negativeVotes: number }> {
  const result = await requestCommunityAction('vote-suggestion', { communityId, suggestionId, vote })
  return {
    positiveVotes: Number(result.positiveVotes) || 0,
    negativeVotes: Number(result.negativeVotes) || 0,
  }
}

export async function updateFirebaseCommunitySuggestionStatus(
  communityId: string,
  suggestionId: string,
  status: 'pending' | 'accepted' | 'rejected' | 'progress' | 'completed',
): Promise<void> {
  await requestCommunityAction('update-suggestion-status', { communityId, suggestionId, status })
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

export type FirebaseCustomInvite = {
  slug: string
  active: boolean
  uses: number
  uniqueUses: number
  createdAt: string
  updatedAt: string
}

export type FirebaseCustomInvitePreview = {
  slug: string
  communityId: string
  communityName: string
  communityIcon: string
  communityColor: string
  uses: number
  uniqueUses: number
  active: boolean
}

export type FirebaseCustomInviteServerStatus = {
  id: string
  name: string
  icon: string
  color: string
  ownerUid: string
  allowed: boolean
  updatedAt: string | null
}

export async function fetchFirebaseCustomInvite(communityId: string): Promise<{ allowed: boolean; invite: FirebaseCustomInvite | null }> {
  const result = await requestCommunityAction('get-custom-invite', { communityId })
  if (!isRecord(result) || typeof result.allowed !== 'boolean') throw new Error('La configuration du lien personnalisé est invalide.')
  if (result.invite !== null && !isRecord(result.invite)) throw new Error('Le lien personnalisé reçu est invalide.')
  const invite = result.invite
  return {
    allowed: result.allowed,
    invite: isRecord(invite)
      && typeof invite.slug === 'string'
      && typeof invite.active === 'boolean'
      && typeof invite.uses === 'number'
      && typeof invite.uniqueUses === 'number'
      && typeof invite.createdAt === 'string'
      && typeof invite.updatedAt === 'string'
      ? invite as unknown as FirebaseCustomInvite
      : null,
  }
}

export async function saveFirebaseCustomInvite(communityId: string, slug: string): Promise<FirebaseCustomInvite | null> {
  const result = await requestCommunityAction('save-custom-invite', { communityId, slug })
  if (!isRecord(result) || typeof result.slug !== 'string' || typeof result.active !== 'boolean') {
    throw new Error('Le lien personnalisé n’a pas été enregistré.')
  }
  return null
}

export async function setFirebaseCustomInviteActive(communityId: string, active: boolean): Promise<boolean> {
  const result = await requestCommunityAction('set-custom-invite-active', { communityId, active })
  return isRecord(result) && typeof result.active === 'boolean' ? result.active : active
}

export async function deleteFirebaseCustomInvite(communityId: string): Promise<void> {
  const result = await requestCommunityAction('delete-custom-invite', { communityId })
  if (!isRecord(result) || result.deleted !== true) throw new Error('Le lien personnalisé n’a pas été supprimé.')
}

export type ExternalConnectionProvider = 'spotify' | 'github' | 'youtube' | 'twitch'

export type ExternalProfileConnection = {
  provider: ExternalConnectionProvider
  providerUserId: string
  activityError?: string | null
  username: string | null
  displayName: string | null
  avatarUrl: string | null
  connectedAt: string
  updatedAt: string
  activity: {
    provider: 'spotify'
    title: string
    artist: string
    album: string
    coverUrl: string | null
    url: string | null
  } | null
}

export async function listFirebaseExternalConnections(): Promise<ExternalProfileConnection[]> {
  const result = await requestCommunityAction('list-external-connections', {})
  if (!isRecord(result) || !Array.isArray(result.connections)) {
    throw new Error('Les connexions externes n’ont pas pu être chargées.')
  }
  return result.connections.filter((connection): connection is ExternalProfileConnection =>
    isRecord(connection)
    && ['spotify', 'github', 'youtube', 'twitch'].includes(String(connection.provider))
    && typeof connection.providerUserId === 'string'
  ).map((connection) => ({
    ...connection,
    activityError: typeof connection.activityError === 'string' ? connection.activityError : null,
    activity: isRecord(connection.activity)
      && connection.activity.provider === 'spotify'
      && typeof connection.activity.title === 'string'
      && typeof connection.activity.artist === 'string'
      ? connection.activity as ExternalProfileConnection['activity']
      : null,
  })) as ExternalProfileConnection[]
}

export async function startFirebaseExternalOAuth(provider: ExternalConnectionProvider): Promise<string> {
  const result = await requestCommunityAction('start-external-oauth', { provider })
  if (!isRecord(result) || typeof result.authorizeUrl !== 'string') {
    throw new Error(`OAuth ${provider} n’a pas pu démarrer.`)
  }
  return result.authorizeUrl
}

export async function disconnectFirebaseExternalConnection(provider: ExternalConnectionProvider): Promise<void> {
  const result = await requestCommunityAction('disconnect-external-profile', { provider })
  if (!isRecord(result) || result.disconnected !== true) {
    throw new Error(`Impossible de déconnecter ${provider}.`)
  }
}

export async function fetchFirebasePublicExternalActivity(providerUserUid: string): Promise<ExternalProfileConnection['activity']> {
  const result = await requestCommunityAction('public-external-activity', { providerUserUid })
  if (!isRecord(result)) return null
  if (!isRecord(result.activity)) return null
  const activity = result.activity
  if (activity.provider === 'spotify'
    && typeof activity.title === 'string'
    && typeof activity.artist === 'string'
    && typeof activity.album === 'string') {
    return activity as ExternalProfileConnection['activity']
  }
  return null
}

export async function previewFirebaseCustomInvite(slug: string): Promise<FirebaseCustomInvitePreview> {
  const result = await requestCommunityAction('preview-custom-invite', { slug })
  if (!isRecord(result) || !isRecord(result.invite)) throw new Error('Cette invitation personnalisée n’est plus disponible.')
  const invite = result.invite
  if (typeof invite.slug !== 'string'
    || typeof invite.communityId !== 'string'
    || typeof invite.communityName !== 'string'
    || typeof invite.active !== 'boolean') {
    throw new Error('L’invitation personnalisée est invalide.')
  }
  return invite as unknown as FirebaseCustomInvitePreview
}

export async function joinFirebaseCustomInvite(slug: string, profile: { displayName: string; username: string }): Promise<Community> {
  const result = await requestCommunityAction('join-custom-invite', { slug, ...profile })
  if (!isCommunity(result.community)) throw new Error('Le serveur rejoint avec ce lien est invalide.')
  return result.community
}

export async function fetchFirebaseOwnerCustomInviteServers(): Promise<FirebaseCustomInviteServerStatus[]> {
  const result = await requestCommunityAction('owner-list-custom-invite-access', {})
  if (!isRecord(result) || !Array.isArray(result.servers)) throw new Error('La liste des autorisations est invalide.')
  return result.servers.filter((server): server is FirebaseCustomInviteServerStatus =>
    isRecord(server)
    && typeof server.id === 'string'
    && typeof server.name === 'string'
    && typeof server.allowed === 'boolean'
  ) as FirebaseCustomInviteServerStatus[]
}

export async function setFirebaseOwnerCustomInviteAccess(communityId: string, allowed: boolean): Promise<boolean> {
  const result = await requestCommunityAction('owner-set-custom-invite-access', { communityId, allowed })
  return isRecord(result) && result.allowed === allowed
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
}): Promise<{ level: AccountStatusLevel; permanentlySuspended: boolean; notificationSent: boolean | null }> {
  const result = await requestFirebaseBackend('/api/backend/moderate-account', input)
  if (
    !isRecord(result)
    || !isAccountStatusLevel(result.level)
    || typeof result.permanentlySuspended !== 'boolean'
    || !(result.notificationSent === null || typeof result.notificationSent === 'boolean')
  ) {
    throw new Error('La réponse de modération est invalide.')
  }
  return {
    level: result.level,
    permanentlySuspended: result.permanentlySuspended,
    notificationSent: result.notificationSent,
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

export async function uploadFirebaseProfileAvatar(file: File): Promise<string> {
  if (!apiBaseUrl) throw new Error('Le backend NovaCord n’est pas configuré.')
  if (!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Formats acceptés : PNG, JPG, WEBP ou GIF.')
  if (file.size > 10 * 1024 * 1024) throw new Error('La photo de profil ne peut pas dépasser 10 Mo.')
  const form = new FormData()
  form.set('file', file)
  const token = await getFirebaseIdToken()
  const response = await fetch(`${apiBaseUrl}/api/backend/profile-avatar`, {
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
  if (!isRecord(result) || typeof result.url !== 'string') throw new Error('L’avatar importé n’a pas été enregistré.')
  return result.url
}

export async function uploadFirebaseProfileBanner(file: File): Promise<string> {
  if (!apiBaseUrl) throw new Error('Le backend NovaCord n’est pas configuré.')
  if (!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Formats acceptés : PNG, JPG, WEBP ou GIF.')
  if (file.size > 10 * 1024 * 1024) throw new Error('La bannière ne peut pas dépasser 10 Mo.')
  const form = new FormData()
  form.set('file', file)
  const token = await getFirebaseIdToken()
  const response = await fetch(`${apiBaseUrl}/api/backend/profile-banner`, {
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
  if (!isRecord(result) || typeof result.url !== 'string') throw new Error('La bannière importée n’a pas été enregistrée.')
  return result.url
}

export type FirebaseInterfaceBackground = {
  dataUrl: string
  fitMode: 'cover' | 'contain' | 'fill'
  brightness: number
  opacity: number
  overlayOpacity: number
}

export async function uploadFirebaseInterfaceBackground(file: File): Promise<void> {
  if (!apiBaseUrl) throw new Error('Le backend NovaCord n’est pas configuré.')
  if (!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Formats acceptés : PNG, JPG, WEBP ou GIF.')
  if (file.size > 10 * 1024 * 1024) throw new Error('L’arrière-plan ne peut pas dépasser 10 Mo.')
  const form = new FormData()
  form.set('file', file)
  const token = await getFirebaseIdToken()
  const response = await fetch(`${apiBaseUrl}/api/backend/interface-background/upload`, {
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
  if (!isRecord(result) || result.uploaded !== true) throw new Error('L’arrière-plan n’a pas été enregistré.')
}

export async function fetchFirebaseInterfaceBackground(): Promise<FirebaseInterfaceBackground | null> {
  const result = await requestFirebaseBackend('/api/backend/interface-background/get', {})
  if (!isRecord(result)) throw new Error('La réponse du fond d’écran est invalide.')
  if (result.background === null) return null
  if (!isRecord(result.background)
    || typeof result.background.dataUrl !== 'string'
    || !['cover', 'contain', 'fill'].includes(String(result.background.fitMode))
    || typeof result.background.brightness !== 'number'
    || typeof result.background.opacity !== 'number'
    || typeof result.background.overlayOpacity !== 'number') {
    throw new Error('Les paramètres du fond d’écran sont invalides.')
  }
  return {
    dataUrl: result.background.dataUrl,
    fitMode: result.background.fitMode as 'cover' | 'contain' | 'fill',
    brightness: result.background.brightness,
    opacity: result.background.opacity,
    overlayOpacity: result.background.overlayOpacity,
  }
}

export async function saveFirebaseInterfaceBackgroundPreferences(
  preferences: Omit<FirebaseInterfaceBackground, 'dataUrl'>,
): Promise<void> {
  const result = await requestFirebaseBackend('/api/backend/interface-background/preferences', preferences)
  if (!isRecord(result) || result.saved !== true) throw new Error('Les préférences du fond d’écran n’ont pas été enregistrées.')
}

export async function deleteFirebaseInterfaceBackground(): Promise<void> {
  const result = await requestFirebaseBackend('/api/backend/interface-background/delete', {})
  if (!isRecord(result) || result.deleted !== true) throw new Error('Le fond d’écran n’a pas pu être supprimé.')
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

export async function fetchFriendsDashboardPreferences(): Promise<FriendWidget[] | null> {
  const result = await requestFirebaseBackend('/api/backend/friends-dashboard/get', undefined)
  if (!isRecord(result)) throw new Error('La disposition des widgets est invalide.')
  if (result.widgets === null) return null
  const widgets = parseFriendsDashboard(result.widgets)
  if (!widgets) throw new Error('La disposition des widgets est invalide.')
  return widgets
}

export async function saveFriendsDashboardPreferences(widgets: FriendWidget[]): Promise<void> {
  const result = await requestFirebaseBackend('/api/backend/friends-dashboard/save', { widgets })
  if (!isRecord(result) || result.saved !== true) throw new Error('La disposition des widgets n’a pas été enregistrée.')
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

export function getFirebaseAuthUid(): string {
  const user = requireFirebaseAuth().currentUser
  if (!user) throw new Error('Reconnecte-toi pour enregistrer ton profil.')
  return user.uid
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

function normalizeFirebaseProfileUsername(value: string): { username: string; usernameLower: string } {
  const username = value.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9._]/g, '').slice(0, 24)
  return { username: username || 'novacord', usernameLower: (username || 'novacord').toLowerCase() }
}

async function ensureFirebasePublicProfile(uid: string, account: LocalAccount): Promise<string | null> {
  const db = getFirestore(requireFirebaseAuth().app)
  const profileRef = doc(db, 'users', uid)
  const normalized = normalizeFirebaseProfileUsername(account.username)
  return runTransaction(db, async (transaction) => {
    const [profileSnapshot, usernameSnapshot] = await Promise.all([
      transaction.get(profileRef),
      transaction.get(doc(db, 'usernames', normalized.usernameLower)),
    ])

    if (profileSnapshot.exists()) return null

    let username = normalized.username
    let usernameLower = normalized.usernameLower
    let reservationSnapshot = usernameSnapshot
    if (usernameSnapshot.exists() && usernameSnapshot.data()?.uid !== uid) {
      const identity = (account.publicId || uid).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-12) || 'member'
      const alternatives = Array.from({ length: 10 }, (_, index) => {
        const suffix = `${identity}${index.toString(36)}`
        return `${normalized.username.slice(0, 23 - suffix.length)}.${suffix}`
      })
      const alternativeSnapshots = await Promise.all(alternatives.map((candidate) =>
        transaction.get(doc(db, 'usernames', candidate.toLowerCase())),
      ))
      const availableIndex = alternativeSnapshots.findIndex((snapshot) =>
        !snapshot.exists() || snapshot.data()?.uid === uid,
      )
      if (availableIndex < 0) {
        throw new Error('Impossible de trouver un nom d’utilisateur disponible pour le profil Firebase.')
      }
      username = alternatives[availableIndex]
      usernameLower = username.toLowerCase()
      reservationSnapshot = alternativeSnapshots[availableIndex]
    }

    transaction.set(profileRef, {
      username,
      usernameLower,
      nickname: account.nickname || username,
      publicId: account.publicId,
      createdAt: account.createdAt,
      hideFromSearch: false,
    })
    if (!reservationSnapshot.exists()) {
      transaction.set(doc(db, 'usernames', usernameLower), {
        uid,
        createdAt: serverTimestamp(),
      })
    }
    return username
  })
}

async function accountForUser(user: User): Promise<LocalAccount> {
  const savedProfile = readFirebaseProfiles()[user.uid]
  if (savedProfile?.publicId) {
    let account = { ...savedProfile, authUid: user.uid, email: user.email ?? savedProfile.email }
    try {
      const username = await ensureFirebasePublicProfile(user.uid, account)
      if (username && username !== account.username) {
        account = { ...account, username }
        saveFirebaseProfile(user.uid, account)
      }
    } catch (error) {
      console.warn('Firebase public profile synchronization is deferred.', error)
    }
    return account
  }

  const email = user.email ?? ''
  const legacyProfile = readLegacyProfiles().find((profile) => profile.email.toLowerCase() === email.toLowerCase())
  const fallbackName = email.split('@')[0].replace(/[^a-zA-Z0-9._]/g, '').slice(0, 24) || 'novacord'
  const publicId = savedProfile?.publicId ?? legacyProfile?.publicId ?? await generatePublicAccountId(user.uid)
  let account: LocalAccount = legacyProfile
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
  try {
    const username = await ensureFirebasePublicProfile(user.uid, account)
    if (username && username !== account.username) {
      account = { ...account, username }
      saveFirebaseProfile(user.uid, account)
    }
  } catch (error) {
    console.warn('Firebase public profile synchronization is deferred.', error)
  }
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

export async function acceptFirebaseTerms(uid: string, version: string): Promise<void> {
  try {
    const db = getFirebaseFirestore()
    await setDoc(doc(db, 'users', uid, 'legal', 'terms'), {
      version,
      acceptedAt: serverTimestamp(),
    })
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

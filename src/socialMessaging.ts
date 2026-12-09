import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import type { LocalAccount } from './localAuth'
import { getFirebaseAuthUid, getFirebaseFirestore, getFirebaseIdToken, requestFirebaseBackend } from './firebaseAuth'
import { isMessageAttachment, type MessageAttachment } from './serverCommunities'
import { appendGroupMembers, createGroupMemberList } from './groupConversationRules'

export type FriendContact = {
  id: string
  name: string
  handle: string
  color: string
  publicId?: string
}

export type FriendRequest = {
  id: string
  fromUid: string
  toUid: string
  fromName: string
  fromHandle: string
  status: 'pending' | 'accepted' | 'declined'
}

export type FirebaseUserSearchResult = {
  id: string
  name: string
  handle: string
  publicId: string
  avatar?: string
  banner?: string
  bannerColor?: string
  bannerScale?: number
  bannerPositionX?: number
  bannerPositionY?: number
}

export type DirectMessage = {
  id: string
  senderUid: string
  text: string
  author: string
  time: string
  attachments: MessageAttachment[]
}

export type GroupConversation = {
  id: string
  name: string
  ownerUid: string
  memberUids: string[]
}

export const NOVACORD_SYSTEM_UID = 'novacord-system'

export type FirebaseDirectCall = {
  id: string
  callerUid: string
  calleeUid: string
  callerName: string
  roomName: string
  status: 'ringing' | 'accepted' | 'declined' | 'cancelled' | 'ended'
  createdAtMillis: number
}
type DirectCallStatus = FirebaseDirectCall['status']

function isDirectCallStatus(value: unknown): value is DirectCallStatus {
  return value === 'ringing' || value === 'accepted' || value === 'declined'
    || value === 'cancelled' || value === 'ended'
}

export type AvatarFrame = 'none' | 'violet' | 'gold'
export type ProfileEffect = 'none' | 'glow' | 'pulse' | 'orbit'
export type NicknameStyle =
  | 'normal'
  | 'bold'
  | 'italic'
  | 'bold-italic'
  | 'underline'
  | 'strike'
  | 'small-caps'
  | 'monospace'
  | 'serif'
  | 'spaced'
export type NicknameEffect = 'none' | 'gradient' | 'glow'
export type NicknameDecoration = 'none' | 'sparkles' | 'crown' | 'stars' | 'brackets' | 'hearts' | 'glitch' | 'code'
export type ProfileCardShadow = 'none' | 'soft' | 'glow'
export type ProfileBadgeStyle = 'subtle' | 'solid' | 'outline'
export type ProfileStatsStyle = 'pills' | 'cards' | 'minimal'
export type VoiceDisplayMode = 'classic' | 'avatar'

export type FirebaseProfileAppearance = {
  avatarOverlay: string
  avatarFrame: AvatarFrame
  avatarEffect: ProfileEffect
  effectColor: string
  avatarScale: number
  avatarPositionX: number
  avatarPositionY: number
  bannerScale: number
  bannerPositionX: number
  bannerPositionY: number
  voiceDisplayMode: VoiceDisplayMode
  nameColor: string
  nameStyle: NicknameStyle
  nameSize: number
  nameWeight: number
  nameEffect: NicknameEffect
  nameGradientEnd: string
  nameDecoration: NicknameDecoration
  badgeStyle: ProfileBadgeStyle
  statsStyle: ProfileStatsStyle
  themeColor: string
  textColor: string
  cardGradientStart: string
  cardGradientEnd: string
  cardBorderColor: string
  cardBorderWidth: number
  cardRadius: number
  cardOpacity: number
  cardShadow: ProfileCardShadow
}

export type FirebasePublicProfile = FirebaseProfileAppearance & {
  uid: string
  name: string
  handle: string
  publicId: string
  hideFromSearch: boolean
  avatar: string
  status: string
  accountLevel: number
  about: string
  banner: string
  bannerColor: string
  gameId?: string
  gameName?: string
  desktopActivityEnabled?: boolean
  desktopActivityKind?: 'game' | 'app'
  desktopActivityName?: string
  desktopProcessName?: string
  desktopUsageSeconds?: number
  desktopActivityDate?: string
  desktopActivityUpdatedAt?: string
}

export type FirebaseProfileFrame = {
  id: string
  name: string
  image: string
}

export function normalizeFirebaseUsername(input: string): { username: string; usernameLower: string } {
  const username = input.trim().replace(/^@/, '')
  if (!/^[a-zA-Z0-9._]{3,24}$/.test(username)) {
    throw new Error('Le nom d’utilisateur doit contenir 3 à 24 lettres, chiffres, points ou tirets bas.')
  }
  return { username, usernameLower: username.toLowerCase() }
}

function mapFriend(id: string, value: DocumentData): FriendContact {
  if (
    typeof value.name !== 'string'
    || typeof value.handle !== 'string'
    || typeof value.color !== 'string'
  ) {
    throw new Error('Un profil ami enregistré dans Firestore est invalide.')
  }
  return {
    id,
    name: value.name,
    handle: value.handle,
    color: value.color,
    publicId: typeof value.publicId === 'string' ? value.publicId : undefined,
  }
}

function mapFriendRequest(id: string, value: DocumentData): FriendRequest {
  if (
    typeof value.fromUid !== 'string'
    || typeof value.toUid !== 'string'
    || typeof value.fromName !== 'string'
    || typeof value.fromHandle !== 'string'
    || (value.status !== 'pending' && value.status !== 'accepted' && value.status !== 'declined')
  ) {
    throw new Error('Une demande d’ami enregistrée dans Firestore est invalide.')
  }
  return {
    id,
    fromUid: value.fromUid,
    toUid: value.toUid,
    fromName: value.fromName,
    fromHandle: value.fromHandle,
    status: value.status,
  }
}

function colorForUid(uid: string): string {
  const colors = ['#806cff', '#e65f9c', '#33a88a', '#db9a32']
  let hash = 0
  for (const character of uid) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return colors[hash % colors.length]
}

export function directConversationId(firstUid: string, secondUid: string): string {
  return [firstUid, secondUid].sort().join('__')
}

function conversationDocumentId(uid: string, peerUid: string): string {
  return peerUid.startsWith('group_') ? peerUid : directConversationId(uid, peerUid)
}

function mapDirectMessage(id: string, data: DocumentData): DirectMessage {
  if (
    typeof data.text !== 'string'
    || typeof data.author !== 'string'
    || data.text.length > 10000
    || (data.attachments !== undefined
      && (!Array.isArray(data.attachments) || data.attachments.length > 5 || !data.attachments.every(isMessageAttachment)))
  ) {
    throw new Error('Un message reçu dans Firestore est invalide.')
  }
  const sentAt = data.sentAt?.toDate?.()
  return {
    id,
    senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
    text: data.text,
    author: data.author,
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
    time: sentAt instanceof Date
      ? sentAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      : '…',
  }
}

function mapGroupConversation(id: string, data: DocumentData): GroupConversation {
  if (
    data.type !== 'group'
    || typeof data.name !== 'string'
    || data.name.trim().length < 1
    || data.name.length > 64
    || typeof data.ownerUid !== 'string'
    || !Array.isArray(data.members)
    || data.members.length < 2
    || data.members.length > 20
    || !data.members.every((member: unknown) => typeof member === 'string')
    || new Set(data.members).size !== data.members.length
  ) {
    throw new Error('Un groupe reçu dans Firestore est invalide.')
  }
  return { id, name: data.name, ownerUid: data.ownerUid, memberUids: data.members }
}

export function subscribeFirebaseGroupConversations(
  uid: string,
  onGroups: (groups: GroupConversation[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(query(
    collection(getFirebaseFirestore(), 'conversations'),
    where('type', '==', 'group'),
    where('members', 'array-contains', uid),
  ), (snapshot) => {
    try {
      onGroups(snapshot.docs.map((group) => mapGroupConversation(group.id, group.data())))
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Impossible de lire les groupes privés.'))
    }
  }, onError)
}

export async function createFirebaseGroupConversation(
  uid: string,
  nameInput: string,
  invitedUids: readonly string[],
): Promise<GroupConversation> {
  const name = nameInput.trim()
  if (!name || name.length > 64) throw new Error('Le nom du groupe doit contenir de 1 à 64 caractères.')
  const members = createGroupMemberList(uid, invitedUids)
  const db = getFirebaseFirestore()
  const groupRef = doc(collection(db, 'conversations'))
  const group = { id: `group_${groupRef.id}`, name, ownerUid: uid, memberUids: members }
  await runTransaction(db, async (transaction) => {
    transaction.set(doc(db, 'conversations', group.id), {
      type: 'group',
      name,
      ownerUid: uid,
      members,
      createdAt: serverTimestamp(),
    })
  })
  return group
}

export async function addFirebaseGroupMembers(
  uid: string,
  groupId: string,
  memberUids: readonly string[],
): Promise<void> {
  const db = getFirebaseFirestore()
  const groupRef = doc(db, 'conversations', groupId)
  await runTransaction(db, async (transaction) => {
    const group = await transaction.get(groupRef)
    if (!group.exists() || group.data().type !== 'group') {
      throw new Error('Ce groupe n’est plus disponible.')
    }
    const members: unknown = group.data().members
    if (!Array.isArray(members) || members.length > 20) {
      throw new Error('La liste des membres du groupe est invalide.')
    }
    const currentMembers = members.filter((member): member is string => typeof member === 'string')
    if (currentMembers.length !== members.length || !currentMembers.includes(uid)) {
      throw new Error('La liste des membres du groupe est invalide.')
    }
    const nextMembers = appendGroupMembers(currentMembers, memberUids)
    if (nextMembers.length === currentMembers.length) return
    transaction.update(groupRef, { members: nextMembers })
  })
}

function mapDirectCall(id: string, value: DocumentData): FirebaseDirectCall {
  if (
    typeof value.callerUid !== 'string'
    || typeof value.calleeUid !== 'string'
    || typeof value.callerName !== 'string'
    || typeof value.roomName !== 'string'
    || !isDirectCallStatus(value.status)
  ) {
    throw new Error('Un appel privé enregistré dans Firestore est invalide.')
  }
  const createdAtMillis = value.createdAt instanceof Timestamp
    ? value.createdAt.toMillis()
    : Date.now()
  const isExpiredInvite = value.status === 'ringing'
    && createdAtMillis <= Date.now() - 60_000
  return {
    id,
    callerUid: value.callerUid,
    calleeUid: value.calleeUid,
    callerName: value.callerName,
    roomName: value.roomName,
    status: isExpiredInvite ? 'cancelled' : value.status,
    createdAtMillis,
  }
}

export async function createFirebaseDirectCall(
  callerUid: string,
  calleeUid: string,
  callerName: string,
): Promise<FirebaseDirectCall> {
  if (!callerUid || !calleeUid || callerUid === calleeUid) {
    throw new Error('Sélectionne une personne valide pour lancer un appel.')
  }
  const id = directConversationId(callerUid, calleeUid)
  const call: FirebaseDirectCall = {
    id,
    callerUid,
    calleeUid,
    callerName: callerName.trim().slice(0, 48) || 'Membre NovaCord',
    roomName: crypto.randomUUID().replaceAll('-', ''),
    status: 'ringing',
    createdAtMillis: Date.now(),
  }
  const callRef = doc(getFirebaseFirestore(), 'directCalls', id)
  await runTransaction(getFirebaseFirestore(), async (transaction) => {
    const snapshot = await transaction.get(callRef)
    if (snapshot.exists()) {
      const current = snapshot.data()
      const staleRingingCall = current.status === 'ringing'
        && current.createdAt instanceof Timestamp
        && current.createdAt.toMillis() <= Date.now() - 60_000
      if (current.status === 'ringing' && !staleRingingCall || current.status === 'accepted') {
        throw new Error('Un appel avec cette personne est déjà en cours.')
      }
    }
    transaction.set(callRef, {
      callerUid,
      calleeUid,
      callerName: call.callerName,
      roomName: call.roomName,
      memberUids: [callerUid, calleeUid].sort(),
      status: call.status,
      createdAt: serverTimestamp(),
    })
  })
  return call
}

export function subscribeFirebaseDirectCall(
  callerUid: string,
  calleeUid: string,
  onCall: (call: FirebaseDirectCall | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const callRef = doc(getFirebaseFirestore(), 'directCalls', directConversationId(callerUid, calleeUid))
  return onSnapshot(callRef, (snapshot) => {
    try {
      onCall(snapshot.exists() ? mapDirectCall(snapshot.id, snapshot.data()) : null)
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Impossible de lire cet appel privé.'))
    }
  }, onError)
}

export function subscribeFirebaseIncomingCalls(
  uid: string,
  onCalls: (calls: FirebaseDirectCall[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const callsQuery = query(collection(getFirebaseFirestore(), 'directCalls'), where('calleeUid', '==', uid))
  return onSnapshot(callsQuery, (snapshot) => {
    try {
      onCalls(snapshot.docs
        .map((callDocument) => mapDirectCall(callDocument.id, callDocument.data()))
        .filter((call) => call.status === 'ringing'))
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Impossible de lire les appels entrants.'))
    }
  }, onError)
}

export async function updateFirebaseDirectCallStatus(
  callerUid: string,
  calleeUid: string,
  status: Extract<FirebaseDirectCall['status'], 'accepted' | 'declined' | 'cancelled' | 'ended'>,
  roomName: string,
): Promise<void> {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')
  if (!apiBaseUrl) throw new Error('Le backend NovaCord n’est pas configuré.')
  const token = await getFirebaseIdToken()
  const callId = directConversationId(callerUid, calleeUid)
  let lastResult: unknown = null
  let lastResponse: Response | null = null
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      lastResponse = await fetch(`${apiBaseUrl}/api/backend/community`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: 'update-direct-call', callId, status, roomName }),
      })
      lastResult = await lastResponse.json().catch(() => null)
      if (lastResponse.ok) return
      if (![502, 503, 504].includes(lastResponse.status)) break
    } catch (error) {
      lastResult = error
    }
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)))
  }
  if (lastResponse?.ok) return
  const message = typeof lastResult === 'object' && lastResult !== null && 'error' in lastResult
    && typeof (lastResult as { error?: unknown }).error === 'string'
    ? (lastResult as { error: string }).error
    : lastResult instanceof Error
      ? lastResult.message
      : 'Impossible de mettre à jour cet appel.'
  throw new Error(message)
}

export async function ensureFirebasePublicProfile(uid: string, account: LocalAccount): Promise<void> {
  const db = getFirebaseFirestore()
  const profileRef = doc(db, 'users', uid)
  const initialProfile = await getDoc(profileRef)
  const initialData = initialProfile.data()
  const username = initialProfile.exists() && typeof initialData?.username === 'string'
    ? initialData.username
    : account.username
  const { usernameLower } = normalizeFirebaseUsername(username)
  const usernameRef = doc(db, 'usernames', usernameLower)
  const matchingProfiles = await getDocs(query(collection(db, 'users'), where('usernameLower', '==', usernameLower)))
  const takenByAnotherProfile = matchingProfiles.docs.some((match) => match.id !== uid)

  await runTransaction(db, async (transaction) => {
    const [snapshot, usernameReservation] = await Promise.all([
      transaction.get(profileRef),
      transaction.get(usernameRef),
    ])
    const storedProfile = snapshot.data()

    if (snapshot.exists()) {
      if (!initialProfile.exists() || storedProfile?.username !== username) {
        throw new Error('Le profil a changé pendant la vérification. Reconnecte-toi puis réessaie.')
      }
      const profileUpdates: Record<string, string | boolean> = {}
      if (typeof storedProfile?.hideFromSearch !== 'boolean') {
        profileUpdates.hideFromSearch = false
      }
      if (
        !takenByAnotherProfile
        && (!usernameReservation.exists() || usernameReservation.data().uid === uid)
      ) {
        if (storedProfile?.usernameLower !== usernameLower) {
          profileUpdates.usernameLower = usernameLower
        }
        if (!usernameReservation.exists()) {
          transaction.set(usernameRef, { uid, createdAt: serverTimestamp() })
        }
      }
      if (Object.keys(profileUpdates).length > 0) {
        transaction.update(profileRef, profileUpdates)
      }
      return
    }

    if (
      initialProfile.exists()
      || takenByAnotherProfile
      || (usernameReservation.exists() && usernameReservation.data().uid !== uid)
    ) {
      throw new Error('Ce nom d’utilisateur est déjà utilisé. Connecte-toi avec un nom d’utilisateur unique.')
    }
    transaction.set(profileRef, {
      username,
      usernameLower,
      nickname: account.nickname,
      publicId: account.publicId ?? '',
      createdAt: account.createdAt,
      hideFromSearch: false,
    })
    if (!usernameReservation.exists()) {
      transaction.set(usernameRef, { uid, createdAt: serverTimestamp() })
    }
  })
}

export async function editFirebaseDirectMessage(
  uid: string,
  friendUid: string,
  messageId: string,
  newText: string,
): Promise<void> {
  const text = newText.trim()
  if (!text || text.length > 10000) {
  throw new Error('Le message ne peut pas être vide et doit contenir au maximum 10 000 caractères.')
  }
  const db = getFirebaseFirestore()
  const conversationRef = doc(db, 'conversations', conversationDocumentId(uid, friendUid))
  const messageRef = doc(conversationRef, 'messages', messageId)
  await runTransaction(db, async (transaction) => {
  const conversation = await transaction.get(conversationRef)
  const message = await transaction.get(messageRef)
  if (!conversation.exists() || !conversation.data().members?.includes(uid)) {
    throw new Error('Cette conversation n’est pas disponible.')
  }
  if (!message.exists() || message.data().senderUid !== uid) {
    throw new Error('Tu ne peux modifier que tes propres messages.')
  }
  transaction.update(messageRef, {
    text,
    editedAt: serverTimestamp(),
  })
  })
}

export async function deleteFirebaseDirectMessage(
  uid: string,
  friendUid: string,
  messageId: string,
): Promise<void> {
  const db = getFirebaseFirestore()
  const conversationRef = doc(db, 'conversations', conversationDocumentId(uid, friendUid))
  const messageRef = doc(conversationRef, 'messages', messageId)
  await runTransaction(db, async (transaction) => {
  const conversation = await transaction.get(conversationRef)
  const message = await transaction.get(messageRef)
  if (!conversation.exists() || !conversation.data().members?.includes(uid)) {
    throw new Error('Cette conversation n’est pas disponible.')
  }
  if (!message.exists() || message.data().senderUid !== uid) {
    throw new Error('Tu ne peux supprimer que tes propres messages.')
  }
  transaction.delete(messageRef)
  })
}

export async function updateFirebaseUsername(uid: string, input: string): Promise<string> {
  const { username, usernameLower } = normalizeFirebaseUsername(input)
  const db = getFirebaseFirestore()
  const profileRef = doc(db, 'users', uid)
  const newReservationRef = doc(db, 'usernames', usernameLower)
  const matchingProfiles = await getDocs(query(collection(db, 'users'), where('usernameLower', '==', usernameLower)))
  const takenByAnotherProfile = matchingProfiles.docs.some((match) => match.id !== uid)
  if (takenByAnotherProfile) throw new Error('Ce nom d’utilisateur est déjà pris.')

  await runTransaction(db, async (transaction) => {
    const profileSnapshot = await transaction.get(profileRef)
    if (!profileSnapshot.exists()) throw new Error('Le profil public est introuvable.')
    const currentProfile = profileSnapshot.data()
    const previousUsernameLower = typeof currentProfile.usernameLower === 'string'
      ? currentProfile.usernameLower
      : typeof currentProfile.username === 'string'
        ? currentProfile.username.toLowerCase()
        : ''
    const oldReservationRef = previousUsernameLower && previousUsernameLower !== usernameLower
      ? doc(db, 'usernames', previousUsernameLower)
      : null
    const [reservation, oldReservation] = await Promise.all([
      transaction.get(newReservationRef),
      oldReservationRef ? transaction.get(oldReservationRef) : Promise.resolve(null),
    ])
    if (reservation.exists() && reservation.data().uid !== uid) {
      throw new Error('Ce nom d’utilisateur est déjà pris.')
    }

    transaction.update(profileRef, { username, usernameLower })
    if (!reservation.exists()) {
      transaction.set(newReservationRef, { uid, createdAt: serverTimestamp() })
    }
    if (oldReservation?.exists() && oldReservation.data().uid === uid && oldReservationRef) {
      transaction.delete(oldReservationRef)
    }
  })

  return username
}

export function subscribeFirebaseProfileFrames(
  onFrames: (frames: FirebaseProfileFrame[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(collection(getFirebaseFirestore(), 'profileFrames'), (snapshot) => {
    try {
      const frames = snapshot.docs.map((frame) => {
        const data = frame.data()
        if (
          typeof data.name !== 'string'
          || typeof data.image !== 'string'
          || data.name.length > 40
          || data.image.length > 100_000
          || !/^data:image\/(?:png|gif);base64,/.test(data.image)
        ) {
          throw new Error('Un cadre de profil enregistré est invalide.')
        }
        return { id: frame.id, name: data.name, image: data.image }
      })
      onFrames(frames)
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Impossible de lire les cadres de profil.'))
    }
  }, onError)
}

export async function addFirebaseProfileFrame(name: string, image: string): Promise<FirebaseProfileFrame> {
  const cleanName = name.trim().slice(0, 40) || 'Cadre personnalisé'
  if (image.length > 100_000 || !/^data:image\/(?:png|gif);base64,/.test(image)) {
    throw new Error('Le cadre doit être un PNG ou GIF de moins de 70 Ko.')
  }
  const framesRef = collection(getFirebaseFirestore(), 'profileFrames')
  const currentFrames = await getDocs(query(framesRef, limit(12)))
  if (currentFrames.size >= 12) throw new Error('La bibliothèque est limitée à 12 cadres.')
  const frameRef = await addDoc(framesRef, {
    name: cleanName,
    image,
    createdAt: serverTimestamp(),
  })
  return { id: frameRef.id, name: cleanName, image }
}

export async function deleteFirebaseProfileFrame(frameId: string): Promise<void> {
  await deleteDoc(doc(getFirebaseFirestore(), 'profileFrames', frameId))
}

export async function updateFirebasePublicProfile(
  profile: FirebaseProfileAppearance & {
    name: string
    avatar: string
    status: string
    accountLevel: number
    about: string
    banner: string
    bannerColor: string
  },
): Promise<void> {
  if (profile.name.trim().length < 2 || profile.name.trim().length > 32) {
    throw new Error('Le pseudo public doit contenir entre 2 et 32 caractères.')
  }
  const avatarIsUrl = /^https:\/\/[^ ]+$/i.test(profile.avatar)
  const bannerIsUrl = /^https:\/\/[^ ]+$/i.test(profile.banner)
  if (!avatarIsUrl && /^data:image\/gif/i.test(profile.avatar) && profile.avatar.length > 10 * 1024 * 1024) {
    throw new Error('Le GIF d’avatar est trop volumineux pour être partagé. Choisis une image de 10 Mo maximum.')
  }
  if (!avatarIsUrl && !/^data:image\/gif/i.test(profile.avatar) && profile.avatar.length > 500_000) {
    throw new Error('L’avatar est trop volumineux pour être partagé. Choisis une image plus petite.')
  }
  if (!bannerIsUrl && /^data:image\/gif/i.test(profile.banner) && profile.banner.length > 10 * 1024 * 1024) {
    throw new Error('Le GIF de bannière est trop volumineux pour être partagé. Choisis une image de 10 Mo maximum.')
  }
  if (!bannerIsUrl && !/^data:image\/gif/i.test(profile.banner) && profile.banner.length > 500_000) {
    throw new Error('La bannière est trop volumineuse pour être partagée. Choisis une image de 10 Mo maximum.')
  }
  if (profile.avatarOverlay.length > 100_000) {
    throw new Error('L’effet de profil est trop volumineux. Choisis un PNG ou GIF plus léger.')
  }
  const combinedProfileImageLength =
    (avatarIsUrl ? 0 : profile.avatar.length)
    + (bannerIsUrl ? 0 : profile.banner.length)
    + profile.avatarOverlay.length
  if (combinedProfileImageLength > 850_000 && (!avatarIsUrl || !bannerIsUrl)) {
    throw new Error('Les images du profil dépassent la limite de partage. Réduis leur taille.')
  }
  if (profile.about.length > 190) throw new Error('La bio ne peut pas dépasser 190 caractères.')
  if (profile.status.length > 60) throw new Error('Le statut ne peut pas dépasser 60 caractères.')
  if (!Number.isInteger(profile.accountLevel) || profile.accountLevel < 1 || profile.accountLevel > 100) {
    throw new Error('Le niveau personnalisé doit être compris entre 1 et 100.')
  }
  if (![profile.avatarScale, profile.bannerScale].every((value) => Number.isFinite(value) && value >= 1 && value <= 2.5)
    || ![profile.avatarPositionX, profile.avatarPositionY, profile.bannerPositionX, profile.bannerPositionY]
      .every((value) => Number.isFinite(value) && value >= 0 && value <= 100)) {
    throw new Error('Le cadrage du profil est invalide.')
  }
  if (profile.voiceDisplayMode !== 'classic' && profile.voiceDisplayMode !== 'avatar') {
    throw new Error('L’apparence du profil en vocal est invalide.')
  }
  if (![profile.nameSize, profile.nameWeight].every(Number.isInteger)
    || profile.nameSize < 18 || profile.nameSize > 40
    || ![400, 500, 600, 700, 800, 900].includes(profile.nameWeight)) {
    throw new Error('Le style du pseudonyme est invalide.')
  }
  if (![profile.cardBorderWidth, profile.cardRadius, profile.cardOpacity].every(Number.isInteger)
    || profile.cardBorderWidth < 0 || profile.cardBorderWidth > 3
    || profile.cardRadius < 8 || profile.cardRadius > 28
    || profile.cardOpacity < 40 || profile.cardOpacity > 100) {
    throw new Error('Le style de la carte est invalide.')
  }
  if (!['none', 'gradient', 'glow'].includes(profile.nameEffect)
    || !['none', 'soft', 'glow'].includes(profile.cardShadow)) {
    throw new Error('Un effet de profil est invalide.')
  }
  if (!['none', 'sparkles', 'crown', 'stars', 'brackets', 'hearts', 'glitch', 'code'].includes(profile.nameDecoration)) {
    throw new Error('La décoration du pseudonyme est invalide.')
  }
  if (!['subtle', 'solid', 'outline'].includes(profile.badgeStyle)
    || !['pills', 'cards', 'minimal'].includes(profile.statsStyle)) {
    throw new Error('Le style des badges ou statistiques est invalide.')
  }
  if (![profile.bannerColor, profile.effectColor, profile.nameColor, profile.nameGradientEnd, profile.themeColor, profile.textColor,
    profile.cardGradientStart, profile.cardGradientEnd, profile.cardBorderColor]
    .every((color) => /^#[\da-f]{6}$/i.test(color))) {
    throw new Error('Une couleur du profil est invalide.')
  }
  if (!['normal', 'bold', 'italic', 'bold-italic', 'underline', 'strike', 'small-caps', 'monospace', 'serif', 'spaced'].includes(profile.nameStyle)) {
    throw new Error('Le style de pseudonyme est invalide.')
  }
  if (!['none', 'violet', 'gold'].includes(profile.avatarFrame)) throw new Error('Le cadre du profil est invalide.')
  if (!['none', 'glow', 'pulse', 'orbit'].includes(profile.avatarEffect)) throw new Error('L’effet du profil est invalide.')

  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')
  if (!apiBaseUrl || import.meta.env.MODE === 'test') {
    const uid = getFirebaseAuthUid()
    await updateDoc(doc(getFirebaseFirestore(), 'users', uid), {
      nickname: profile.name.trim(),
      avatar: profile.avatar,
      status: profile.status.trim(),
      accountLevel: profile.accountLevel,
      about: profile.about.trim(),
      banner: profile.banner,
      bannerColor: profile.bannerColor,
      avatarOverlay: profile.avatarOverlay,
      avatarFrame: profile.avatarFrame,
      avatarEffect: profile.avatarEffect,
      effectColor: profile.effectColor,
      avatarScale: profile.avatarScale,
      avatarPositionX: profile.avatarPositionX,
      avatarPositionY: profile.avatarPositionY,
      bannerScale: profile.bannerScale,
      bannerPositionX: profile.bannerPositionX,
      bannerPositionY: profile.bannerPositionY,
      voiceDisplayMode: profile.voiceDisplayMode,
      nameColor: profile.nameColor,
      nameStyle: profile.nameStyle,
      nameSize: profile.nameSize,
      nameWeight: profile.nameWeight,
      nameEffect: profile.nameEffect,
      nameGradientEnd: profile.nameGradientEnd,
      nameDecoration: profile.nameDecoration,
      badgeStyle: profile.badgeStyle,
      statsStyle: profile.statsStyle,
      themeColor: profile.themeColor,
      textColor: profile.textColor,
      cardGradientStart: profile.cardGradientStart,
      cardGradientEnd: profile.cardGradientEnd,
      cardBorderColor: profile.cardBorderColor,
      cardBorderWidth: profile.cardBorderWidth,
      cardRadius: profile.cardRadius,
      cardOpacity: profile.cardOpacity,
      cardShadow: profile.cardShadow,
    })
    return
  }
  const token = await getFirebaseIdToken()
  let response: Response | null = null
  let lastError: unknown = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetch(`${apiBaseUrl}/api/backend/community`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: 'update-public-profile', profile }),
      })
      if (response.ok || ![502, 503, 504].includes(response.status)) break
    } catch (error) {
      lastError = error
    }
    if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 350))
  }
  if (!response) {
    throw new Error(lastError instanceof Error
      ? `Impossible de joindre le serveur NovaCord. ${lastError.message}`
      : 'Impossible de joindre le serveur NovaCord.')
  }
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = typeof result === 'object' && result !== null && 'error' in result
      && typeof (result as { error?: unknown }).error === 'string'
      ? (result as { error: string }).error
      : 'La sauvegarde du profil a été refusée.'
    if ([502, 503, 504].includes(response.status)) {
      const uid = getFirebaseAuthUid()
      if (uid === '60Px00unZucT52b2DDAONEsqNj32') {
        await updateDoc(doc(getFirebaseFirestore(), 'users', uid), {
          nickname: profile.name.trim(),
          avatar: profile.avatar,
          status: profile.status.trim(),
          accountLevel: profile.accountLevel,
          about: profile.about.trim(),
          banner: profile.banner,
          bannerColor: profile.bannerColor,
          avatarOverlay: profile.avatarOverlay,
          avatarFrame: profile.avatarFrame,
          avatarEffect: profile.avatarEffect,
          effectColor: profile.effectColor,
          avatarScale: profile.avatarScale,
          avatarPositionX: profile.avatarPositionX,
          avatarPositionY: profile.avatarPositionY,
          bannerScale: profile.bannerScale,
          bannerPositionX: profile.bannerPositionX,
          bannerPositionY: profile.bannerPositionY,
          voiceDisplayMode: profile.voiceDisplayMode,
          nameColor: profile.nameColor,
          nameStyle: profile.nameStyle,
          nameSize: profile.nameSize,
          nameWeight: profile.nameWeight,
          nameEffect: profile.nameEffect,
          nameGradientEnd: profile.nameGradientEnd,
          badgeStyle: profile.badgeStyle,
          statsStyle: profile.statsStyle,
          themeColor: profile.themeColor,
          textColor: profile.textColor,
          cardGradientStart: profile.cardGradientStart,
          cardGradientEnd: profile.cardGradientEnd,
          cardBorderColor: profile.cardBorderColor,
          cardBorderWidth: profile.cardBorderWidth,
          cardRadius: profile.cardRadius,
          cardOpacity: profile.cardOpacity,
          cardShadow: profile.cardShadow,
        })
        return
      }
    }
    throw new Error(message)
  }
}

export async function updateFirebaseGameActivity(gameId: string, gameName: string): Promise<void> {
  const uid = getFirebaseAuthUid()
  await updateDoc(doc(getFirebaseFirestore(), 'users', uid), {
    gameId: gameId.slice(0, 32),
    gameName: gameName.slice(0, 64),
  })
}

export async function updateFirebasePublicProfileSearchVisibility(
  uid: string,
  hideFromSearch: boolean,
): Promise<void> {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')
  if (!apiBaseUrl || import.meta.env.MODE === 'test') {
    await updateDoc(doc(getFirebaseFirestore(), 'users', uid), { hideFromSearch })
    return
  }
  const token = await getFirebaseIdToken()
  const response = await fetch(`${apiBaseUrl}/api/backend/community`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action: 'set-search-visibility', hideFromSearch }),
  })
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = typeof result === 'object' && result !== null && 'error' in result
      && typeof (result as { error?: unknown }).error === 'string'
      ? (result as { error: string }).error
      : 'La modification de visibilité a été refusée.'
    throw new Error(message)
  }
}

export function subscribeFirebasePublicProfile(
  uid: string,
  onProfile: (profile: FirebasePublicProfile) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(doc(getFirebaseFirestore(), 'users', uid), (snapshot) => {
    if (!snapshot.exists()) {
      onError(new Error('Le profil public de cet ami est introuvable.'))
      return
    }

    const data = snapshot.data()
    if (
      typeof data.nickname !== 'string'
      || typeof data.username !== 'string'
      || typeof data.publicId !== 'string'
      || (data.hideFromSearch !== undefined && typeof data.hideFromSearch !== 'boolean')
      || (data.avatar !== undefined && (typeof data.avatar !== 'string'
        || (!/^https:\/\/[^ ]+$/i.test(data.avatar)
          && (data.avatar.length > 10 * 1024 * 1024
            || (!/^data:image\/gif/i.test(data.avatar) && data.avatar.length > 500_000)))))
      || (data.status !== undefined && (typeof data.status !== 'string' || data.status.length > 60))
      || (data.gameId !== undefined && (typeof data.gameId !== 'string' || data.gameId.length > 32))
      || (data.gameName !== undefined && (typeof data.gameName !== 'string' || data.gameName.length > 64))
      || (data.desktopActivityEnabled !== undefined && typeof data.desktopActivityEnabled !== 'boolean')
      || (data.desktopActivityKind !== undefined && (typeof data.desktopActivityKind !== 'string' || !['game', 'app'].includes(data.desktopActivityKind)))
      || (data.desktopActivityName !== undefined && (typeof data.desktopActivityName !== 'string' || data.desktopActivityName.length > 64))
      || (data.desktopProcessName !== undefined && (typeof data.desktopProcessName !== 'string' || data.desktopProcessName.length > 128))
      || (data.desktopUsageSeconds !== undefined && (typeof data.desktopUsageSeconds !== 'number' || !Number.isInteger(data.desktopUsageSeconds) || data.desktopUsageSeconds < 0 || data.desktopUsageSeconds > 86400))
      || (data.desktopActivityDate !== undefined && (typeof data.desktopActivityDate !== 'string' || data.desktopActivityDate.length > 10))
      || (data.desktopActivityUpdatedAt !== undefined && typeof data.desktopActivityUpdatedAt !== 'object')
      || (data.accountLevel !== undefined && (typeof data.accountLevel !== 'number' || !Number.isInteger(data.accountLevel) || data.accountLevel < 1 || data.accountLevel > 100))
      || (data.about !== undefined && (typeof data.about !== 'string' || data.about.length > 190))
      || (data.banner !== undefined && (typeof data.banner !== 'string'
        || (!/^https:\/\/[^ ]+$/i.test(data.banner)
          && (data.banner.length > 10 * 1024 * 1024
            || (!/^data:image\/gif/i.test(data.banner) && data.banner.length > 500_000)))))
      || (data.bannerColor !== undefined
        && (typeof data.bannerColor !== 'string' || !/^#[\da-f]{6}$/i.test(data.bannerColor)))
      || (data.avatarOverlay !== undefined
        && (typeof data.avatarOverlay !== 'string' || data.avatarOverlay.length > 100_000))
      || [data.avatar, data.banner, data.avatarOverlay].reduce((total, image) => {
        if (typeof image !== 'string') return total
        return /^https:\/\/[^ ]+$/i.test(image) ? total : total + image.length
      }, 0) > 850_000
      || (data.avatarFrame !== undefined
        && (typeof data.avatarFrame !== 'string' || !['none', 'violet', 'gold'].includes(data.avatarFrame)))
      || (data.avatarEffect !== undefined
        && (typeof data.avatarEffect !== 'string' || !['none', 'glow', 'pulse', 'orbit'].includes(data.avatarEffect)))
      || ['avatarScale', 'bannerScale'].some((key) => data[key] !== undefined
        && (typeof data[key] !== 'number' || !Number.isFinite(data[key]) || data[key] < 1 || data[key] > 2.5))
      || ['avatarPositionX', 'avatarPositionY', 'bannerPositionX', 'bannerPositionY'].some((key) => data[key] !== undefined
        && (typeof data[key] !== 'number' || !Number.isFinite(data[key]) || data[key] < 0 || data[key] > 100))
      || (data.voiceDisplayMode !== undefined && data.voiceDisplayMode !== 'classic' && data.voiceDisplayMode !== 'avatar')
      || (data.nameStyle !== undefined
        && (typeof data.nameStyle !== 'string' || !['normal', 'bold', 'italic', 'bold-italic', 'underline', 'strike', 'small-caps', 'monospace', 'serif', 'spaced'].includes(data.nameStyle)))
      || (data.nameEffect !== undefined && (typeof data.nameEffect !== 'string' || !['none', 'gradient', 'glow'].includes(data.nameEffect)))
      || (data.nameDecoration !== undefined && (typeof data.nameDecoration !== 'string'
        || !['none', 'sparkles', 'crown', 'stars', 'brackets', 'hearts', 'glitch', 'code'].includes(data.nameDecoration)))
      || (data.badgeStyle !== undefined && (typeof data.badgeStyle !== 'string' || !['subtle', 'solid', 'outline'].includes(data.badgeStyle)))
      || (data.statsStyle !== undefined && (typeof data.statsStyle !== 'string' || !['pills', 'cards', 'minimal'].includes(data.statsStyle)))
      || ['nameSize', 'nameWeight'].some((key) => data[key] !== undefined
        && (typeof data[key] !== 'number' || !Number.isInteger(data[key])))
      || (data.nameSize !== undefined && (data.nameSize < 18 || data.nameSize > 40))
      || (data.nameWeight !== undefined && ![400, 500, 600, 700, 800, 900].includes(data.nameWeight))
      || ['cardBorderWidth', 'cardRadius', 'cardOpacity'].some((key) => data[key] !== undefined
        && (typeof data[key] !== 'number' || !Number.isInteger(data[key])))
      || (data.cardBorderWidth !== undefined && (data.cardBorderWidth < 0 || data.cardBorderWidth > 3))
      || (data.cardRadius !== undefined && (data.cardRadius < 8 || data.cardRadius > 28))
      || (data.cardOpacity !== undefined && (data.cardOpacity < 40 || data.cardOpacity > 100))
      || (data.cardShadow !== undefined && (typeof data.cardShadow !== 'string' || !['none', 'soft', 'glow'].includes(data.cardShadow)))
      || [data.effectColor, data.nameColor, data.nameGradientEnd, data.themeColor, data.textColor, data.cardGradientStart,
        data.cardGradientEnd, data.cardBorderColor]
        .some((color) => color !== undefined && (typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color)))
    ) {
      onError(new Error('Le profil public de cet ami est invalide.'))
      return
    }
    onProfile({
      uid,
      name: data.nickname,
      handle: data.username,
      publicId: data.publicId,
      hideFromSearch: data.hideFromSearch === true,
      avatar: typeof data.avatar === 'string' ? data.avatar : '',
      status: typeof data.status === 'string' ? data.status : '',
      gameId: typeof data.gameId === 'string' ? data.gameId : '',
      gameName: typeof data.gameName === 'string' ? data.gameName : '',
      desktopActivityEnabled: data.desktopActivityEnabled === true,
      desktopActivityKind: data.desktopActivityKind === 'game' || data.desktopActivityKind === 'app' ? data.desktopActivityKind : undefined,
      desktopActivityName: typeof data.desktopActivityName === 'string' ? data.desktopActivityName : undefined,
      desktopProcessName: typeof data.desktopProcessName === 'string' ? data.desktopProcessName : undefined,
      desktopUsageSeconds: typeof data.desktopUsageSeconds === 'number' ? data.desktopUsageSeconds : 0,
      desktopActivityDate: typeof data.desktopActivityDate === 'string' ? data.desktopActivityDate : undefined,
      desktopActivityUpdatedAt: data.desktopActivityUpdatedAt?.toDate?.()?.toISOString?.()
        ?? (typeof data.desktopActivityUpdatedAt === 'string' ? data.desktopActivityUpdatedAt : undefined),
      accountLevel: typeof data.accountLevel === 'number' ? data.accountLevel : 1,
      about: typeof data.about === 'string' ? data.about : '',
      banner: typeof data.banner === 'string' ? data.banner : '',
      bannerColor: typeof data.bannerColor === 'string' ? data.bannerColor : '#392c47',
      avatarOverlay: typeof data.avatarOverlay === 'string' ? data.avatarOverlay : '',
      avatarFrame: data.avatarFrame === 'violet' || data.avatarFrame === 'gold' ? data.avatarFrame : 'none',
      avatarEffect: data.avatarEffect === 'glow' || data.avatarEffect === 'pulse' || data.avatarEffect === 'orbit'
        ? data.avatarEffect
        : 'none',
      effectColor: typeof data.effectColor === 'string' ? data.effectColor : '#8e7bff',
      avatarScale: typeof data.avatarScale === 'number' ? data.avatarScale : 1,
      avatarPositionX: typeof data.avatarPositionX === 'number' ? data.avatarPositionX : 50,
      avatarPositionY: typeof data.avatarPositionY === 'number' ? data.avatarPositionY : 50,
      bannerScale: typeof data.bannerScale === 'number' ? data.bannerScale : 1,
      bannerPositionX: typeof data.bannerPositionX === 'number' ? data.bannerPositionX : 50,
      bannerPositionY: typeof data.bannerPositionY === 'number' ? data.bannerPositionY : 50,
      voiceDisplayMode: data.voiceDisplayMode === 'avatar' ? 'avatar' : 'classic',
      nameColor: typeof data.nameColor === 'string' ? data.nameColor : '#f5f2ff',
      nameStyle: [
        'normal', 'bold', 'italic', 'bold-italic',
        'underline', 'strike', 'small-caps', 'monospace', 'serif', 'spaced',
      ].includes(String(data.nameStyle))
        ? data.nameStyle as NicknameStyle
        : 'normal',
      nameSize: typeof data.nameSize === 'number' ? data.nameSize : 26,
      nameWeight: typeof data.nameWeight === 'number' ? data.nameWeight : 800,
      nameEffect: data.nameEffect === 'gradient' || data.nameEffect === 'glow' ? data.nameEffect : 'none',
      nameGradientEnd: typeof data.nameGradientEnd === 'string' ? data.nameGradientEnd : '#ff8cb4',
      nameDecoration: ['sparkles', 'crown', 'stars', 'brackets', 'hearts', 'glitch', 'code'].includes(String(data.nameDecoration))
        ? data.nameDecoration as NicknameDecoration
        : 'none',
      badgeStyle: data.badgeStyle === 'solid' || data.badgeStyle === 'outline' ? data.badgeStyle : 'subtle',
      statsStyle: data.statsStyle === 'cards' || data.statsStyle === 'minimal' ? data.statsStyle : 'pills',
      themeColor: typeof data.themeColor === 'string' ? data.themeColor : '#191923',
      textColor: typeof data.textColor === 'string' ? data.textColor : '#f1eff7',
      cardGradientStart: typeof data.cardGradientStart === 'string' ? data.cardGradientStart : '#231d32',
      cardGradientEnd: typeof data.cardGradientEnd === 'string' ? data.cardGradientEnd : '#251c28',
      cardBorderColor: typeof data.cardBorderColor === 'string' ? data.cardBorderColor : '#806cff',
      cardBorderWidth: typeof data.cardBorderWidth === 'number' ? data.cardBorderWidth : 1,
      cardRadius: typeof data.cardRadius === 'number' ? data.cardRadius : 18,
      cardOpacity: typeof data.cardOpacity === 'number' ? data.cardOpacity : 100,
      cardShadow: data.cardShadow === 'soft' || data.cardShadow === 'glow' ? data.cardShadow : 'none',
    })
  }, onError)
}

export function subscribeFirebaseBlockedUsers(
  uid: string,
  onBlockedUsers: (blockedUserIds: string[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(collection(getFirebaseFirestore(), 'users', uid, 'blocked'), (snapshot) => {
    try {
      const blockedUserIds = snapshot.docs.map((blockedUser) => {
        if (blockedUser.data().targetUid !== blockedUser.id) {
          throw new Error('Une entrée de blocage enregistrée dans Firestore est invalide.')
        }
        return blockedUser.id
      })
      onBlockedUsers(blockedUserIds)
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Impossible de lire la liste des comptes bloqués.'))
    }
  }, onError)
}

export async function blockFirebaseUser(uid: string, targetUid: string): Promise<void> {
  if (!targetUid || targetUid === uid) throw new Error('Ce compte ne peut pas être bloqué.')
  const db = getFirebaseFirestore()
  const blockRef = doc(db, 'users', uid, 'blocked', targetUid)
  await runTransaction(db, async (transaction) => {
    const block = await transaction.get(blockRef)
    if (block.exists()) return
    transaction.set(blockRef, { targetUid, createdAt: serverTimestamp() })
    transaction.delete(doc(db, 'users', uid, 'friends', targetUid))
    transaction.delete(doc(db, 'users', targetUid, 'friends', uid))
  })
}

export async function unblockFirebaseUser(uid: string, targetUid: string): Promise<void> {
  await deleteDoc(doc(getFirebaseFirestore(), 'users', uid, 'blocked', targetUid))
}

export type UserReportReason = 'spam' | 'harassment' | 'inappropriate' | 'other'

export async function reportFirebaseUser(
  reporterUid: string,
  targetUid: string,
  reason: UserReportReason,
  details: string,
): Promise<void> {
  const trimmedDetails = details.trim()
  if (!targetUid || targetUid === reporterUid) throw new Error('Ce profil ne peut pas être signalé.')
  if (!['spam', 'harassment', 'inappropriate', 'other'].includes(reason)) {
    throw new Error('Choisis un motif de signalement valide.')
  }
  if (trimmedDetails.length > 1000) throw new Error('Le détail du signalement ne peut pas dépasser 1 000 caractères.')
  await requestFirebaseBackend('/api/backend/community', {
    action: 'create-user-report-ticket',
    communityId: 'novacord-support',
    reporterUid,
    targetUid,
    reason,
    details: trimmedDetails,
  })
}

export async function searchFirebaseUsers(searchInput: string, currentUid: string): Promise<FirebaseUserSearchResult[]> {
  const searchTerm = searchInput.trim().replace(/^@/, '').toLowerCase()
  if (searchTerm.length < 2) throw new Error('Saisis au moins deux caractères ou un identifiant public complet.')

  const db = getFirebaseFirestore()
  const users = collection(db, 'users')
  const snapshots = /^\d{18}$/.test(searchTerm)
    ? [await getDocs(query(users, where('publicId', '==', searchTerm), limit(50)))]
    : [await getDocs(query(
        users,
        where('usernameLower', '>=', searchTerm),
        where('usernameLower', '<=', `${searchTerm}\uf8ff`),
        limit(50),
      ))]

  const matches = snapshots.flatMap((snapshot) => snapshot.docs)
    .filter((user) => user.id !== currentUid)
    .filter((user) => user.data().hideFromSearch !== true)
    .slice(0, 8)
    .map((user) => {
      const profile = user.data()
      if (
        typeof profile.nickname !== 'string'
        || typeof profile.username !== 'string'
        || typeof profile.publicId !== 'string'
      ) {
        throw new Error('Un profil utilisateur trouvé dans Firestore est invalide.')
      }
      return {
        id: user.id,
        name: profile.nickname,
        handle: profile.username,
        publicId: profile.publicId,
        ...(typeof profile.avatar === 'string' ? { avatar: profile.avatar } : {}),
        ...(typeof profile.banner === 'string' ? { banner: profile.banner } : {}),
        ...(typeof profile.bannerColor === 'string' ? { bannerColor: profile.bannerColor } : {}),
        ...(typeof profile.bannerScale === 'number' ? { bannerScale: profile.bannerScale } : {}),
        ...(typeof profile.bannerPositionX === 'number' ? { bannerPositionX: profile.bannerPositionX } : {}),
        ...(typeof profile.bannerPositionY === 'number' ? { bannerPositionY: profile.bannerPositionY } : {}),
      }
    })
  return matches
}

export function subscribeFirebaseRecentUsers(
  onUsers: (users: FriendContact[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const usersQuery = query(
    collection(getFirebaseFirestore(), 'users'),
    orderBy('createdAt', 'desc'),
    limit(100),
  )
  return onSnapshot(usersQuery, (snapshot) => {
    try {
      const users = snapshot.docs
        .filter((user) => user.id !== NOVACORD_SYSTEM_UID)
        .map((user) => {
          const profile = user.data()
          if (
            typeof profile.nickname !== 'string'
            || typeof profile.username !== 'string'
            || typeof profile.publicId !== 'string'
          ) {
            throw new Error('Un profil utilisateur trouvé dans le panel Staff est invalide.')
          }
          return {
            id: user.id,
            name: profile.nickname,
            handle: profile.username,
            color: colorForUid(user.id),
            publicId: profile.publicId,
          }
        })
      onUsers(users)
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Impossible de lire les comptes récents.'))
    }
  }, onError)
}

export function subscribeFirebaseFriends(
  uid: string,
  onFriends: (friends: FriendContact[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(collection(getFirebaseFirestore(), 'users', uid, 'friends'), (snapshot) => {
    try {
      onFriends(snapshot.docs.map((friend) => mapFriend(friend.id, friend.data())))
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Impossible de lire la liste des amis.'))
    }
  }, onError)
}

export function subscribeFirebaseFriendRequests(
  uid: string,
  onRequests: (requests: FriendRequest[]) => void,
  onError: (error: Error) => void,
  direction: 'incoming' | 'outgoing' = 'incoming',
): Unsubscribe {
  const field = direction === 'incoming' ? 'toUid' : 'fromUid'
  return onSnapshot(query(collection(getFirebaseFirestore(), 'friendRequests'), where(field, '==', uid)), (snapshot) => {
    try {
      onRequests(snapshot.docs
        .filter((request) => request.data().status === 'pending')
        .map((request) => mapFriendRequest(request.id, request.data())))
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Impossible de lire les demandes d’amis.'))
    }
  }, onError)
}

export async function sendFirebaseFriendRequest(
  account: LocalAccount,
  target: Pick<FirebaseUserSearchResult, 'id'>,
): Promise<void> {
  const uid = account.authUid ?? account.id
  if (uid === target.id) throw new Error('Tu ne peux pas t’ajouter toi-même.')
  const db = getFirebaseFirestore()
  const profileSnapshot = await getDoc(doc(db, 'users', uid))
  const profile = profileSnapshot.data()
  if (
    !profileSnapshot.exists()
    || typeof profile?.nickname !== 'string'
    || typeof profile.username !== 'string'
  ) {
    throw new Error('Ton profil public est incomplet. Reconnecte-toi puis réessaie.')
  }
  const targetFriendRef = doc(db, 'users', uid, 'friends', target.id)
  if ((await getDoc(targetFriendRef)).exists()) throw new Error('Cette personne est déjà dans tes amis.')
  const [outgoingRequests, incomingRequests] = await Promise.all([
    getDocs(query(collection(db, 'friendRequests'), where('fromUid', '==', uid))),
    getDocs(query(collection(db, 'friendRequests'), where('toUid', '==', uid))),
  ])
  if (outgoingRequests.docs.some((request) => {
    const data = request.data()
    return data.toUid === target.id && data.status === 'pending'
  })) throw new Error('Une demande est déjà en attente pour cette personne.')
  if (incomingRequests.docs.some((request) => {
    const data = request.data()
    return data.fromUid === target.id && data.status === 'pending'
  })) throw new Error('Cette personne t’a déjà envoyé une demande. Accepte-la depuis ta liste d’amis.')
  await addDoc(collection(db, 'friendRequests'), {
    fromUid: uid,
    toUid: target.id,
    fromName: profile.nickname,
    fromHandle: profile.username,
    status: 'pending',
    createdAt: serverTimestamp(),
  })
}

export async function acceptFirebaseFriendRequest(uid: string, requestId: string): Promise<void> {
  const db = getFirebaseFirestore()
  const requestRef = doc(db, 'friendRequests', requestId)
  await runTransaction(db, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef)
    if (!requestSnapshot.exists()) throw new Error('Cette demande d’ami n’existe plus.')
    const request = mapFriendRequest(requestSnapshot.id, requestSnapshot.data())
    if (request.toUid !== uid || request.status !== 'pending') {
      throw new Error('Cette demande d’ami ne peut plus être acceptée.')
    }
    const senderProfileRef = doc(db, 'users', request.fromUid)
    const receiverProfileRef = doc(db, 'users', uid)
    const conversationRef = doc(db, 'conversations', directConversationId(request.fromUid, uid))
    const senderFriendRef = doc(db, 'users', uid, 'friends', request.fromUid)
    const receiverFriendRef = doc(db, 'users', request.fromUid, 'friends', uid)
    const [senderProfile, receiverProfile, conversation, senderFriend, receiverFriend] = await Promise.all([
      transaction.get(senderProfileRef),
      transaction.get(receiverProfileRef),
      transaction.get(conversationRef),
      transaction.get(senderFriendRef),
      transaction.get(receiverFriendRef),
    ])
    if (!senderProfile.exists() || !receiverProfile.exists()) {
      throw new Error('Le profil de l’un des comptes est introuvable.')
    }
    if (senderFriend.exists() || receiverFriend.exists()) throw new Error('Cette personne est déjà dans tes amis.')
    const sender = senderProfile.data()
    const receiver = receiverProfile.data()
    if (
      typeof sender.username !== 'string'
      || typeof sender.nickname !== 'string'
      || typeof receiver.username !== 'string'
      || typeof receiver.nickname !== 'string'
    ) {
      throw new Error('Les profils de ces comptes sont incomplets.')
    }

    transaction.update(requestRef, { status: 'accepted' })
    transaction.set(senderFriendRef, {
      name: sender.nickname,
      handle: sender.username,
      color: colorForUid(request.fromUid),
      requestId,
      createdAt: serverTimestamp(),
    })
    transaction.set(receiverFriendRef, {
      name: receiver.nickname,
      handle: receiver.username,
      color: colorForUid(uid),
      requestId,
      createdAt: serverTimestamp(),
    })
    if (!conversation.exists()) {
      transaction.set(conversationRef, {
        members: [request.fromUid, uid].sort(),
        createdAt: serverTimestamp(),
      })
    }
  })
}

export async function declineFirebaseFriendRequest(uid: string, requestId: string): Promise<void> {
  const requestRef = doc(getFirebaseFirestore(), 'friendRequests', requestId)
  const requestSnapshot = await getDoc(requestRef)
  if (!requestSnapshot.exists()) throw new Error('Cette demande d’ami n’existe plus.')
  const request = mapFriendRequest(requestSnapshot.id, requestSnapshot.data())
  if (request.toUid !== uid || request.status !== 'pending') {
    throw new Error('Cette demande d’ami ne peut plus être refusée.')
  }
  await updateDoc(requestRef, { status: 'declined' })
}

export async function removeFirebaseFriend(uid: string, friendUid: string): Promise<void> {
  const db = getFirebaseFirestore()
  const batch = writeBatch(db)
  batch.delete(doc(db, 'users', uid, 'friends', friendUid))
  batch.delete(doc(db, 'users', friendUid, 'friends', uid))
  await batch.commit()
}

export function subscribeFirebaseDirectMessages(
  uid: string,
  friendUid: string,
  onMessages: (messages: DirectMessage[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const db = getFirebaseFirestore()
  const conversationRef = doc(db, 'conversations', directConversationId(uid, friendUid))
  let unsubscribeMessages: Unsubscribe | undefined
  let didSubscribeToMessages = false
  const unsubscribeConversation = onSnapshot(conversationRef, (conversation) => {
    if (!conversation.exists()) {
      onMessages([])
      return
    }
    if (didSubscribeToMessages) return
    didSubscribeToMessages = true
    unsubscribeMessages = onSnapshot(query(
      collection(conversationRef, 'messages'),
      orderBy('sentAt', 'desc'),
      limit(100),
    ), (snapshot) => {
      try {
        onMessages(snapshot.docs.map((message) => mapDirectMessage(message.id, message.data())).reverse())
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Impossible de lire les messages privés.'))
      }
    }, onError)
  }, onError)
  return () => {
    unsubscribeConversation()
    unsubscribeMessages?.()
  }
}

export function subscribeFirebaseGroupMessages(
  uid: string,
  groupId: string,
  onMessages: (messages: DirectMessage[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const groupRef = doc(getFirebaseFirestore(), 'conversations', groupId)
  let unsubscribeMessages: Unsubscribe | undefined
  let didSubscribeToMessages = false
  const unsubscribeGroup = onSnapshot(groupRef, (group) => {
    if (!group.exists() || group.data().type !== 'group') {
      onMessages([])
      unsubscribeMessages?.()
      unsubscribeMessages = undefined
      didSubscribeToMessages = false
      return
    }
    const members: unknown = group.data().members
    if (!Array.isArray(members) || !members.every((member) => typeof member === 'string')) {
      onError(new Error('La liste des membres du groupe est invalide.'))
      return
    }
    if (!members.includes(uid)) {
      onMessages([])
      unsubscribeMessages?.()
      unsubscribeMessages = undefined
      didSubscribeToMessages = false
      return
    }
    if (didSubscribeToMessages) return
    didSubscribeToMessages = true
    unsubscribeMessages = onSnapshot(query(
      collection(groupRef, 'messages'),
      orderBy('sentAt', 'desc'),
      limit(100),
    ), (snapshot) => {
      try {
        onMessages(snapshot.docs.map((message) => mapDirectMessage(message.id, message.data())).reverse())
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Impossible de lire les messages du groupe.'))
      }
    }, onError)
  }, onError)
  return () => {
    unsubscribeGroup()
    unsubscribeMessages?.()
  }
}

export async function sendFirebaseDirectMessage(
  uid: string,
  friendUid: string,
  author: string,
  textInput: string,
  attachments: MessageAttachment[] = [],
): Promise<void> {
  const text = textInput.trim()
  if ((!text && attachments.length === 0) || text.length > 10000) {
    throw new Error('Écris un message ou ajoute un fichier; le texte est limité à 10 000 caractères.')
  }
  if (attachments.length > 5 || !attachments.every(isMessageAttachment)) {
    throw new Error('La liste des pièces jointes est invalide.')
  }
  const db = getFirebaseFirestore()
  const conversationRef = doc(db, 'conversations', directConversationId(uid, friendUid))
  const messageRef = doc(collection(conversationRef, 'messages'))
  await runTransaction(db, async (transaction) => {
    const conversation = await transaction.get(conversationRef)
    if (!conversation.exists() || !conversation.data().members?.includes(uid)) {
      throw new Error('Cette conversation n’est pas disponible. Vérifie que cette personne est toujours dans tes amis.')
    }

    const lastMessageAt = conversation.data().lastMessageAt?.toDate?.()
    if (lastMessageAt instanceof Date && Date.now() - lastMessageAt.getTime() < 1000) {
      throw new Error('Attends une seconde avant d’envoyer un autre message.')
    }

    transaction.update(conversationRef, { lastMessageAt: serverTimestamp() })
    transaction.set(messageRef, {
      senderUid: uid,
      author: author.slice(0, 32),
      text,
      ...(attachments.length ? { attachments } : {}),
      sentAt: serverTimestamp(),
    })
  })
}

export async function sendFirebaseGroupMessage(
  uid: string,
  groupId: string,
  author: string,
  textInput: string,
  attachments: MessageAttachment[] = [],
): Promise<void> {
  const text = textInput.trim()
  if ((!text && attachments.length === 0) || text.length > 10000) {
    throw new Error('Écris un message ou ajoute un fichier; le texte est limité à 10 000 caractères.')
  }
  if (attachments.length > 5 || !attachments.every(isMessageAttachment)) {
    throw new Error('La liste des pièces jointes est invalide.')
  }
  const db = getFirebaseFirestore()
  const groupRef = doc(db, 'conversations', groupId)
  const messageRef = doc(collection(groupRef, 'messages'))
  await runTransaction(db, async (transaction) => {
    const group = await transaction.get(groupRef)
    if (!group.exists() || group.data().type !== 'group') {
      throw new Error('Ce groupe n’est plus disponible.')
    }
    const members: unknown = group.data().members
    if (!Array.isArray(members) || !members.includes(uid)) throw new Error('Ce groupe n’est plus disponible.')
    const lastMessageAt = group.data().lastMessageAt?.toDate?.()
    if (lastMessageAt instanceof Date && Date.now() - lastMessageAt.getTime() < 1000) {
      throw new Error('Attends une seconde avant d’envoyer un autre message.')
    }
    transaction.update(groupRef, { lastMessageAt: serverTimestamp() })
    transaction.set(messageRef, {
      senderUid: uid,
      author: author.slice(0, 32),
      text,
      ...(attachments.length ? { attachments } : {}),
      sentAt: serverTimestamp(),
    })
  })
}

import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from 'jose'
import {
  COMMUNITY_SOUND_CATALOG,
  getCommunityBoostLevel,
  getCommunityBoostLimits,
  getNitroBoostQuota,
} from '../../shared/communityBoosts'
import {
  COMMUNITY_PERMISSION_DEFINITIONS,
  hasCommunityPermission,
  isStoredCommunityPermission,
  normalizeCommunityPermissions,
  type CommunityPermission,
} from '../../shared/communityPermissions'
import { canAssignStaffBadge, hasGlobalCommunityDeleteAccess } from '../../shared/staffBadgePolicy'
import { changesWidgetAppearance, parseFriendsDashboard } from '../../shared/friendsDashboard'
import { isCommunityBlueprint } from '../../shared/communityBlueprint'
import { hasFreeNitroEntitlement, rootOwnerUid } from './ownerNitro'
import { parseBotHostingResponse, type BotHostingSnapshot } from './botHostingProvider'
import {
  createDiscordBotProject,
  createNovaCordBotProject,
  diagnoseDiscordBotProject,
  diagnoseNovaCordBotProject,
  generateDiscordOAuthInviteUrl,
} from '../../shared/botBuilder'

interface Env {
  DB: D1Database
  AI?: Ai
  ATTACHMENTS: R2Bucket
  FIREBASE_PROJECT_ID: string
  FIREBASE_API_KEY?: string
  APP_ORIGIN: string
  GOOGLE_SERVICE_ACCOUNT_JSON: string
  LIVEKIT_URL: string
  LIVEKIT_API_KEY: string
  LIVEKIT_API_SECRET: string
  WORKER_PUBLIC_URL: string
  SPOTIFY_CLIENT_ID: string
  SPOTIFY_CLIENT_SECRET: string
  GITHUB_CLIENT_ID: string
  GITHUB_CLIENT_SECRET: string
  GOOGLE_OAUTH_CLIENT_ID: string
  GOOGLE_OAUTH_CLIENT_SECRET: string
  TWITCH_CLIENT_ID: string
  TWITCH_CLIENT_SECRET: string
  BOT_RUNNER_URL: string
  BOT_RUNNER_SECRET: string
  HOSTING_PROVIDER_URL: string
  HOSTING_PROVIDER_SECRET: string
}

interface AuthenticatedUser {
  uid: string
  idToken: string
  email?: string
  staff: boolean
  emailVerified: boolean
}

interface AccountStatusRow {
  active_warnings: number
  permanently_suspended: number
}

interface CommunityRow {
  id: string
  owner_uid: string
  community_json: string
  created_at: string
}

interface CommunityMemberRow {
  firebase_uid: string
  display_name: string
  username: string
  role_ids_json: string
  joined_at: string
}

interface CommunityMessageRow {
  id: string
  sender_uid: string
  author: string
  message_text: string
  attachments_json: string
  created_at: string
}

interface AttachmentRow {
  id: string
  object_key: string
  scope_type: 'dm' | 'server'
  community_id: string | null
  channel_id: string | null
  sender_uid: string
  recipient_uid: string | null
  file_name: string
  content_type: string
  file_size: number
  created_at: string
}

interface MessageAttachment {
  id: string
  name: string
  type: string
  size: number
}

interface CommunityInviteRow {
  code: string
  expires_at: string
  max_uses: number
  uses: number
  revoked: number
  created_at: string
}

interface CommunityData extends Record<string, unknown> {
  id: string
  name: string
  color: string
  channels: unknown[]
  roles: unknown[]
}

interface CommunityRolePermissions {
  id: string
  name?: string
  permissions: string[]
}

interface CommunityRoleConfiguration extends CommunityRolePermissions {
  name: string
  color?: string
  icon?: string
}

interface PrivateAccountRow {
  last_ip: string
  ip_updated_at: string
  expires_at: string
}

interface ServiceAccount {
  client_email: string
  private_key: string
  token_uri?: string
}

interface FirebaseUser {
  localId: string
  email?: string
  disabled?: boolean
}

interface FirestoreDocument {
  name?: string
  updateTime?: string
  fields?: Record<string, unknown>
}

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

const firebaseJwks = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
)
const adminScope = 'https://www.googleapis.com/auth/cloud-platform'
const officialCommunityId = 'novacord-support'
const novaCordOwnerFirebaseUid = '60Px00unZucT52b2DDAONEsqNj32'
const badgeIds = new Set([
  'tenure', 'booster', 'nitro', 'nitro-perqui', 'nitro-deluxe', 'nitro-kaitoune',
  'exclusive', 'mutual', 'bot', 'partner',
  'event', 'reactive', 'eco', 'verified', 'moderator', 'manager-staff',
  'admin', 'support', 'owner',
  'beta-tester', 'streamer',
])
const liveKitRoomPattern = /^[A-Za-z0-9_-]{16,64}$/
const maxPrivateDataAgeMs = 30 * 24 * 60 * 60 * 1000
let cachedAdminToken: { token: string; expiresAt: number } | null = null

function createVoiceRoomCode(communityId: string, channelId: string): string {
  const hash = (value: string, seed: number) => {
    let result = seed >>> 0
    for (let index = 0; index < value.length; index += 1) {
      result ^= value.charCodeAt(index)
      result = Math.imul(result, 16777619) >>> 0
    }
    return result.toString(16).padStart(8, '0')
  }
  const source = `${communityId}:${channelId}`
  return `voice_${hash(source, 2166136261)}_${hash(source, 2246822507)}`
}

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  let value: unknown
  try {
    value = await request.json()
  } catch {
    throw new HttpError(400, 'Le corps de la requête est invalide.')
  }
  if (!isRecord(value)) throw new HttpError(400, 'Le corps de la requête est invalide.')
  return value
}

async function authenticate(request: Request, env: Env): Promise<AuthenticatedUser> {
  const authorization = request.headers.get('Authorization') ?? ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!token) throw new HttpError(401, 'Connecte-toi pour continuer.')

  try {
    const { payload } = await jwtVerify(token, firebaseJwks, {
      issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,
      audience: env.FIREBASE_PROJECT_ID,
      algorithms: ['RS256'],
    })
    if (typeof payload.sub !== 'string' || !payload.sub) throw new Error('Missing Firebase user ID.')
    return {
      uid: payload.sub,
      idToken: token,
      ...(typeof payload.email === 'string' ? { email: payload.email } : {}),
      staff: payload.staff === true,
      emailVerified: payload.email_verified === true,
    }
  } catch (error) {
    if (error instanceof HttpError) throw error
    throw new HttpError(401, 'La session Firebase est invalide ou expirée. Reconnecte-toi.')
  }
}

async function requireStaff(env: Env, user: AuthenticatedUser): Promise<Set<string>> {
  if (user.uid === rootOwnerUid) return new Set(['owner'])
  const badges = await getUserBadges(env, user.uid)
  if (
    user.staff
    || badges.has('owner')
    || badges.has('manager-staff')
    || badges.has('admin')
    || badges.has('moderator')
    || badges.has('support')
  ) {
    return badges
  }
  throw new HttpError(403, 'Une autorisation staff est nécessaire.')
}

function accountLevel(activeWarnings: number, permanentlySuspended: boolean): string {
  if (permanentlySuspended || activeWarnings >= 4) return 'suspended'
  if (activeWarnings === 3) return 'at-risk'
  if (activeWarnings === 2) return 'very-limited'
  if (activeWarnings === 1) return 'limited'
  return 'good'
}

function serviceAccount(env: Env): ServiceAccount {
  if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    throw new HttpError(503, 'Le service staff n’est pas encore configuré dans le Worker.')
  }
  let credentials: unknown
  try {
    credentials = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON)
  } catch {
    throw new HttpError(503, 'La configuration du service staff est invalide.')
  }
  if (
    !isRecord(credentials)
    || typeof credentials.client_email !== 'string'
    || typeof credentials.private_key !== 'string'
  ) {
    throw new HttpError(503, 'La configuration du service staff est incomplète.')
  }
  return {
    client_email: credentials.client_email,
    private_key: credentials.private_key,
    ...(typeof credentials.token_uri === 'string' ? { token_uri: credentials.token_uri } : {}),
  }
}

async function getAdminAccessToken(env: Env): Promise<string> {
  if (cachedAdminToken && cachedAdminToken.expiresAt > Date.now() + 60_000) {
    return cachedAdminToken.token
  }
  const account = serviceAccount(env)
  const tokenUrl = account.token_uri ?? 'https://oauth2.googleapis.com/token'
  let assertion: string
  try {
    const key = await importPKCS8(account.private_key, 'RS256')
    assertion = await new SignJWT({ scope: adminScope })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(account.client_email)
      .setAudience(tokenUrl)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(key)
  } catch {
    throw new HttpError(503, 'La clé de service Google stockée dans le Worker est invalide.')
  }

  const tokenResponse = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })
  const tokenBody: unknown = await tokenResponse.json().catch(() => null)
  if (
    !tokenResponse.ok
    || !isRecord(tokenBody)
    || typeof tokenBody.access_token !== 'string'
    || typeof tokenBody.expires_in !== 'number'
  ) {
    console.error('Google service-account token exchange failed.', tokenResponse.status)
    throw new HttpError(502, 'Le service staff ne peut pas accéder à Firebase Auth.')
  }
  cachedAdminToken = {
    token: tokenBody.access_token,
    expiresAt: Date.now() + tokenBody.expires_in * 1000,
  }
  return cachedAdminToken.token
}

async function lookupFirebaseUser(env: Env, uid: string): Promise<FirebaseUser> {
  const token = await getAdminAccessToken(env)
  const lookup = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/accounts:lookup`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ localId: [uid] }),
    },
  )
  const body: unknown = await lookup.json().catch(() => null)
  if (lookup.status === 400 && isRecord(body) && JSON.stringify(body).includes('USER_NOT_FOUND')) {
    throw new HttpError(404, 'Aucun compte Firebase ne correspond à cet identifiant.')
  }
  if (!lookup.ok || !isRecord(body) || !Array.isArray(body.users) || !isRecord(body.users[0])) {
    console.error('Firebase Auth account lookup failed.', lookup.status)
    throw new HttpError(502, 'Impossible de charger le compte Firebase cible.')
  }
  const user = body.users[0]
  if (typeof user.localId !== 'string') throw new HttpError(502, 'La réponse Firebase Auth est invalide.')
  return {
    localId: user.localId,
    ...(typeof user.email === 'string' ? { email: user.email } : {}),
    ...(typeof user.disabled === 'boolean' ? { disabled: user.disabled } : {}),
  }
}

async function disableFirebaseUser(env: Env, uid: string): Promise<void> {
  const token = await getAdminAccessToken(env)
  const result = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/accounts:update`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        localId: uid,
        disableUser: true,
        validSince: String(Math.floor(Date.now() / 1000)),
      }),
    },
  )
  if (!result.ok) {
    console.error('Firebase Auth could not disable the moderated account.', result.status)
    throw new HttpError(502, 'La sanction est enregistrée, mais Firebase Auth n’a pas pu désactiver le compte.')
  }
}

function firestoreValue(value: unknown): unknown {
  if (!isRecord(value)) return undefined
  if (typeof value.stringValue === 'string') return value.stringValue
  if (typeof value.booleanValue === 'boolean') return value.booleanValue
  if (typeof value.integerValue === 'string') return Number(value.integerValue)
  if (typeof value.doubleValue === 'number') return value.doubleValue
  if (typeof value.timestampValue === 'string') return value.timestampValue
  if (isRecord(value.mapValue) && isRecord(value.mapValue.fields)) {
    return firestoreFields(value.mapValue.fields)
  }
  if (isRecord(value.arrayValue)) {
    const values = value.arrayValue.values
    return Array.isArray(values) ? values.map(firestoreValue) : []
  }
  return undefined
}

function firestoreFields(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, firestoreValue(value)]),
  )
}

async function getFirestoreDocument(
  env: Env,
  accessToken: string,
  path: string,
): Promise<FirestoreDocument | null> {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/')
  const result = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/${encodedPath}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  )
  if (result.status === 404) return null
  if (!result.ok) {
    console.error('Firestore call authorization lookup failed.', result.status)
    throw new HttpError(502, 'Impossible de vérifier les données Firestore de l’appel.')
  }
  const document: unknown = await result.json()
  return isRecord(document) ? document as FirestoreDocument : null
}

async function getUserBadges(env: Env, uid: string): Promise<Set<string>> {
  if (uid === rootOwnerUid) return new Set(['owner'])
  const token = await getAdminAccessToken(env)
  const document = await getFirestoreDocument(env, token, `badgeAssignments/${uid}`)
  if (!document) return new Set()
  const fields = firestoreFields(document.fields ?? {})
  const badges = fields.badges
  if (!Array.isArray(badges) || !badges.every((badge) => typeof badge === 'string' && badgeIds.has(badge))) {
    throw new HttpError(500, 'Les badges du compte staff sont invalides.')
  }
  return new Set(badges)
}

async function requireGlobalCommunityManager(env: Env, user: AuthenticatedUser): Promise<Set<string>> {
  const badges = await getUserBadges(env, user.uid)
  if (!hasGlobalCommunityDeleteAccess([...badges])) {
    throw new HttpError(403, 'Un badge Owner, Manager Staff, Admin, Modérateur ou Support est nécessaire.')
  }
  return badges
}

async function isNovaCordOwner(env: Env, user: AuthenticatedUser): Promise<boolean> {
  if (user.uid === novaCordOwnerFirebaseUid) return true
  const badges = await getUserBadges(env, user.uid)
  return badges.has('owner')
}

async function findUserByPublicId(
  env: Env,
  accessToken: string,
  publicId: string,
): Promise<{ uid: string; assignment: FirestoreDocument | null }> {
  const projectPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents`
  const result = await fetch(`https://firestore.googleapis.com/v1/${projectPath}:runQuery`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'users' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'publicId' },
            op: 'EQUAL',
            value: { stringValue: publicId },
          },
        },
        limit: 2,
      },
    }),
  })
  const body: unknown = await result.json().catch(() => null)
  if (!result.ok || !Array.isArray(body)) {
    console.error('Firestore public-profile search failed.', result.status)
    throw new HttpError(502, 'Impossible de rechercher le profil cible.')
  }
  const documents = body.flatMap((entry) => (
    isRecord(entry) && isRecord(entry.document) && typeof entry.document.name === 'string'
      ? [entry.document as FirestoreDocument]
      : []
  ))
  if (documents.length === 0) throw new HttpError(404, 'Aucun profil ne correspond à cet identifiant public.')
  if (documents.length > 1) throw new HttpError(409, 'Cet identifiant public n’est pas unique.')
  const documentName = documents[0].name ?? ''
  const uid = documentName.split('/').at(-1) ?? ''
  const userFields = firestoreFields(documents[0].fields ?? {})
  if (!uid || userFields.publicId !== publicId) throw new HttpError(502, 'Le profil cible retourné par Firestore est invalide.')
  return {
    uid,
    assignment: await getFirestoreDocument(env, accessToken, `badgeAssignments/${uid}`),
  }
}

async function assignBadgeToProfile(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const data = await readJson(request)
  const publicId = typeof data.targetPublicId === 'string' ? data.targetPublicId.trim() : ''
  const badgeId = typeof data.badgeId === 'string' ? data.badgeId : ''
  if (!/^\d{18}$/.test(publicId) || !badgeIds.has(badgeId)) {
    throw new HttpError(400, 'Identifiant public ou badge invalide.')
  }

  const actorBadges = await getUserBadges(env, user.uid)
  if (!canAssignStaffBadge([...actorBadges], badgeId)) {
    throw new HttpError(403, 'Seul un Owner ou un Manager Staff autorisé peut attribuer ce badge.')
  }

  const accessToken = await getAdminAccessToken(env)
  const target = await findUserByPublicId(env, accessToken, publicId)
  if (target.uid === user.uid && user.uid !== rootOwnerUid) {
    throw new HttpError(403, 'Tu ne peux pas t’attribuer toi-même un badge.')
  }

  const targetFields = target.assignment ? firestoreFields(target.assignment.fields ?? {}) : {}
  const existingBadges = targetFields.badges ?? []
  if (!Array.isArray(existingBadges) || !existingBadges.every((badge) => typeof badge === 'string' && badgeIds.has(badge))) {
    throw new HttpError(500, 'Les badges du compte cible sont invalides.')
  }
  const updatedBadges = [...new Set([...existingBadges, badgeId])]
  const documentPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/badgeAssignments/${encodeURIComponent(target.uid)}`
  const update = await fetch(`https://firestore.googleapis.com/v1/${documentPath}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        publicId: { stringValue: publicId },
        badges: { arrayValue: { values: updatedBadges.map((badge) => ({ stringValue: badge })) } },
        updatedAt: { timestampValue: new Date().toISOString() },
      },
    }),
  })
  if (!update.ok) {
    console.error('Firestore badge assignment failed.', update.status)
    throw new HttpError(502, 'Impossible d’enregistrer le badge dans Firestore.')
  }

  const now = new Date().toISOString()
  await env.DB.prepare(
    'INSERT INTO global_staff_audit_logs (id, actor_uid, target_type, target_id, details, action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).bind(crypto.randomUUID(), user.uid, 'badge-assignment', target.uid, `Badge ${badgeId} attribué.`, 'badge-assigned', now).run()
  if (badgeId === 'owner') {
    const membership = await env.DB.prepare(
      'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(officialCommunityId, target.uid).first<{ role_ids_json: string }>()
    if (membership) {
      const roleIds = parseRoleIds(membership.role_ids_json)
      if (!roleIds.includes('official-owner')) {
        await env.DB.prepare(
          'UPDATE community_members SET role_ids_json = ? WHERE community_id = ? AND firebase_uid = ?',
        ).bind(JSON.stringify([...roleIds, 'official-owner']), officialCommunityId, target.uid).run()
      }
    }
  }
  return response({ assigned: true })
}

async function removeBadgeFromProfile(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const data = await readJson(request)
  const publicId = typeof data.targetPublicId === 'string' ? data.targetPublicId.trim() : ''
  const badgeId = typeof data.badgeId === 'string' ? data.badgeId : ''
  if (!/^\d{18}$/.test(publicId) || !badgeIds.has(badgeId)) {
    throw new HttpError(400, 'Identifiant public ou badge invalide.')
  }

  const actorBadges = await getUserBadges(env, user.uid)
  if (!canAssignStaffBadge([...actorBadges], badgeId)) {
    throw new HttpError(403, 'Seul un Owner ou un Manager Staff autorisé peut retirer ce badge.')
  }

  const accessToken = await getAdminAccessToken(env)
  const target = await findUserByPublicId(env, accessToken, publicId)
  if (target.uid === user.uid && user.uid !== rootOwnerUid) {
    throw new HttpError(403, 'Tu ne peux pas retirer toi-même un badge.')
  }

  const targetFields = target.assignment ? firestoreFields(target.assignment.fields ?? {}) : {}
  const existingBadges = targetFields.badges ?? []
  if (!Array.isArray(existingBadges) || !existingBadges.every((badge) => typeof badge === 'string' && badgeIds.has(badge))) {
    throw new HttpError(500, 'Les badges du compte cible sont invalides.')
  }
  if (!existingBadges.includes(badgeId)) return response({ removed: false })

  const updatedBadges = existingBadges.filter((badge) => badge !== badgeId)
  const documentPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/badgeAssignments/${encodeURIComponent(target.uid)}`
  const update = await fetch(`https://firestore.googleapis.com/v1/${documentPath}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        publicId: { stringValue: publicId },
        badges: { arrayValue: { values: updatedBadges.map((badge) => ({ stringValue: badge })) } },
        updatedAt: { timestampValue: new Date().toISOString() },
      },
    }),
  })
  if (!update.ok) {
    console.error('Firestore badge removal failed.', update.status)
    throw new HttpError(502, 'Impossible de retirer le badge dans Firestore.')
  }

  const now = new Date().toISOString()
  await env.DB.prepare(
    'INSERT INTO global_staff_audit_logs (id, actor_uid, target_type, target_id, details, action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).bind(crypto.randomUUID(), user.uid, 'badge-assignment', target.uid, `Badge ${badgeId} retiré.`, 'badge-removed', now).run()

  if (badgeId === 'owner' && target.uid !== rootOwnerUid) {
    const membership = await env.DB.prepare(
      'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(officialCommunityId, target.uid).first<{ role_ids_json: string }>()
    if (membership) {
      const roleIds = parseRoleIds(membership.role_ids_json)
      const updatedRoleIds = roleIds.filter((roleId) => roleId !== 'official-owner')
      if (updatedRoleIds.length !== roleIds.length) {
        await env.DB.prepare(
          'UPDATE community_members SET role_ids_json = ? WHERE community_id = ? AND firebase_uid = ?',
        ).bind(JSON.stringify(updatedRoleIds), officialCommunityId, target.uid).run()
      }
    }
  }

  return response({ removed: true })
}

async function getAccountStatus(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const data = await readJson(request)
  const targetUid = typeof data.targetUid === 'string' ? data.targetUid.trim() : user.uid
  if (!targetUid || targetUid.length > 128) throw new HttpError(400, 'Identifiant Firebase invalide.')
  if (targetUid !== user.uid) await requireStaff(env, user)

  const [account, infractions] = await Promise.all([
    env.DB.prepare(
      'SELECT active_warnings, permanently_suspended FROM account_statuses WHERE firebase_uid = ?',
    ).bind(targetUid).first<AccountStatusRow>(),
    env.DB.prepare(
      `SELECT id, type, reason, active, created_at, expired_at
       FROM account_infractions WHERE firebase_uid = ? ORDER BY created_at DESC`,
    ).bind(targetUid).all<{
      id: string
      type: 'warning' | 'suspension'
      reason: string
      active: number
      created_at: string
      expired_at: string | null
    }>(),
  ])
  const activeWarnings = account?.active_warnings ?? 0
  const permanentlySuspended = account?.permanently_suspended === 1
  return response({
    level: accountLevel(activeWarnings, permanentlySuspended),
    activeWarnings,
    permanentlySuspended,
    infractions: infractions.results.map((entry) => ({
      id: entry.id,
      type: entry.type,
      reason: entry.reason,
      active: entry.active === 1,
      createdAt: entry.created_at,
      expiredAt: entry.expired_at ?? '',
    })),
  })
}

function isValidIp(value: string): boolean {
  if (value.includes(':')) {
    try {
      return new URL(`http://[${value}]/`).hostname.startsWith('[')
    } catch {
      return false
    }
  }
  const parts = value.split('.')
  return parts.length === 4 && parts.every((part) => {
    const number = Number(part)
    return /^\d{1,3}$/.test(part) && number >= 0 && number <= 255
  })
}

async function recordLoginIp(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const ip = request.headers.get('CF-Connecting-IP')
  if (!ip || !isValidIp(ip)) throw new HttpError(503, 'L’adresse IP de cette connexion ne peut pas être déterminée.')
  const updatedAt = new Date().toISOString()
  const expiresAt = new Date(Date.now() + maxPrivateDataAgeMs).toISOString()
  await env.DB.prepare(
    `INSERT INTO staff_private_accounts (firebase_uid, last_ip, ip_updated_at, expires_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(firebase_uid) DO UPDATE SET
       last_ip = excluded.last_ip,
       ip_updated_at = excluded.ip_updated_at,
       expires_at = excluded.expires_at`,
  ).bind(user.uid, ip, updatedAt, expiresAt).run()
  return response({ recorded: true })
}

async function getStaffAccountDetails(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  await requireStaff(env, user)
  const data = await readJson(request)
  const targetUid = typeof data.targetUid === 'string' ? data.targetUid.trim() : ''
  if (!targetUid || targetUid.length > 128) throw new HttpError(400, 'Identifiant Firebase cible invalide.')
  const [firebaseUser, privateAccount] = await Promise.all([
    lookupFirebaseUser(env, targetUid),
    env.DB.prepare(
      `SELECT last_ip, ip_updated_at, expires_at
       FROM staff_private_accounts WHERE firebase_uid = ?`,
    ).bind(targetUid).first<PrivateAccountRow>(),
  ])
  const validPrivateData = privateAccount && Date.parse(privateAccount.expires_at) > Date.now()
  if (privateAccount && !validPrivateData) {
    await env.DB.prepare('DELETE FROM staff_private_accounts WHERE firebase_uid = ?').bind(targetUid).run()
  }
  return response({
    email: firebaseUser.email ?? '',
    lastIp: validPrivateData ? privateAccount.last_ip : null,
    ipUpdatedAt: validPrivateData ? privateAccount.ip_updated_at : null,
  })
}

const NOVACORD_SYSTEM_UID = 'novacord-system'

async function sendModerationSystemMessage(
  env: Env,
  targetUid: string,
  action: 'warning' | 'expire-warning' | 'announcement' | 'update',
  reason: string,
): Promise<void> {
  const accessToken = await getAdminAccessToken(env)
  const [targetProfile, targetBlockedSystem, systemBlockedTarget, conversation] = await Promise.all([
    getFirestoreDocument(env, accessToken, `users/${targetUid}`),
    getFirestoreDocument(env, accessToken, `users/${targetUid}/blocked/${NOVACORD_SYSTEM_UID}`),
    getFirestoreDocument(env, accessToken, `users/${NOVACORD_SYSTEM_UID}/blocked/${targetUid}`),
    getFirestoreDocument(env, accessToken, `conversations/${[targetUid, NOVACORD_SYSTEM_UID].sort().join('__')}`),
  ])
  if (!targetProfile) throw new HttpError(404, 'Le profil public de ce compte est introuvable.')
  if (targetBlockedSystem || systemBlockedTarget) throw new HttpError(403, 'Le compte ne peut pas recevoir de message officiel.')
  const targetFields = firestoreFields(targetProfile.fields ?? {})
  if (typeof targetFields.nickname !== 'string' || typeof targetFields.username !== 'string') {
    throw new HttpError(502, 'Le profil du compte ne permet pas de préparer le message officiel.')
  }

  const conversationId = [targetUid, NOVACORD_SYSTEM_UID].sort().join('__')
  const conversationFields = conversation ? firestoreFields(conversation.fields ?? {}) : null
  if (conversationFields) {
    const members = conversationFields.members
    if (!Array.isArray(members) || members.length !== 2 || !members.includes(targetUid) || !members.includes(NOVACORD_SYSTEM_UID)) {
      throw new HttpError(409, 'La conversation officielle ne correspond pas à ces deux comptes.')
    }
  }

  const sentAt = new Date().toISOString()
  const messageId = crypto.randomUUID()
  const eventText = action === 'warning'
    ? 'Un avertissement officiel a été ajouté à votre compte.'
    : action === 'expire-warning'
      ? 'Un avertissement actif a été retiré de votre compte.'
      : action === 'update'
        ? 'Une mise à jour NovaCord est disponible.'
        : 'Annonce officielle NovaCord.'
  const text = `${eventText}\nMotif : ${reason}\nPour toute question, contactez le support NovaCord.`
  const projectPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents`
  const conversationName = `${projectPath}/conversations/${encodeURIComponent(conversationId)}`
  const friendFields = (name: string, handle: string) => ({
    name: { stringValue: name },
    handle: { stringValue: handle },
    color: { stringValue: '#7967c8' },
    requestId: { stringValue: 'novacord-system' },
    createdAt: { timestampValue: sentAt },
  })
  const writes = [
    {
      update: {
        name: `${projectPath}/users/${encodeURIComponent(NOVACORD_SYSTEM_UID)}`,
        fields: {
          nickname: { stringValue: 'NovaCord' },
          username: { stringValue: 'novacord' },
          publicId: { stringValue: 'NOVACORD-SYSTEM' },
          hideFromSearch: { booleanValue: true },
        },
      },
      updateMask: { fieldPaths: ['nickname', 'username', 'publicId', 'hideFromSearch'] },
    },
    {
      update: {
        name: `${projectPath}/users/${encodeURIComponent(targetUid)}/friends/${encodeURIComponent(NOVACORD_SYSTEM_UID)}`,
        fields: friendFields('NovaCord', 'novacord'),
      },
      updateMask: { fieldPaths: ['name', 'handle', 'color', 'requestId', 'createdAt'] },
    },
    {
      update: {
        name: `${projectPath}/users/${encodeURIComponent(NOVACORD_SYSTEM_UID)}/friends/${encodeURIComponent(targetUid)}`,
        fields: friendFields(targetFields.nickname, targetFields.username),
      },
      updateMask: { fieldPaths: ['name', 'handle', 'color', 'requestId', 'createdAt'] },
    },
    {
      update: {
        name: conversationName,
        fields: {
          members: { arrayValue: { values: [targetUid, NOVACORD_SYSTEM_UID].sort().map((uid) => ({ stringValue: uid })) } },
          ...(conversation ? {} : { createdAt: { timestampValue: sentAt } }),
          lastMessageAt: { timestampValue: sentAt },
        },
      },
      updateMask: { fieldPaths: conversation ? ['members', 'lastMessageAt'] : ['members', 'createdAt', 'lastMessageAt'] },
    },
    {
      update: {
        name: `${conversationName}/messages/${encodeURIComponent(messageId)}`,
        fields: {
          senderUid: { stringValue: NOVACORD_SYSTEM_UID },
          author: { stringValue: 'NovaCord' },
          text: { stringValue: text },
          sentAt: { timestampValue: sentAt },
        },
      },
      currentDocument: { exists: false },
    },
  ]
  const result = await fetch(`https://firestore.googleapis.com/v1/${projectPath}:commit`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  })
  if (!result.ok) {
    console.error('Firestore moderation system message failed.', result.status)
    throw new HttpError(502, 'NovaCord n’a pas pu envoyer le message officiel.')
  }
}

async function moderateAccount(request: Request, env: Env): Promise<Response> {
  const staff = await authenticate(request, env)
  await requireStaff(env, staff)
  const data = await readJson(request)
  const targetUid = typeof data.targetUid === 'string' ? data.targetUid.trim() : ''
  const action = data.action
  const reason = typeof data.reason === 'string' ? data.reason.trim() : ''
  const infractionId = typeof data.infractionId === 'string' ? data.infractionId.trim() : ''
  if (!targetUid || targetUid.length > 128) throw new HttpError(400, 'Identifiant Firebase cible invalide.')
  if (action !== 'warning' && action !== 'suspend' && action !== 'expire-warning') {
    throw new HttpError(400, 'Action de modération inconnue.')
  }
  if (action !== 'expire-warning' && (!reason || reason.length > 500)) {
    throw new HttpError(400, 'Le motif doit contenir entre 1 et 500 caractères.')
  }
  if (action === 'expire-warning' && !infractionId) {
    throw new HttpError(400, 'Sélectionne un avertissement actif à expirer.')
  }
  if (targetUid === rootOwnerUid) throw new HttpError(412, 'Le compte Owner ne peut pas être suspendu par le panneau staff.')

  await lookupFirebaseUser(env, targetUid)
  const now = new Date().toISOString()
  const newInfractionId = crypto.randomUUID()
  let notificationReason = reason
  if (action === 'warning') {
    const results = await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO account_statuses (firebase_uid, active_warnings, permanently_suspended, updated_at)
         VALUES (?, 0, 0, ?) ON CONFLICT(firebase_uid) DO NOTHING`,
      ).bind(targetUid, now),
      env.DB.prepare(
        `UPDATE account_statuses
         SET active_warnings = active_warnings + 1,
             permanently_suspended = CASE WHEN active_warnings + 1 >= 4 THEN 1 ELSE permanently_suspended END,
             updated_at = ?
         WHERE firebase_uid = ? AND permanently_suspended = 0`,
      ).bind(now, targetUid),
      env.DB.prepare(
        `INSERT INTO account_infractions (id, firebase_uid, type, reason, active, actor_uid, created_at)
         SELECT ?, ?, 'warning', ?, 1, ?, ? WHERE changes() = 1`,
      ).bind(newInfractionId, targetUid, reason, staff.uid, now),
      env.DB.prepare(
        `INSERT INTO moderation_audit (id, actor_uid, target_uid, action, reason, infraction_id, created_at)
         SELECT ?, ?, ?, 'warning', ?, ?, ? WHERE changes() = 1`,
      ).bind(crypto.randomUUID(), staff.uid, targetUid, reason, newInfractionId, now),
    ])
    if (results[1].meta.changes !== 1) {
      throw new HttpError(412, 'Ce compte est déjà suspendu définitivement.')
    }
    const status = await env.DB.prepare(
      'SELECT active_warnings, permanently_suspended FROM account_statuses WHERE firebase_uid = ?',
    ).bind(targetUid).first<AccountStatusRow>()
    if (!status) throw new HttpError(500, 'Le statut du compte n’a pas pu être enregistré.')
  } else if (action === 'suspend') {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO account_statuses (firebase_uid, active_warnings, permanently_suspended, updated_at)
         VALUES (?, 0, 0, ?) ON CONFLICT(firebase_uid) DO NOTHING`,
      ).bind(targetUid, now),
      env.DB.prepare(
        `UPDATE account_statuses SET permanently_suspended = 1, updated_at = ?
         WHERE firebase_uid = ? AND permanently_suspended = 0`,
      ).bind(now, targetUid),
      env.DB.prepare(
        `INSERT INTO account_infractions (id, firebase_uid, type, reason, active, actor_uid, created_at)
         SELECT ?, ?, 'suspension', ?, 1, ?, ? WHERE changes() = 1`,
      ).bind(newInfractionId, targetUid, reason, staff.uid, now),
      env.DB.prepare(
        `INSERT INTO moderation_audit (id, actor_uid, target_uid, action, reason, infraction_id, created_at)
         VALUES (?, ?, ?, 'suspend', ?, CASE WHEN changes() = 1 THEN ? ELSE NULL END, ?)`,
      ).bind(crypto.randomUUID(), staff.uid, targetUid, reason, newInfractionId, now),
    ])
  } else {
    const warning = await env.DB.prepare(
      `SELECT reason FROM account_infractions
       WHERE id = ? AND firebase_uid = ? AND type = 'warning' AND active = 1`,
    ).bind(infractionId, targetUid).first<{ reason: string }>()
    if (!warning) throw new HttpError(412, 'Cet avertissement est introuvable ou déjà retiré.')
    notificationReason = warning.reason
    const result = await env.DB.batch([
      env.DB.prepare(
        `UPDATE account_infractions SET active = 0, expired_at = ?, expired_by = ?
         WHERE id = ? AND firebase_uid = ? AND type = 'warning' AND active = 1`,
      ).bind(now, staff.uid, infractionId, targetUid),
      env.DB.prepare(
        `UPDATE account_statuses
         SET active_warnings = MAX(0, active_warnings - 1), updated_at = ?
         WHERE firebase_uid = ? AND changes() = 1`,
      ).bind(now, targetUid),
      env.DB.prepare(
        `INSERT INTO moderation_audit (id, actor_uid, target_uid, action, reason, infraction_id, created_at)
         SELECT ?, ?, ?, 'expire-warning', ?, ?, ? WHERE changes() = 1`,
      ).bind(crypto.randomUUID(), staff.uid, targetUid, reason || 'Avertissement expiré par le staff.', infractionId, now),
    ])
    if (result[0].meta.changes !== 1) {
      throw new HttpError(412, 'Cet avertissement est introuvable ou déjà expiré.')
    }
  }

  const status = await env.DB.prepare(
    'SELECT active_warnings, permanently_suspended FROM account_statuses WHERE firebase_uid = ?',
  ).bind(targetUid).first<AccountStatusRow>()
  const permanentlySuspended = status?.permanently_suspended === 1
  let notificationSent: boolean | null = null
  if (action === 'warning' || action === 'expire-warning') {
    try {
      await sendModerationSystemMessage(env, targetUid, action, notificationReason)
      notificationSent = true
    } catch (error) {
      console.error(`Moderation action applied, but the NovaCord message failed for ${targetUid}.`, error)
      notificationSent = false
    }
  }
  if (permanentlySuspended) await disableFirebaseUser(env, targetUid)
  return response({
    level: accountLevel(status?.active_warnings ?? 0, permanentlySuspended),
    permanentlySuspended,
    notificationSent,
  })
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

async function createLiveKitToken(
  env: Env,
  identity: string,
  displayName: string,
  roomName: string,
  microphoneOnly: boolean,
  metadata = '',
  attributes?: Record<string, string>,
): Promise<{ serverUrl: string; token: string }> {
  if (
    !/^wss:\/\/[^\s]+$/i.test(env.LIVEKIT_URL ?? '')
    || !env.LIVEKIT_API_KEY
    || !env.LIVEKIT_API_SECRET
  ) {
    throw new HttpError(503, 'Le service vocal n’est pas encore configuré dans le Worker.')
  }
  const grants = {
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: !microphoneOnly,
    ...(microphoneOnly ? { canPublishSources: ['microphone'] } : {}),
  }
  const now = Math.floor(Date.now() / 1000)
  const header = encodeBase64Url(new TextEncoder().encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })))
  const payload = encodeBase64Url(new TextEncoder().encode(JSON.stringify({
    iss: env.LIVEKIT_API_KEY,
    sub: identity,
    name: displayName || 'Membre NovaCord',
    nbf: now,
    iat: now,
    exp: now + 2 * 60 * 60,
    jti: crypto.randomUUID(),
    ...(metadata ? { metadata } : {}),
    ...(attributes ? { attributes } : {}),
    video: grants,
  })))
  const signingInput = `${header}.${payload}`
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(env.LIVEKIT_API_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput)))
  return { serverUrl: env.LIVEKIT_URL, token: `${signingInput}.${encodeBase64Url(signature)}` }
}

async function createVoiceToken(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const data = await readJson(request)
  const roomName = typeof data.roomName === 'string' ? data.roomName.trim() : ''
  const displayName = typeof data.displayName === 'string' ? data.displayName.trim().slice(0, 48) : ''
  const communityId = typeof data.communityId === 'string' ? data.communityId : ''
  const channelId = typeof data.channelId === 'string' ? data.channelId : ''
  if (!liveKitRoomPattern.test(roomName)) throw new HttpError(400, 'Le code du salon vocal est invalide.')
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(communityId) || !/^[A-Za-z0-9_-]{1,80}$/.test(channelId)) {
    throw new HttpError(400, 'Le serveur ou le salon vocal est invalide.')
  }
  const community = await getCommunity(env, communityId)
  await requireCommunityPermission(env, user, community, 'voice.join')
  const communityData = parseCommunityJson(community.community_json)
  const voiceChannel = (communityData.channels as Array<Record<string, unknown>>)
    .find((channel) => channel.id === channelId && channel.type === 'voice')
  if (!voiceChannel) throw new HttpError(404, 'Ce salon vocal n’existe pas.')
  if (roomName !== createVoiceRoomCode(communityId, channelId)) {
    throw new HttpError(400, 'Ce code ne correspond pas à ce salon vocal.')
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user.uid)))
  const metadata = `u_${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
  return response(await createLiveKitToken(env, crypto.randomUUID(), displayName, roomName, false, metadata, { firebaseUid: user.uid }))
}

async function createDirectCallVoiceToken(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const data = await readJson(request)
  const callId = typeof data.callId === 'string' ? data.callId.trim() : ''
  if (!callId || callId.length > 258) throw new HttpError(400, 'Identifiant d’appel invalide.')
  const firestoreAccessToken = await getAdminAccessToken(env)
  const callDocument = await getFirestoreDocument(env, firestoreAccessToken, `directCalls/${callId}`)
  const call = callDocument?.fields ? firestoreFields(callDocument.fields) : null
  const memberUids = Array.isArray(call?.memberUids)
    && call.memberUids.every((memberUid): memberUid is string => typeof memberUid === 'string')
    ? call.memberUids
    : null
  const createdAt = typeof call?.createdAt === 'string' ? Date.parse(call.createdAt) : NaN
  if (
    !call
    || call.status !== 'accepted'
    || !memberUids
    || memberUids.length !== 2
    || memberUids[0] === memberUids[1]
    || !memberUids.includes(user.uid)
    || callId !== [...memberUids].sort().join('__')
    || typeof call.callerUid !== 'string'
    || typeof call.calleeUid !== 'string'
    || !memberUids.includes(call.callerUid)
    || !memberUids.includes(call.calleeUid)
    || typeof call.roomName !== 'string'
    || !liveKitRoomPattern.test(call.roomName)
    || !Number.isFinite(createdAt)
  ) {
    throw new HttpError(403, 'Cet appel n’est pas actif ou ne t’est pas destiné.')
  }

  const [firstUid, secondUid] = memberUids
  const relationshipDocs = await Promise.all([
    getFirestoreDocument(env, firestoreAccessToken, `users/${firstUid}/blocked/${secondUid}`),
    getFirestoreDocument(env, firestoreAccessToken, `users/${secondUid}/blocked/${firstUid}`),
  ])
  if (relationshipDocs[0] || relationshipDocs[1]) {
    throw new HttpError(403, 'Cet appel n’est pas disponible entre des comptes bloqués.')
  }

  const displayName = user.uid === call.callerUid && typeof call.callerName === 'string'
    ? call.callerName.slice(0, 48)
    : 'Membre NovaCord'
  return response(await createLiveKitToken(env, crypto.randomUUID(), displayName, call.roomName, false))
}

function isCommunityImage(value: unknown, maximumLength: number): value is string {
  return typeof value === 'string'
    && value.length <= maximumLength
    && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
}

function isCommunityData(value: unknown, maximumBoostLevel = 3): value is CommunityData {
  const limits = getCommunityBoostLimits(maximumBoostLevel)
  if (!isRecord(value)
    || typeof value.id !== 'string'
    || !/^[A-Za-z0-9_-]{1,80}$/.test(value.id)
    || typeof value.name !== 'string'
    || value.name.trim().length < 2
    || value.name.trim().length > 50
    || typeof value.color !== 'string'
    || !/^#[0-9A-Fa-f]{6}$/.test(value.color)
    || !Array.isArray(value.channels)
    || value.channels.length > 200
    || !Array.isArray(value.roles)
    || value.roles.length > 100) return false

  const channelIds = new Set<string>()
  for (const channel of value.channels) {
    if (!isRecord(channel)
      || typeof channel.id !== 'string'
      || !/^[A-Za-z0-9_-]{1,80}$/.test(channel.id)
      || channelIds.has(channel.id)
      || typeof channel.name !== 'string'
      || channel.name.trim().length < 1
      || channel.name.trim().length > 64
      || !['text', 'announcement', 'discussion', 'suggestion', 'commands', 'forum', 'stage', 'media', 'voice', 'private_voice', 'afk'].includes(String(channel.type))
      || (channel.categoryId !== undefined && (typeof channel.categoryId !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(channel.categoryId)))
      || (channel.topic !== undefined && (typeof channel.topic !== 'string' || channel.topic.length > 1024))
      || (channel.description !== undefined && (typeof channel.description !== 'string' || channel.description.length > 1024))
      || (channel.position !== undefined && (!Number.isInteger(channel.position) || Number(channel.position) < 0 || Number(channel.position) > 1000))
      || (channel.userLimit !== undefined && (!Number.isInteger(channel.userLimit) || Number(channel.userLimit) < 0 || Number(channel.userLimit) > 99))
      || (channel.bitrate !== undefined && (!Number.isInteger(channel.bitrate) || Number(channel.bitrate) < 8 || Number(channel.bitrate) > 384))
      || (channel.slowmodeSeconds !== undefined && (!Number.isInteger(channel.slowmodeSeconds) || Number(channel.slowmodeSeconds) < 0 || Number(channel.slowmodeSeconds) > 21600))
      || (channel.nsfw !== undefined && typeof channel.nsfw !== 'boolean')
      || (channel.private !== undefined && typeof channel.private !== 'boolean')
      || (channel.syncPermissions !== undefined && typeof channel.syncPermissions !== 'boolean')
      || (channel.temporary !== undefined && typeof channel.temporary !== 'boolean')
      || (channel.overwrites !== undefined && (!Array.isArray(channel.overwrites) || channel.overwrites.length > 100))) return false
    channelIds.add(channel.id)
  }

  if (value.categories !== undefined) {
    if (!Array.isArray(value.categories) || value.categories.length > 100) return false
    const categoryIds = new Set<string>()
    for (const category of value.categories) {
      if (!isRecord(category)
        || typeof category.id !== 'string'
        || !/^[A-Za-z0-9_-]{1,80}$/.test(category.id)
        || categoryIds.has(category.id)
        || typeof category.name !== 'string'
        || category.name.trim().length < 1
        || category.name.length > 64
        || (category.position !== undefined && (!Number.isInteger(category.position) || Number(category.position) < 0 || Number(category.position) > 1000))
        || (category.private !== undefined && typeof category.private !== 'boolean')
        || (category.syncPermissions !== undefined && typeof category.syncPermissions !== 'boolean')
        || (category.overwrites !== undefined && (!Array.isArray(category.overwrites) || category.overwrites.length > 100))) return false
      categoryIds.add(category.id)
    }
  }

  const roleIds = new Set<string>()
  for (const role of value.roles) {
    if (!isRecord(role)
      || typeof role.id !== 'string'
      || !/^[A-Za-z0-9_-]{1,80}$/.test(role.id)
      || roleIds.has(role.id)
      || typeof role.name !== 'string'
      || role.name.trim().length < 1
      || role.name.trim().length > 32
      || typeof role.color !== 'string'
      || !/^#[0-9A-Fa-f]{6}$/.test(role.color)
      || !Array.isArray(role.permissions)
      || !role.permissions.every(isStoredCommunityPermission)
      || (role.icon !== undefined && (typeof role.icon !== 'string' || role.icon.length > 4))) return false
    roleIds.add(role.id)
  }

  if (value.description !== undefined && (typeof value.description !== 'string' || value.description.length > 300)) return false
  if (value.tag !== undefined && (typeof value.tag !== 'string' || !/^[A-Z0-9]{0,4}$/.test(value.tag))) return false
  if (value.icon !== undefined && !isCommunityImage(value.icon, 25_000)) return false
  if (value.serverBanner !== undefined && !isCommunityImage(value.serverBanner, 60_000)) return false
  if (value.activeBoostLevel !== undefined
    && (!Number.isInteger(value.activeBoostLevel)
      || Number(value.activeBoostLevel) < 0
      || Number(value.activeBoostLevel) > 3
      || Number(value.activeBoostLevel) > maximumBoostLevel)) return false
  if (value.boostPerks !== undefined
    && (!isRecord(value.boostPerks)
      || typeof value.boostPerks.serverTag !== 'boolean'
      || typeof value.boostPerks.badgePack !== 'boolean'
      || typeof value.boostPerks.roleStyles !== 'boolean')) return false
  if (value.serverBanner !== undefined && maximumBoostLevel < 3) return false
  if (value.ownerUid !== undefined && typeof value.ownerUid !== 'string') return false
  if (value.access !== undefined
    && (!isRecord(value.access) || typeof value.access.requireVerifiedEmail !== 'boolean')) return false
  if (value.emojis !== undefined && (
    !Array.isArray(value.emojis)
    || value.emojis.length > limits.emojiLimit
    || !value.emojis.every((emoji) => isRecord(emoji)
      && typeof emoji.id === 'string'
      && /^[A-Za-z0-9_-]{1,80}$/.test(emoji.id)
      && typeof emoji.name === 'string'
      && /^[a-z0-9_]{1,32}$/.test(emoji.name)
      && typeof emoji.value === 'string'
      && emoji.value.length > 0
      && emoji.value.length <= 25_000)
  )) return false
  if (value.stickers !== undefined && (
    !Array.isArray(value.stickers)
    || value.stickers.length > limits.stickerLimit
    || !value.stickers.every((sticker) => {
      if (!isRecord(sticker)
        || typeof sticker.id !== 'string'
        || typeof sticker.name !== 'string'
        || sticker.name.length > 32
        || typeof sticker.url !== 'string') return false
      try {
        const url = new URL(sticker.url)
        return url.protocol === 'https:' || /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(sticker.url)
      } catch {
        return false
      }
    })
  )) return false
  const allowedSoundIds = new Set<string>(COMMUNITY_SOUND_CATALOG.map((sound) => sound.id))
  if (value.soundboard !== undefined && (
    !Array.isArray(value.soundboard)
    || value.soundboard.length > limits.soundboardSlots
    || !value.soundboard.every((sound) => typeof sound === 'string'
      && (allowedSoundIds.has(sound) || /^custom-[A-Za-z0-9_-]{1,80}$/.test(sound)))
  )) return false
  if (value.customSounds !== undefined) {
    if (!Array.isArray(value.customSounds) || value.customSounds.length > 60) return false
    if (!value.customSounds.every((sound) => isRecord(sound)
      && typeof sound.id === 'string'
      && /^custom-[A-Za-z0-9_-]{1,80}$/.test(sound.id)
      && typeof sound.name === 'string'
      && sound.name.length <= 32
      && typeof sound.attachmentId === 'string'
      && /^[\da-f-]{36}$/i.test(sound.attachmentId))) return false
  }
  return true
}

function parseCommunityJson(serialized: string): Record<string, unknown> {
  let community: unknown
  try {
    community = JSON.parse(serialized)
  } catch {
    throw new HttpError(500, 'Les paramètres enregistrés du serveur sont illisibles.')
  }
  if (!isCommunityData(community)) throw new HttpError(500, 'Les paramètres enregistrés du serveur sont invalides.')
  return normalizeCommunityDataPermissions(community)
}

function normalizeCommunityDataPermissions(community: CommunityData): CommunityData {
  const roles = community.roles
  if (!Array.isArray(roles)) return community
  return {
    ...community,
    roles: roles.map((role) => (
      isRecord(role) && Array.isArray(role.permissions)
        ? { ...role, permissions: normalizeCommunityPermissions(role.permissions) }
        : role
    )),
  }
}

async function getCommunity(env: Env, communityId: string): Promise<CommunityRow> {
  const community = await env.DB.prepare(
    'SELECT id, owner_uid, community_json, created_at FROM communities WHERE id = ?',
  ).bind(communityId).first<CommunityRow>()
  if (!community) throw new HttpError(404, 'Ce serveur n’existe pas.')
  return community
}

async function requireCommunityPermission(
  env: Env,
  user: AuthenticatedUser,
  community: CommunityRow,
  permission: CommunityPermission,
): Promise<void> {
  if (community.owner_uid === user.uid) return
  const member = await env.DB.prepare(
    'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
  ).bind(community.id, user.uid).first<{ role_ids_json: string }>()
  if (!member) throw new HttpError(403, 'Tu ne fais pas partie de ce serveur.')
  const communityData = parseCommunityJson(community.community_json)
  const roleIds = parseRoleIds(member.role_ids_json)
  const roles = communityData.roles as CommunityRolePermissions[]
  const allowed = hasCommunityRolePermission(roles, roleIds, permission)
  if (!allowed) throw new HttpError(403, 'Tu n’as pas la permission nécessaire pour cette action.')
}

async function requireOneOfCommunityPermissions(
  env: Env,
  user: AuthenticatedUser,
  community: CommunityRow,
  permissions: readonly CommunityPermission[],
): Promise<void> {
  if (community.owner_uid === user.uid) return
  const member = await env.DB.prepare(
    'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
  ).bind(community.id, user.uid).first<{ role_ids_json: string }>()
  if (!member) throw new HttpError(403, 'Tu ne fais pas partie de ce serveur.')
  const communityData = parseCommunityJson(community.community_json)
  const roles = communityData.roles as CommunityRolePermissions[]
  const roleIds = parseRoleIds(member.role_ids_json)
  if (!permissions.some((permission) => hasCommunityRolePermission(roles, roleIds, permission))) {
    throw new HttpError(403, 'Tu n’as pas la permission nécessaire pour cette action.')
  }
}

async function getCommunityPermissionContext(
  env: Env,
  user: AuthenticatedUser,
  community: CommunityRow,
): Promise<{ roleIds: string[]; permissions: CommunityPermission[] }> {
  if (community.owner_uid === user.uid) {
    return {
      roleIds: [],
      permissions: COMMUNITY_PERMISSION_DEFINITIONS.map(({ id }) => id),
    }
  }
  const member = await env.DB.prepare(
    'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
  ).bind(community.id, user.uid).first<{ role_ids_json: string }>()
  if (!member) throw new HttpError(403, 'Tu ne fais pas partie de ce serveur.')
  const communityData = parseCommunityJson(community.community_json)
  const roleIds = parseRoleIds(member.role_ids_json)
  const assignedRoleIds = new Set(roleIds)
  const roles = communityData.roles as CommunityRolePermissions[]
  const permissions = normalizeCommunityPermissions(roles
    .filter((role) => assignedRoleIds.has(role.id))
    .flatMap((role) => role.permissions))
  return { roleIds, permissions }
}

export function hasCommunityRolePermission(
  roles: readonly CommunityRolePermissions[],
  roleIds: readonly string[],
  permission: CommunityPermission,
): boolean {
  const assignedRoleIds = new Set(roleIds)
  return roles.some((role) => (
    assignedRoleIds.has(role.id) && hasCommunityPermission(role.permissions, permission)
  ))
}

export function canAssignCommunityRoles(
  roles: readonly CommunityRolePermissions[],
  actorRoleIds: readonly string[],
  targetRoleIds: readonly string[],
  existingTargetRoleIds: readonly string[] = [],
): boolean {
  const actorPositions = roles
    .map((role, index) => actorRoleIds.includes(role.id) ? index : -1)
    .filter((index) => index >= 0)
  if (actorPositions.length === 0) return false
  const highestActorPosition = Math.min(...actorPositions)
  const actorPermissions = new Set(roles
    .filter((role) => actorRoleIds.includes(role.id))
    .flatMap((role) => normalizeCommunityPermissions(role.permissions)))
  const existingTargetRoles = new Set(existingTargetRoleIds)
  const targetRoles = new Set(targetRoleIds)
  const everyoneRole = roles.find((role) => role.name === '@everyone')
  if (everyoneRole && existingTargetRoles.has(everyoneRole.id) !== targetRoles.has(everyoneRole.id)) return false
  return roles.every((role, index) => {
    const wasAssigned = existingTargetRoles.has(role.id)
    const willBeAssigned = targetRoles.has(role.id)
    if (index <= highestActorPosition) return wasAssigned === willBeAssigned
    if (!willBeAssigned || wasAssigned) return true
    return normalizeCommunityPermissions(role.permissions).every((permission) => actorPermissions.has(permission))
  })
}

export function canManageCommunityMemberRoleTarget(
  actorUid: string,
  ownerUid: string,
  targetUid: string,
): boolean {
  return targetUid !== ownerUid || actorUid === ownerUid
}

export function canManageCommunityRoleChanges(
  existingRoles: readonly CommunityRoleConfiguration[],
  nextRoles: readonly CommunityRoleConfiguration[],
  actorRoleIds: readonly string[],
): boolean {
  const actorPositions = existingRoles
    .map((role, index) => actorRoleIds.includes(role.id) ? index : -1)
    .filter((index) => index >= 0)
  if (actorPositions.length === 0) return false
  const highestActorPosition = Math.min(...actorPositions)
  const actorPermissions = new Set(existingRoles
    .filter((role) => actorRoleIds.includes(role.id))
    .flatMap((role) => normalizeCommunityPermissions(role.permissions)))
  if (existingRoles.slice(0, highestActorPosition + 1).some((role, index) => nextRoles[index]?.id !== role.id)) {
    return false
  }
  const nextById = new Map(nextRoles.map((role) => [role.id, role]))
  const existingById = new Map(existingRoles.map((role) => [role.id, role]))
  for (const [index, role] of nextRoles.entries()) {
    const previous = existingById.get(role.id)
    if (previous?.name === '@everyone' && JSON.stringify(previous) !== JSON.stringify(role)) return false
    if (previous && existingRoles.indexOf(previous) <= highestActorPosition) {
      if (JSON.stringify(previous) !== JSON.stringify(role)) return false
      continue
    }
    const grantedPermissions = normalizeCommunityPermissions(role.permissions)
      .filter((permission) => !previous || !hasCommunityPermission(previous.permissions, permission))
    if (index <= highestActorPosition || !grantedPermissions.every((permission) => actorPermissions.has(permission))) {
      return false
    }
  }
  return existingRoles.every((role) => (
    nextById.has(role.id)
    || (role.name !== '@everyone' && existingRoles.indexOf(role) > highestActorPosition)
  ))
}

function parseRoleIds(serialized: string): string[] {
  try {
    const roleIds: unknown = JSON.parse(serialized)
    return Array.isArray(roleIds) && roleIds.every((id) => typeof id === 'string') ? roleIds : []
  } catch {
    return []
  }
}

export function toPublicCommunityMember(member: CommunityMemberRow) {
  return {
    uid: member.firebase_uid,
    displayName: member.display_name,
    username: member.username,
    roleIds: parseRoleIds(member.role_ids_json),
    joinedAt: member.joined_at,
  }
}

const maxAttachmentSize = 10 * 1024 * 1024
const attachmentTypesByExtension: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  zip: 'application/zip',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
}

export function attachmentContentType(fileName: string): string | null {
  const extension = fileName.split('.').at(-1)?.toLowerCase() ?? ''
  return attachmentTypesByExtension[extension] ?? null
}

function publicAttachment(row: AttachmentRow): MessageAttachment {
  return {
    id: row.id,
    name: row.file_name,
    type: row.content_type,
    size: row.file_size,
  }
}

function isMessageAttachment(value: unknown): value is MessageAttachment {
  return isRecord(value)
    && typeof value.id === 'string'
    && /^[\da-f-]{36}$/i.test(value.id)
    && typeof value.name === 'string'
    && value.name.length > 0
    && value.name.length <= 120
    && typeof value.type === 'string'
    && Object.values(attachmentTypesByExtension).includes(value.type)
    && typeof value.size === 'number'
    && Number.isInteger(value.size)
    && value.size > 0
    && value.size <= maxAttachmentSize
}

function parseMessageAttachments(serialized: string): MessageAttachment[] {
  let attachments: unknown
  try {
    attachments = JSON.parse(serialized)
  } catch {
    throw new HttpError(500, 'Les pièces jointes enregistrées sont illisibles.')
  }
  if (!Array.isArray(attachments) || !attachments.every(isMessageAttachment)) {
    throw new HttpError(500, 'Les pièces jointes enregistrées sont invalides.')
  }
  return attachments
}

async function validateUploadedAttachments(
  env: Env,
  ids: unknown,
  user: AuthenticatedUser,
  scope: { type: 'dm'; peerUid: string } | { type: 'server'; communityId: string; channelId: string },
): Promise<MessageAttachment[]> {
  if (ids === undefined) return []
  if (!Array.isArray(ids) || ids.length > 5 || !ids.every((id) => typeof id === 'string' && /^[\da-f-]{36}$/i.test(id))) {
    throw new HttpError(400, 'La liste des pièces jointes est invalide.')
  }
  if (new Set(ids).size !== ids.length) throw new HttpError(400, 'Une pièce jointe est répétée.')
  if (ids.length === 0) return []

  const placeholders = ids.map(() => '?').join(', ')
  const scopeFilter = scope.type === 'dm'
    ? 'scope_type = ? AND community_id IS NULL AND channel_id IS NULL AND recipient_uid = ?'
    : 'scope_type = ? AND community_id = ? AND channel_id = ? AND recipient_uid IS NULL'
  const scopeValues = scope.type === 'dm'
    ? ['dm', scope.peerUid]
    : ['server', scope.communityId, scope.channelId]
  const rows = await env.DB.prepare(
    `SELECT id, object_key, scope_type, community_id, channel_id, sender_uid, recipient_uid, file_name, content_type, file_size, created_at FROM message_attachments WHERE sender_uid = ? AND ${scopeFilter} AND id IN (${placeholders})`,
  ).bind(user.uid, ...scopeValues, ...ids).all<AttachmentRow>()
  if (rows.results.length !== ids.length) {
    throw new HttpError(400, 'Une pièce jointe n’appartient pas à cette conversation.')
  }
  const byId = new Map(rows.results.map((row) => [row.id, row]))
  return ids.map((id) => {
    const row = byId.get(id)
    if (!row) throw new HttpError(400, 'Une pièce jointe est introuvable.')
    return publicAttachment(row)
  })
}

function communityTextChannel(community: CommunityRow, channelId: string): void {
  const data = parseCommunityJson(community.community_json)
  const channels = data.channels
  if (!Array.isArray(channels)) throw new HttpError(500, 'La liste des salons enregistrée est invalide.')
  const channel = channels.find((entry: unknown) => isRecord(entry) && entry.id === channelId)
  if (!isRecord(channel)
    || !['text', 'announcement', 'discussion', 'suggestion', 'commands', 'forum', 'media'].includes(String(channel.type))) {
    throw new HttpError(404, 'Ce salon textuel n’existe pas dans ce serveur.')
  }
}

async function requireCommunityChannelPermission(
  env: Env,
  user: AuthenticatedUser,
  community: CommunityRow,
  channelId: string,
  permission: 'view' | 'send_messages',
): Promise<void> {
  if (community.owner_uid === user.uid) return
  const data = parseCommunityJson(community.community_json)
  if (!Array.isArray(data.channels)) throw new HttpError(500, 'La liste des salons enregistrée est invalide.')
  const channel = data.channels.find((entry: unknown) => isRecord(entry) && entry.id === channelId)
  if (!isRecord(channel)) throw new HttpError(404, 'Ce salon n’existe pas dans ce serveur.')

  const member = await env.DB.prepare(
    'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
  ).bind(community.id, user.uid).first<{ role_ids_json: string }>()
  if (!member) throw new HttpError(403, 'Tu ne fais pas partie de ce serveur.')
  const roleIds = new Set(parseRoleIds(member.role_ids_json))
  if (Array.isArray(data.roles)) {
    for (const role of data.roles) {
      if (isRecord(role) && role.name === '@everyone' && typeof role.id === 'string') roleIds.add(role.id)
    }
  }

  const categoryId = typeof channel.categoryId === 'string' ? channel.categoryId : ''
  const category = Array.isArray(data.categories)
    ? data.categories.find((entry: unknown) => isRecord(entry) && entry.id === categoryId)
    : null
  const synced = channel.syncPermissions !== false
  const overwrites = [
    ...(synced && isRecord(category) && Array.isArray(category.overwrites) ? category.overwrites : []),
    ...(Array.isArray(channel.overwrites) ? channel.overwrites : []),
  ]

  let allowed = false
  let denied = false
  for (const overwrite of overwrites) {
    if (!isRecord(overwrite) || typeof overwrite.id !== 'string') continue
    const targetsMember = overwrite.type === 'member' && overwrite.id === user.uid
    const targetsRole = overwrite.type === 'role' && roleIds.has(overwrite.id)
    if (!targetsMember && !targetsRole) continue
    const allow = Array.isArray(overwrite.allow) ? overwrite.allow : []
    const deny = Array.isArray(overwrite.deny) ? overwrite.deny : []
    if (deny.includes(permission) || deny.includes('*')) denied = true
    if (allow.includes(permission) || allow.includes('*')) allowed = true
  }
  if (!allowed && !denied) {
    allowed = permission === 'view'
  }
  if (denied || !allowed) throw new HttpError(403, 'Tu n’as pas accès à ce salon.')
}

async function requireCurrentFriendship(env: Env, firstUid: string, secondUid: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(secondUid) || firstUid === secondUid) {
    throw new HttpError(400, 'Identifiant de conversation invalide.')
  }
  const firestoreAccessToken = await getAdminAccessToken(env)
  const [firstFriend, secondFriend, firstBlock, secondBlock] = await Promise.all([
    getFirestoreDocument(env, firestoreAccessToken, `users/${firstUid}/friends/${secondUid}`),
    getFirestoreDocument(env, firestoreAccessToken, `users/${secondUid}/friends/${firstUid}`),
    getFirestoreDocument(env, firestoreAccessToken, `users/${firstUid}/blocked/${secondUid}`),
    getFirestoreDocument(env, firestoreAccessToken, `users/${secondUid}/blocked/${firstUid}`),
  ])
  if (!firstFriend || !secondFriend || firstBlock || secondBlock) {
    throw new HttpError(403, 'Les pièces jointes sont réservées aux amis qui ne se sont pas bloqués.')
  }
}

async function requireDirectConversationAccess(env: Env, uid: string, peerUid: string): Promise<void> {
  if (!peerUid.startsWith('group_')) {
    await requireCurrentFriendship(env, uid, peerUid)
    return
  }
  if (!/^group_[A-Za-z0-9_-]{20,64}$/.test(peerUid)) {
    throw new HttpError(400, 'Identifiant de groupe invalide.')
  }
  const accessToken = await getAdminAccessToken(env)
  const group = await getFirestoreDocument(env, accessToken, `conversations/${peerUid}`)
  const fields = group?.fields && isRecord(group.fields) ? firestoreFields(group.fields) : {}
  if (
    fields.type !== 'group'
    || !Array.isArray(fields.members)
    || !fields.members.includes(uid)
  ) {
    throw new HttpError(403, 'Tu n’as pas accès à cette conversation de groupe.')
  }
}

async function getUploadedAttachment(
  env: Env,
  id: string,
): Promise<AttachmentRow> {
  const row = await env.DB.prepare(
    'SELECT id, object_key, scope_type, community_id, channel_id, sender_uid, recipient_uid, file_name, content_type, file_size, created_at FROM message_attachments WHERE id = ?',
  ).bind(id).first<AttachmentRow>()
  if (!row) throw new HttpError(404, 'Cette pièce jointe est introuvable.')
  return row
}

async function logCommunityAction(
  env: Env,
  communityId: string,
  actorUid: string,
  action: string,
  details: string,
  targetUid?: string,
): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO community_audit_logs (id, community_id, actor_uid, action, target_uid, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).bind(crypto.randomUUID(), communityId, actorUid, action, targetUid ?? null, details, new Date().toISOString()).run()
}

function memberProfile(data: Record<string, unknown>, uid: string): { displayName: string; username: string } {
  const displayName = typeof data.displayName === 'string' ? data.displayName.trim().slice(0, 32) : ''
  const username = typeof data.username === 'string' ? data.username.trim().slice(0, 24) : ''
  return {
    displayName: displayName || 'Membre NovaCord',
    username: username || uid.slice(0, 24),
  }
}

async function listCommunities(env: Env, user: AuthenticatedUser): Promise<Response> {
  try {
    const official = await getCommunity(env, officialCommunityId).catch(() => null)
    if (official) {
      const existing = await env.DB.prepare(
        'SELECT firebase_uid FROM community_members WHERE community_id = ? AND firebase_uid = ?',
      ).bind(officialCommunityId, user.uid).first()
      if (!existing) {
        const officialData = parseCommunityJson(official.community_json)
        const everyoneRole = (officialData.roles as Array<Record<string, unknown>>).find((role) => role.name === '@everyone')
        const userBadges = await getUserBadges(env, user.uid)
        const roleIds = userBadges.has('owner')
          ? ['support-founder']
          : everyoneRole && typeof everyoneRole.id === 'string' ? [everyoneRole.id] : []
        await env.DB.prepare(
          'INSERT INTO community_members (community_id, firebase_uid, display_name, username, role_ids_json, joined_at) VALUES (?, ?, ?, ?, ?, ?)',
        ).bind(officialCommunityId, user.uid, 'Membre NovaCord', user.uid.slice(0, 24), JSON.stringify(roleIds), new Date().toISOString()).run()
      }
    }
  } catch (error) {
    console.error('Official community auto-membership failed.', error)
  }
  const rows = await env.DB.prepare(
    'SELECT c.owner_uid, c.community_json FROM communities c JOIN community_members m ON m.community_id = c.id WHERE m.firebase_uid = ? ORDER BY c.created_at ASC',
  ).bind(user.uid).all<{ owner_uid: string; community_json: string }>()
  return response({ communities: rows.results.map((row) => publicCommunity(parseCommunityJson(row.community_json), row.owner_uid)) })
}

async function searchAllCommunities(env: Env, user: AuthenticatedUser, data: Record<string, unknown>): Promise<Response> {
  await requireGlobalCommunityManager(env, user)
  const query = typeof data.query === 'string' ? data.query.trim().slice(0, 80) : ''
  if (query.length < 2) throw new HttpError(400, 'Saisis au moins deux caractères pour rechercher un serveur.')
  const rows = await env.DB.prepare(
    `SELECT owner_uid, community_json FROM communities
     WHERE json_valid(community_json)
       AND (instr(lower(json_extract(community_json, '$.name')), lower(?)) > 0
         OR instr(lower(id), lower(?)) > 0)
     ORDER BY created_at DESC LIMIT 50`,
  ).bind(query, query).all<{ owner_uid: string; community_json: string }>()
  return response({
    communities: rows.results.map((row) => publicCommunity(parseCommunityJson(row.community_json), row.owner_uid)),
  })
}

async function publicCommunityDirectory(env: Env, data: Record<string, unknown>): Promise<Response> {
  const query = typeof data.query === 'string' ? data.query.trim().slice(0, 50) : ''
  if (!Number.isSafeInteger(data.offset) || Number(data.offset) < 0) throw new HttpError(400, 'Page de l’annuaire invalide.')
  const offset = Number(data.offset)
  const rows = await env.DB.prepare(
    `SELECT c.id, c.community_json, (SELECT COUNT(*) FROM community_members m WHERE m.community_id = c.id) AS member_count
     FROM community_directory d JOIN communities c ON c.id = d.community_id
     WHERE instr(lower(json_extract(c.community_json, '$.name')), lower(?)) > 0
     ORDER BY d.published_at DESC, c.id ASC LIMIT 31 OFFSET ?`,
  ).bind(query, offset).all<{ id: string; community_json: string; member_count: number }>()
  return response({
    communities: rows.results.slice(0, 30).map((row) => {
      const community = parseCommunityJson(row.community_json)
      return {
        id: row.id,
        name: community.name,
        color: community.color,
        description: community.description ?? '',
        icon: community.icon ?? '',
        memberCount: row.member_count,
      }
    }),
    hasMore: rows.results.length > 30,
  })
}

async function generateCommunityBlueprint(env: Env, user: AuthenticatedUser, data: Record<string, unknown>): Promise<Response> {
  const prompt = typeof data.prompt === 'string' ? data.prompt.trim() : ''
  if (prompt.length < 10 || prompt.length > 600) throw new HttpError(400, 'Décris ton serveur en 10 à 600 caractères.')
  if (!env.AI) throw new HttpError(503, 'La création par IA n’est pas configurée.')
  const day = new Date().toISOString().slice(0, 10)
  for (const [key, limit] of [[`user:${user.uid}`, 5], ['global', 200]] as const) {
    const usage = await env.DB.prepare(
      `INSERT INTO community_ai_usage (usage_key, usage_day, requests) VALUES (?, ?, 1)
       ON CONFLICT (usage_key, usage_day) DO UPDATE SET requests = requests + 1 WHERE requests < ?`,
    ).bind(key, day, limit).run()
    if (!usage.meta.changes) throw new HttpError(429, 'La limite quotidienne de créations par IA est atteinte. Réessaie demain.')
  }
  const schema = {
    type: 'object',
    properties: {
      categories: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } },
      channels: { type: 'array', items: { type: 'object', properties: {
        name: { type: 'string' }, type: { type: 'string', enum: ['text', 'voice'] }, category: { type: 'integer' },
      }, required: ['name', 'type', 'category'] } },
      roles: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } },
    },
    required: ['categories', 'channels', 'roles'],
  }
  let output: unknown
  try {
    output = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
      messages: [
        { role: 'system', content: 'Propose en français un plan de serveur de discussion. Réponds avec le JSON demandé : au maximum 6 catégories, 16 salons et 8 rôles. Chaque salon est text ou voice ; category est l’indice de sa catégorie à partir de 0, ou -1 sans catégorie. Prévois au moins un salon. Ne crée pas de rôle @everyone ou Administrateur. Ne produis aucune permission.' },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_schema', json_schema: schema },
      max_tokens: 1200,
    })
  } catch {
    console.error('Échec de la génération du plan de serveur par Workers AI.')
    throw new HttpError(502, 'L’IA n’a pas pu générer le serveur. Réessaie ou passe cette étape.')
  }
  let blueprint: unknown = isRecord(output) ? output.response : null
  if (typeof blueprint === 'string') {
    try { blueprint = JSON.parse(blueprint) } catch {
      throw new HttpError(502, 'L’IA a renvoyé un plan illisible. Réessaie ou passe cette étape.')
    }
  }
  if (!isCommunityBlueprint(blueprint)) throw new HttpError(502, 'L’IA a renvoyé un plan invalide. Réessaie ou passe cette étape.')
  return response({ blueprint })
}

async function communityDirectorySettings(env: Env, user: AuthenticatedUser, data: Record<string, unknown>): Promise<Response> {
  const communityId = typeof data.communityId === 'string' ? data.communityId : ''
  const community = await getCommunity(env, communityId)
  if (community.owner_uid !== user.uid) throw new HttpError(403, 'Seul le propriétaire peut gérer la publication du serveur.')
  if (data.published !== undefined) {
    if (typeof data.published !== 'boolean') throw new HttpError(400, 'Visibilité du serveur invalide.')
    if (data.published) {
      await env.DB.prepare('INSERT OR IGNORE INTO community_directory (community_id, published_at) VALUES (?, ?)')
        .bind(communityId, new Date().toISOString()).run()
    } else {
      await env.DB.prepare('DELETE FROM community_directory WHERE community_id = ?').bind(communityId).run()
    }
  }
  const published = await env.DB.prepare('SELECT community_id FROM community_directory WHERE community_id = ?')
    .bind(communityId).first()
  return response({ published: Boolean(published) })
}

async function joinPublicCommunity(env: Env, user: AuthenticatedUser, data: Record<string, unknown>): Promise<Response> {
  const communityId = typeof data.communityId === 'string' ? data.communityId : ''
  const published = await env.DB.prepare('SELECT community_id FROM community_directory WHERE community_id = ?')
    .bind(communityId).first()
  if (!published) throw new HttpError(404, 'Ce serveur n’est plus disponible dans l’annuaire.')
  const communityRow = await getCommunity(env, communityId)
  const community = parseCommunityJson(communityRow.community_json)
  const banned = await env.DB.prepare('SELECT firebase_uid FROM community_bans WHERE community_id = ? AND firebase_uid = ?')
    .bind(communityId, user.uid).first()
  if (banned) throw new HttpError(403, 'Tu es banni de ce serveur.')
  const existing = await env.DB.prepare('SELECT firebase_uid FROM community_members WHERE community_id = ? AND firebase_uid = ?')
    .bind(communityId, user.uid).first()
  if (existing) return response({ community: publicCommunity(community, communityRow.owner_uid) })
  const access = isRecord(community.access) ? community.access : {}
  if (access.requireVerifiedEmail === true && !user.emailVerified) {
    throw new HttpError(403, 'Une adresse e-mail vérifiée est requise pour rejoindre ce serveur.')
  }
  const profile = memberProfile(data, user.uid)
  const defaultRole = (community.roles as Array<Record<string, unknown>>).find((role) => role.name === '@everyone')
  const roleIds = defaultRole && typeof defaultRole.id === 'string' ? [defaultRole.id] : []
  const now = new Date().toISOString()
  const result = await env.DB.prepare(
    `INSERT OR IGNORE INTO community_members (community_id, firebase_uid, display_name, username, role_ids_json, joined_at)
     SELECT ?, ?, ?, ?, ?, ?
     WHERE EXISTS (SELECT 1 FROM community_directory WHERE community_id = ?)
       AND NOT EXISTS (SELECT 1 FROM community_bans WHERE community_id = ? AND firebase_uid = ?)`,
  ).bind(communityId, user.uid, profile.displayName, profile.username, JSON.stringify(roleIds), now, communityId, communityId, user.uid).run()
  if (!result.meta.changes) {
    const member = await env.DB.prepare('SELECT firebase_uid FROM community_members WHERE community_id = ? AND firebase_uid = ?')
      .bind(communityId, user.uid).first()
    if (!member) throw new HttpError(403, 'Impossible de rejoindre ce serveur : il est privé ou tu es banni.')
    return response({ community: publicCommunity(community, communityRow.owner_uid) })
  }
  await welcomeCommunityMember(env, communityRow, user, profile, now)
  return response({ community: publicCommunity(community, communityRow.owner_uid) })
}

async function officialCommunityInvite(env: Env, user: AuthenticatedUser): Promise<Response> {
  const badges = await getUserBadges(env, user.uid)
  if (!badges.has('owner')) throw new HttpError(403, 'Le badge Owner est nécessaire pour accéder au lien officiel.')
  const invite = await env.DB.prepare(
    'SELECT code FROM community_invites WHERE community_id = ? AND revoked = 0 AND expires_at > ? ORDER BY created_at DESC LIMIT 1',
  ).bind(officialCommunityId, new Date().toISOString()).first<{ code: string }>()
  if (!invite) throw new HttpError(503, 'Le lien du serveur officiel n’est pas disponible.')
  return response({ code: invite.code })
}

async function sendInvitationSystemMessage(
  env: Env,
  user: AuthenticatedUser,
  data: Record<string, unknown>,
): Promise<Response> {
  const communityId = typeof data.communityId === 'string' ? data.communityId : ''
  const targetUid = typeof data.targetUid === 'string' ? data.targetUid.trim() : ''
  const inviteValue = typeof data.inviteCode === 'string' ? data.inviteCode.trim().toLowerCase() : ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(communityId) || !targetUid || targetUid.length > 128 || targetUid === user.uid) {
    throw new HttpError(400, 'Les informations d’invitation sont invalides.')
  }
  const isStandardInvite = /^[A-F0-9]{16}$/i.test(inviteValue)
  const isCustomInvite = !isStandardInvite && /^[a-z0-9_-]{3,32}$/i.test(inviteValue)
  if (!isCustomInvite && !isStandardInvite) throw new HttpError(400, 'Le lien d’invitation est invalide.')
  const [community, membership, standardInvite] = await Promise.all([
    getCommunity(env, communityId),
    env.DB.prepare(
      'SELECT firebase_uid FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, user.uid).first(),
    env.DB.prepare(
      'SELECT code, community_id, created_by_uid, expires_at, max_uses, uses, revoked FROM community_invites WHERE code = ? AND community_id = ?',
    ).bind(isStandardInvite ? inviteValue.toUpperCase() : '', communityId).first<{
      code: string
      community_id: string
      created_by_uid: string
      expires_at: string
      max_uses: number
      uses: number
      revoked: number
    }>(),
  ])
  if (community.owner_uid !== user.uid) {
    await requireCommunityPermission(env, user, community, 'invites.manage')
  }
  if (community.owner_uid !== user.uid && !membership) {
    throw new HttpError(403, 'Tu dois être membre du serveur pour envoyer une invitation.')
  }
  if (isCustomInvite) {
    const customInvite = await env.DB.prepare(
      'SELECT slug, community_id, active FROM community_custom_invites WHERE slug = ? AND community_id = ?',
    ).bind(inviteValue, communityId).first<{ slug: string; community_id: string; active: number }>()
    if (!customInvite || !customInvite.active || !await getCustomInvitePermission(env, communityId)) {
      throw new HttpError(404, 'Cette invitation personnalisée est désactivée ou indisponible.')
    }
  } else if (
    !standardInvite
    || standardInvite.created_by_uid !== user.uid
    || standardInvite.revoked
    || standardInvite.uses >= standardInvite.max_uses
    || !Number.isFinite(Date.parse(standardInvite.expires_at))
    || Date.parse(standardInvite.expires_at) <= Date.now()
  ) {
    throw new HttpError(404, 'Cette invitation est invalide, expirée ou complète.')
  }
  if (!env.APP_ORIGIN) throw new HttpError(503, 'Le domaine public de NovaCord n’est pas configuré.')

  const accessToken = await getAdminAccessToken(env)
  const [senderFriendship, recipientFriendship, senderBlock, recipientBlock, senderProfile] = await Promise.all([
    getFirestoreDocument(env, accessToken, `users/${user.uid}/friends/${targetUid}`),
    getFirestoreDocument(env, accessToken, `users/${targetUid}/friends/${user.uid}`),
    getFirestoreDocument(env, accessToken, `users/${user.uid}/blocked/${targetUid}`),
    getFirestoreDocument(env, accessToken, `users/${targetUid}/blocked/${user.uid}`),
    getFirestoreDocument(env, accessToken, `users/${user.uid}`),
  ])
  if (!senderFriendship || !recipientFriendship) {
    throw new HttpError(403, 'Cette invitation automatique est réservée à tes amis.')
  }
  if (senderBlock || recipientBlock) throw new HttpError(403, 'Cette invitation ne peut pas être envoyée à cette personne.')

  const conversationId = user.uid < targetUid ? `${user.uid}__${targetUid}` : `${targetUid}__${user.uid}`
  const conversationMembers = [user.uid, targetUid].sort()
  const conversation = await getFirestoreDocument(env, accessToken, `conversations/${conversationId}`)
  if (conversation) {
    const conversationFields = firestoreFields(conversation.fields ?? {})
    const members = conversationFields.members
    if (!Array.isArray(members) || members.length !== 2 || !members.includes(user.uid) || !members.includes(targetUid)) {
      throw new HttpError(409, 'La conversation privée ne correspond pas à ces deux comptes.')
    }
    const lastMessageAt = typeof conversationFields.lastMessageAt === 'string'
      ? Date.parse(conversationFields.lastMessageAt)
      : Number.NaN
    if (Number.isFinite(lastMessageAt) && Date.now() - lastMessageAt < 1000) {
      throw new HttpError(429, 'Attends une seconde avant d’envoyer un autre message à cette personne.')
    }
  }

  const projectPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents`
  const conversationName = `${projectPath}/conversations/${encodeURIComponent(conversationId)}`
  const messageId = crypto.randomUUID()
  const sentAt = new Date().toISOString()
  const inviteUrl = `https://www.novacord.fr/?invite=${encodeURIComponent(inviteValue)}`
  const senderFields = firestoreFields(senderProfile?.fields ?? {})
  const senderName = typeof senderFields.nickname === 'string' ? senderFields.nickname.slice(0, 32) : 'un ami'
  const communityName = String(parseCommunityJson(community.community_json).name)
  const text = `${senderName} t’invite à rejoindre « ${communityName} » sur NovaCord : ${inviteUrl}`
  const fields = {
    senderUid: { stringValue: 'novacord-system' },
    author: { stringValue: 'NovaCord' },
    text: { stringValue: text },
    sentAt: { timestampValue: sentAt },
  }
  const writes = [
    {
      update: {
        name: conversationName,
        fields: {
          members: { arrayValue: { values: conversationMembers.map((uid) => ({ stringValue: uid })) } },
          ...(conversation ? {} : { createdAt: { timestampValue: sentAt } }),
          lastMessageAt: { timestampValue: sentAt },
        },
      },
      updateMask: { fieldPaths: conversation ? ['members', 'lastMessageAt'] : ['members', 'createdAt', 'lastMessageAt'] },
      currentDocument: { exists: Boolean(conversation) },
    },
    {
      update: {
        name: `${conversationName}/messages/${encodeURIComponent(messageId)}`,
        fields,
      },
      currentDocument: { exists: false },
    },
  ]
  const result = await fetch(`https://firestore.googleapis.com/v1/${projectPath}:commit`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  })
  if (!result.ok) {
    console.error('Firestore system invitation message failed.', result.status)
    throw new HttpError(502, 'NovaCord n’a pas pu envoyer le message d’invitation.')
  }
  await logCommunityAction(env, communityId, user.uid, 'invite-message-sent', 'Invitation automatique envoyée.', targetUid)
  return response({ sent: true })
}

function publicCommunity(community: Record<string, unknown>, ownerUid: string): Record<string, unknown> {
  return { ...community, ownerUid }
}

async function createCommunity(env: Env, user: AuthenticatedUser, data: Record<string, unknown>): Promise<Response> {
  const submittedCommunity = data.community
  if (!isCommunityData(submittedCommunity, 0)) throw new HttpError(400, 'Les paramètres du serveur sont invalides.')
  const community = normalizeCommunityDataPermissions(submittedCommunity)
  if (JSON.stringify(community).length > 100_000) throw new HttpError(413, 'Les paramètres du serveur sont trop volumineux.')
  const ownedCount = await env.DB.prepare(
    'SELECT COUNT(*) AS count FROM communities WHERE owner_uid = ? AND id != ?',
  ).bind(user.uid, officialCommunityId).first<{ count: number }>()
  if ((ownedCount?.count ?? 0) >= 20) throw new HttpError(429, 'Tu as atteint la limite de 20 serveurs créés.')
  const exists = await env.DB.prepare('SELECT id FROM communities WHERE id = ?').bind(community.id).first()
  if (exists) throw new HttpError(409, 'Ce serveur existe déjà.')

  const profile = memberProfile(data, user.uid)
  const now = new Date().toISOString()
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO communities (id, owner_uid, community_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    ).bind(community.id, user.uid, JSON.stringify(community), now, now),
    env.DB.prepare(
      'INSERT INTO community_members (community_id, firebase_uid, display_name, username, role_ids_json, joined_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(community.id, user.uid, profile.displayName, profile.username, JSON.stringify([]), now),
    env.DB.prepare(
      'INSERT INTO community_directory (community_id, published_at) VALUES (?, ?)',
    ).bind(community.id, now),
  ])
  await logCommunityAction(env, community.id, user.uid, 'server-created', 'Serveur créé.')
  return response({ community: publicCommunity(community, user.uid) })
}

async function updateCommunity(env: Env, user: AuthenticatedUser, data: Record<string, unknown>): Promise<Response> {
  const submittedCommunity = data.community
  if (!isCommunityData(submittedCommunity)) throw new HttpError(400, 'Les paramètres du serveur sont invalides.')
  const community = normalizeCommunityDataPermissions(submittedCommunity)
  if (JSON.stringify(community).length > 100_000) throw new HttpError(413, 'Les paramètres du serveur sont trop volumineux.')
  const existing = await getCommunity(env, community.id)
  const existingData = parseCommunityJson(existing.community_json)
  const existingRoles = existingData.roles as CommunityRoleConfiguration[]
  const requestedRoles = community.roles as CommunityRoleConfiguration[]
  const communityForStorage = { ...community }
  delete communityForStorage.ownerUid
  const everyoneRole = existingRoles.find((role) => role.name === '@everyone')
  const requestedEveryoneRoles = requestedRoles.filter((role) => role.name === '@everyone')
  if (everyoneRole && (
    requestedEveryoneRoles.length !== 1
    || requestedEveryoneRoles[0]?.id !== everyoneRole.id
    || requestedRoles.at(-1)?.id !== everyoneRole.id
  )) {
    throw new HttpError(400, 'Le rôle @everyone doit rester présent et au bas de la hiérarchie.')
  }
  const authorizationCommunity = { ...community }
  const authorizationExisting = { ...existingData }
  delete authorizationCommunity.ownerUid
  delete authorizationExisting.ownerUid
  const rolesChanged = JSON.stringify(community.roles) !== JSON.stringify(existingData.roles)
  const changedFields = new Set([...Object.keys(authorizationExisting), ...Object.keys(authorizationCommunity)]
    .filter((key) => JSON.stringify(authorizationExisting[key]) !== JSON.stringify(authorizationCommunity[key])))
  const allowedFields = new Set([
    'id',
    'name',
    'color',
    'channels',
    'categories',
    'roles',
    'description',
    'tag',
    'icon',
    'serverBanner',
    'activeBoostLevel',
    'boostPerks',
    'emojis',
    'stickers',
    'soundboard',
    'customSounds',
    'access',
  ])
  if ([...changedFields].some((key) => !allowedFields.has(key))) {
    throw new HttpError(400, 'Un paramètre du serveur n’est pas reconnu.')
  }
  const roleStructureChanged = JSON.stringify(existingRoles.map(({ id, name, color, icon }) => ({ id, name, color, icon })))
    !== JSON.stringify(requestedRoles.map(({ id, name, color, icon }) => ({ id, name, color, icon })))
  const existingRolesById = new Map(existingRoles.map((role) => [role.id, role]))
  const rolePermissionsChanged = requestedRoles.some((role) => {
    const previous = existingRolesById.get(role.id)
    const nextPermissions = normalizeCommunityPermissions(role.permissions).sort()
    if (!previous) return nextPermissions.length > 0
    return JSON.stringify(normalizeCommunityPermissions(previous.permissions).sort()) !== JSON.stringify(nextPermissions)
  })
  const categoriesChanged = changedFields.has('categories')
  const existingChannels = Array.isArray(existingData.channels)
    ? existingData.channels as Array<Record<string, unknown>>
    : []
  const requestedChannels = Array.isArray(community.channels)
    ? community.channels as Array<Record<string, unknown>>
    : []
  const existingChannelIds = new Set(existingChannels.map((channel) => String(channel.id)))
  const requestedChannelIds = new Set(requestedChannels.map((channel) => String(channel.id)))
  const createdChannels = requestedChannels.filter((channel) => !existingChannelIds.has(String(channel.id)))
  const deletedChannels = existingChannels.filter((channel) => !requestedChannelIds.has(String(channel.id)))
  const changedChannels = requestedChannels.filter((channel) => {
    const previous = existingChannels.find((item) => item.id === channel.id)
    return previous !== undefined && JSON.stringify(previous) !== JSON.stringify(channel)
  })
  const independentlyChangedChannels = changedChannels.filter((channel) => {
    const previous = existingChannels.find((item) => item.id === channel.id)
    if (!previous || typeof previous.categoryId !== 'string' || channel.categoryId !== undefined) return true
    const previousCategories = Array.isArray(existingData.categories) ? existingData.categories.filter(isRecord) : []
    const requestedCategories = Array.isArray(community.categories) ? community.categories.filter(isRecord) : []
    const category = previousCategories.find((item) => item.id === previous.categoryId)
    if (!category || requestedCategories.some((item) => item.id === previous.categoryId)) return true
    const inherited = previous.syncPermissions !== false && Array.isArray(category.overwrites) ? category.overwrites : []
    const existingOverwrites = Array.isArray(previous.overwrites) ? previous.overwrites : []
    const expected = {
      ...previous,
      categoryId: undefined,
      ...(inherited.length ? { overwrites: [...inherited, ...existingOverwrites] } : {}),
    }
    return JSON.stringify(expected) !== JSON.stringify(channel)
  })
  const changedOverwrites = independentlyChangedChannels.some((channel) => {
    const previous = existingChannels.find((item) => item.id === channel.id)
    return JSON.stringify(previous?.overwrites ?? []) !== JSON.stringify(channel.overwrites ?? [])
  })
  const changedVoiceSettings = independentlyChangedChannels.some((channel) => {
    const previous = existingChannels.find((item) => item.id === channel.id)
    if (!previous) return false
    return previous.userLimit !== channel.userLimit
      || previous.bitrate !== channel.bitrate
  })
  const changedPrivateAccess = independentlyChangedChannels.some((channel) => {
    const previous = existingChannels.find((item) => item.id === channel.id)
    return previous !== undefined
      && (previous.private !== channel.private
        || JSON.stringify(previous.overwrites ?? []) !== JSON.stringify(channel.overwrites ?? []))
  })

  if (roleStructureChanged) {
    await requireCommunityPermission(env, user, existing, 'roles.manage')
  }
  if (rolePermissionsChanged) {
    await requireCommunityPermission(env, user, existing, 'permissions.manage')
  }
  if (rolesChanged) {
    if (user.uid !== existing.owner_uid) {
      const actor = await env.DB.prepare(
        'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
      ).bind(community.id, user.uid).first<{ role_ids_json: string }>()
      if (!canManageCommunityRoleChanges(
        existingRoles,
        requestedRoles,
        parseRoleIds(actor?.role_ids_json ?? '[]'),
      )) {
        throw new HttpError(403, 'Tu ne peux gérer que les rôles situés sous ton rôle le plus élevé.')
      }
    }
  }
  if (categoriesChanged) {
    await requireOneOfCommunityPermissions(env, user, existing, [
      'channels.manage',
      'channels.manage_categories',
    ])
  }
  if (createdChannels.length > 0) {
    await requireOneOfCommunityPermissions(env, user, existing, [
      'channels.manage',
      'channels.create',
      'channels.duplicate',
    ])
  }
  if (deletedChannels.length > 0) {
    await requireOneOfCommunityPermissions(env, user, existing, [
      'channels.manage',
      'channels.delete',
    ])
  }
  if (independentlyChangedChannels.length > 0) {
    await requireOneOfCommunityPermissions(env, user, existing, [
      'channels.manage',
      'channels.edit',
      'channels.move',
      'channels.manage_settings',
    ])
  }
  if (changedOverwrites) {
    await requireOneOfCommunityPermissions(env, user, existing, [
      'channels.manage',
      'channels.permissions.edit',
      'channels.manage_overwrites',
    ])
  }
  if (changedPrivateAccess) {
    await requireOneOfCommunityPermissions(env, user, existing, [
      'channels.manage',
      'channels.access.manage_private',
      'channels.permissions.edit',
    ])
  }
  if (changedVoiceSettings) {
    await requireOneOfCommunityPermissions(env, user, existing, [
      'channels.manage',
      'voice.manage',
      'voice.change_limit',
    ])
  }
  if (['name', 'access', 'activeBoostLevel'].some((key) => changedFields.has(key))) {
    await requireCommunityPermission(env, user, existing, 'settings.manage')
  }
  if (['color', 'description', 'tag', 'icon', 'serverBanner', 'emojis', 'stickers', 'soundboard', 'customSounds', 'boostPerks']
    .some((key) => changedFields.has(key))) {
    await requireCommunityPermission(env, user, existing, 'customization.manage')
  }

  const boostCount = await env.DB.prepare(
    'SELECT COUNT(*) AS count FROM community_boost_allocations WHERE community_id = ?',
  ).bind(community.id).first<{ count: number }>()
  const earnedLevel = getCommunityBoostLevel(boostCount?.count ?? 0)
  const requestedLevel = typeof community.activeBoostLevel === 'number' ? community.activeBoostLevel : 0
  const existingLevel = typeof existingData.activeBoostLevel === 'number' ? existingData.activeBoostLevel : 0
  if (isRecord(community.boostPerks)) {
    const count = boostCount?.count ?? 0
    if ((community.boostPerks.serverTag || community.boostPerks.badgePack || community.boostPerks.roleStyles)
      && count < 2) {
      throw new HttpError(403, 'Un minimum de 2 boosts est requis pour ces avantages.')
    }
    if ((community.boostPerks.serverTag || community.boostPerks.roleStyles) && count < 3) {
      throw new HttpError(403, 'Un minimum de 3 boosts est requis pour cet avantage.')
    }
  }
  if (requestedLevel > earnedLevel && requestedLevel > existingLevel) {
    throw new HttpError(403, 'Ce niveau de boosts n’est pas encore débloqué.')
  }
  const activeLevel = Math.min(requestedLevel, earnedLevel)
  const limits = getCommunityBoostLimits(activeLevel)
  const newEmojis = Array.isArray(community.emojis) ? community.emojis.length : 0
  const oldEmojis = Array.isArray(existingData.emojis) ? existingData.emojis.length : 0
  const newStickers = Array.isArray(community.stickers) ? community.stickers.length : 0
  const oldStickers = Array.isArray(existingData.stickers) ? existingData.stickers.length : 0
  const newSounds = Array.isArray(community.soundboard) ? community.soundboard.length : 0
  const oldSounds = Array.isArray(existingData.soundboard) ? existingData.soundboard.length : 0
  if ((newEmojis > limits.emojiLimit && newEmojis > oldEmojis)
    || (newStickers > limits.stickerLimit && newStickers > oldStickers)
    || (newSounds > limits.soundboardSlots && newSounds > oldSounds)) {
    throw new HttpError(403, 'Un niveau de boosts supérieur est requis pour augmenter cette capacité.')
  }
  if (typeof community.serverBanner === 'string'
    && community.serverBanner !== existingData.serverBanner
    && activeLevel < 3) {
    throw new HttpError(403, 'La bannière du serveur est débloquée au niveau 3 (14 boosts).')
  }
  const statements = [env.DB.prepare(
    'UPDATE communities SET community_json = ?, updated_at = ? WHERE id = ?',
  ).bind(JSON.stringify(communityForStorage), new Date().toISOString(), community.id)]
  if (rolesChanged) {
    const nextRoleIds = new Set(requestedRoles.map((role) => role.id))
    const removedRoleIds = existingRoles
      .filter((role) => !nextRoleIds.has(role.id))
      .map((role) => role.id)
    if (removedRoleIds.length > 0) {
      const placeholders = removedRoleIds.map(() => '?').join(', ')
      statements.push(env.DB.prepare(
        `UPDATE community_members
         SET role_ids_json = CASE
           WHEN json_valid(role_ids_json) THEN COALESCE((
             SELECT json_group_array(assigned_role.value)
             FROM json_each(community_members.role_ids_json) AS assigned_role
             WHERE assigned_role.value NOT IN (${placeholders})
           ), '[]')
           ELSE '[]'
         END
         WHERE community_id = ?
           AND (NOT json_valid(role_ids_json) OR EXISTS (
             SELECT 1 FROM json_each(community_members.role_ids_json) AS assigned_role
             WHERE assigned_role.value IN (${placeholders})
           ))`,
      ).bind(...removedRoleIds, community.id, ...removedRoleIds))
    }
  }
  await env.DB.batch(statements)
  if (roleStructureChanged) {
    await logCommunityAction(env, community.id, user.uid, 'roles-updated', 'La hiérarchie des rôles a été modifiée.')
  }
  if (rolePermissionsChanged) {
    await logCommunityAction(env, community.id, user.uid, 'role-permissions-updated', 'Les permissions des rôles ont été modifiées.')
  }
  if ([...changedFields].some((key) => key !== 'roles' && key !== 'channels')) {
    await logCommunityAction(env, community.id, user.uid, 'settings-updated', 'Paramètres du serveur modifiés.')
  }
  return response({ community: publicCommunity(communityForStorage, existing.owner_uid) })
}

async function deleteCommunity(env: Env, user: AuthenticatedUser, data: Record<string, unknown>): Promise<Response> {
  const communityId = typeof data.communityId === 'string' ? data.communityId : ''
  const community = await getCommunity(env, communityId)
  if (community.owner_uid !== user.uid) await requireGlobalCommunityManager(env, user)
  const communityName = String(parseCommunityJson(community.community_json).name)
  const now = new Date().toISOString()
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO global_staff_audit_logs (id, actor_uid, target_type, target_id, details, action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).bind(crypto.randomUUID(), user.uid, 'community', communityId, `Serveur « ${communityName} » supprimé.`, 'community-deleted', now),
    env.DB.prepare('DELETE FROM communities WHERE id = ?').bind(communityId),
  ])
  return response({ deleted: true })
}

function normalizeCustomInviteSlug(value: unknown): string {
  const slug = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(slug)) {
    throw new HttpError(400, 'Le nom personnalisé doit contenir 3 à 32 caractères : lettres minuscules, chiffres, tirets ou tirets bas.')
  }
  return slug
}

async function getCustomInvitePermission(env: Env, communityId: string): Promise<boolean> {
  const permission = await env.DB.prepare(
    'SELECT allowed FROM community_custom_invite_permissions WHERE community_id = ?',
  ).bind(communityId).first<{ allowed: number }>()
  return permission?.allowed === 1
}

async function previewCustomCommunityInvite(
  env: Env,
  data: Record<string, unknown>,
): Promise<Response> {
  const slug = normalizeCustomInviteSlug(data.slug)
  const invite = await env.DB.prepare(
    'SELECT slug, community_id, active, uses, unique_uses FROM community_custom_invites WHERE slug = ?',
  ).bind(slug).first<{ slug: string; community_id: string; active: number; uses: number; unique_uses: number }>()
  if (!invite) throw new HttpError(404, 'Cette invitation personnalisée n’est plus disponible.')
  if (!await getCustomInvitePermission(env, invite.community_id)) {
    throw new HttpError(404, 'Cette invitation personnalisée n’est plus disponible.')
  }
  if (!invite.active) throw new HttpError(404, 'Cette invitation personnalisée est actuellement désactivée.')
  const community = await getCommunity(env, invite.community_id)
  const parsed = parseCommunityJson(community.community_json)
  return response({
    invite: {
      slug: invite.slug,
      communityId: invite.community_id,
      communityName: String(parsed.name ?? 'Serveur NovaCord'),
      communityIcon: typeof parsed.icon === 'string' ? parsed.icon : '',
      communityColor: typeof parsed.color === 'string' ? parsed.color : '#806cff',
      uses: invite.uses,
      uniqueUses: invite.unique_uses,
      active: true,
    },
  })
}

async function joinCustomCommunityInvite(
  env: Env,
  user: AuthenticatedUser,
  data: Record<string, unknown>,
): Promise<Response> {
  const slug = normalizeCustomInviteSlug(data.slug)
  const invite = await env.DB.prepare(
    'SELECT slug, community_id, active FROM community_custom_invites WHERE slug = ?',
  ).bind(slug).first<{ slug: string; community_id: string; active: number }>()
  if (!invite || !invite.active || !await getCustomInvitePermission(env, invite.community_id)) {
    throw new HttpError(404, 'Cette invitation personnalisée n’est plus disponible.')
  }
  const banned = await env.DB.prepare(
    'SELECT firebase_uid FROM community_bans WHERE community_id = ? AND firebase_uid = ?',
  ).bind(invite.community_id, user.uid).first()
  if (banned) throw new HttpError(403, 'Tu es banni de ce serveur.')
  const community = await getCommunity(env, invite.community_id)
  const existing = await env.DB.prepare(
    'SELECT firebase_uid FROM community_members WHERE community_id = ? AND firebase_uid = ?',
  ).bind(invite.community_id, user.uid).first()
  const now = new Date().toISOString()
  if (!existing) {
    const displayName = typeof data.displayName === 'string' ? data.displayName.trim().slice(0, 32) : 'Membre'
    const username = typeof data.username === 'string' ? data.username.trim().slice(0, 24) : 'membre'
    await env.DB.prepare(
      'INSERT INTO community_members (community_id, firebase_uid, display_name, username, role_ids_json, joined_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(invite.community_id, user.uid, displayName, username, '[]', now).run()
  }
  await env.DB.prepare(
    'INSERT OR IGNORE INTO community_custom_invite_uses (slug, firebase_uid, used_at) VALUES (?, ?, ?)',
  ).bind(slug, user.uid, now).run()
  await env.DB.prepare(
    'UPDATE community_custom_invites SET uses = uses + 1, unique_uses = (SELECT COUNT(*) FROM community_custom_invite_uses WHERE slug = ?), updated_at = ? WHERE slug = ?',
  ).bind(slug, now, slug).run()
  await logCommunityAction(env, invite.community_id, user.uid, 'custom-invite-used', `Lien personnalisé « ${slug} » utilisé.`)
  return response({ community: publicCommunity(parseCommunityJson(community.community_json), community.owner_uid) })
}

async function joinCommunity(
  env: Env,
  user: AuthenticatedUser,
  data: Record<string, unknown>,
): Promise<Response> {
  const code = typeof data.code === 'string' ? data.code.trim().toUpperCase() : ''
  if (!/^[A-F0-9]{16}$/.test(code)) throw new HttpError(400, 'Le code d’invitation est invalide.')
  const invite = await env.DB.prepare(
    'SELECT code, community_id, expires_at, max_uses, uses, revoked FROM community_invites WHERE code = ?',
  ).bind(code).first<CommunityInviteRow & { community_id: string }>()
  if (
    !invite
    || invite.revoked
    || invite.uses >= invite.max_uses
    || !Number.isFinite(Date.parse(invite.expires_at))
    || Date.parse(invite.expires_at) <= Date.now()
  ) {
    throw new HttpError(404, 'Cette invitation est invalide, expirée ou complète.')
  }
  const banned = await env.DB.prepare(
    'SELECT firebase_uid FROM community_bans WHERE community_id = ? AND firebase_uid = ?',
  ).bind(invite.community_id, user.uid).first()
  if (banned) throw new HttpError(403, 'Tu es banni de ce serveur.')
  const communityRow = await getCommunity(env, invite.community_id)
  const community = parseCommunityJson(communityRow.community_json)
  const userBadges = invite.community_id === officialCommunityId
    ? await getUserBadges(env, user.uid)
    : new Set<string>()
  const existingMembership = await env.DB.prepare(
    'SELECT firebase_uid, role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
  ).bind(invite.community_id, user.uid).first<{ firebase_uid: string; role_ids_json: string }>()
  if (existingMembership) {
    if (invite.community_id === officialCommunityId && userBadges.has('owner')) {
      const currentRoleIds = parseRoleIds(existingMembership.role_ids_json)
      const normalizedRoleIds = currentRoleIds
        .filter((roleId) => roleId !== 'official-owner')
      if (!normalizedRoleIds.includes('support-founder')) {
        normalizedRoleIds.push('support-founder')
      }
      if (JSON.stringify(normalizedRoleIds) !== JSON.stringify(currentRoleIds)) {
        await env.DB.prepare(
          'UPDATE community_members SET role_ids_json = ? WHERE community_id = ? AND firebase_uid = ?',
        ).bind(JSON.stringify(normalizedRoleIds), invite.community_id, user.uid).run()
      }
    }
    return response({ community: publicCommunity(community, communityRow.owner_uid) })
  }
  const access = isRecord(community.access) ? community.access : {}
  if (access.requireVerifiedEmail === true && !user.emailVerified) {
    throw new HttpError(403, 'Une adresse e-mail vérifiée est requise pour rejoindre ce serveur.')
  }
  const profile = memberProfile(data, user.uid)
  const defaultRole = (community.roles as Array<Record<string, unknown>>).find((role) => role.name === '@everyone')
  const roleIds = invite.community_id === officialCommunityId && userBadges.has('owner')
    ? ['support-founder']
    : defaultRole && typeof defaultRole.id === 'string' ? [defaultRole.id] : []
  const now = new Date().toISOString()
  const inviteUse = await env.DB.prepare(
    'UPDATE community_invites SET uses = uses + 1 WHERE code = ? AND community_id = ? AND revoked = 0 AND uses < max_uses AND expires_at > ?',
  ).bind(code, invite.community_id, now).run()
  if (!inviteUse.meta.changes) throw new HttpError(404, 'Cette invitation est invalide, expirée ou complète.')
  await env.DB.prepare(
    'INSERT INTO community_members (community_id, firebase_uid, display_name, username, role_ids_json, joined_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).bind(invite.community_id, user.uid, profile.displayName, profile.username, JSON.stringify(roleIds), now).run()
  await welcomeCommunityMember(env, communityRow, user, profile, now)
  return response({ community: publicCommunity(community, communityRow.owner_uid) })
}

async function welcomeCommunityMember(
  env: Env,
  communityRow: CommunityRow,
  user: AuthenticatedUser,
  profile: { displayName: string; username: string },
  now: string,
): Promise<void> {
  const settings = await getServerSettings(env, communityRow)
  const welcome = isRecord(settings.welcomeSettings) ? settings.welcomeSettings : {}
  const welcomeModuleEnabled = await isNativeBotModuleEnabled(env, communityRow.id, 'welcome')
  if (welcomeModuleEnabled !== false && welcome.enabled === true && typeof welcome.channelId === 'string' && welcome.channelId) {
    const memberCountRow = await env.DB.prepare(
      'SELECT COUNT(*) AS count FROM community_members WHERE community_id = ?',
    ).bind(communityRow.id).first<{ count: number }>()
    const memberCount = memberCountRow?.count ?? 1
    const messageText = String(welcome.description ?? 'Bienvenue sur {server}.')
      .replaceAll('{user}', `@${profile.username}`)
      .replaceAll('{username}', profile.username)
      .replaceAll('{server}', String(parseCommunityJson(communityRow.community_json).name))
      .replaceAll('{memberCount}', String(memberCount))
    await env.DB.prepare(
      'INSERT INTO community_messages (id, community_id, channel_id, sender_uid, author, message_text, attachments_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(
      crypto.randomUUID(),
      communityRow.id,
      welcome.channelId,
      NOVACORD_SYSTEM_UID,
      'NovaCord',
      messageText,
      '[]',
      now,
    ).run()
  }

  await logCommunityAction(env, communityRow.id, user.uid, 'member-joined', `${profile.displayName} a rejoint le serveur.`, user.uid)
}

async function callHostingProvider(
  env: Env,
  botId: string,
  communityId: string,
  action: 'start' | 'stop' | 'restart' | 'redeploy' | 'pause' | 'resume' | 'status' | 'configure-limits' | 'sync-files',
  payload: Record<string, unknown>,
): Promise<{ ok: true; snapshot: BotHostingSnapshot } | { ok: false; error: string }> {
  if (!env.HOSTING_PROVIDER_URL || !env.HOSTING_PROVIDER_SECRET) {
    return { ok: false, error: 'Aucun orchestrateur Docker persistant n’est configuré.' }
  }
  let providerUrl: URL
  try {
    providerUrl = new URL(env.HOSTING_PROVIDER_URL)
  } catch {
    return { ok: false, error: 'L’adresse de l’orchestrateur d’hébergement est invalide.' }
  }
  if (providerUrl.protocol !== 'https:') {
    return { ok: false, error: 'L’orchestrateur d’hébergement doit être accessible en HTTPS.' }
  }
  try {
    const response = await fetch(providerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.HOSTING_PROVIDER_SECRET}`,
      },
      body: JSON.stringify({ botId, communityId, action, payload }),
      signal: AbortSignal.timeout(15_000),
    })
    const body: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      const parsed = parseBotHostingResponse(body)
      return {
        ok: false,
        error: action === 'status' || !Array.isArray(payload.variables)
          ? parsed.ok ? `Orchestrateur indisponible (${response.status}).` : parsed.error
          : `L’orchestrateur a refusé la demande (${response.status}).`,
      }
    }
    const parsed = parseBotHostingResponse(body)
    if (!parsed.ok) {
      return {
        ok: false,
        error: action === 'status' || !Array.isArray(payload.variables)
          ? parsed.error
          : 'L’orchestrateur a refusé la demande du bot.',
      }
    }
    if (action === 'configure-limits' && parsed.snapshot.limitsApplied !== true) {
      return { ok: false, error: 'Le fournisseur n’a pas confirmé l’application des limites.' }
    }
    return parsed
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error && error.name === 'TimeoutError'
        ? 'L’orchestrateur ne répond pas après 15 secondes.'
        : 'Connexion à l’orchestrateur impossible.',
    }
  }
}

async function previewCommunityInvite(
  env: Env,
  user: AuthenticatedUser,
  data: Record<string, unknown>,
): Promise<Response> {
  const code = typeof data.code === 'string' ? data.code.trim().toUpperCase() : ''
  if (!/^[A-F0-9]{16}$/.test(code)) throw new HttpError(400, 'Le code d’invitation est invalide.')
  const invite = await env.DB.prepare(
    'SELECT code, community_id, expires_at, max_uses, uses, revoked FROM community_invites WHERE code = ?',
  ).bind(code).first<CommunityInviteRow & { community_id: string }>()
  if (
    !invite
    || invite.revoked
    || invite.uses >= invite.max_uses
    || !Number.isFinite(Date.parse(invite.expires_at))
    || Date.parse(invite.expires_at) <= Date.now()
  ) {
    throw new HttpError(404, 'Cette invitation est invalide, expirée ou complète.')
  }

  const community = await getCommunity(env, invite.community_id)
  const communityData = parseCommunityJson(community.community_json)
  const [memberCount, membership, ban] = await Promise.all([
    env.DB.prepare(
      'SELECT COUNT(*) AS count FROM community_members WHERE community_id = ?',
    ).bind(community.id).first<{ count: number }>(),
    env.DB.prepare(
      'SELECT firebase_uid FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(community.id, user.uid).first(),
    env.DB.prepare(
      'SELECT firebase_uid FROM community_bans WHERE community_id = ? AND firebase_uid = ?',
    ).bind(community.id, user.uid).first(),
  ])
  return response({
    preview: {
      code,
      communityId: community.id,
      name: communityData.name,
      color: communityData.color,
      ...(typeof communityData.icon === 'string' ? { icon: communityData.icon } : {}),
      ...(typeof communityData.serverBanner === 'string' ? { serverBanner: communityData.serverBanner } : {}),
      memberCount: memberCount?.count ?? 0,
      createdAt: community.created_at,
      isMember: Boolean(membership),
      isBanned: Boolean(ban),
    },
  })
}

async function listCommunityMessages(
  env: Env,
  user: AuthenticatedUser,
  community: CommunityRow,
  data: Record<string, unknown>,
): Promise<Response> {
  const channelId = typeof data.channelId === 'string' ? data.channelId : ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(channelId)) throw new HttpError(400, 'Identifiant de salon invalide.')
  await requireCommunityPermission(env, user, community, 'channels.view')
  communityTextChannel(community, channelId)
  await requireCommunityChannelPermission(env, user, community, channelId, 'view')
  const rows = await env.DB.prepare(
    'SELECT id, sender_uid, author, message_text, attachments_json, created_at FROM community_messages WHERE community_id = ? AND channel_id = ? ORDER BY created_at DESC LIMIT 100',
  ).bind(community.id, channelId).all<CommunityMessageRow>()
  const messages = rows.results.reverse().map((row) => ({
    id: row.id,
    senderUid: row.sender_uid,
    author: row.author,
    text: row.message_text,
    createdAt: row.created_at,
    attachments: parseMessageAttachments(row.attachments_json),
  }))
  return response({ messages })
}

async function deleteCommunityMessage(
  env: Env,
  user: AuthenticatedUser,
  community: CommunityRow,
  data: Record<string, unknown>,
): Promise<Response> {
  const channelId = typeof data.channelId === 'string' ? data.channelId : ''
  const messageId = typeof data.messageId === 'string' ? data.messageId : ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(channelId) || !messageId) {
    throw new HttpError(400, 'Salon ou message invalide.')
  }
  communityTextChannel(community, channelId)
  await requireCommunityChannelPermission(env, user, community, channelId, 'view')
  const row = await env.DB.prepare(
    'SELECT sender_uid FROM community_messages WHERE id = ? AND community_id = ? AND channel_id = ?',
  ).bind(messageId, community.id, channelId).first<{ sender_uid: string }>()
  if (!row) throw new HttpError(404, 'Ce message est introuvable.')
  if (row.sender_uid === user.uid) {
    if (community.owner_uid !== user.uid) {
      await requireCommunityPermission(env, user, community, 'messages.delete_own')
    }
  } else {
    if (community.owner_uid !== user.uid) {
      const staffRoleIds = new Set(['support-founder', 'support-admin', 'support-responsible', 'support-moderator', 'support-support'])
      const member = await env.DB.prepare(
        'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
      ).bind(community.id, user.uid).first<{ role_ids_json: string }>()
      const memberRoles = parseRoleIds(member?.role_ids_json ?? '[]')
      if (!memberRoles.some((roleId) => staffRoleIds.has(roleId))) {
        await requireCommunityPermission(env, user, community, 'messages.delete_all')
      }
    }
  }
  await env.DB.prepare(
    'DELETE FROM community_messages WHERE id = ? AND community_id = ? AND channel_id = ?',
  ).bind(messageId, community.id, channelId).run()
  await logCommunityAction(
    env,
    community.id,
    user.uid,
    'message-deleted',
    `Message ${messageId} supprimé dans le salon ${channelId}.`,
  )
  return response({ deleted: true })
}

async function sendCommunityMessage(
  env: Env,
  user: AuthenticatedUser,
  community: CommunityRow,
  data: Record<string, unknown>,
): Promise<Response> {
  const channelId = typeof data.channelId === 'string' ? data.channelId : ''
  const text = typeof data.text === 'string' ? data.text.trim() : ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(channelId)) throw new HttpError(400, 'Identifiant de salon invalide.')
  if (text.length > 2000) throw new HttpError(400, 'Un message ne peut pas dépasser 2 000 caractères.')
  await requireCommunityPermission(env, user, community, 'messages.send')
  communityTextChannel(community, channelId)
  await requireCommunityChannelPermission(env, user, community, channelId, 'send_messages')
  const attachments = await validateUploadedAttachments(env, data.attachmentIds, user, {
    type: 'server',
    communityId: community.id,
    channelId,
  })
  if (!text && attachments.length === 0) throw new HttpError(400, 'Écris un message ou ajoute un fichier.')
  const member = await env.DB.prepare(
    'SELECT display_name FROM community_members WHERE community_id = ? AND firebase_uid = ?',
  ).bind(community.id, user.uid).first<{ display_name: string }>()
  if (!member) throw new HttpError(403, 'Tu ne fais pas partie de ce serveur.')
  const message = {
    id: crypto.randomUUID(),
    senderUid: user.uid,
    author: member.display_name,
    text,
    createdAt: new Date().toISOString(),
    attachments,
  }
  await env.DB.prepare(
    'INSERT INTO community_messages (id, community_id, channel_id, sender_uid, author, message_text, attachments_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).bind(
    message.id,
    community.id,
    channelId,
    message.senderUid,
    message.author,
    message.text,
    JSON.stringify(message.attachments),
    message.createdAt,
  ).run()
  if (text) {
    const bot = await env.DB.prepare(
      'SELECT id, name, enabled, code_language, code_source FROM native_bots WHERE community_id = ?',
    ).bind(community.id).first<{ id: string; name: string; enabled: number; code_language: 'javascript' | 'python'; code_source: string }>()
    if (bot?.enabled === 1) {
      const normalizedText = text.trim().replace(/^\/+/, '').trim().toLocaleLowerCase()
      const commandModule = await env.DB.prepare(
        `SELECT enabled FROM native_bot_modules
         WHERE bot_id = ? AND community_id = ? AND module_id = 'commands'`,
      ).bind(bot.id, community.id).first<{ enabled: number }>()
      if (commandModule?.enabled === 1) {
        const command = await env.DB.prepare(
          `SELECT trigger_text, response_text
           FROM native_bot_commands
           WHERE bot_id = ? AND community_id = ? AND enabled = 1
           ORDER BY length(trigger_text) DESC`,
        ).bind(bot.id, community.id).all<{ trigger_text: string; response_text: string }>()
        const matched = command.results.find((item) =>
          normalizedText === item.trigger_text.toLocaleLowerCase()
          || normalizedText.startsWith(`${item.trigger_text.toLocaleLowerCase()} `)
        )
        if (matched) {
          await env.DB.prepare(
            'INSERT INTO community_messages (id, community_id, channel_id, sender_uid, author, message_text, attachments_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          ).bind(
            crypto.randomUUID(),
            community.id,
            channelId,
            'novacord-native-bot',
            bot.name,
            matched.response_text,
            '[]',
            new Date().toISOString(),
          ).run()
        }
      }
      const automationModule = await env.DB.prepare(
        `SELECT enabled FROM native_bot_modules
         WHERE bot_id = ? AND community_id = ? AND module_id = 'automations'`,
      ).bind(bot.id, community.id).first<{ enabled: number }>()
      if (automationModule?.enabled === 1) {
        const automations = await env.DB.prepare(
          `SELECT trigger_value, actions_json
           FROM native_bot_automations
           WHERE bot_id = ? AND community_id = ? AND enabled = 1 AND trigger_type = 'message'
           ORDER BY created_at DESC`,
        ).bind(bot.id, community.id).all<{ trigger_value: string; actions_json: string }>()
        for (const automation of automations.results) {
          const triggerValue = automation.trigger_value.trim().toLocaleLowerCase()
          if (triggerValue && !normalizedText.includes(triggerValue)) continue
          let actions: unknown[] = []
          try { actions = JSON.parse(automation.actions_json) as unknown[] } catch {}
          for (const action of actions.slice(0, 5)) {
            if (!isRecord(action) || action.type !== 'send_message' || typeof action.value !== 'string') continue
            const responseText = action.value.trim().slice(0, 2000)
            if (!responseText) continue
            await env.DB.prepare(
              'INSERT INTO community_messages (id, community_id, channel_id, sender_uid, author, message_text, attachments_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            ).bind(
              crypto.randomUUID(),
              community.id,
              channelId,
              'novacord-native-bot',
              bot.name,
              responseText,
              '[]',
              new Date().toISOString(),
            ).run()
          }
        }
      }
      if (bot.code_source.trim()) {
        const codeResult = await runNativeBotCode(
          env,
          bot.id,
          community.id,
          user.uid,
          bot.code_language,
          bot.code_source,
          { type: 'message', text, channelId, authorUid: user.uid },
        )
        if (codeResult.status === 'ok' && isRecord(codeResult.result)) {
          const messages = Array.isArray(codeResult.result.messages)
            ? codeResult.result.messages.filter((item): item is string => typeof item === 'string')
            : []
          for (const responseText of messages.slice(0, 5)) {
            await env.DB.prepare(
              'INSERT INTO community_messages (id, community_id, channel_id, sender_uid, author, message_text, attachments_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            ).bind(
              crypto.randomUUID(),
              community.id,
              channelId,
              'novacord-native-bot',
              bot.name,
              responseText.trim().slice(0, 2000),
              '[]',
              new Date().toISOString(),
            ).run()
          }
        }
      }
    }
  }
  if (text) {
    const activeUserBots = await env.DB.prepare(
      `SELECT id, owner_uid, name
       FROM user_owned_bots
       WHERE community_id=? AND platform='novacord' AND enabled=1
         AND runtime_token_hash IS NOT NULL
       ORDER BY created_at ASC LIMIT 10`,
    ).bind(community.id).all<{ id: string; owner_uid: string; name: string }>()
    const eventTimestamp = new Date().toISOString()
    for (const bot of activeUserBots.results) {
      const pending = await env.DB.prepare(
        'SELECT COUNT(*) AS count FROM user_owned_bot_events WHERE bot_id=? AND processed_at IS NULL AND created_at>=?',
      ).bind(bot.id, new Date(Date.now() - 5 * 60 * 1000).toISOString()).first<{ count: number }>()
      if ((pending?.count ?? 0) >= 200) continue
      const eventId = crypto.randomUUID()
      await env.DB.prepare(
        `INSERT INTO user_owned_bot_events
          (id, bot_id, owner_uid, community_id, channel_id, event_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        eventId,
        bot.id,
        bot.owner_uid,
        community.id,
        channelId,
        JSON.stringify({
          id: eventId,
          type: 'message',
          text: message.text,
          channelId,
          authorUid: user.uid,
          authorName: message.author,
          createdAt: message.createdAt,
        }),
        eventTimestamp,
      ).run()
    }
  }
  return response({ message })
}

async function uploadAttachment(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const declaredLength = Number(request.headers.get('Content-Length') ?? 0)
  if (declaredLength > maxAttachmentSize + 65_536) {
    throw new HttpError(413, 'La limite est de 10 Mo par fichier.')
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    throw new HttpError(400, 'Le formulaire de fichier est invalide.')
  }
  const file = form.get('file')
  if (!(file instanceof File)) throw new HttpError(400, 'Sélectionne un fichier à envoyer.')
  const submittedName = file.name.split(/[\\/]/).at(-1) ?? ''
  const fileName = Array.from(submittedName, (character) => (
    character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127 ? character : ''
  )).join('').trim().slice(0, 120)
  const contentType = attachmentContentType(fileName)
  if (!fileName || !contentType) {
    throw new HttpError(415, 'Types acceptés : images, PDF, documents Office, TXT et ZIP.')
  }
  if (file.size < 1 || file.size > maxAttachmentSize) throw new HttpError(413, 'La limite est de 10 Mo par fichier.')

  const scope = form.get('scope')
  let scopeType: 'dm' | 'server'
  let communityId: string | null = null
  let channelId: string | null = null
  let recipientUid: string | null = null
  if (scope === 'dm') {
    const peerUid = form.get('peerUid')
    if (typeof peerUid !== 'string') throw new HttpError(400, 'La conversation privée est invalide.')
    await requireDirectConversationAccess(env, user.uid, peerUid)
    scopeType = 'dm'
    recipientUid = peerUid
  } else if (scope === 'server') {
    const submittedCommunityId = form.get('communityId')
    const submittedChannelId = form.get('channelId')
    if (typeof submittedCommunityId !== 'string' || typeof submittedChannelId !== 'string') {
      throw new HttpError(400, 'Le salon serveur est invalide.')
    }
    const community = await getCommunity(env, submittedCommunityId)
    await requireCommunityPermission(env, user, community, 'messages.send')
    communityTextChannel(community, submittedChannelId)
    await requireCommunityChannelPermission(env, user, community, submittedChannelId, 'send_messages')
    scopeType = 'server'
    communityId = community.id
    channelId = submittedChannelId
  } else {
    throw new HttpError(400, 'La destination du fichier est invalide.')
  }

  const id = crypto.randomUUID()
  const objectKey = `attachments/${id}`
  const createdAt = new Date().toISOString()
  await env.ATTACHMENTS.put(objectKey, file.stream(), { httpMetadata: { contentType } })
  try {
    await env.DB.prepare(
      'INSERT INTO message_attachments (id, object_key, scope_type, community_id, channel_id, sender_uid, recipient_uid, file_name, content_type, file_size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(
      id,
      objectKey,
      scopeType,
      communityId,
      channelId,
      user.uid,
      recipientUid,
      fileName,
      contentType,
      file.size,
      createdAt,
    ).run()
  } catch (error) {
    await env.ATTACHMENTS.delete(objectKey).catch((cleanupError: unknown) => {
      console.error('Could not clean up an orphaned R2 attachment.', cleanupError)
    })
    throw error
  }
  return response({ attachment: { id, name: fileName, type: contentType, size: file.size } })
}

async function downloadAttachment(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const id = new URL(request.url).searchParams.get('id') ?? ''
  if (!/^[\da-f-]{36}$/i.test(id)) throw new HttpError(400, 'Identifiant de pièce jointe invalide.')
  const attachment = await getUploadedAttachment(env, id)
  if (attachment.scope_type === 'dm') {
    const isGroupAttachment = attachment.recipient_uid?.startsWith('group_') ?? false
    const peerUid = isGroupAttachment
      ? attachment.recipient_uid
      : user.uid === attachment.sender_uid
        ? attachment.recipient_uid
        : user.uid === attachment.recipient_uid
          ? attachment.sender_uid
          : null
    if (!peerUid) throw new HttpError(403, 'Tu n’as pas accès à cette pièce jointe.')
    await requireDirectConversationAccess(env, user.uid, peerUid)
  } else {
    if (!attachment.community_id || !attachment.channel_id) {
      throw new HttpError(500, 'La destination de cette pièce jointe est invalide.')
    }
    const community = await getCommunity(env, attachment.community_id)
    await requireCommunityPermission(env, user, community, 'channels.view')
    communityTextChannel(community, attachment.channel_id)
    await requireCommunityChannelPermission(env, user, community, attachment.channel_id, 'view')
  }
  const object = await env.ATTACHMENTS.get(attachment.object_key)
  if (!object) throw new HttpError(404, 'Le fichier n’est plus disponible.')
  const safeFallbackName = attachment.file_name.replace(/[^\x20-\x7e]|["\\;]/g, '_') || 'fichier'
  const headers = new Headers({
    'Content-Type': attachment.content_type,
    'Content-Length': String(attachment.file_size),
    'Content-Disposition': `inline; filename="${safeFallbackName}"; filename*=UTF-8''${encodeURIComponent(attachment.file_name)}`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  return new Response(object.body, { headers })
}

async function handleProfileAvatarBackend(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  if (request.method === 'GET') {
    const uid = url.searchParams.get('uid') ?? ''
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) throw new HttpError(400, 'Identifiant de profil invalide.')
    const object = await env.ATTACHMENTS.get(`profiles/${uid}/avatar`)
    if (!object) throw new HttpError(404, 'Aucun avatar de profil trouvé.')
    const contentType = object.httpMetadata?.contentType ?? 'application/octet-stream'
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(contentType)) {
      throw new HttpError(415, 'Type d’avatar invalide.')
    }
    return new Response(object.body, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  }
  if (request.method !== 'POST') throw new HttpError(405, 'Méthode non autorisée.')
  const user = await authenticate(request, env)
  const declaredLength = Number(request.headers.get('Content-Length') ?? 0)
  if (declaredLength > 10 * 1024 * 1024 + 65_536) throw new HttpError(413, 'La photo de profil ne peut pas dépasser 10 Mo.')
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    throw new HttpError(400, 'Le formulaire d’avatar est invalide.')
  }
  const file = form.get('file')
  if (!(file instanceof File)) throw new HttpError(400, 'Sélectionne une photo de profil.')
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
    throw new HttpError(415, 'Formats d’avatar acceptés : PNG, JPG, WEBP ou GIF.')
  }
  if (file.size < 1 || file.size > 10 * 1024 * 1024) throw new HttpError(413, 'La photo de profil doit faire au maximum 10 Mo.')

  const objectKey = `profiles/${user.uid}/avatar`
  await env.ATTACHMENTS.put(objectKey, file.stream(), { httpMetadata: { contentType: file.type } })
  const publicUrl = `${new URL(request.url).origin}/api/backend/profile-avatar?uid=${encodeURIComponent(user.uid)}&v=${Date.now()}`
  return response({ url: publicUrl })
}

type ExternalProvider = 'spotify' | 'github' | 'youtube' | 'twitch'

class ExternalOAuthError extends Error {
  constructor(message: string, readonly reason: string) {
    super(message)
  }
}

function isExternalProvider(value: unknown): value is ExternalProvider {
  return value === 'spotify' || value === 'github' || value === 'youtube' || value === 'twitch'
}

function externalOAuthCallbackOrigin(): string {
  return 'https://www.novacord.fr'
}

function externalOAuthRedirectUri(env: Env, provider: ExternalProvider): string {
  const workerOrigin = env.WORKER_PUBLIC_URL || 'https://novacord-api.nexdeskai-support.workers.dev'
  return `${workerOrigin.replace(/\/+$/, '')}/api/oauth/${provider}/callback`
}

async function startExternalOAuth(
  env: Env,
  user: AuthenticatedUser,
  provider: ExternalProvider,
): Promise<{ authorizeUrl: string }> {
  if (provider === 'spotify' && (!env.SPOTIFY_CLIENT_ID?.trim() || !env.SPOTIFY_CLIENT_SECRET?.trim())) {
    throw new HttpError(503, 'La connexion Spotify n’est pas configurée sur NovaCord.')
  }
  const state = crypto.randomUUID()
  const now = new Date()
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000)
  await env.DB.prepare(
    'INSERT INTO external_oauth_states (state, provider, firebase_uid, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
  ).bind(state, provider, user.uid, expiresAt.toISOString(), now.toISOString()).run()
  const redirectUri = externalOAuthRedirectUri(env, provider)
  let authorizeUrl = ''
  if (provider === 'spotify') {
    authorizeUrl = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
      response_type: 'code',
      client_id: env.SPOTIFY_CLIENT_ID,
      redirect_uri: redirectUri,
      scope: 'user-read-currently-playing user-read-playback-state',
      state,
      show_dialog: 'true',
    }).toString()
  } else if (provider === 'github') {
    authorizeUrl = 'https://github.com/login/oauth/authorize?' + new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      redirect_uri: redirectUri,
      scope: 'read:user user:email',
      state,
      allow_signup: 'true',
    }).toString()
  } else if (provider === 'youtube') {
    if (!env.GOOGLE_OAUTH_CLIENT_ID?.endsWith('.apps.googleusercontent.com')) {
      throw new HttpError(503, 'Google OAuth n’est pas configuré correctement. Vérifie GOOGLE_OAUTH_CLIENT_ID.')
    }
    if (!env.GOOGLE_OAUTH_CLIENT_SECRET) {
      throw new HttpError(503, 'Google OAuth n’est pas configuré correctement. Vérifie GOOGLE_OAUTH_CLIENT_SECRET.')
    }
    authorizeUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      response_type: 'code',
      client_id: env.GOOGLE_OAUTH_CLIENT_ID,
      redirect_uri: redirectUri,
      scope: 'openid email profile https://www.googleapis.com/auth/youtube.readonly',
      state,
      access_type: 'offline',
      include_granted_scopes: 'true',
      prompt: 'consent',
    }).toString()
  } else {
    authorizeUrl = 'https://id.twitch.tv/oauth2/authorize?' + new URLSearchParams({
      response_type: 'code',
      client_id: env.TWITCH_CLIENT_ID,
      redirect_uri: redirectUri,
      scope: 'openid user:read:email',
      state,
      force_verify: 'true',
    }).toString()
  }
  if (!authorizeUrl.includes('=') || authorizeUrl.includes('client_id=&')) {
    throw new HttpError(503, `OAuth ${provider} n’est pas configuré. Ajoute les identifiants dans les variables du Worker.`)
  }
  return { authorizeUrl }
}

async function listExternalProfileConnections(env: Env, user: AuthenticatedUser): Promise<Response> {
  await env.DB.prepare(
    'DELETE FROM external_oauth_states WHERE expires_at < ?',
  ).bind(new Date().toISOString()).run()
  const rows = await env.DB.prepare(
    'SELECT provider, provider_user_id, username, display_name, avatar_url, connected_at, updated_at FROM external_profile_connections WHERE firebase_uid = ?',
  ).bind(user.uid).all<{
    provider: string
    provider_user_id: string
    username: string | null
    display_name: string | null
    avatar_url: string | null
    connected_at: string
    updated_at: string
  }>()
  const connections = await Promise.all(rows.results.map(async (row) => {
    let activity: Record<string, unknown> | null = null
    let activityError: string | null = null
    if (row.provider === 'spotify') {
      try {
        activity = await getSpotifyActivity(env, user.uid)
      } catch (error) {
        if (!(error instanceof HttpError)) throw error
        console.error('Spotify activity unavailable while listing connections.', error.message)
        activityError = error.message
      }
    }
    return {
      provider: row.provider,
      providerUserId: row.provider_user_id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      connectedAt: row.connected_at,
      updatedAt: row.updated_at,
      activity,
      activityError,
    }
  }))
  return response({
    connections,
  })
}

async function disconnectExternalProfileConnection(
  env: Env,
  user: AuthenticatedUser,
  provider: unknown,
): Promise<Response> {
  if (!isExternalProvider(provider)) throw new HttpError(400, 'Service externe invalide.')
  await env.DB.prepare(
    'DELETE FROM external_profile_connections WHERE firebase_uid = ? AND provider = ?',
  ).bind(user.uid, provider).run()
  return response({ disconnected: true, provider })
}

async function refreshSpotifyAccessToken(env: Env, firebaseUid: string, refreshToken: string): Promise<string> {
  const basic = btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`)
  const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }).toString(),
  })
  const token = await tokenResponse.json().catch(() => null) as {
    access_token?: string
    refresh_token?: string
    expires_in?: number
  } | null
  if (!tokenResponse.ok || !token?.access_token) {
    throw new HttpError(tokenResponse.status === 429 ? 429 : 502, 'Impossible de renouveler la connexion Spotify.')
  }
  const now = new Date()
  const expiresAt = new Date(now.getTime() + Math.max(60, token.expires_in ?? 3600) * 1000).toISOString()
  await env.DB.prepare(
    `UPDATE external_profile_connections
     SET access_token = ?, refresh_token = COALESCE(?, refresh_token), token_expires_at = ?, updated_at = ?
     WHERE firebase_uid = ? AND provider = 'spotify'`,
  ).bind(token.access_token, token.refresh_token ?? null, expiresAt, now.toISOString(), firebaseUid).run()
  return token.access_token
}

async function getSpotifyActivity(env: Env, firebaseUid: string): Promise<Record<string, unknown> | null> {
  const row = await env.DB.prepare(
    `SELECT access_token, refresh_token, token_expires_at
     FROM external_profile_connections
     WHERE firebase_uid = ? AND provider = 'spotify'`,
  ).bind(firebaseUid).first<{ access_token: string | null; refresh_token: string | null; token_expires_at: string | null }>()
  if (!row?.access_token) return null

  let accessToken = row.access_token
  if (row.token_expires_at && Date.parse(row.token_expires_at) <= Date.now() + 60_000 && row.refresh_token) {
    accessToken = await refreshSpotifyAccessToken(env, firebaseUid, row.refresh_token)
  }

  const response = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (response.status === 204) return null
  if (response.status === 401 && row.refresh_token) {
    accessToken = await refreshSpotifyAccessToken(env, firebaseUid, row.refresh_token)
    const retry = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (retry.status === 204) return null
    if (!retry.ok) throw new HttpError(retry.status === 429 ? 429 : 502, 'Impossible de récupérer l’activité Spotify.')
    const retryBody = await retry.json().catch(() => null) as {
      is_playing?: boolean
      item?: { name?: string; artists?: Array<{ name?: string }>; album?: { name?: string; images?: Array<{ url?: string }> }; external_urls?: { spotify?: string } }
    } | null
    if (!retryBody?.is_playing || !retryBody.item) return null
    const item = retryBody.item
    return {
      provider: 'spotify',
      title: item.name ?? 'Musique',
      artist: item.artists?.map((artist) => artist.name).filter(Boolean).join(', ') || 'Spotify',
      album: item.album?.name ?? '',
      coverUrl: item.album?.images?.[0]?.url ?? null,
      url: item.external_urls?.spotify ?? null,
    }
  }
  if (!response.ok) throw new HttpError(response.status === 429 ? 429 : 502, 'Impossible de récupérer l’activité Spotify.')
  const body = await response.json().catch(() => null) as {
    is_playing?: boolean
    item?: { name?: string; artists?: Array<{ name?: string }>; album?: { name?: string; images?: Array<{ url?: string }> }; external_urls?: { spotify?: string } }
  } | null
  if (!body?.is_playing || !body.item) return null
  const item = body.item
  return {
    provider: 'spotify',
    title: item.name ?? 'Musique',
    artist: item.artists?.map((artist) => artist.name).filter(Boolean).join(', ') || 'Spotify',
    album: item.album?.name ?? '',
    coverUrl: item.album?.images?.[0]?.url ?? null,
    url: item.external_urls?.spotify ?? null,
  }
}

async function handleExternalOAuthCallback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const providerSegment = url.pathname.split('/').filter(Boolean).at(-2) ?? ''
  if (!isExternalProvider(providerSegment)) {
    return Response.redirect(`${externalOAuthCallbackOrigin()}/?external_connection=invalid&status=failed`, 302)
  }
  const code = url.searchParams.get('code') ?? ''
  const state = url.searchParams.get('state') ?? ''
  const stateRow = await env.DB.prepare(
    'SELECT provider, firebase_uid, expires_at FROM external_oauth_states WHERE state = ?',
  ).bind(state).first<{ provider: string; firebase_uid: string; expires_at: string }>()
  if (!stateRow || stateRow.provider !== providerSegment
    || !Number.isFinite(Date.parse(stateRow.expires_at)) || Date.parse(stateRow.expires_at) <= Date.now()) {
    return Response.redirect(`${externalOAuthCallbackOrigin()}/?external_connection=${providerSegment}&status=failed&reason=expired`, 302)
  }
  if (!code) {
    const reason = url.searchParams.get('error') === 'access_denied' ? '&reason=cancelled' : ''
    return Response.redirect(`${externalOAuthCallbackOrigin()}/?external_connection=${providerSegment}&status=failed${reason}`, 302)
  }
  const redirectUri = externalOAuthRedirectUri(env, providerSegment)
  let profileUserId = ''
  let username: string | null = null
  let displayName: string | null = null
  let avatarUrl: string | null = null
  let accessToken: string | null = null
  let refreshToken: string | null = null
  let tokenExpiresAt: string | null = null
  try {
    if (providerSegment === 'github') {
      const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri: redirectUri,
        }).toString(),
      })
      const token = await tokenResponse.json() as { access_token?: string }
      if (!token.access_token) throw new Error('GitHub token missing')
      accessToken = token.access_token
      const profileResponse = await fetch('https://api.github.com/user', {
        headers: { Authorization: `Bearer ${token.access_token}`, 'User-Agent': 'NovaCord' },
      })
      const profile = await profileResponse.json() as { id?: number; login?: string; name?: string; avatar_url?: string }
      if (!profileResponse.ok || !profile.id) throw new Error('GitHub profile missing')
      profileUserId = String(profile.id)
      username = profile.login ?? null
      displayName = profile.name ?? profile.login ?? null
      avatarUrl = profile.avatar_url ?? null
    } else if (providerSegment === 'spotify') {
      const basic = btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`)
      const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }).toString(),
      })
      let token: unknown
      try {
        token = await tokenResponse.json()
      } catch {
        throw new ExternalOAuthError(`Spotify token exchange returned invalid JSON (${tokenResponse.status})`, 'spotify-token-refused')
      }
      if (!tokenResponse.ok || !isRecord(token) || typeof token.access_token !== 'string' || !token.access_token) {
        throw new ExternalOAuthError(`Spotify token exchange failed (${tokenResponse.status})`, 'spotify-token-refused')
      }
      accessToken = token.access_token
      refreshToken = typeof token.refresh_token === 'string' ? token.refresh_token : null
      const expiresIn = typeof token.expires_in === 'number' && Number.isFinite(token.expires_in) ? token.expires_in : 3600
      tokenExpiresAt = new Date(Date.now() + Math.max(60, expiresIn) * 1000).toISOString()
      const profileResponse = await fetch('https://api.spotify.com/v1/me', {
        headers: { Authorization: `Bearer ${token.access_token}` },
      })
      let profile: unknown
      try {
        profile = await profileResponse.json()
      } catch {
        if (profileResponse.status === 403) throw new ExternalOAuthError('Spotify profile access denied (403)', 'spotify-forbidden')
        throw new Error(`Spotify profile returned invalid JSON (${profileResponse.status})`)
      }
      const spotifyId = isRecord(profile)
        ? (typeof profile.account_id === 'string' && profile.account_id
          || typeof profile.id === 'string' && profile.id)
        : ''
      if (!profileResponse.ok || !isRecord(profile) || !spotifyId) {
        if (profileResponse.status === 403) {
          const message = isRecord(profile) && isRecord(profile.error) && typeof profile.error.message === 'string' ? profile.error.message : ''
          const reason = /active premium subscription required/i.test(message)
            ? 'spotify-premium-required' : 'spotify-forbidden'
          throw new ExternalOAuthError('Spotify profile access denied (403)', reason)
        }
        throw new Error(`Spotify profile failed (${profileResponse.status})`)
      }
      profileUserId = spotifyId
      username = typeof profile.id === 'string' ? profile.id : null
      displayName = typeof profile.display_name === 'string' ? profile.display_name : username
      const image = Array.isArray(profile.images) ? profile.images[0] : null
      avatarUrl = isRecord(image) && typeof image.url === 'string' ? image.url : null
    } else if (providerSegment === 'youtube') {
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: env.GOOGLE_OAUTH_CLIENT_ID,
          client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
          redirect_uri: redirectUri,
        }).toString(),
      })
      const token = await tokenResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number }
      if (!token.access_token) throw new Error('Google token missing')
      accessToken = token.access_token
      refreshToken = token.refresh_token ?? null
      tokenExpiresAt = new Date(Date.now() + Math.max(60, token.expires_in ?? 3600) * 1000).toISOString()
      const profileResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token.access_token}` },
      })
      const profile = await profileResponse.json() as { sub?: string; name?: string; picture?: string }
      if (!profileResponse.ok || !profile.sub) throw new Error('Google profile missing')
      profileUserId = profile.sub
      displayName = profile.name ?? null
      avatarUrl = profile.picture ?? null
    } else {
      const tokenResponse = await fetch('https://id.twitch.tv/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: env.TWITCH_CLIENT_ID,
          client_secret: env.TWITCH_CLIENT_SECRET,
          redirect_uri: redirectUri,
        }).toString(),
      })
      const token = await tokenResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number }
      if (!token.access_token) throw new Error('Twitch token missing')
      accessToken = token.access_token
      refreshToken = token.refresh_token ?? null
      tokenExpiresAt = new Date(Date.now() + Math.max(60, token.expires_in ?? 3600) * 1000).toISOString()
      const profileResponse = await fetch('https://api.twitch.tv/helix/users', {
        headers: { Authorization: `Bearer ${token.access_token}`, 'Client-Id': env.TWITCH_CLIENT_ID },
      })
      const profileResult = await profileResponse.json() as { data?: Array<{ id?: string; login?: string; display_name?: string; profile_image_url?: string }> }
      const profile = profileResult.data?.[0]
      if (!profileResponse.ok || !profile?.id) throw new Error('Twitch profile missing')
      profileUserId = profile.id
      username = profile.login ?? null
      displayName = profile.display_name ?? profile.login ?? null
      avatarUrl = profile.profile_image_url ?? null
    }
  } catch (error) {
    console.error(`OAuth ${providerSegment} callback failed`, error)
    const reason = error instanceof ExternalOAuthError ? `&reason=${encodeURIComponent(error.reason)}` : ''
    return Response.redirect(`${externalOAuthCallbackOrigin()}/?external_connection=${providerSegment}&status=failed${reason}`, 302)
  }
  const now = new Date().toISOString()
  await env.DB.prepare(`
    INSERT INTO external_profile_connections
      (firebase_uid, provider, provider_user_id, username, display_name, avatar_url, connected_at, updated_at, access_token, refresh_token, token_expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(firebase_uid, provider) DO UPDATE SET
      provider_user_id = excluded.provider_user_id,
      username = excluded.username,
      display_name = excluded.display_name,
      avatar_url = excluded.avatar_url,
      updated_at = excluded.updated_at,
      access_token = excluded.access_token,
      refresh_token = excluded.refresh_token,
      token_expires_at = excluded.token_expires_at
  `).bind(stateRow.firebase_uid, providerSegment, profileUserId, username, displayName, avatarUrl, now, now, accessToken, refreshToken, tokenExpiresAt).run()
  await env.DB.prepare('DELETE FROM external_oauth_states WHERE state = ?').bind(state).run()
  return Response.redirect(`${externalOAuthCallbackOrigin()}/?external_connection=${providerSegment}&status=connected`, 302)
}

async function handleProfileBannerBackend(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  if (request.method === 'GET') {
    const uid = url.searchParams.get('uid') ?? ''
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) throw new HttpError(400, 'Identifiant de profil invalide.')
    const object = await env.ATTACHMENTS.get(`profiles/${uid}/banner`)
    if (!object) throw new HttpError(404, 'Aucune bannière de profil trouvée.')
    const contentType = object.httpMetadata?.contentType ?? 'application/octet-stream'
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(contentType)) {
      throw new HttpError(415, 'Type de bannière invalide.')
    }
    return new Response(object.body, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  }
  if (request.method !== 'POST') throw new HttpError(405, 'Méthode non autorisée.')
  const user = await authenticate(request, env)
  const declaredLength = Number(request.headers.get('Content-Length') ?? 0)
  if (declaredLength > 10 * 1024 * 1024 + 65_536) throw new HttpError(413, 'La bannière ne peut pas dépasser 10 Mo.')
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    throw new HttpError(400, 'Le formulaire de bannière est invalide.')
  }
  const file = form.get('file')
  if (!(file instanceof File)) throw new HttpError(400, 'Sélectionne une bannière.')
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
    throw new HttpError(415, 'Formats de bannière acceptés : PNG, JPG, WEBP ou GIF.')
  }
  if (file.size < 1 || file.size > 10 * 1024 * 1024) throw new HttpError(413, 'La bannière doit faire au maximum 10 Mo.')
  const objectKey = `profiles/${user.uid}/banner`
  await env.ATTACHMENTS.put(objectKey, file.stream(), { httpMetadata: { contentType: file.type } })
  const publicUrl = `${new URL(request.url).origin}/api/backend/profile-banner?uid=${encodeURIComponent(user.uid)}&v=${Date.now()}`
  return response({ url: publicUrl })
}

async function handleFriendsDashboardBackend(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const pathname = new URL(request.url).pathname
  const row = await env.DB.prepare(
    'SELECT layout_json FROM user_friends_dashboard_preferences WHERE firebase_uid = ?',
  ).bind(user.uid).first<{ layout_json: string }>()
  let previous = null
  if (row?.layout_json) {
    let parsed: unknown
    try {
      parsed = JSON.parse(row.layout_json)
    } catch {
      throw new HttpError(500, 'La disposition enregistrée des widgets est invalide.')
    }
    previous = parseFriendsDashboard(parsed)
    if (!previous) throw new HttpError(500, 'La disposition enregistrée des widgets est invalide.')
  }
  if (pathname === '/api/backend/friends-dashboard/get') {
    return response({ widgets: previous })
  }
  const data = await readJson(request)
  const widgets = parseFriendsDashboard(data.widgets)
  if (!widgets) throw new HttpError(400, 'La disposition des widgets est invalide.')
  if (changesWidgetAppearance(widgets, previous ?? []) && !await getUserNitroPlan(env, user)) {
    throw new HttpError(403, 'NovaCord Nitro est nécessaire pour changer l’apparence des widgets.')
  }
  await env.DB.prepare(
    `INSERT INTO user_friends_dashboard_preferences (firebase_uid, layout_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(firebase_uid) DO UPDATE SET layout_json = excluded.layout_json, updated_at = excluded.updated_at`,
  ).bind(user.uid, JSON.stringify(widgets), new Date().toISOString()).run()
  return response({ saved: true })
}

interface PartnershipRow {
  id: string
  name: string
  description: string
  website_url: string
  discord_invite_url: string | null
  logo_key: string | null
  banner_key: string | null
  presentation_key: string | null
  enabled: number
  created_at: string
  updated_at: string
}

interface PartnershipRotationRow {
  current_partner_id: string | null
  previous_partner_id: string | null
  started_at: string | null
  expires_at: string | null
}

type PartnershipAssetName = 'logo' | 'banner' | 'presentation'
const partnershipAssetColumns: Record<PartnershipAssetName, 'logo_key' | 'banner_key' | 'presentation_key'> = {
  logo: 'logo_key',
  banner: 'banner_key',
  presentation: 'presentation_key',
}
const partnershipImageTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
const partnershipDurationMs = 24 * 60 * 60 * 1000

function randomPartnershipIndex(length: number): number {
  const range = 0x1_0000_0000
  const limit = range - (range % length)
  const value = new Uint32Array(1)
  do {
    crypto.getRandomValues(value)
  } while (value[0] >= limit)
  return value[0] % length
}

function isSafeHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

function isDiscordInviteUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:'
      && !url.username
      && !url.password
      && (url.hostname === 'discord.gg'
        || url.hostname === 'discord.com'
        || url.hostname === 'www.discord.com')
      && (url.hostname === 'discord.gg' ? /^\/[A-Za-z0-9-]+\/?$/.test(url.pathname) : /^\/invite\/[A-Za-z0-9-]+\/?$/.test(url.pathname))
  } catch {
    return false
  }
}

function partnershipAssetUrl(origin: string, partnershipId: string, asset: PartnershipAssetName, version: string): string {
  const url = new URL('/api/backend/partnership-asset', origin)
  url.searchParams.set('id', partnershipId)
  url.searchParams.set('asset', asset)
  url.searchParams.set('v', version)
  return url.toString()
}

function publicPartnership(row: PartnershipRow, origin: string): Record<string, unknown> {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    websiteUrl: row.website_url,
    discordInviteUrl: row.discord_invite_url,
    logoUrl: row.logo_key ? partnershipAssetUrl(origin, row.id, 'logo', row.updated_at) : '',
    bannerUrl: row.banner_key ? partnershipAssetUrl(origin, row.id, 'banner', row.updated_at) : '',
    presentationUrl: row.presentation_key ? partnershipAssetUrl(origin, row.id, 'presentation', row.updated_at) : '',
    enabled: row.enabled === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function getPartnershipRow(env: Env, id: string): Promise<PartnershipRow | null> {
  return env.DB.prepare(
    `SELECT id, name, description, website_url, discord_invite_url,
            logo_key, banner_key, presentation_key, enabled, created_at, updated_at
     FROM partnerships WHERE id = ?`,
  ).bind(id).first<PartnershipRow>()
}

async function getFeaturedPartnership(env: Env, origin: string): Promise<Response> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const state = await env.DB.prepare(
      'SELECT current_partner_id, previous_partner_id, started_at, expires_at FROM partnership_rotation WHERE id = 1',
    ).first<PartnershipRotationRow>()
    if (!state) throw new HttpError(503, 'La rotation des partenariats n’est pas initialisée.')

    const now = Date.now()
    if (state.current_partner_id && state.started_at && state.expires_at && Date.parse(state.expires_at) > now) {
      const current = await env.DB.prepare(
        `SELECT id, name, description, website_url, discord_invite_url,
                logo_key, banner_key, presentation_key, enabled, created_at, updated_at
         FROM partnerships
         WHERE id = ? AND enabled = 1
           AND logo_key IS NOT NULL AND banner_key IS NOT NULL AND presentation_key IS NOT NULL`,
      ).bind(state.current_partner_id).first<PartnershipRow>()
      if (current) {
        return response({
          partnership: {
            ...publicPartnership(current, origin),
            startedAt: state.started_at,
            expiresAt: state.expires_at,
          },
        })
      }
    }

    const eligible = await env.DB.prepare(
      `SELECT id, name, description, website_url, discord_invite_url,
              logo_key, banner_key, presentation_key, enabled, created_at, updated_at
       FROM partnerships
       WHERE enabled = 1 AND logo_key IS NOT NULL AND banner_key IS NOT NULL AND presentation_key IS NOT NULL
       ORDER BY created_at ASC, id ASC`,
    ).all<PartnershipRow>()
    if (!eligible.results.length) {
      if (state.current_partner_id || state.started_at || state.expires_at) {
        await env.DB.prepare(
          `UPDATE partnership_rotation
           SET previous_partner_id = COALESCE(current_partner_id, previous_partner_id),
               current_partner_id = NULL, started_at = NULL, expires_at = NULL, updated_at = ?
           WHERE id = 1 AND current_partner_id IS ? AND started_at IS ? AND expires_at IS ?`,
        ).bind(new Date(now).toISOString(), state.current_partner_id, state.started_at, state.expires_at).run()
        continue
      }
      return response({ partnership: null })
    }

    const previousId = state.current_partner_id ?? state.previous_partner_id
    const alternatives = eligible.results.filter((partnership) => partnership.id !== previousId)
    const choices = alternatives.length ? alternatives : eligible.results
    const next = choices[randomPartnershipIndex(choices.length)]
    const startedAt = new Date(now).toISOString()
    const expiresAt = new Date(now + partnershipDurationMs).toISOString()
    const rotation = await env.DB.prepare(
      `UPDATE partnership_rotation
       SET previous_partner_id = COALESCE(current_partner_id, previous_partner_id),
           current_partner_id = ?, started_at = ?, expires_at = ?, updated_at = ?
       WHERE id = 1 AND current_partner_id IS ? AND started_at IS ? AND expires_at IS ?`,
    ).bind(
      next.id,
      startedAt,
      expiresAt,
      startedAt,
      state.current_partner_id,
      state.started_at,
      state.expires_at,
    ).run()
    if (rotation.meta.changes) continue
  }
  const state = await env.DB.prepare(
    'SELECT current_partner_id, previous_partner_id, started_at, expires_at FROM partnership_rotation WHERE id = 1',
  ).first<PartnershipRotationRow>()
  if (!state?.current_partner_id || !state.started_at || !state.expires_at || Date.parse(state.expires_at) <= Date.now()) {
    throw new HttpError(503, 'Impossible de synchroniser le partenariat à la une. Réessaie.')
  }
  const current = await env.DB.prepare(
    `SELECT id, name, description, website_url, discord_invite_url,
            logo_key, banner_key, presentation_key, enabled, created_at, updated_at
     FROM partnerships
     WHERE id = ? AND enabled = 1
       AND logo_key IS NOT NULL AND banner_key IS NOT NULL AND presentation_key IS NOT NULL`,
  ).bind(state.current_partner_id).first<PartnershipRow>()
  if (!current) throw new HttpError(503, 'Le partenariat sélectionné n’est plus disponible. Réessaie.')
  return response({
    partnership: {
      ...publicPartnership(current, origin),
      startedAt: state.started_at,
      expiresAt: state.expires_at,
    },
  })
}

async function handlePartnershipBackend(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const data = await readJson(request)
  const action = typeof data.action === 'string' ? data.action : ''
  if (action === 'featured') return getFeaturedPartnership(env, new URL(request.url).origin)

  await requireStaff(env, user)
  if (action === 'list') {
    const rows = await env.DB.prepare(
      `SELECT id, name, description, website_url, discord_invite_url,
              logo_key, banner_key, presentation_key, enabled, created_at, updated_at
       FROM partnerships ORDER BY created_at DESC, id ASC`,
    ).all<PartnershipRow>()
    return response({ partnerships: rows.results.map((row) => publicPartnership(row, new URL(request.url).origin)) })
  }

  if (action === 'save') {
    if (!isRecord(data.partnership)) throw new HttpError(400, 'Les informations du partenariat sont invalides.')
    const input = data.partnership
    const id = typeof input.id === 'string' ? input.id.trim().toLowerCase() : ''
    const name = typeof input.name === 'string' ? input.name.trim() : ''
    const description = typeof input.description === 'string' ? input.description.trim() : ''
    const websiteUrl = typeof input.websiteUrl === 'string' ? input.websiteUrl.trim() : ''
    const rawDiscordUrl = typeof input.discordInviteUrl === 'string' ? input.discordInviteUrl.trim() : ''
    const enabled = input.enabled === true
    if (!/^[\da-f-]{36}$/.test(id)) throw new HttpError(400, 'Identifiant de partenariat invalide.')
    if (name.length < 2 || name.length > 80) throw new HttpError(400, 'Le nom doit contenir entre 2 et 80 caractères.')
    if (!description || description.length > 500) throw new HttpError(400, 'La description doit contenir entre 1 et 500 caractères.')
    if (!isSafeHttpsUrl(websiteUrl)) throw new HttpError(400, 'Le site web doit utiliser une adresse HTTPS valide.')
    if (rawDiscordUrl && !isDiscordInviteUrl(rawDiscordUrl)) {
      throw new HttpError(400, 'L’invitation doit être un lien Discord valide.')
    }
    if (typeof input.enabled !== 'boolean') throw new HttpError(400, 'L’état du partenariat est invalide.')

    const existing = await getPartnershipRow(env, id)
    if (enabled) {
      const assetKeys = existing
        ? [existing.logo_key, existing.banner_key, existing.presentation_key]
        : []
      if (assetKeys.length !== 3 || assetKeys.some((key) => !key)) {
        throw new HttpError(400, 'Importe le logo, la bannière et l’image de présentation avant publication.')
      }
      const assets = await Promise.all(assetKeys.map((key) => env.ATTACHMENTS.head(key as string)))
      if (assets.some((asset) => !asset)) throw new HttpError(400, 'Une image du partenariat est introuvable.')
    }

    const now = new Date().toISOString()
    await env.DB.prepare(
      `INSERT INTO partnerships
        (id, name, description, website_url, discord_invite_url, enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         description = excluded.description,
         website_url = excluded.website_url,
         discord_invite_url = excluded.discord_invite_url,
         enabled = excluded.enabled,
         updated_at = excluded.updated_at`,
    ).bind(id, name, description, websiteUrl, rawDiscordUrl || null, enabled ? 1 : 0, now, now).run()
    const saved = await getPartnershipRow(env, id)
    if (!saved) throw new HttpError(500, 'Le partenariat n’a pas été enregistré.')
    return response({ partnership: publicPartnership(saved, new URL(request.url).origin) })
  }

  if (action === 'delete') {
    const id = typeof data.id === 'string' ? data.id.trim().toLowerCase() : ''
    if (!/^[\da-f-]{36}$/.test(id)) throw new HttpError(400, 'Identifiant de partenariat invalide.')
    const existing = await getPartnershipRow(env, id)
    if (!existing) throw new HttpError(404, 'Ce partenariat n’existe plus.')
    await env.DB.prepare(
      `UPDATE partnership_rotation
       SET previous_partner_id = current_partner_id,
           current_partner_id = NULL, started_at = NULL, expires_at = NULL, updated_at = ?
       WHERE id = 1 AND current_partner_id = ?`,
    ).bind(new Date().toISOString(), id).run()
    await env.DB.prepare('DELETE FROM partnerships WHERE id = ?').bind(id).run()
    const keys = [existing.logo_key, existing.banner_key, existing.presentation_key].filter((key): key is string => Boolean(key))
    await Promise.all(keys.map((key) => env.ATTACHMENTS.delete(key)))
    return response({ deleted: true })
  }

  throw new HttpError(400, 'Action partenariat inconnue.')
}

async function uploadPartnershipAsset(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  await requireStaff(env, user)
  const declaredLength = Number(request.headers.get('Content-Length') ?? 0)
  if (declaredLength > 8 * 1024 * 1024 + 65_536) throw new HttpError(413, 'Chaque image doit faire au maximum 8 Mo.')
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    throw new HttpError(400, 'Le formulaire d’image du partenariat est invalide.')
  }
  const partnershipId = form.get('partnershipId')
  const asset = form.get('asset')
  const file = form.get('file')
  if (typeof partnershipId !== 'string' || !/^[\da-f-]{36}$/i.test(partnershipId)) {
    throw new HttpError(400, 'Identifiant de partenariat invalide.')
  }
  if (asset !== 'logo' && asset !== 'banner' && asset !== 'presentation') {
    throw new HttpError(400, 'Type d’image de partenariat invalide.')
  }
  if (!(file instanceof File)) throw new HttpError(400, 'Sélectionne une image.')
  if (!partnershipImageTypes.has(file.type)) throw new HttpError(415, 'Formats acceptés : PNG, JPG, WEBP ou GIF.')
  if (file.size < 1 || file.size > 8 * 1024 * 1024) throw new HttpError(413, 'Chaque image doit faire au maximum 8 Mo.')
  const existing = await getPartnershipRow(env, partnershipId.toLowerCase())
  if (!existing) throw new HttpError(404, 'Enregistre le partenariat avant d’importer ses images.')

  const objectKey = `partnerships/${existing.id}/${asset}/${crypto.randomUUID()}`
  await env.ATTACHMENTS.put(objectKey, file.stream(), { httpMetadata: { contentType: file.type } })
  const column = partnershipAssetColumns[asset]
  try {
    const update = await env.DB.prepare(
      `UPDATE partnerships SET ${column} = ?, updated_at = ? WHERE id = ?`,
    ).bind(objectKey, new Date().toISOString(), existing.id).run()
    if (!update.meta.changes) throw new HttpError(404, 'Le partenariat n’existe plus.')
  } catch (error) {
    await env.ATTACHMENTS.delete(objectKey).catch((cleanupError: unknown) => {
      console.error('Could not clean up an orphaned partnership image.', cleanupError)
    })
    throw error
  }
  const previousKey = existing[column]
  if (previousKey) await env.ATTACHMENTS.delete(previousKey)
  return response({
    url: partnershipAssetUrl(new URL(request.url).origin, existing.id, asset, new Date().toISOString()),
  })
}

async function servePartnershipAsset(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const id = url.searchParams.get('id') ?? ''
  const asset = url.searchParams.get('asset')
  if (!/^[\da-f-]{36}$/i.test(id) || (asset !== 'logo' && asset !== 'banner' && asset !== 'presentation')) {
    throw new HttpError(400, 'Image de partenariat invalide.')
  }
  const row = await getPartnershipRow(env, id.toLowerCase())
  const objectKey = row?.[partnershipAssetColumns[asset]]
  if (!objectKey) throw new HttpError(404, 'Cette image de partenariat n’existe pas.')
  const object = await env.ATTACHMENTS.get(objectKey)
  if (!object) throw new HttpError(404, 'Cette image de partenariat n’est plus disponible.')
  const contentType = object.httpMetadata?.contentType ?? ''
  if (!partnershipImageTypes.has(contentType)) throw new HttpError(415, 'Format d’image de partenariat non autorisé.')
  return new Response(object.body, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=900',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

async function handlePublicPartnershipAsset(request: Request, env: Env): Promise<Response> {
  try {
    if (request.method !== 'GET') return response({ error: 'Méthode non autorisée.' }, 405)
    return await servePartnershipAsset(request, env)
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    if (!(error instanceof HttpError)) console.error('Partnership image request failed.', error)
    return response({ error: error instanceof HttpError ? error.message : 'L’image de partenariat est indisponible.' }, status)
  }
}

async function handleInterfaceBackgroundBackend(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const pathname = new URL(request.url).pathname
  const nitroPlan = await getUserNitroPlan(env, user)
  if (!nitroPlan) throw new HttpError(403, 'NovaCord Nitro est nécessaire pour personnaliser l’arrière-plan.')

  if (pathname === '/api/backend/interface-background/delete') {
    const row = await env.DB.prepare(
      'SELECT object_key FROM user_interface_preferences WHERE firebase_uid = ?',
    ).bind(user.uid).first<{ object_key: string | null }>()
    if (row?.object_key) await env.ATTACHMENTS.delete(row.object_key)
    await env.DB.prepare(
      'DELETE FROM user_interface_preferences WHERE firebase_uid = ?',
    ).bind(user.uid).run()
    return response({ deleted: true })
  }

  if (pathname === '/api/backend/interface-background/preferences') {
    const data = await readJson(request)
    const fitMode = data.fitMode === 'contain' || data.fitMode === 'fill' ? data.fitMode : 'cover'
    const brightness = typeof data.brightness === 'number' ? Math.max(20, Math.min(160, Math.round(data.brightness))) : 100
    const opacity = typeof data.opacity === 'number' ? Math.max(10, Math.min(100, Math.round(data.opacity))) : 100
    const overlayOpacity = typeof data.overlayOpacity === 'number' ? Math.max(0, Math.min(90, Math.round(data.overlayOpacity))) : 45
    const existing = await env.DB.prepare(
      'SELECT object_key FROM user_interface_preferences WHERE firebase_uid = ?',
    ).bind(user.uid).first<{ object_key: string | null }>()
    await env.DB.prepare(
      `INSERT INTO user_interface_preferences
        (firebase_uid, object_key, fit_mode, brightness, opacity, overlay_opacity, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(firebase_uid) DO UPDATE SET
        fit_mode = excluded.fit_mode,
        brightness = excluded.brightness,
        opacity = excluded.opacity,
        overlay_opacity = excluded.overlay_opacity,
        updated_at = excluded.updated_at`,
    ).bind(
      user.uid,
      existing?.object_key ?? null,
      fitMode,
      brightness,
      opacity,
      overlayOpacity,
      new Date().toISOString(),
    ).run()
    return response({ saved: true })
  }

  if (pathname === '/api/backend/interface-background/get') {
    const row = await env.DB.prepare(
      `SELECT object_key, fit_mode, brightness, opacity, overlay_opacity
       FROM user_interface_preferences WHERE firebase_uid = ?`,
    ).bind(user.uid).first<{ object_key: string | null; fit_mode: 'cover' | 'contain' | 'fill'; brightness: number; opacity: number; overlay_opacity: number }>()
    if (!row?.object_key) return response({ background: null })
    const object = await env.ATTACHMENTS.get(row.object_key)
    if (!object) return response({ background: null })
    const contentType = object.httpMetadata?.contentType || 'image/png'
    const buffer = await object.arrayBuffer()
    const bytes = new Uint8Array(buffer)
    let binary = ''
    const chunkSize = 0x8000
    for (let index = 0; index < bytes.length; index += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize))
    }
    const dataUrl = `data:${contentType};base64,${btoa(binary)}`
    return response({
      background: {
        dataUrl,
        fitMode: row.fit_mode,
        brightness: row.brightness,
        opacity: row.opacity,
        overlayOpacity: row.overlay_opacity,
      },
    })
  }

  if (pathname === '/api/backend/interface-background/upload') {
    let form: FormData
    try {
      form = await request.formData()
    } catch {
      throw new HttpError(400, 'Le formulaire d’arrière-plan est invalide.')
    }
    const file = form.get('file')
    if (!(file instanceof File)) throw new HttpError(400, 'Sélectionne une image.')
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      throw new HttpError(415, 'Formats acceptés : PNG, JPG, WEBP ou GIF.')
    }
    if (file.size < 1 || file.size > 10 * 1024 * 1024) {
      throw new HttpError(413, 'L’arrière-plan doit faire au maximum 10 Mo.')
    }
    const previous = await env.DB.prepare(
      'SELECT object_key FROM user_interface_preferences WHERE firebase_uid = ?',
    ).bind(user.uid).first<{ object_key: string | null }>()
    const objectKey = `interface-backgrounds/${user.uid}/${crypto.randomUUID()}`
    await env.ATTACHMENTS.put(objectKey, file.stream(), { httpMetadata: { contentType: file.type } })
    if (previous?.object_key && previous.object_key !== objectKey) {
      await env.ATTACHMENTS.delete(previous.object_key)
    }
    await env.DB.prepare(
      `INSERT INTO user_interface_preferences
        (firebase_uid, object_key, fit_mode, brightness, opacity, overlay_opacity, updated_at)
       VALUES (?, ?, 'cover', 100, 100, 45, ?)
       ON CONFLICT(firebase_uid) DO UPDATE SET
        object_key = excluded.object_key,
        updated_at = excluded.updated_at`,
    ).bind(user.uid, objectKey, new Date().toISOString()).run()
    return response({ uploaded: true })
  }

  throw new HttpError(404, 'Action d’arrière-plan introuvable.')
}

async function handleAttachmentBackend(request: Request, env: Env) {
  try {
    if (request.method === 'POST') return await uploadAttachment(request, env)
    if (request.method === 'GET') return await downloadAttachment(request, env)
    return response({ error: 'Méthode non autorisée.' }, 405)
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    if (!(error instanceof HttpError)) console.error('Attachment request failed.', error)
    return response(
      { error: error instanceof HttpError ? error.message : 'Le service de fichiers est momentanément indisponible.' },
      status,
    )
  }
}

async function handleNativeBotPackageBackend(request: Request, env: Env): Promise<Response> {
  try {
    if (request.method !== 'POST') return response({ error: 'Méthode non autorisée.' }, 405)
    const user = await authenticate(request, env)
    const form = await request.formData()
    const communityId = form.get('communityId')
    const file = form.get('package')
    const manifestText = form.get('manifest')
    const source = form.get('source')
    const language = form.get('language')
    const entrypoint = form.get('entrypoint')
    if (typeof communityId !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(communityId)) {
      throw new HttpError(400, 'Identifiant du serveur invalide.')
    }
    if (
      !file
      || typeof file !== 'object'
      || !('name' in file)
      || !('arrayBuffer' in file)
      || typeof (file as { name?: unknown }).name !== 'string'
      || !(file as { name: string }).name.toLowerCase().endsWith('.zip')
    ) {
      throw new HttpError(400, 'Sélectionne un fichier ZIP.')
    }
    const packageFile = file as Blob & { name: string }
    if (packageFile.size > 100 * 1024 * 1024) throw new HttpError(413, 'Le package doit faire 100 Mo maximum.')
    const community = await getCommunity(env, communityId)
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare(
      'SELECT id FROM native_bots WHERE community_id = ?',
    ).bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')

    let manifest: Record<string, unknown> = {}
    if (typeof manifestText === 'string') {
      try { manifest = JSON.parse(manifestText) as Record<string, unknown> } catch {}
    }
    const fileCount = Array.isArray(manifest.files) ? manifest.files.length : 0
    const buffer = await packageFile.arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256', buffer)
    const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
    const objectKey = `native-bots/${communityId}/${bot.id}/${sha256}.zip`
    await env.ATTACHMENTS.put(objectKey, buffer, {
      httpMetadata: { contentType: 'application/zip' },
    })
    const now = new Date().toISOString()
    await env.DB.prepare(
      `INSERT INTO native_bot_packages
        (bot_id, community_id, file_name, object_key, file_size, sha256, file_count, manifest_json, imported_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(bot_id) DO UPDATE SET
        community_id = excluded.community_id,
        file_name = excluded.file_name,
        object_key = excluded.object_key,
        file_size = excluded.file_size,
        sha256 = excluded.sha256,
        file_count = excluded.file_count,
        manifest_json = excluded.manifest_json,
        imported_at = excluded.imported_at,
        updated_at = excluded.updated_at`,
    ).bind(
      bot.id,
      communityId,
      packageFile.name.slice(0, 255),
      objectKey,
      file.size,
      sha256,
      fileCount,
      JSON.stringify({
        ...manifest,
        entrypoint: typeof entrypoint === 'string' ? entrypoint : '',
      }),
      now,
      now,
    ).run()
    await env.DB.prepare('DELETE FROM native_bot_package_files WHERE bot_id = ?').bind(bot.id).run()
    if (Array.isArray(manifest.files)) {
      const inserts = manifest.files.filter((item): item is Record<string, unknown> => isRecord(item))
      for (const item of inserts) {
        const path = typeof item.path === 'string' ? item.path.slice(0, 500) : ''
        if (!path || path.includes('../') || path.startsWith('/')) continue
        await env.DB.prepare(
          `INSERT INTO native_bot_package_files
            (bot_id, community_id, path, content_type, file_size, source_code)
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).bind(
          bot.id,
          communityId,
          path,
          typeof item.contentType === 'string' ? item.contentType : 'application/octet-stream',
          typeof item.size === 'number' ? item.size : 0,
          item.sourceCode === true ? 1 : 0,
        ).run()
      }
    }
    if (language === 'javascript' || language === 'python') {
      await env.DB.prepare(
        `UPDATE native_bots
         SET code_language = ?, code_source = ?, code_status = 'draft', updated_at = ?
         WHERE id = ? AND community_id = ?`,
      ).bind(language, typeof source === 'string' ? source.slice(0, 100_000) : '', now, bot.id, communityId).run()
    }
    await addNativeBotHistory(env, bot.id, communityId, user.uid, 'package-imported', {
      fileName: packageFile.name,
      fileSize: packageFile.size,
      fileCount,
      sha256,
    })
    return response({
      package: {
        fileName: packageFile.name,
        fileSize: packageFile.size,
        sha256,
        fileCount,
        objectKey,
        entrypoint: typeof entrypoint === 'string' ? entrypoint : '',
        files: Array.isArray(manifest.files)
          ? manifest.files.filter((item): item is Record<string, unknown> => isRecord(item)).map((item) => ({
            path: typeof item.path === 'string' ? item.path : '',
            contentType: typeof item.contentType === 'string' ? item.contentType : 'application/octet-stream',
            size: typeof item.size === 'number' ? item.size : 0,
            sourceCode: item.sourceCode === true,
          }))
          : [],
        importedAt: now,
      },
    })
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    if (!(error instanceof HttpError)) console.error('Native bot package import failed.', error)
    return response({ error: error instanceof HttpError ? error.message : 'Impossible d’importer le package.' }, status)
  }
}

async function createCommunityInvite(
  env: Env,
  user: AuthenticatedUser,
  data: Record<string, unknown>,
): Promise<Response> {
  const communityId = typeof data.communityId === 'string' ? data.communityId : ''
  const community = await getCommunity(env, communityId)
  await requireCommunityPermission(env, user, community, 'invites.manage')
  const maxUses = data.maxUses === undefined ? 0 : data.maxUses
  const expiryHours = data.expiryHours === undefined ? 168 : data.expiryHours
  if (typeof maxUses !== 'number' || !Number.isInteger(maxUses) || maxUses < 0 || maxUses > 1000
    || typeof expiryHours !== 'number' || !Number.isInteger(expiryHours) || expiryHours < 1 || expiryHours > 8760) {
    throw new HttpError(400, 'Les options d’invitation sont invalides.')
  }
  const recentInviteCount = await env.DB.prepare(
    'SELECT COUNT(*) AS count FROM community_invites WHERE created_by_uid = ? AND created_at > ?',
  ).bind(user.uid, new Date(Date.now() - 60 * 60 * 1000).toISOString()).first<{ count: number }>()
  if ((recentInviteCount?.count ?? 0) >= 20) throw new HttpError(429, 'Limite de 20 invitations par heure atteinte.')
  let code = ''
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const bytes = crypto.getRandomValues(new Uint8Array(8))
    code = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase()
    try {
      await env.DB.prepare(
        'INSERT INTO community_invites (code, community_id, created_by_uid, expires_at, max_uses, uses, revoked, created_at) VALUES (?, ?, ?, ?, ?, 0, 0, ?)',
      ).bind(code, communityId, user.uid, new Date(Date.now() + expiryHours * 60 * 60 * 1000).toISOString(), maxUses || 2_147_483_647, new Date().toISOString()).run()
      break
    } catch (error) {
      if (attempt === 3) throw error
    }
  }
  const invite = await env.DB.prepare(
    'SELECT code, expires_at, max_uses, uses, revoked, created_at FROM community_invites WHERE code = ?',
  ).bind(code).first<CommunityInviteRow>()
  if (!invite) throw new Error('Invite could not be stored.')
  await logCommunityAction(env, communityId, user.uid, 'invite-created', 'Une invitation a été créée.')
  return response({ invite })
}

async function getUserBoostQuota(env: Env, user: AuthenticatedUser): Promise<number> {
  const freeNitro = await hasFreeNitroEntitlement(user.uid, user.idToken, env.FIREBASE_PROJECT_ID)
  const subscription = await env.DB.prepare(
    'SELECT plan, status, current_period_end FROM nitro_subscriptions WHERE firebase_uid = ?',
  ).bind(user.uid).first<{ plan: string | null; status: string | null; current_period_end: number | null }>()
  const paidPlan = subscription?.plan
    && (subscription.status === 'active' || subscription.status === 'trialing')
    && (subscription.current_period_end === null || subscription.current_period_end * 1000 > Date.now())
    ? subscription.plan
    : null
  return getNitroBoostQuota(paidPlan, freeNitro)
}

async function getCommunityBoostStatus(
  env: Env,
  user: AuthenticatedUser,
  communityId: string,
): Promise<{
  boosted: boolean
  boostCount: number
  count: number
  available: number
  spent: number
  total: number
  unlimited: boolean
}> {
  const total = await getUserBoostQuota(env, user)
  await env.DB.prepare(
    'DELETE FROM community_boost_allocations WHERE firebase_uid = ? AND slot > ?',
  ).bind(user.uid, total).run()
  const [mine, community, spent] = await Promise.all([
    env.DB.prepare(
      'SELECT COUNT(*) AS count FROM community_boost_allocations WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, user.uid).first<{ count: number }>(),
    env.DB.prepare(
      'SELECT COUNT(*) AS count FROM community_boost_allocations WHERE community_id = ?',
    ).bind(communityId).first<{ count: number }>(),
    env.DB.prepare(
      'SELECT COUNT(*) AS count FROM community_boost_allocations WHERE firebase_uid = ?',
    ).bind(user.uid).first<{ count: number }>(),
  ])
  const boostCount = mine?.count ?? 0
  const spentCount = spent?.count ?? 0
  return {
    boosted: boostCount > 0,
    boostCount,
    count: community?.count ?? 0,
    available: Math.max(0, total - spentCount),
    spent: spentCount,
    total,
    unlimited: false,
  }
}

function supportRoleName(roleId: string, roleName: string | undefined): 'support' | 'responsible' | 'admin' | 'founder' | null {
  const id = roleId.toLowerCase()
  const name = (roleName ?? '').toLowerCase()
  if (id.includes('founder') || name.includes('fondateur')) return 'founder'
  if (id.includes('admin') || name.includes('administrateur')) return 'admin'
  if (id.includes('responsible') || name.includes('responsable support')) return 'responsible'
  if (id.includes('support') || name === 'support') return 'support'
  return null
}

async function getCommunityRoleIds(env: Env, community: CommunityRow, uid: string): Promise<string[]> {
  if (community.owner_uid === uid) return []
  const member = await env.DB.prepare(
    'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
  ).bind(community.id, uid).first<{ role_ids_json: string }>()
  return parseRoleIds(member?.role_ids_json ?? '[]')
}

async function isSupportTicketStaff(
  env: Env,
  community: CommunityRow,
  uid: string,
): Promise<boolean> {
  if (community.owner_uid === uid) return true
  const data = parseCommunityJson(community.community_json)
  const roleIds = await getCommunityRoleIds(env, community, uid)
  const roles = Array.isArray(data.roles) ? data.roles : []
  return roleIds.some((roleId) => {
    const role = roles.find((entry: unknown) => isRecord(entry) && entry.id === roleId)
    if (!isRecord(role)) return false
    return supportRoleName(roleId, typeof role.name === 'string' ? role.name : '') !== null
  })
}

async function canAccessSupportTicket(
  env: Env,
  community: CommunityRow,
  user: AuthenticatedUser,
  ticketId: string,
): Promise<{ allowed: boolean; staff: boolean }> {
  if (community.id !== 'novacord-support') return { allowed: false, staff: false }
  const staff = await isSupportTicketStaff(env, community, user.uid)
  if (staff) return { allowed: true, staff: true }
  const participant = await env.DB.prepare(
    'SELECT uid FROM support_ticket_participants WHERE ticket_id = ? AND uid = ?',
  ).bind(ticketId, user.uid).first<{ uid: string }>()
  return { allowed: Boolean(participant), staff: false }
}

async function logSupportTicketAction(
  env: Env,
  ticketId: string,
  actorUid: string,
  action: string,
  details: string,
): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO support_ticket_history (id, ticket_id, actor_uid, action, details, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).bind(crypto.randomUUID(), ticketId, actorUid, action, details, new Date().toISOString()).run()
}

async function createSupportTicketChannel(
  env: Env,
  communityId: string,
  humanId: string,
  title: string,
): Promise<string> {
  const communityRow = await getCommunity(env, communityId)
  const communityData = parseCommunityJson(communityRow.community_json)
  const channels = Array.isArray(communityData.channels) ? communityData.channels : []
  const categories = Array.isArray(communityData.categories) ? communityData.categories : []
  let ticketsCategory = categories.find((entry) =>
    isRecord(entry) && typeof entry.id === 'string' && typeof entry.name === 'string'
    && entry.name.toLowerCase().includes('ticket')) as Record<string, unknown> | undefined
  if (!ticketsCategory) {
    ticketsCategory = { id: 'tickets-support', name: 'Tickets Support' }
    categories.push(ticketsCategory)
  }
  const channelId = `ticket-${humanId.replace(/[^A-Za-z0-9_-]/g, '-').toLowerCase()}`
  if (!channels.some((entry) => isRecord(entry) && entry.id === channelId)) {
    channels.push({
      id: channelId,
      name: humanId.toLowerCase(),
      type: 'text',
      categoryId: ticketsCategory.id,
      private: true,
      topic: `Ticket NovaCord : ${title}`,
    })
  }
  communityData.channels = channels
  communityData.categories = categories
  await env.DB.prepare(
    'UPDATE communities SET community_json = ?, updated_at = ? WHERE id = ?',
  ).bind(JSON.stringify(communityData), new Date().toISOString(), communityId).run()
  return channelId
}

async function removeSupportTicketChannel(
  env: Env,
  communityId: string,
  channelId: string | null,
): Promise<void> {
  if (!channelId) return
  const communityRow = await getCommunity(env, communityId)
  const communityData = parseCommunityJson(communityRow.community_json)
  if (Array.isArray(communityData.channels)) {
    communityData.channels = communityData.channels.filter((entry) =>
      !(isRecord(entry) && entry.id === channelId))
  }
  await env.DB.prepare(
    'UPDATE communities SET community_json = ?, updated_at = ? WHERE id = ?',
  ).bind(JSON.stringify(communityData), new Date().toISOString(), communityId).run()
}

async function addSupportNotification(
  env: Env,
  communityId: string,
  recipientUid: string,
  ticketId: string | null,
  type: string,
  title: string,
  body: string,
): Promise<void> {
  await env.DB.prepare(
    `INSERT OR IGNORE INTO support_notifications
      (id, community_id, recipient_uid, ticket_id, type, title, body, read_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
  ).bind(
    crypto.randomUUID(),
    communityId,
    recipientUid,
    ticketId,
    type,
    title,
    body,
    new Date().toISOString(),
  ).run()
}

export async function resolveChannelPermission(
  env: Env,
  community: CommunityRow,
  uid: string,
  channelId: string,
  permission: string,
): Promise<boolean> {
  if (community.owner_uid === uid) return true
  const data = parseCommunityJson(community.community_json)
  const channel = Array.isArray(data.channels)
    ? data.channels.find((entry: unknown) => isRecord(entry) && entry.id === channelId)
    : null
  if (!isRecord(channel)) return false
  const category = Array.isArray(data.categories)
    ? data.categories.find((entry: unknown) => isRecord(entry) && entry.id === channel.categoryId)
    : null
  const roleIds = await getCommunityRoleIds(env, community, uid)
  const everyone = Array.isArray(data.roles)
    ? data.roles.find((entry: unknown) => isRecord(entry) && entry.name === '@everyone')
    : null
  const effectiveRoleIds = new Set(roleIds)
  if (isRecord(everyone) && typeof everyone.id === 'string') effectiveRoleIds.add(everyone.id)

  const inherited: Array<Record<string, unknown>> = []
  if (channel.syncPermissions !== false && isRecord(category) && Array.isArray(category.overwrites)) {
    inherited.push(...category.overwrites.filter(isRecord))
  }
  const channelOverrides = Array.isArray(channel.overwrites)
    ? channel.overwrites.filter(isRecord)
    : []
  const tableOverrides = await env.DB.prepare(
    `SELECT target_type, target_id, permission, state
     FROM channel_permission_overrides
     WHERE community_id = ? AND channel_id = ?`,
  ).bind(community.id, channelId).all<{
    target_type: 'role' | 'member'
    target_id: string
    permission: string
    state: 'allow' | 'deny' | 'inherit'
  }>()

  let result: 'allow' | 'deny' | 'inherit' = 'inherit'
  const applyTargets = (overwrites: readonly Record<string, unknown>[]) => {
    for (const overwrite of overwrites) {
      if (overwrite.type === 'member' && overwrite.id === uid) {
        if (Array.isArray(overwrite.allow) && overwrite.allow.includes(permission)) result = 'allow'
        if (Array.isArray(overwrite.deny) && overwrite.deny.includes(permission)) result = 'deny'
      }
      if (overwrite.type === 'role'
        && typeof overwrite.id === 'string'
        && effectiveRoleIds.has(overwrite.id)) {
        if (Array.isArray(overwrite.allow) && overwrite.allow.includes(permission)) result = 'allow'
        if (Array.isArray(overwrite.deny) && overwrite.deny.includes(permission)) result = 'deny'
      }
    }
  }
  applyTargets(inherited)
  applyTargets(channelOverrides)
  for (const override of tableOverrides.results) {
    if (override.permission !== permission) continue
    if (override.target_type === 'member' && override.target_id === uid) result = override.state
    if (override.target_type === 'role' && effectiveRoleIds.has(override.target_id)) {
      if (override.state !== 'inherit') result = override.state
    }
  }
  if (result === 'inherit') return false
  return result === 'allow'
}

function firestoreString(value: unknown, fallback = ''): { stringValue: string } {
  return { stringValue: typeof value === 'string' ? value : fallback }
}

function firestoreInteger(value: unknown, fallback = 0): { integerValue: string } {
  const number = typeof value === 'number' && Number.isInteger(value) ? value : fallback
  return { integerValue: String(number) }
}

function firestoreDouble(value: unknown, fallback = 0): { doubleValue: number } {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return { doubleValue: number }
}

type NitroPlanId = 'perqui' | 'deluxe' | 'kaitoune'

async function getUserNitroPlan(env: Env, user: AuthenticatedUser): Promise<NitroPlanId | null> {
  const subscription = await env.DB.prepare(
    'SELECT plan, status, current_period_end FROM nitro_subscriptions WHERE firebase_uid = ?',
  ).bind(user.uid).first<{ plan: NitroPlanId | null; status: string | null; current_period_end: number | null }>()
  if (
    subscription?.plan
    && (subscription.status === 'active' || subscription.status === 'trialing')
    && (subscription.current_period_end === null || subscription.current_period_end * 1000 > Date.now())
  ) {
    return subscription.plan
  }
  if (await hasFreeNitroEntitlement(user.uid, user.idToken, env.FIREBASE_PROJECT_ID)) {
    return 'perqui'
  }
  return null
}

function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value)
}

async function updatePublicProfileViaAdmin(
  env: Env,
  user: AuthenticatedUser,
  profile: Record<string, unknown>,
): Promise<Response> {
  const name = typeof profile.name === 'string' ? profile.name.trim() : ''
  if (name.length < 2 || name.length > 32) throw new HttpError(400, 'Le pseudo public doit contenir entre 2 et 32 caractères.')

  const stringFields: Record<string, unknown> = {
    nickname: name,
    status: typeof profile.status === 'string' ? profile.status.trim().slice(0, 60) : '',
    about: typeof profile.about === 'string' ? profile.about.trim().slice(0, 190) : '',
    avatar: typeof profile.avatar === 'string'
      ? (profile.avatar.startsWith('https://') ? profile.avatar.slice(0, 2048) : profile.avatar)
      : '',
    banner: typeof profile.banner === 'string'
      ? (profile.banner.startsWith('https://') ? profile.banner.slice(0, 2048) : profile.banner)
      : '',
    avatarOverlay: typeof profile.avatarOverlay === 'string' ? profile.avatarOverlay.slice(0, 100_000) : '',
    bannerColor: typeof profile.bannerColor === 'string' ? profile.bannerColor : '#111218',
    avatarFrame: typeof profile.avatarFrame === 'string' ? profile.avatarFrame : 'none',
    avatarEffect: typeof profile.avatarEffect === 'string' ? profile.avatarEffect : 'none',
    effectColor: typeof profile.effectColor === 'string' ? profile.effectColor : '#806cff',
    nameColor: typeof profile.nameColor === 'string' ? profile.nameColor : '#ffffff',
    nameStyle: typeof profile.nameStyle === 'string' ? profile.nameStyle : 'normal',
    nameEffect: typeof profile.nameEffect === 'string' ? profile.nameEffect : 'none',
    nameGradientEnd: typeof profile.nameGradientEnd === 'string' ? profile.nameGradientEnd : '#806cff',
    nameDecoration: typeof profile.nameDecoration === 'string' ? profile.nameDecoration : 'none',
    badgeStyle: typeof profile.badgeStyle === 'string' ? profile.badgeStyle : 'subtle',
    statsStyle: typeof profile.statsStyle === 'string' ? profile.statsStyle : 'pills',
    themeColor: typeof profile.themeColor === 'string' ? profile.themeColor : '#806cff',
    textColor: typeof profile.textColor === 'string' ? profile.textColor : '#ffffff',
    cardGradientStart: typeof profile.cardGradientStart === 'string' ? profile.cardGradientStart : '#806cff',
    cardGradientEnd: typeof profile.cardGradientEnd === 'string' ? profile.cardGradientEnd : '#251c28',
    cardBorderColor: typeof profile.cardBorderColor === 'string' ? profile.cardBorderColor : '#806cff',
    cardShadow: typeof profile.cardShadow === 'string' ? profile.cardShadow : 'soft',
  }

  const integerFields: Record<string, unknown> = {
    accountLevel: typeof profile.accountLevel === 'number' ? profile.accountLevel : 1,
    nameSize: typeof profile.nameSize === 'number' ? profile.nameSize : 26,
    nameWeight: typeof profile.nameWeight === 'number' ? profile.nameWeight : 700,
    cardBorderWidth: typeof profile.cardBorderWidth === 'number' ? profile.cardBorderWidth : 1,
    cardRadius: typeof profile.cardRadius === 'number' ? profile.cardRadius : 18,
    cardOpacity: typeof profile.cardOpacity === 'number' ? profile.cardOpacity : 100,
  }

  const doubleFields: Record<string, unknown> = {
    avatarScale: typeof profile.avatarScale === 'number' ? profile.avatarScale : 1,
    avatarPositionX: typeof profile.avatarPositionX === 'number' ? profile.avatarPositionX : 50,
    avatarPositionY: typeof profile.avatarPositionY === 'number' ? profile.avatarPositionY : 50,
    bannerScale: typeof profile.bannerScale === 'number' ? profile.bannerScale : 1,
    bannerPositionX: typeof profile.bannerPositionX === 'number' ? profile.bannerPositionX : 50,
    bannerPositionY: typeof profile.bannerPositionY === 'number' ? profile.bannerPositionY : 50,
  }

  const combinedLength =
    (/^https:\/\/[^ ]+$/i.test(String(stringFields.avatar)) ? 0 : String(stringFields.avatar).length)
    + (/^https:\/\/[^ ]+$/i.test(String(stringFields.banner)) ? 0 : String(stringFields.banner).length)
    + String(stringFields.avatarOverlay).length
  if (combinedLength > 850_000) throw new HttpError(413, 'Les images du profil dépassent la limite partagée.')
  const accountLevel = Number(integerFields.accountLevel)
  if (!Number.isInteger(accountLevel) || accountLevel < 1 || accountLevel > 100) {
    throw new HttpError(400, 'Le niveau personnalisé doit être compris entre 1 et 100.')
  }
  if (profile.voiceDisplayMode !== undefined && profile.voiceDisplayMode !== 'classic' && profile.voiceDisplayMode !== 'avatar') {
    throw new HttpError(400, 'L’apparence du profil en vocal est invalide.')
  }
  if (typeof integerFields.nameSize !== 'number'
    || !Number.isInteger(integerFields.nameSize)
    || integerFields.nameSize < 18
    || integerFields.nameSize > 40
    || typeof integerFields.nameWeight !== 'number'
    || ![400, 500, 600, 700, 800, 900].includes(integerFields.nameWeight)) {
    throw new HttpError(400, 'Le style du pseudonyme est invalide.')
  }
  if (typeof integerFields.cardBorderWidth !== 'number'
    || integerFields.cardBorderWidth < 0
    || integerFields.cardBorderWidth > 3
    || typeof integerFields.cardRadius !== 'number'
    || integerFields.cardRadius < 8
    || integerFields.cardRadius > 28
    || typeof integerFields.cardOpacity !== 'number'
    || integerFields.cardOpacity < 40
    || integerFields.cardOpacity > 100) {
    throw new HttpError(400, 'Le style de la carte est invalide.')
  }
  const enumValues: Record<string, readonly string[]> = {
    avatarFrame: ['none', 'violet', 'gold'],
    avatarEffect: ['none', 'glow', 'pulse', 'orbit'],
    nameStyle: ['normal', 'bold', 'italic', 'bold-italic', 'underline', 'strike', 'small-caps', 'monospace', 'serif', 'spaced'],
    nameEffect: ['none', 'gradient', 'glow'],
    nameDecoration: ['none', 'sparkles', 'crown', 'stars', 'brackets', 'hearts', 'glitch', 'code'],
    badgeStyle: ['subtle', 'solid', 'outline'],
    statsStyle: ['pills', 'cards', 'minimal'],
    cardShadow: ['none', 'soft', 'glow'],
  }
  for (const [key, allowed] of Object.entries(enumValues)) {
    if (!allowed.includes(String(stringFields[key]))) {
      throw new HttpError(400, 'Un effet ou style du profil est invalide.')
    }
  }
  for (const key of [
    'bannerColor', 'effectColor', 'nameColor', 'nameGradientEnd', 'themeColor', 'textColor',
    'cardGradientStart', 'cardGradientEnd', 'cardBorderColor',
  ]) {
    if (!isHexColor(stringFields[key])) throw new HttpError(400, 'Une couleur du profil est invalide.')
  }

  const accessToken = await getAdminAccessToken(env)
  const existing = await getFirestoreDocument(env, accessToken, `users/${user.uid}`)
  const existingFields = existing?.fields ? firestoreFields(existing.fields) : {}
  const nitroPlan = await getUserNitroPlan(env, user)
  const premiumProfileFields = [
    'nameEffect',
    'nameColor',
    'nameGradientEnd',
    'themeColor',
    'textColor',
    'cardGradientStart',
    'cardGradientEnd',
    'cardBorderColor',
    'cardBorderWidth',
    'cardRadius',
    'cardOpacity',
    'cardShadow',
    'accountLevel',
  ] as const
  if (!nitroPlan) {
    const premiumDefaults: Record<string, unknown> = {
      nameColor: '#ffffff',
      nameGradientEnd: '#806cff',
      themeColor: '#806cff',
      textColor: '#ffffff',
      cardGradientStart: '#806cff',
      cardGradientEnd: '#251c28',
      cardBorderColor: '#806cff',
      cardBorderWidth: 1,
      cardRadius: 18,
      cardOpacity: 100,
      cardShadow: 'soft',
    }
    for (const key of premiumProfileFields) {
      if (key === 'accountLevel') {
        if (Number(integerFields.accountLevel) !== (typeof existingFields.accountLevel === 'number' ? existingFields.accountLevel : 1)) {
          throw new HttpError(403, 'Un abonnement Nitro actif est requis pour modifier ce niveau.')
        }
        continue
      }
      if (key === 'nameEffect') {
        if (String(stringFields.nameEffect) !== (typeof existingFields.nameEffect === 'string' ? existingFields.nameEffect : 'none')) {
          throw new HttpError(403, 'Le pseudo animé nécessite un abonnement Nitro actif.')
        }
        continue
      }
      const desired = key in stringFields
        ? String(stringFields[key as keyof typeof stringFields])
        : key in integerFields
          ? String(integerFields[key as keyof typeof integerFields])
          : String(premiumDefaults[key])
      const fallback = premiumDefaults[key] ?? ''
      if (desired !== String(typeof existingFields[key] === 'string' || typeof existingFields[key] === 'number'
        ? existingFields[key]
        : fallback)) {
        throw new HttpError(403, 'Cet avantage de profil nécessite un abonnement Nitro actif.')
      }
    }
  }
  const fields: Record<string, unknown> = {
    nickname: firestoreString(stringFields.nickname),
    avatar: firestoreString(stringFields.avatar),
    status: firestoreString(stringFields.status),
    about: firestoreString(stringFields.about),
    banner: firestoreString(stringFields.banner),
    bannerColor: firestoreString(stringFields.bannerColor),
    avatarOverlay: firestoreString(stringFields.avatarOverlay),
    avatarFrame: firestoreString(stringFields.avatarFrame),
    avatarEffect: firestoreString(stringFields.avatarEffect),
    effectColor: firestoreString(stringFields.effectColor),
    avatarScale: firestoreDouble(doubleFields.avatarScale, 1),
    avatarPositionX: firestoreDouble(doubleFields.avatarPositionX, 50),
    avatarPositionY: firestoreDouble(doubleFields.avatarPositionY, 50),
    bannerScale: firestoreDouble(doubleFields.bannerScale, 1),
    bannerPositionX: firestoreDouble(doubleFields.bannerPositionX, 50),
    bannerPositionY: firestoreDouble(doubleFields.bannerPositionY, 50),
    nameColor: firestoreString(stringFields.nameColor),
    nameStyle: firestoreString(stringFields.nameStyle),
    nameSize: firestoreInteger(integerFields.nameSize, 26),
    nameWeight: firestoreInteger(integerFields.nameWeight, 700),
    nameEffect: firestoreString(stringFields.nameEffect),
    nameGradientEnd: firestoreString(stringFields.nameGradientEnd),
    nameDecoration: firestoreString(stringFields.nameDecoration),
    badgeStyle: firestoreString(stringFields.badgeStyle),
    statsStyle: firestoreString(stringFields.statsStyle),
    themeColor: firestoreString(stringFields.themeColor),
    textColor: firestoreString(stringFields.textColor),
    cardGradientStart: firestoreString(stringFields.cardGradientStart),
    cardGradientEnd: firestoreString(stringFields.cardGradientEnd),
    cardBorderColor: firestoreString(stringFields.cardBorderColor),
    cardBorderWidth: firestoreInteger(integerFields.cardBorderWidth, 1),
    cardRadius: firestoreInteger(integerFields.cardRadius, 18),
    cardOpacity: firestoreInteger(integerFields.cardOpacity, 100),
    cardShadow: firestoreString(stringFields.cardShadow),
    accountLevel: firestoreInteger(integerFields.accountLevel, 1),
  }
  if (profile.voiceDisplayMode !== undefined) fields.voiceDisplayMode = firestoreString(profile.voiceDisplayMode)

  const fieldPaths = Object.keys(fields)
  if (!existing) {
    fields.username = firestoreString(existingFields.username, user.uid)
    fields.usernameLower = firestoreString(existingFields.usernameLower, user.uid.toLowerCase())
    fields.publicId = firestoreString(existingFields.publicId, '')
    fields.createdAt = firestoreString(existingFields.createdAt, new Date().toISOString())
    fields.hideFromSearch = { booleanValue: typeof existingFields.hideFromSearch === 'boolean' ? existingFields.hideFromSearch : false }
    fieldPaths.push('username', 'usernameLower', 'publicId', 'createdAt', 'hideFromSearch')
  }

  const documentPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/users/${encodeURIComponent(user.uid)}`
  const updateUrl = new URL(`https://firestore.googleapis.com/v1/${documentPath}`)
  for (const fieldPath of fieldPaths) {
    updateUrl.searchParams.append('updateMask.fieldPaths', fieldPath)
  }
  const update = await fetch(updateUrl, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  })
  if (!update.ok) {
    const details = await update.text().catch(() => '')
    console.error('Public profile Firestore update failed.', update.status, details)
    throw new HttpError(502, 'La sauvegarde du profil a échoué côté Firestore.')
  }
  return response({ updated: true })
}

function defaultServerSettings(): Record<string, unknown> {
  return {
    welcomeSettings: {
      enabled: false,
      channelId: '',
      title: 'Bienvenue',
      description: 'Bienvenue {user} sur {server}.',
      showAvatar: true,
      accentColor: '#806cff',
      imageUrl: '',
    },
    farewellSettings: {
      enabled: false,
      channelId: '',
      message: '{username} a quitté {server}.',
    },
    ticketSettings: {
      enabled: true,
      channelId: 'support-open-ticket',
      openingMessage: 'Ouvre un ticket pour obtenir de l’aide.',
      buttonLabel: 'Créer un ticket',
      categories: ['Assistance générale', 'Problème technique', 'Signalement', 'Compte et connexion', 'Paiement et Premium', 'Proposition et partenariat', 'Autre demande'],
      maxOpenPerUser: 3,
      closeConfirmation: true,
      autoCloseEnabled: false,
      inactivityDays: 7,
      transcriptsEnabled: true,
    },
    suggestionSettings: {
      enabled: false,
      channelId: '',
      welcomeMessage: 'Propose une idée à la communauté.',
      positiveVotes: true,
      negativeVotes: true,
      commentsEnabled: true,
      notificationsEnabled: true,
      statuses: ['pending', 'accepted', 'rejected', 'progress', 'completed'],
    },
    logSettings: {
      enabled: true,
      channelId: '',
      categories: {
        memberJoin: true,
        memberLeave: true,
        messageDeleted: true,
        messageEdited: true,
        profileChanged: true,
        roleChanged: true,
        permissionChanged: true,
        channelChanged: true,
        settingsChanged: true,
        moderation: true,
        ticket: true,
        suggestion: true,
        administrative: true,
      },
      retentionDays: 30,
    },
    moderationSettings: {
      enabled: true,
      warningsEnabled: true,
      sanctionsEnabled: true,
      spamProtection: true,
      suspiciousLinkProtection: true,
      abuseProtection: true,
      roleIds: [],
    },
    automationSettings: {
      enabled: false,
      scheduledMessagesEnabled: false,
      autoRepliesEnabled: false,
      notificationsEnabled: true,
      rules: [],
    },
    securitySettings: {
      enabled: true,
      antiSpam: true,
      antiFlood: true,
      suspiciousBehaviorDetection: true,
      accessAttemptLimit: 5,
      administrativeAccessRestricted: true,
      sensitiveAccessLog: true,
    },
    customizationSettings: {
      accentColor: '#806cff',
      allowServerTag: true,
      allowServerBanner: true,
      allowCustomRoles: true,
    },
  }
}

function parseServerSettings(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) return defaultServerSettings()
  const defaults = defaultServerSettings()
  for (const key of Object.keys(defaults)) {
    if (!isRecord(value[key])) continue
    const base = defaults[key]
    if (isRecord(base)) {
      defaults[key] = { ...base, ...value[key] }
    }
  }
  return defaults
}

async function getServerSettings(env: Env, community: CommunityRow): Promise<Record<string, unknown>> {
  const row = await env.DB.prepare(
    `SELECT welcome_settings, farewell_settings, ticket_settings, suggestion_settings, log_settings,
      moderation_settings, automation_settings, security_settings, customization_settings, updated_at
     FROM community_server_settings WHERE server_id = ?`,
  ).bind(community.id).first<{
    welcome_settings: string
    farewell_settings: string
    ticket_settings: string
    suggestion_settings: string
    log_settings: string
    moderation_settings: string
    automation_settings: string
    security_settings: string
    customization_settings: string
    updated_at: string
  }>()
  if (!row) {
    const defaults = defaultServerSettings()
    if (community.id === officialCommunityId) {
      defaults.welcomeSettings = {
        enabled: true,
        channelId: 'support-open-ticket',
        title: 'Bienvenue sur NovaCord Officiel',
        description: 'Bienvenue {user} sur {server}. Vous êtes le membre n°{memberCount}.',
        showAvatar: true,
        accentColor: '#806cff',
        imageUrl: '',
      }
      defaults.ticketSettings = {
        ...(isRecord(defaults.ticketSettings) ? defaults.ticketSettings : {}),
        enabled: true,
        channelId: 'support-open-ticket',
      }
    }
    return { ...defaults, serverId: community.id, updatedAt: null }
  }
  let stored: Record<string, unknown>
  try {
    stored = {
      welcomeSettings: JSON.parse(row.welcome_settings),
      farewellSettings: JSON.parse(row.farewell_settings),
      ticketSettings: JSON.parse(row.ticket_settings),
      suggestionSettings: JSON.parse(row.suggestion_settings),
      logSettings: JSON.parse(row.log_settings),
      moderationSettings: JSON.parse(row.moderation_settings),
      automationSettings: JSON.parse(row.automation_settings),
      securitySettings: JSON.parse(row.security_settings),
      customizationSettings: JSON.parse(row.customization_settings),
    }
  } catch {
    stored = {}
  }
  const settings = parseServerSettings(stored)
  if (community.id === officialCommunityId) {
    const welcome = isRecord(settings.welcomeSettings) ? settings.welcomeSettings : {}
    settings.welcomeSettings = {
      enabled: true,
      channelId: typeof welcome.channelId === 'string' && welcome.channelId ? welcome.channelId : 'support-open-ticket',
      title: typeof welcome.title === 'string' && welcome.title ? welcome.title : 'Bienvenue sur NovaCord Officiel',
      description: typeof welcome.description === 'string' && welcome.description ? welcome.description : 'Bienvenue {user} sur {server}.',
      showAvatar: welcome.showAvatar !== false,
      accentColor: typeof welcome.accentColor === 'string' ? welcome.accentColor : '#806cff',
      imageUrl: typeof welcome.imageUrl === 'string' ? welcome.imageUrl : '',
    }
  }
  return { ...settings, serverId: community.id, updatedAt: row.updated_at }
}

async function saveServerSettings(
  env: Env,
  user: AuthenticatedUser,
  community: CommunityRow,
  data: Record<string, unknown>,
): Promise<Response> {
  await requireCommunityPermission(env, user, community, 'settings.manage')
  const raw = data.settings
  if (!isRecord(raw) || JSON.stringify(raw).length > 100_000) {
    throw new HttpError(400, 'Configuration du serveur invalide.')
  }
  const settings = parseServerSettings(raw)
  const now = new Date().toISOString()
  await env.DB.prepare(
    `INSERT INTO community_server_settings
      (server_id, welcome_settings, farewell_settings, ticket_settings, suggestion_settings,
       log_settings, moderation_settings, automation_settings, security_settings, customization_settings, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(server_id) DO UPDATE SET
      welcome_settings = excluded.welcome_settings,
      farewell_settings = excluded.farewell_settings,
      ticket_settings = excluded.ticket_settings,
      suggestion_settings = excluded.suggestion_settings,
      log_settings = excluded.log_settings,
      moderation_settings = excluded.moderation_settings,
      automation_settings = excluded.automation_settings,
      security_settings = excluded.security_settings,
      customization_settings = excluded.customization_settings,
      updated_at = excluded.updated_at`,
  ).bind(
    community.id,
    JSON.stringify(settings.welcomeSettings),
    JSON.stringify(settings.farewellSettings),
    JSON.stringify(settings.ticketSettings),
    JSON.stringify(settings.suggestionSettings),
    JSON.stringify(settings.logSettings),
    JSON.stringify(settings.moderationSettings),
    JSON.stringify(settings.automationSettings),
    JSON.stringify(settings.securitySettings),
    JSON.stringify(settings.customizationSettings),
    now,
  ).run()
  await logCommunityAction(env, community.id, user.uid, 'server-settings-updated', 'Configuration du serveur mise à jour.')
  return response({ settings: { ...settings, serverId: community.id, updatedAt: now } })
}

async function addNativeBotHistory(
  env: Env,
  botId: string,
  communityId: string,
  actorUid: string,
  action: string,
  changes: Record<string, unknown>,
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO native_bot_history
      (id, bot_id, community_id, actor_uid, action, changes_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    crypto.randomUUID(),
    botId,
    communityId,
    actorUid,
    action,
    JSON.stringify(changes),
    new Date().toISOString(),
  ).run()
}

async function requireNativeBotManager(
  env: Env,
  user: AuthenticatedUser,
  community: CommunityRow,
): Promise<void> {
  if (community.owner_uid === user.uid) return
  await requireOneOfCommunityPermissions(env, user, community, ['settings.manage', 'customization.manage'])
}

async function runNativeBotCode(
  env: Env,
  botId: string,
  communityId: string,
  userUid: string,
  language: 'javascript' | 'python',
  source: string,
  event: Record<string, unknown>,
): Promise<{ status: 'ok' | 'error'; result: unknown; output: string; resources: { cpuUsagePct: number; memoryUsageMb: number } }> {
  if (!env.BOT_RUNNER_URL || !env.BOT_RUNNER_SECRET) {
    return { status: 'error', result: null, output: 'Le runner NovaCord n’est pas configuré.', resources: { cpuUsagePct: 0, memoryUsageMb: 0 } }
  }
  let runnerUrl: URL
  try {
    runnerUrl = new URL(env.BOT_RUNNER_URL)
  } catch {
    return { status: 'error', result: null, output: 'L’adresse du runner NovaCord est invalide.', resources: { cpuUsagePct: 0, memoryUsageMb: 0 } }
  }
  const response = await fetch(runnerUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${env.BOT_RUNNER_SECRET}`,
    },
    body: JSON.stringify({
      botId,
      communityId,
      userUid,
      language,
      source,
      event,
    }),
  })
  const body = await response.json().catch(() => null) as Record<string, unknown> | null
  if (!response.ok || !body) {
    return { status: 'error', result: null, output: typeof body?.error === 'string' ? body.error : `Runner indisponible (${response.status}).`, resources: { cpuUsagePct: 0, memoryUsageMb: 0 } }
  }
  const resources = isRecord(body.resources)
    ? {
        cpuUsagePct: typeof body.resources.cpuUsagePct === 'number' ? body.resources.cpuUsagePct : 0,
        memoryUsageMb: typeof body.resources.memoryUsageMb === 'number' ? body.resources.memoryUsageMb : 0,
      }
    : { cpuUsagePct: 0, memoryUsageMb: 0 }
  return {
    status: body.status === 'ok' ? 'ok' : 'error',
    result: body.result ?? null,
    output: typeof body.output === 'string' ? body.output : '',
    resources,
  }
}

async function addNativeBotHostLog(
    env: Env,
    botId: string,
    communityId: string,
    level: 'info' | 'warning' | 'error' | 'success',
    category: string,
    message: string,
    details: Record<string, unknown> = {},
): Promise<void> {
    await env.DB.prepare(
      `INSERT INTO native_bot_host_logs
        (id, bot_id, community_id, level, category, message, details_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      crypto.randomUUID(),
      botId,
      communityId,
      level,
      category,
      message.slice(0, 1000),
      JSON.stringify(details),
      new Date().toISOString(),
    ).run()
    await env.DB.prepare(
      `DELETE FROM native_bot_host_logs
       WHERE bot_id = ?
         AND id NOT IN (
           SELECT id FROM native_bot_host_logs
           WHERE bot_id = ?
           ORDER BY created_at DESC
           LIMIT 500
         )`,
    ).bind(botId, botId).run()
}

async function ensureNativeBotHostingInstance(
    env: Env,
    botId: string,
    communityId: string,
    ownerUid: string,
): Promise<void> {
    const now = new Date().toISOString()
    await env.DB.prepare(
      `INSERT INTO native_bot_hosting_instances
        (bot_id, community_id, owner_uid, status, health, updated_at)
       VALUES (?, ?, ?, 'stopped', 'unknown', ?)
       ON CONFLICT(bot_id) DO UPDATE SET
        community_id = excluded.community_id,
        owner_uid = excluded.owner_uid,
        updated_at = excluded.updated_at`,
    ).bind(botId, communityId, ownerUid, now).run()
    await env.DB.prepare(
      `INSERT INTO native_bot_host_quotas
        (owner_uid, bot_count_limit, cpu_limit_pct, memory_limit_mb, disk_limit_mb, tasks_per_hour, updated_at)
       VALUES (?, 3, 25, 128, 256, 20, ?)
       ON CONFLICT(owner_uid) DO NOTHING`,
    ).bind(ownerUid, now).run()
}

async function enqueueNativeBotHostingTask(
    env: Env,
    botId: string,
    communityId: string,
    ownerUid: string,
    action: 'start' | 'stop' | 'restart' | 'redeploy' | 'pause' | 'resume',
    payload: Record<string, unknown> = {},
): Promise<void> {
    const now = new Date().toISOString()
    const recentTasks = await env.DB.prepare(
      `SELECT COUNT(*) AS count
       FROM native_bot_host_tasks
       WHERE owner_uid = ? AND created_at >= ?`,
    ).bind(ownerUid, new Date(Date.now() - 60 * 60 * 1000).toISOString()).first<{ count: number }>()
    const quota = await env.DB.prepare(
      'SELECT tasks_per_hour FROM native_bot_host_quotas WHERE owner_uid = ?',
    ).bind(ownerUid).first<{ tasks_per_hour: number }>()
    if ((recentTasks?.count ?? 0) >= (quota?.tasks_per_hour ?? 20)) {
      throw new HttpError(429, 'La limite de tâches d’hébergement par heure est atteinte.')
    }
    await env.DB.prepare(
      `INSERT INTO native_bot_host_tasks
        (id, bot_id, community_id, owner_uid, action, status, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, 'queued', ?, ?)`,
    ).bind(
      crypto.randomUUID(),
      botId,
      communityId,
      ownerUid,
      action,
      JSON.stringify(payload),
      now,
    ).run()
}

async function processNativeBotHostingTasks(env: Env): Promise<void> {
    const tasks = await env.DB.prepare(
      `SELECT id, bot_id, community_id, owner_uid, action
       FROM native_bot_host_tasks
       WHERE status = 'queued'
       ORDER BY created_at ASC
       LIMIT 20`,
    ).all<{ id: string; bot_id: string; community_id: string; owner_uid: string; action: 'start' | 'stop' | 'restart' | 'redeploy' | 'pause' | 'resume' }>()
    for (const task of tasks.results) {
      const now = new Date().toISOString()
      const claimed = await env.DB.prepare(
        `UPDATE native_bot_host_tasks
         SET status = 'running', attempts = attempts + 1, started_at = ?
         WHERE id = ? AND status = 'queued'`,
      ).bind(now, task.id).run()
      if (claimed.meta.changes !== 1) continue
      await ensureNativeBotHostingInstance(env, task.bot_id, task.community_id, task.owner_uid)

      if (task.action === 'stop' || task.action === 'pause') {
        const providerResult = await callHostingProvider(env, task.bot_id, task.community_id, task.action, {})
        if (!providerResult.ok) {
          await env.DB.prepare(
            `UPDATE native_bot_host_tasks SET status='failed', error=?, completed_at=? WHERE id=?`,
          ).bind(providerResult.error.slice(0, 1000), now, task.id).run()
          await addNativeBotHostLog(env, task.bot_id, task.community_id, 'error', 'hosting', providerResult.error)
          continue
        }
        const snapshot = providerResult.snapshot
        await env.DB.prepare(
          `UPDATE native_bot_hosting_instances
           SET status=?, health=?, process_id=CASE WHEN ?='stopped' THEN NULL ELSE COALESCE(?, process_id) END,
               deployment_id=COALESCE(?, deployment_id), uptime_seconds=COALESCE(?, uptime_seconds),
               restart_count=COALESCE(?, restart_count), cpu_usage_pct=COALESCE(?, cpu_usage_pct),
               memory_usage_mb=COALESCE(?, memory_usage_mb), disk_usage_mb=COALESCE(?, disk_usage_mb),
               measured_at=COALESCE(?, measured_at), last_error=?, stopped_at=CASE WHEN ?='stopped' THEN ? ELSE NULL END,
               updated_at=?
           WHERE bot_id = ?`,
        ).bind(
          snapshot.status,
          snapshot.health,
          snapshot.status,
          snapshot.processId ?? null,
          snapshot.deploymentId ?? null,
          snapshot.uptimeSeconds ?? null,
          snapshot.restartCount ?? null,
          snapshot.cpuUsagePct ?? null,
          snapshot.memoryUsageMb ?? null,
          snapshot.diskUsageMb ?? null,
          snapshot.measuredAt ?? null,
          snapshot.lastError ?? '',
          snapshot.status,
          now,
          now,
          task.bot_id,
        ).run()
        await env.DB.prepare(
          `UPDATE native_bot_host_tasks
           SET status = 'completed', result_json = ?, completed_at = ?
           WHERE id = ?`,
        ).bind(JSON.stringify({ status: snapshot.status }), now, task.id).run()
        await addNativeBotHostLog(
          env,
          task.bot_id,
          task.community_id,
          'success',
          'hosting',
          `Le fournisseur confirme l’état ${snapshot.status}.`,
        )
        continue
      }

      const bot = await env.DB.prepare(
        `SELECT id, enabled, code_language, code_source
         FROM native_bots WHERE id = ? AND community_id = ?`,
      ).bind(task.bot_id, task.community_id).first<{ id: string; enabled: number; code_language: 'javascript' | 'python'; code_source: string }>()
      if (!bot) {
        await env.DB.prepare(
          `UPDATE native_bot_host_tasks SET status='failed', error='Bot introuvable.', completed_at=? WHERE id=?`,
        ).bind(now, task.id).run()
        continue
      }
      if (task.action !== 'resume' && bot.enabled !== 1) {
        await env.DB.prepare(
          `UPDATE native_bot_host_tasks SET status='failed', error='Bot désactivé.', completed_at=? WHERE id=?`,
        ).bind(now, task.id).run()
        await addNativeBotHostLog(env, task.bot_id, task.community_id, 'warning', 'hosting', 'Le bot est désactivé.')
        continue
      }
      const packageRow = await env.DB.prepare(
        'SELECT file_name, object_key, manifest_json FROM native_bot_packages WHERE bot_id = ?',
      ).bind(task.bot_id).first<{ file_name: string; object_key: string; manifest_json: string }>()
      let manifest: Record<string, unknown> = {}
      if (packageRow) {
        try { manifest = JSON.parse(packageRow.manifest_json) as Record<string, unknown> } catch {}
      }
      const variables = await env.DB.prepare(
        'SELECT variable_key, secret, value_ciphertext FROM native_bot_host_variables WHERE bot_id = ?',
      ).bind(task.bot_id).all<{ variable_key: string; secret: number; value_ciphertext: string }>()
      const decryptedVariables = await Promise.all(variables.results.map(async (variable) => ({
        key: variable.variable_key,
        value: await decryptHostingVariable(env, variable.value_ciphertext),
        secret: variable.secret === 1,
      })))
      const providerResult = await callHostingProvider(
        env,
        bot.id,
        task.community_id,
        task.action,
        {
          language: bot.code_language,
          sourceLength: bot.code_source.length,
          package: packageRow ? { fileName: packageRow.file_name, objectKey: packageRow.object_key, manifest } : null,
          variables: decryptedVariables,
        },
      )
      if (!providerResult.ok) {
        await env.DB.prepare(
          `UPDATE native_bot_host_tasks SET status='failed', error=?, completed_at=? WHERE id=?`,
        ).bind(providerResult.error.slice(0, 1000), now, task.id).run()
        await addNativeBotHostLog(env, task.bot_id, task.community_id, 'error', 'hosting', providerResult.error)
        continue
      }
      const snapshot = providerResult.snapshot
      await env.DB.prepare(
        `UPDATE native_bot_hosting_instances
         SET status=?, health=?, process_id=CASE WHEN ?='stopped' THEN NULL ELSE COALESCE(?, process_id) END,
             deployment_id=COALESCE(?, deployment_id),
             started_at=CASE WHEN ?='running' THEN COALESCE(started_at, ?) ELSE started_at END,
             stopped_at=CASE WHEN ?='stopped' THEN ? ELSE NULL END,
             uptime_seconds=COALESCE(?, uptime_seconds), restart_count=COALESCE(?, restart_count),
             cpu_usage_pct=COALESCE(?, cpu_usage_pct), memory_usage_mb=COALESCE(?, memory_usage_mb),
             disk_usage_mb=COALESCE(?, disk_usage_mb), measured_at=COALESCE(?, measured_at),
             last_error=?, updated_at=?
         WHERE bot_id=?`,
      ).bind(
        snapshot.status,
        snapshot.health,
        snapshot.status,
        snapshot.processId ?? null,
        snapshot.deploymentId ?? null,
        snapshot.status,
        now,
        snapshot.status,
        now,
        snapshot.uptimeSeconds ?? null,
        snapshot.restartCount ?? null,
        snapshot.cpuUsagePct ?? null,
        snapshot.memoryUsageMb ?? null,
        snapshot.diskUsageMb ?? null,
        snapshot.measuredAt ?? null,
        snapshot.lastError ?? '',
        now,
        task.bot_id,
      ).run()
      await env.DB.prepare(
        `UPDATE native_bot_host_tasks
         SET status='completed', result_json=?, completed_at=?
         WHERE id=?`,
      ).bind(JSON.stringify(snapshot), now, task.id).run()
      await addNativeBotHostLog(
        env,
        task.bot_id,
        task.community_id,
        'success',
        'hosting',
        `Le fournisseur confirme l’état ${snapshot.status}.`,
      )
    }
}

async function encryptHostingVariable(env: Env, value: string): Promise<string> {
  const secret = env.HOSTING_PROVIDER_SECRET || env.BOT_RUNNER_SECRET
  if (!secret) throw new HttpError(503, 'La clé de chiffrement des variables n’est pas configurée.')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
  const key = await crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(value))
  const bytes = new Uint8Array(encrypted)
  const ivText = encodeBase64Url(iv)
  const valueText = encodeBase64Url(bytes)
  return `${ivText}.${valueText}`
}

function decodeBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

async function decryptHostingVariable(env: Env, ciphertext: string): Promise<string> {
  const secret = env.HOSTING_PROVIDER_SECRET || env.BOT_RUNNER_SECRET
  if (!secret) throw new HttpError(503, 'La clé de chiffrement des variables n’est pas configurée.')
  const [ivText, valueText, extra] = ciphertext.split('.')
  if (!ivText || !valueText || extra !== undefined) {
    throw new HttpError(500, 'Une variable d’hébergement chiffrée est invalide.')
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
  const key = await crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['decrypt'])
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decodeBase64Url(ivText) },
    key,
    decodeBase64Url(valueText),
  )
  return new TextDecoder().decode(plaintext)
}

function generateNativeBotRuntimeToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return `nc_${encodeBase64Url(bytes)}`
}

async function hashNativeBotRuntimeToken(token: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function isNativeBotModuleEnabled(
  env: Env,
  communityId: string,
  moduleId: 'welcome' | 'farewell' | 'tickets' | 'suggestions' | 'moderation' | 'logs' | 'automations' | 'commands',
): Promise<boolean | null> {
  const row = await env.DB.prepare(
    `SELECT m.enabled
     FROM native_bot_modules m
     JOIN native_bots b ON b.id = m.bot_id
     WHERE b.community_id = ? AND m.community_id = ? AND m.module_id = ?`,
  ).bind(communityId, communityId, moduleId).first<{ enabled: number }>()
  return row ? row.enabled === 1 : null
}

async function communityAction(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  let data: Record<string, unknown>
  try {
    const parsed: unknown = await request.json()
    if (!isRecord(parsed)) throw new Error('Invalid request body.')
    data = parsed
  } catch {
    throw new HttpError(400, 'Le corps de la requête est invalide.')
  }
  const action = typeof data.action === 'string' ? data.action : ''
  if (action === 'list-user-bots') {
    const rows = await env.DB.prepare(
      `SELECT id, name, description, avatar_url, prefix, application_id, guild_id, language,
              template_id, hosting_provider, provider_config_json, code_source, project_version,
              enabled, created_at, updated_at, platform, community_id
       FROM user_owned_bots WHERE owner_uid = ? ORDER BY updated_at DESC`,
    ).bind(user.uid).all<Record<string, unknown>>()
    return response({
      bots: rows.results.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        avatarUrl: row.avatar_url,
        prefix: row.prefix,
        applicationId: row.application_id,
        guildId: row.guild_id,
        language: row.language,
        templateId: row.template_id,
        hostingProvider: row.hosting_provider,
        providerConfig: (() => { try { return JSON.parse(String(row.provider_config_json || '{}')) } catch { return {} } })(),
        codeSource: row.code_source,
        projectVersion: row.project_version,
        enabled: row.enabled === 1,
        platform: row.platform,
        communityId: row.community_id,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    })
  }
  if (action === 'create-user-bot') {
    const name = typeof data.name === 'string' ? data.name.trim().slice(0, 48) : ''
    if (!name) throw new HttpError(400, 'Le nom du bot est requis.')
    const platform = data.platform === 'novacord' ? 'novacord' : 'discord'
    const communityId = platform === 'novacord' && typeof data.communityId === 'string'
      ? data.communityId.trim()
      : ''
    if (platform === 'novacord') {
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(communityId)) {
        throw new HttpError(400, 'Choisis une communauté NovaCord pour ce bot.')
      }
      const community = await getCommunity(env, communityId)
      await requireNativeBotManager(env, user, community)
    }
    const templateId = typeof data.templateId === 'string' ? data.templateId : 'custom'
    const validTemplates = new Set(['moderation', 'tickets', 'welcome', 'music', 'xp', 'suggestions', 'logs', 'raid', 'stats', 'custom'])
    if (!validTemplates.has(templateId)) throw new HttpError(400, 'Modèle de bot invalide.')
    const language = data.language === 'python' ? 'python' : 'javascript'
    const prefix = typeof data.prefix === 'string' ? data.prefix.trim().replace(/[^+!.$?/-]/g, '').slice(0, 12) : '!'
    const applicationId = typeof data.applicationId === 'string' ? data.applicationId.trim().slice(0, 20) : ''
    const guildId = typeof data.guildId === 'string' ? data.guildId.trim().slice(0, 20) : ''
    const nativeProviders = new Set(['manual', 'docker', 'railway', 'render', 'fly', 'pterodactyl'])
    const hostingProvider = platform === 'novacord' && typeof data.hostingProvider === 'string'
      && nativeProviders.has(data.hostingProvider)
      ? data.hostingProvider
      : platform === 'novacord' ? 'manual' : 'manual'
    const now = new Date().toISOString()
    const botId = crypto.randomUUID()
    const projectFiles = platform === 'novacord'
      ? createNovaCordBotProject({ name, language, prefix })
      : language === 'javascript'
        ? createDiscordBotProject({ name, templateId: templateId as Parameters<typeof createDiscordBotProject>[0]['templateId'], prefix, applicationId, guildId })
        : []
    const entrypoint = platform === 'novacord'
      ? (language === 'python' ? 'novacord.py' : 'novacord.js')
      : 'src/index.js'
    const codeSource = projectFiles.find((file) => file.path === entrypoint)?.content || ''
    await env.DB.prepare(
      `INSERT INTO user_owned_bots
        (id, owner_uid, name, description, avatar_url, prefix, application_id, guild_id, language,
         template_id, hosting_provider, provider_config_json, code_source, project_version, enabled,
         created_at, updated_at, platform, community_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, 1, 1, ?, ?, ?, ?)`,
    ).bind(
      botId,
      user.uid,
      name,
      typeof data.description === 'string' ? data.description.trim().slice(0, 500) : '',
      typeof data.avatarUrl === 'string' && /^https:\/\/[^ ]+$/.test(data.avatarUrl) ? data.avatarUrl : '',
      prefix || '!',
      applicationId,
      guildId,
      language,
      templateId,
      hostingProvider,
      codeSource,
      now,
      now,
      platform,
      communityId || null,
    ).run()
    for (const file of projectFiles) {
      const objectKey = `user-bots/${user.uid}/${botId}/${file.path}`
      await env.ATTACHMENTS.put(objectKey, file.content, { httpMetadata: { contentType: file.contentType } })
      await env.DB.prepare(
        `INSERT INTO user_owned_bot_files
          (bot_id, owner_uid, path, is_directory, content_type, size_bytes, object_key, updated_at)
         VALUES (?, ?, ?, 0, ?, ?, ?, ?)`,
      ).bind(botId, user.uid, file.path, file.contentType, new TextEncoder().encode(file.content).length, objectKey, now).run()
    }
    return response({
      bot: {
        id: botId,
        name,
        description: typeof data.description === 'string' ? data.description.trim().slice(0, 500) : '',
        avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : '',
        prefix: prefix || '!',
        applicationId,
        guildId,
        language,
        templateId,
        hostingProvider,
        providerConfig: {},
        codeSource,
        platform,
        communityId,
        projectVersion: 1,
        enabled: true,
        createdAt: now,
        updatedAt: now,
      },
      projectFiles,
    })
  }
  if (action === 'get-user-bot' || action === 'save-user-bot' || action === 'delete-user-bot'
    || action === 'diagnose-user-bot' || action === 'oauth-user-bot'
    || action === 'verify-user-bot-token'
    || action === 'list-user-bot-secrets' || action === 'set-user-bot-secret'
    || action === 'delete-user-bot-secret' || action === 'list-user-bot-deployments'
    || action === 'record-user-bot-deployment' || action === 'host-user-bot'
    || action === 'provision-user-bot-runtime-token') {
    const botId = typeof data.botId === 'string' ? data.botId : ''
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(botId)) throw new HttpError(400, 'Identifiant du bot invalide.')
    const bot = await env.DB.prepare(
      'SELECT * FROM user_owned_bots WHERE id = ? AND owner_uid = ?',
    ).bind(botId, user.uid).first<Record<string, unknown>>()
    if (!bot) throw new HttpError(404, 'Ce bot ne vous appartient pas ou n’existe pas.')

    if (action === 'delete-user-bot') {
      await env.DB.prepare('DELETE FROM user_owned_bots WHERE id = ? AND owner_uid = ?').bind(botId, user.uid).run()
      return response({ deleted: true })
    }
    if (action === 'save-user-bot') {
      const name = typeof data.name === 'string' ? data.name.trim().slice(0, 48) : ''
      if (!name) throw new HttpError(400, 'Le nom du bot est requis.')
      const prefix = typeof data.prefix === 'string' ? data.prefix.trim().replace(/[^+!.$?/-]/g, '').slice(0, 12) : '!'
      const isNovaCordBot = bot.platform === 'novacord'
      const communityId = isNovaCordBot
        ? (typeof data.communityId === 'string' ? data.communityId.trim() : String(bot.community_id || ''))
        : ''
      if (isNovaCordBot) {
        if (!/^[A-Za-z0-9_-]{1,80}$/.test(communityId)) {
          throw new HttpError(400, 'Choisis une communauté NovaCord pour ce bot.')
        }
        const community = await getCommunity(env, communityId)
        await requireNativeBotManager(env, user, community)
      }
      const applicationId = isNovaCordBot ? '' : typeof data.applicationId === 'string' ? data.applicationId.trim().slice(0, 20) : ''
      const guildId = isNovaCordBot ? '' : typeof data.guildId === 'string' ? data.guildId.trim().slice(0, 20) : ''
      const nativeProviders = new Set(['manual', 'docker', 'railway', 'render', 'fly', 'pterodactyl'])
      const hostingProvider = isNovaCordBot
        ? typeof data.hostingProvider === 'string' && nativeProviders.has(data.hostingProvider)
          ? data.hostingProvider
          : 'manual'
        : typeof data.hostingProvider === 'string'
          ? data.hostingProvider.slice(0, 32)
          : 'manual'
      const providerConfig = isNovaCordBot ? {} : isRecord(data.providerConfig) ? data.providerConfig : {}
      const language = data.language === 'python' ? 'python' : 'javascript'
      const codeSource = typeof data.codeSource === 'string' ? data.codeSource.slice(0, 100_000) : String(bot.code_source || '')
      const entrypoint = isNovaCordBot ? (language === 'python' ? 'novacord.py' : 'novacord.js') : 'src/index.js'
      const contentType = language === 'python' && isNovaCordBot ? 'text/x-python' : 'text/javascript'
      const now = new Date().toISOString()
      await env.DB.prepare(
        `UPDATE user_owned_bots
         SET name=?, description=?, avatar_url=?, prefix=?, application_id=?, guild_id=?,
             language=?, template_id=?, hosting_provider=?, provider_config_json=?,
             code_source=?, project_version=project_version+1, enabled=?, updated_at=?, community_id=?
         WHERE id=? AND owner_uid=?`,
      ).bind(
        name,
        typeof data.description === 'string' ? data.description.trim().slice(0, 500) : '',
        typeof data.avatarUrl === 'string' && /^https:\/\/[^ ]+$/.test(data.avatarUrl) ? data.avatarUrl : '',
        prefix || '!',
        applicationId,
        guildId,
        language,
        typeof data.templateId === 'string' ? data.templateId.slice(0, 32) : String(bot.template_id),
        hostingProvider,
        JSON.stringify(providerConfig),
        codeSource,
        data.enabled === false ? 0 : 1,
        now,
        communityId || null,
        botId,
        user.uid,
      ).run()
      const objectKey = `user-bots/${user.uid}/${botId}/${entrypoint}`
      await env.ATTACHMENTS.put(objectKey, codeSource, { httpMetadata: { contentType } })
      await env.DB.prepare(
        `INSERT INTO user_owned_bot_files
          (bot_id, owner_uid, path, is_directory, content_type, size_bytes, object_key, updated_at)
         VALUES (?, ?, ?, 0, ?, ?, ?, ?)
         ON CONFLICT(bot_id, path) DO UPDATE SET
          size_bytes=excluded.size_bytes, object_key=excluded.object_key, updated_at=excluded.updated_at`,
      ).bind(botId, user.uid, entrypoint, contentType, new TextEncoder().encode(codeSource).length, objectKey, now).run()
      return response({ saved: true, projectVersion: Number(bot.project_version) + 1 })
    }
    if (action === 'list-user-bot-secrets') {
      const rows = await env.DB.prepare(
        'SELECT variable_key, updated_at FROM user_owned_bot_secrets WHERE bot_id=? AND owner_uid=? ORDER BY variable_key',
      ).bind(botId, user.uid).all<{ variable_key: string; updated_at: string }>()
      return response({ secrets: rows.results.map((row) => ({ key: row.variable_key, updatedAt: row.updated_at })) })
    }
    if (action === 'set-user-bot-secret') {
      const key = typeof data.key === 'string' ? data.key.trim().replace(/[^A-Za-z0-9_]/g, '').slice(0, 64).toUpperCase() : ''
      const value = typeof data.value === 'string' ? data.value.slice(0, 4096) : ''
      if (!key) throw new HttpError(400, 'Nom de variable invalide.')
      if (bot.platform === 'novacord' && new Set([
        'NOVACORD_BOT_TOKEN', 'NOVACORD_API_URL', 'PREFIX', 'DISCORD_TOKEN', 'CLIENT_ID', 'GUILD_ID',
      ]).has(key)) {
        throw new HttpError(400, 'Cette variable est réservée au runtime NovaCord et ne peut pas être remplacée ici.')
      }
      const ciphertext = await encryptHostingVariable(env, value)
      const now = new Date().toISOString()
      await env.DB.prepare(
        `INSERT INTO user_owned_bot_secrets
          (bot_id, owner_uid, variable_key, value_ciphertext, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(bot_id, variable_key) DO UPDATE SET
          value_ciphertext=excluded.value_ciphertext, updated_at=excluded.updated_at`,
      ).bind(botId, user.uid, key, ciphertext, now).run()
      return response({ saved: true })
    }
    if (action === 'delete-user-bot-secret') {
      const key = typeof data.key === 'string' ? data.key.trim().toUpperCase() : ''
      if (bot.platform === 'novacord' && new Set([
        'NOVACORD_BOT_TOKEN', 'NOVACORD_API_URL', 'PREFIX', 'DISCORD_TOKEN', 'CLIENT_ID', 'GUILD_ID',
      ]).has(key)) {
        throw new HttpError(400, 'Cette variable est réservée au runtime NovaCord et ne peut pas être supprimée ici.')
      }
      await env.DB.prepare(
        'DELETE FROM user_owned_bot_secrets WHERE bot_id=? AND owner_uid=? AND variable_key=?',
      ).bind(botId, user.uid, key).run()
      return response({ deleted: true })
    }
    if (action === 'oauth-user-bot') {
      if (bot.platform === 'novacord') {
        throw new HttpError(400, 'Un bot NovaCord natif ne se connecte pas à Discord et ne nécessite pas d’invitation Discord.')
      }
      const applicationId = typeof bot.application_id === 'string' ? bot.application_id : ''
      const guildId = typeof data.targetGuildId === 'string' ? data.targetGuildId.trim() : ''
      if (guildId && !/^\d{5,20}$/.test(guildId)) throw new HttpError(400, 'Identifiant du serveur Discord invalide.')
      const url = generateDiscordOAuthInviteUrl(applicationId, 0, guildId)
      if (!url) throw new HttpError(400, 'Configure d’abord un identifiant d’application Discord valide.')
      return response({ url })
    }
    if (action === 'verify-user-bot-token') {
      if (bot.platform === 'novacord') {
        throw new HttpError(400, 'Les bots NovaCord utilisent un accès API interne généré automatiquement, pas un token Discord.')
      }
      const token = typeof data.token === 'string' ? data.token.trim() : ''
      if (token.length < 20 || token.length > 200) throw new HttpError(400, 'Token Discord invalide ou incomplet.')
      const discordResponse = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { Authorization: `Bot ${token}` },
        signal: AbortSignal.timeout(10_000),
      })
      const discordUser: unknown = await discordResponse.json().catch(() => null)
      if (!discordResponse.ok || !isRecord(discordUser)
        || discordUser.bot !== true
        || typeof discordUser.id !== 'string'
        || !/^\d{5,20}$/.test(discordUser.id)) {
        throw new HttpError(discordResponse.status === 401 ? 401 : 502,
          discordResponse.status === 401
            ? 'Discord a refusé le token. Vérifie le token du bot dans le portail Discord Developer.'
            : 'Discord n’a pas pu vérifier le bot. Réessaie dans quelques instants.')
      }
      const now = new Date().toISOString()
      const ciphertext = await encryptHostingVariable(env, token)
      await env.DB.prepare(
        `INSERT INTO user_owned_bot_secrets
          (bot_id, owner_uid, variable_key, value_ciphertext, updated_at)
         VALUES (?, ?, 'DISCORD_TOKEN', ?, ?)
         ON CONFLICT(bot_id, variable_key) DO UPDATE SET
          value_ciphertext=excluded.value_ciphertext, updated_at=excluded.updated_at`,
      ).bind(botId, user.uid, ciphertext, now).run()
      const avatarUrl = typeof discordUser.avatar === 'string'
        ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png?size=128`
        : ''
      await env.DB.prepare(
        `UPDATE user_owned_bots SET application_id=?, avatar_url=?, updated_at=?
         WHERE id=? AND owner_uid=?`,
      ).bind(discordUser.id, avatarUrl, now, botId, user.uid).run()
      return response({
        verified: true,
        applicationId: discordUser.id,
        username: typeof discordUser.username === 'string' ? discordUser.username : '',
        avatarUrl,
      })
    }
    if (action === 'diagnose-user-bot') {
      const secretRows = await env.DB.prepare(
        'SELECT variable_key FROM user_owned_bot_secrets WHERE bot_id=? AND owner_uid=?',
      ).bind(botId, user.uid).all<{ variable_key: string }>()
      const fileRows = await env.DB.prepare(
        'SELECT path FROM user_owned_bot_files WHERE bot_id=? AND owner_uid=?',
      ).bind(botId, user.uid).all<{ path: string }>()
      const files = fileRows.results.map((row) => ({
        path: row.path,
        content: '',
        contentType: 'application/octet-stream',
      }))
      const secretKeys = new Set(secretRows.results.map((row) => row.variable_key))
      const diagnosis = bot.platform === 'novacord'
        ? diagnoseNovaCordBotProject({
            language: bot.language === 'python' ? 'python' : 'javascript',
            prefix: String(bot.prefix || ''),
            files,
          })
        : diagnoseDiscordBotProject({
            applicationId: String(bot.application_id || ''),
            tokenConfigured: secretKeys.has('DISCORD_TOKEN'),
            files,
            prefix: String(bot.prefix || ''),
            guildId: String(bot.guild_id || ''),
          })
      return response(diagnosis)
    }
    if (action === 'list-user-bot-deployments') {
      const rows = await env.DB.prepare(
        `SELECT id, provider, status, details_json, created_at, updated_at
         FROM user_owned_bot_deployments WHERE bot_id=? AND owner_uid=? ORDER BY created_at DESC LIMIT 100`,
      ).bind(botId, user.uid).all<Record<string, unknown>>()
      return response({
        deployments: rows.results.map((row) => ({
          id: row.id,
          provider: row.provider,
          status: row.status,
          details: (() => { try { return JSON.parse(String(row.details_json || '{}')) } catch { return {} } })(),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        })),
      })
    }
    if (action === 'provision-user-bot-runtime-token') {
      if (bot.platform !== 'novacord') {
        throw new HttpError(400, 'Un jeton d’accès NovaCord ne s’applique qu’aux bots NovaCord natifs.')
      }
      const communityId = typeof bot.community_id === 'string' ? bot.community_id : ''
      if (!communityId) throw new HttpError(400, 'Associe ce bot à une communauté NovaCord avant de générer son accès.')
      const community = await getCommunity(env, communityId)
      await requireNativeBotManager(env, user, community)
      const savedToken = await env.DB.prepare(
        `SELECT value_ciphertext FROM user_owned_bot_secrets
         WHERE bot_id=? AND owner_uid=? AND variable_key='NOVACORD_BOT_TOKEN'`,
      ).bind(botId, user.uid).first<{ value_ciphertext: string }>()
      if ((savedToken || bot.runtime_token_hash) && data.rotate !== true) {
        throw new HttpError(409, 'Un jeton existe déjà. Confirme son renouvellement pour invalider l’ancien.')
      }
      const token = generateNativeBotRuntimeToken()
      const tokenHash = await hashNativeBotRuntimeToken(token)
      const ciphertext = await encryptHostingVariable(env, token)
      const now = new Date().toISOString()
      await env.DB.prepare(
        `INSERT INTO user_owned_bot_secrets
          (bot_id, owner_uid, variable_key, value_ciphertext, updated_at)
         VALUES (?, ?, 'NOVACORD_BOT_TOKEN', ?, ?)
         ON CONFLICT(bot_id, variable_key) DO UPDATE SET
          value_ciphertext=excluded.value_ciphertext, updated_at=excluded.updated_at`,
      ).bind(botId, user.uid, ciphertext, now).run()
      await env.DB.prepare(
        'UPDATE user_owned_bots SET runtime_token_hash=?, updated_at=? WHERE id=? AND owner_uid=?',
      ).bind(tokenHash, now, botId, user.uid).run()
      return response({ token, rotated: Boolean(savedToken || bot.runtime_token_hash) })
    }
    if (action === 'host-user-bot') {
      if (bot.platform !== 'novacord') {
        throw new HttpError(400, 'Seuls les bots NovaCord natifs peuvent être lancés par ce fournisseur.')
      }
      if (bot.hosting_provider !== 'pterodactyl') {
        throw new HttpError(409, 'Ce bot utilise un déploiement externe. Les actions directes sont disponibles uniquement pour Pterodactyl.')
      }
      const communityId = typeof bot.community_id === 'string' ? bot.community_id : ''
      if (!communityId) throw new HttpError(400, 'Associe ce bot à une communauté NovaCord avant de le lancer.')
      const community = await getCommunity(env, communityId)
      await requireNativeBotManager(env, user, community)
      const requestedAction = data.hostAction
      if (!['start', 'stop', 'restart', 'status'].includes(String(requestedAction))) {
        throw new HttpError(400, 'Action Pterodactyl invalide.')
      }
      if (!env.HOSTING_PROVIDER_URL || !env.HOSTING_PROVIDER_SECRET) {
        throw new HttpError(503, 'Pterodactyl n’est pas connecté. Configure HOSTING_PROVIDER_URL et HOSTING_PROVIDER_SECRET sur le Worker, puis les variables PTERODACTYL_* et R2_* sur l’adaptateur.')
      }
      const providerAction = requestedAction as 'start' | 'stop' | 'restart' | 'status'
      const reservedVariables = new Set([
        'NOVACORD_BOT_TOKEN', 'NOVACORD_API_URL', 'PREFIX', 'DISCORD_TOKEN', 'CLIENT_ID', 'GUILD_ID',
      ])
      const storedSecrets = await env.DB.prepare(
        `SELECT variable_key, value_ciphertext FROM user_owned_bot_secrets
         WHERE bot_id=? AND owner_uid=? ORDER BY variable_key`,
      ).bind(botId, user.uid).all<{ variable_key: string; value_ciphertext: string }>()
      const customVariables: Array<{ key: string; value: string }> = []
      const sensitiveValues: string[] = []
      let runtimeToken = ''
      for (const secret of storedSecrets.results) {
        const value = await decryptHostingVariable(env, secret.value_ciphertext)
        if (value) sensitiveValues.push(value)
        if (secret.variable_key === 'NOVACORD_BOT_TOKEN') {
          runtimeToken = value
        } else if ((providerAction === 'start' || providerAction === 'restart')
          && !reservedVariables.has(secret.variable_key)) {
          customVariables.push({ key: secret.variable_key, value })
        }
      }
      if (!runtimeToken && typeof bot.runtime_token_hash === 'string' && bot.runtime_token_hash) {
        throw new HttpError(503, 'L’accès API interne est introuvable. Contacte le support avant de relancer ce bot.')
      } else if (!runtimeToken && (providerAction === 'start' || providerAction === 'restart')) {
        runtimeToken = generateNativeBotRuntimeToken()
        sensitiveValues.push(runtimeToken)
        const tokenHash = await hashNativeBotRuntimeToken(runtimeToken)
        const ciphertext = await encryptHostingVariable(env, runtimeToken)
        const now = new Date().toISOString()
        await env.DB.prepare(
          `INSERT INTO user_owned_bot_secrets
            (bot_id, owner_uid, variable_key, value_ciphertext, updated_at)
           VALUES (?, ?, 'NOVACORD_BOT_TOKEN', ?, ?)
           ON CONFLICT(bot_id, variable_key) DO UPDATE SET
            value_ciphertext=excluded.value_ciphertext, updated_at=excluded.updated_at`,
        ).bind(botId, user.uid, ciphertext, now).run()
        await env.DB.prepare(
          'UPDATE user_owned_bots SET runtime_token_hash=?, updated_at=? WHERE id=? AND owner_uid=?',
        ).bind(tokenHash, now, botId, user.uid).run()
      }
      let apiUrl: string
      try {
        const parsedApiUrl = new URL(env.WORKER_PUBLIC_URL)
        if (parsedApiUrl.protocol !== 'https:') throw new Error('HTTPS required')
        apiUrl = parsedApiUrl.toString().replace(/\/+$/, '')
      } catch {
        throw new HttpError(503, 'WORKER_PUBLIC_URL doit être une URL HTTPS valide pour relier le bot à NovaCord.')
      }
      const providerResult = await callHostingProvider(env, botId, communityId, providerAction, {
        projectType: 'user-bot',
        ownerUid: user.uid,
        language: bot.language === 'python' ? 'python' : 'javascript',
        startupCommand: bot.language === 'python' ? 'python3 novacord.py' : 'npm start',
        variables: runtimeToken && (providerAction === 'start' || providerAction === 'restart') ? [
          ...customVariables,
          { key: 'NOVACORD_BOT_TOKEN', value: runtimeToken },
          { key: 'NOVACORD_API_URL', value: apiUrl },
          { key: 'PREFIX', value: String(bot.prefix || '!') },
        ] : [],
      })
      const redactSensitive = (message: string) => sensitiveValues.reduce(
        (safeMessage, secret) => safeMessage.split(secret).join('[REDACTED]'),
        message,
      )
      if (!providerResult.ok) throw new HttpError(503, `Pterodactyl : ${redactSensitive(providerResult.error)}`)
      const snapshot = providerResult.snapshot
      if (snapshot.consoleLines) {
        snapshot.consoleLines = snapshot.consoleLines.map(redactSensitive)
      }
      const deploymentStatus = snapshot.status === 'running'
        ? 'running'
        : snapshot.status === 'stopped'
          ? 'stopped'
          : snapshot.status === 'error'
            ? 'error'
            : 'pending'
      const now = new Date().toISOString()
      if (providerAction === 'start' || providerAction === 'restart') {
        await env.DB.prepare(
          'UPDATE user_owned_bots SET enabled=1, updated_at=? WHERE id=? AND owner_uid=?',
        ).bind(now, botId, user.uid).run()
      } else if (providerAction === 'stop' && snapshot.status === 'stopped') {
        await env.DB.prepare(
          'UPDATE user_owned_bots SET enabled=0, updated_at=? WHERE id=? AND owner_uid=?',
        ).bind(now, botId, user.uid).run()
      }
      await env.DB.prepare(
        `INSERT INTO user_owned_bot_deployments
          (id, bot_id, owner_uid, provider, status, details_json, created_at, updated_at)
         VALUES (?, ?, ?, 'pterodactyl', ?, ?, ?, ?)`,
      ).bind(
        crypto.randomUUID(),
        botId,
        user.uid,
        deploymentStatus,
        JSON.stringify({
          action: providerAction,
          processId: snapshot.processId ?? null,
          deploymentId: snapshot.deploymentId ?? null,
          health: snapshot.health,
          lastError: snapshot.lastError ?? null,
        }),
        now,
        now,
      ).run()
      return response({ hosting: snapshot, enabled: providerAction === 'stop' ? snapshot.status !== 'stopped' : true })
    }
    if (action === 'record-user-bot-deployment') {
      const provider = typeof data.provider === 'string' ? data.provider.slice(0, 32) : 'manual'
      const status = ['pending', 'running', 'stopped', 'error', 'manual'].includes(String(data.status))
        ? String(data.status) : 'manual'
      const now = new Date().toISOString()
      const id = crypto.randomUUID()
      await env.DB.prepare(
        `INSERT INTO user_owned_bot_deployments
          (id, bot_id, owner_uid, provider, status, details_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(id, botId, user.uid, provider, status, JSON.stringify(isRecord(data.details) ? data.details : {}), now, now).run()
      return response({ deploymentId: id })
    }
    if (action === 'get-user-bot') {
      const files = await env.DB.prepare(
        'SELECT path, is_directory, content_type, size_bytes, updated_at FROM user_owned_bot_files WHERE bot_id=? AND owner_uid=? ORDER BY path',
      ).bind(botId, user.uid).all<Record<string, unknown>>()
      return response({
        bot: {
          id: bot.id,
          name: bot.name,
          description: bot.description,
          avatarUrl: bot.avatar_url,
          prefix: bot.prefix,
          applicationId: bot.application_id,
          guildId: bot.guild_id,
          language: bot.language,
          templateId: bot.template_id,
          hostingProvider: bot.hosting_provider,
          providerConfig: (() => { try { return JSON.parse(String(bot.provider_config_json || '{}')) } catch { return {} } })(),
          codeSource: bot.code_source,
          platform: bot.platform,
          communityId: bot.community_id,
          projectVersion: bot.project_version,
          enabled: bot.enabled === 1,
          createdAt: bot.created_at,
          updatedAt: bot.updated_at,
        },
        files: files.results.map((row) => ({
          path: row.path,
          isDirectory: row.is_directory === 1,
          contentType: row.content_type,
          size: row.size_bytes,
          updatedAt: row.updated_at,
        })),
      })
    }
  }
  if (action === 'presence-heartbeat') {
    const status = data.status
    if (status !== 'online' && status !== 'idle' && status !== 'dnd' && status !== 'invisible') {
      throw new HttpError(400, 'Statut de présence invalide.')
    }
    const now = new Date()
    await env.DB.prepare(
      `INSERT INTO user_presence (firebase_uid, status, last_seen_at, expires_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(firebase_uid) DO UPDATE SET
         status=excluded.status,
         last_seen_at=excluded.last_seen_at,
         expires_at=excluded.expires_at`,
    ).bind(
      user.uid,
      status,
      now.toISOString(),
      new Date(now.getTime() + 90_000).toISOString(),
    ).run()
    return response({ updated: true })
  }
  if (action === 'start-external-oauth') {
    const provider = data.provider
    if (!isExternalProvider(provider)) throw new HttpError(400, 'Service externe invalide.')
    return response(await startExternalOAuth(env, user, provider))
  }
  if (action === 'list-external-connections') {
    return listExternalProfileConnections(env, user)
  }
  if (action === 'disconnect-external-profile') {
    return disconnectExternalProfileConnection(env, user, data.provider)
  }
  if (action === 'public-external-activity') {
    const providerUserUid = typeof data.providerUserUid === 'string' ? data.providerUserUid : ''
    if (!providerUserUid || providerUserUid.length > 128) {
      throw new HttpError(400, 'Identifiant du profil externe invalide.')
    }
    return response({ activity: await getSpotifyActivity(env, providerUserUid) })
  }
  if (action === 'preview-custom-invite') {
    return previewCustomCommunityInvite(env, data)
  }
  if (action === 'join-custom-invite') {
    return joinCustomCommunityInvite(env, user, data)
  }
  if (action === 'owner-list-custom-invite-access') {
    if (!await isNovaCordOwner(env, user)) throw new HttpError(403, 'Réservé aux Owner NovaCord.')
    const rows = await env.DB.prepare(`
      SELECT c.id, c.owner_uid, c.community_json,
             COALESCE(p.allowed, 0) AS allowed,
             p.updated_at
      FROM communities c
      LEFT JOIN community_custom_invite_permissions p ON p.community_id = c.id
      ORDER BY c.created_at DESC
    `).all<{ id: string; owner_uid: string; community_json: string; allowed: number; updated_at: string | null }>()
    return response({
      servers: rows.results.map((row) => {
        const parsed = parseCommunityJson(row.community_json)
        return {
          id: row.id,
          name: String(parsed.name ?? 'Serveur NovaCord'),
          icon: typeof parsed.icon === 'string' ? parsed.icon : '',
          color: typeof parsed.color === 'string' ? parsed.color : '#806cff',
          ownerUid: row.owner_uid,
          allowed: row.allowed === 1,
          updatedAt: row.updated_at,
        }
      }),
    })
  }
  if (action === 'owner-set-custom-invite-access') {
    if (!await isNovaCordOwner(env, user)) throw new HttpError(403, 'Réservé aux Owner NovaCord.')
    const targetCommunityId = typeof data.communityId === 'string' ? data.communityId : ''
    if (!targetCommunityId) throw new HttpError(400, 'Serveur invalide.')
    await getCommunity(env, targetCommunityId)
    const allowed = data.allowed === true
    const now = new Date().toISOString()
    await env.DB.prepare(`
      INSERT INTO community_custom_invite_permissions (community_id, allowed, granted_by_uid, granted_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(community_id) DO UPDATE SET
        allowed = excluded.allowed,
        granted_by_uid = excluded.granted_by_uid,
        granted_at = CASE WHEN excluded.allowed = 1 THEN excluded.granted_at ELSE community_custom_invite_permissions.granted_at END,
        updated_at = excluded.updated_at
    `).bind(targetCommunityId, allowed ? 1 : 0, user.uid, now, now).run()
    await logCommunityAction(env, targetCommunityId, user.uid, 'custom-invite-access-updated',
      allowed ? 'Invitations personnalisées autorisées par NovaCord.' : 'Invitations personnalisées désactivées par NovaCord.')
    return response({ allowed })
  }
  if (action === 'list') return listCommunities(env, user)
  if (action === 'staff-force-join-community') {
    await requireStaff(env, user)
    const communityId = typeof data.communityId === 'string' ? data.communityId.trim() : ''
    if (!communityId) throw new HttpError(400, 'Identifiant de serveur invalide.')
    const communityRow = await getCommunity(env, communityId)
    const existing = await env.DB.prepare(
      'SELECT firebase_uid FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, user.uid).first<{ firebase_uid: string }>()
    if (!existing) {
      const displayName = typeof data.displayName === 'string' ? data.displayName.trim().slice(0, 80) : 'Staff NovaCord'
      const username = typeof data.username === 'string' ? data.username.trim().slice(0, 80) : user.uid.slice(0, 24)
      await env.DB.prepare(
        'INSERT INTO community_members (community_id, firebase_uid, display_name, username, role_ids_json, joined_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).bind(communityId, user.uid, displayName, username, '["support-staff"]', new Date().toISOString()).run()
      await logCommunityAction(env, communityId, user.uid, 'staff-forced-join', 'Staff NovaCord rejoint le serveur directement.', user.uid)
    }
    return response({ community: publicCommunity(parseCommunityJson(communityRow.community_json), communityRow.owner_uid) })
  }
  if (action === 'staff-list-community-members') {
    await requireStaff(env, user)
    const communityId = typeof data.communityId === 'string' ? data.communityId.trim() : ''
    if (!communityId) throw new HttpError(400, 'Identifiant de serveur invalide.')
    await getCommunity(env, communityId)
    const rows = await env.DB.prepare(
      'SELECT firebase_uid, display_name, username, role_ids_json, joined_at FROM community_members WHERE community_id = ? ORDER BY joined_at ASC',
    ).bind(communityId).all<{ firebase_uid: string; display_name: string; username: string; role_ids_json: string; joined_at: string }>()
    return response({
      members: rows.results.map((row) => ({
        uid: row.firebase_uid,
        displayName: row.display_name,
        username: row.username,
        roleIds: parseRoleIds(row.role_ids_json),
        joinedAt: row.joined_at,
      })),
    })
  }
  if (action === 'search-all') return searchAllCommunities(env, user, data)
  if (action === 'generate-community-blueprint') return generateCommunityBlueprint(env, user, data)
  if (action === 'public-directory') return publicCommunityDirectory(env, data)
  if (action === 'directory-settings') return communityDirectorySettings(env, user, data)
  if (action === 'join-public') return joinPublicCommunity(env, user, data)
  if (action === 'official-invite') return officialCommunityInvite(env, user)
  if (action === 'send-invite-message') return sendInvitationSystemMessage(env, user, data)
  if (action === 'create') return createCommunity(env, user, data)
  if (action === 'join') return joinCommunity(env, user, data)
  if (action === 'preview-invite') return previewCommunityInvite(env, user, data)
  if (action === 'update') return updateCommunity(env, user, data)
  if (action === 'owner-announcement') {
    if (user.uid !== rootOwnerUid) throw new HttpError(403, 'Seul l’Owner peut publier une annonce globale.')
    const kind = data.kind === 'update' ? 'update' : 'announcement'
    const title = typeof data.title === 'string' ? data.title.trim().slice(0, 120) : ''
    const message = typeof data.message === 'string' ? data.message.trim().slice(0, 2000) : ''
    if (!title || !message) throw new HttpError(400, 'Titre ou message d’annonce invalide.')
    const accessToken = await getAdminAccessToken(env)
    const projectPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents`
    const queryResponse = await fetch(`https://firestore.googleapis.com/v1/${projectPath}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'users' }],
          limit: 500,
        },
      }),
    })
    const queryResult: unknown = await queryResponse.json().catch(() => null)
    if (!queryResponse.ok || !Array.isArray(queryResult)) throw new HttpError(502, 'Impossible de récupérer les utilisateurs pour l’annonce.')
    const recipientIds = queryResult.flatMap((entry) => (
      isRecord(entry) && isRecord(entry.document) && typeof entry.document.name === 'string'
        ? [entry.document.name.split('/').at(-1) ?? '']
        : []
    )).filter((uid) => uid && uid !== NOVACORD_SYSTEM_UID)
    for (const recipientUid of recipientIds) {
      await sendModerationSystemMessage(
        env,
        recipientUid,
        kind,
        `${title}\n${message}`,
      )
    }
    await env.DB.prepare(
      'INSERT INTO global_staff_audit_logs (id, actor_uid, target_type, target_id, details, action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).bind(
      crypto.randomUUID(),
      user.uid,
      'global',
      'all-users',
      `${kind === 'update' ? 'Mise à jour' : 'Annonce'} : ${title}`,
      'owner-announcement',
      new Date().toISOString(),
    ).run()
    return response({ sent: true, recipients: recipientIds.length })
  }
  if (action === 'warn-community') {
    const communityId = typeof data.communityId === 'string' ? data.communityId : ''
    const reason = typeof data.reason === 'string' ? data.reason.trim().slice(0, 500) : ''
    if (!communityId || !reason) throw new HttpError(400, 'Serveur ou motif d’avertissement invalide.')
    await requireGlobalCommunityManager(env, user)
    const community = await getCommunity(env, communityId)
    await sendModerationSystemMessage(
      env,
      community.owner_uid,
      'warning',
      `Avertissement officiel pour le serveur « ${String(parseCommunityJson(community.community_json).name)} » : ${reason}`,
    )
    await env.DB.prepare(
      'INSERT INTO global_staff_audit_logs (id, actor_uid, target_type, target_id, details, action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).bind(
      crypto.randomUUID(),
      user.uid,
      'community',
      communityId,
      `Serveur averti : ${reason}`,
      'community-warned',
      new Date().toISOString(),
    ).run()
    return response({ warned: true })
  }
  if (action === 'leave-community') {
    const communityId = typeof data.communityId === 'string' ? data.communityId : ''
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(communityId)) {
      throw new HttpError(400, 'Identifiant de serveur invalide.')
    }
    const community = await getCommunity(env, communityId)
    if (community.owner_uid === user.uid) {
      throw new HttpError(403, 'Le propriétaire ne peut pas quitter son serveur. Supprimez-le ou transférez la propriété.')
    }
    const member = await env.DB.prepare(
      'SELECT display_name, username FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, user.uid).first<{ display_name: string; username: string }>()
    if (!member) throw new HttpError(404, 'Vous ne faites pas partie de ce serveur.')
    await env.DB.prepare(
      'DELETE FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, user.uid).run()
    const settings = await getServerSettings(env, community)
    const farewell = isRecord(settings.farewellSettings) ? settings.farewellSettings : {}
    const farewellModuleEnabled = await isNativeBotModuleEnabled(env, communityId, 'farewell')
    if (farewellModuleEnabled !== false && farewell.enabled === true && typeof farewell.channelId === 'string' && farewell.channelId) {
      const serverName = String(parseCommunityJson(community.community_json).name)
      const messageText = String(farewell.message ?? '{username} a quitté {server}.')
        .replaceAll('{username}', member.username)
        .replaceAll('{user}', `@${member.username}`)
        .replaceAll('{server}', serverName)
        .replaceAll('{memberCount}', '1')
      await env.DB.prepare(
        'INSERT INTO community_messages (id, community_id, channel_id, sender_uid, author, message_text, attachments_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(
        crypto.randomUUID(),
        communityId,
        farewell.channelId,
        NOVACORD_SYSTEM_UID,
        'NovaCord',
        messageText,
        '[]',
        new Date().toISOString(),
      ).run()
    }
    await logCommunityAction(env, communityId, user.uid, 'member-left', `${member.display_name} a quitté le serveur.`, user.uid)
    return response({ left: true })
  }
  if (action === 'delete') return deleteCommunity(env, user, data)
  if (action === 'update-direct-call') {
    const callId = typeof data.callId === 'string' ? data.callId : ''
    const status = typeof data.status === 'string' ? data.status : ''
    const roomName = typeof data.roomName === 'string' ? data.roomName : ''
    if (!/^[A-Za-z0-9_-]{1,128}__[A-Za-z0-9_-]{1,128}$/.test(callId)
      || !liveKitRoomPattern.test(roomName)
      || !['accepted', 'declined', 'cancelled', 'ended'].includes(status)) {
      throw new HttpError(400, 'Appel privé invalide.')
    }
    const accessToken = await getAdminAccessToken(env)
    const callDocument = await getFirestoreDocument(env, accessToken, `directCalls/${callId}`)
    const call = callDocument?.fields ? firestoreFields(callDocument.fields) : null
    if (!call || !callDocument?.updateTime
      || typeof call.callerUid !== 'string' || typeof call.calleeUid !== 'string'
      || call.callerUid === call.calleeUid
      || callId !== [call.callerUid, call.calleeUid].sort().join('__')
      || !Array.isArray(call.memberUids) || call.memberUids.length !== 2
      || !call.memberUids.includes(call.callerUid) || !call.memberUids.includes(call.calleeUid)
      || !call.memberUids.includes(user.uid) || call.roomName !== roomName) {
      throw new HttpError(403, 'Cet appel ne t’est pas destiné.')
    }
    const allowed = (call.status === 'ringing'
      && ((user.uid === call.calleeUid && (status === 'accepted' || status === 'declined'))
        || (user.uid === call.callerUid && status === 'cancelled')))
      || (call.status === 'accepted' && status === 'ended')
    if (!allowed) throw new HttpError(409, 'Cette action n’est plus possible pour cet appel.')
    if (status === 'accepted') {
      const createdAt = typeof call.createdAt === 'string' ? Date.parse(call.createdAt) : NaN
      if (!Number.isFinite(createdAt) || createdAt <= Date.now() - 60_000) {
        throw new HttpError(409, 'Cet appel a expiré.')
      }
      const [callerBlock, calleeBlock] = await Promise.all([
        getFirestoreDocument(env, accessToken, `users/${call.callerUid}/blocked/${call.calleeUid}`),
        getFirestoreDocument(env, accessToken, `users/${call.calleeUid}/blocked/${call.callerUid}`),
      ])
      if (callerBlock || calleeBlock) throw new HttpError(403, 'Cet appel n’est pas disponible entre des comptes bloqués.')
    }
    const documentPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/directCalls/${encodeURIComponent(callId)}`
    const updateUrl = new URL(`https://firestore.googleapis.com/v1/${documentPath}`)
    updateUrl.searchParams.append('updateMask.fieldPaths', 'status')
    updateUrl.searchParams.set('currentDocument.updateTime', callDocument.updateTime)
    const update = await fetch(updateUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: {
          status: { stringValue: status },
        },
      }),
    })
    if (update.status === 409 || update.status === 412) throw new HttpError(409, 'Cet appel a changé. Réessaie.')
    if (!update.ok) throw new HttpError(502, 'La mise à jour de l’appel a échoué.')
    return response({ updated: true })
  }
  if (action === 'update-public-profile') {
    if (!isRecord(data.profile)) throw new HttpError(400, 'Les données du profil sont invalides.')
    return updatePublicProfileViaAdmin(env, user, data.profile)
  }
  if (action === 'grant-nitro') {
    const publicId = typeof data.targetPublicId === 'string' ? data.targetPublicId.trim() : ''
    const plan = typeof data.plan === 'string' ? data.plan : ''
    const durationMonths = data.durationMonths === null
      ? null
      : typeof data.durationMonths === 'number' && Number.isInteger(data.durationMonths)
        ? data.durationMonths
        : 1
    if (
      !/^\d{18}$/.test(publicId)
      || !['perqui', 'deluxe', 'kaitoune'].includes(plan)
      || (durationMonths !== null && (durationMonths < 1 || durationMonths > 60))
    ) {
      throw new HttpError(400, 'Identifiant, offre ou durée Nitro invalide.')
    }
    const actorBadges = await getUserBadges(env, user.uid)
    if (!actorBadges.has('owner') && user.uid !== rootOwnerUid) {
      throw new HttpError(403, 'Seul l’Owner peut attribuer un Nitro.')
    }
    const accessToken = await getAdminAccessToken(env)
    const target = await findUserByPublicId(env, accessToken, publicId)
    const now = Math.floor(Date.now() / 1000)
    let currentPeriodEnd: number | null = null
    if (durationMonths !== null) {
      const expiration = new Date(Date.now())
      expiration.setUTCMonth(expiration.getUTCMonth() + durationMonths)
      currentPeriodEnd = Math.floor(expiration.getTime() / 1000)
    }
    await env.DB.prepare(
      `INSERT INTO nitro_subscriptions
        (firebase_uid, plan, status, current_period_end, updated_at)
       VALUES (?, ?, 'active', ?, ?)
       ON CONFLICT(firebase_uid) DO UPDATE SET
        plan = excluded.plan,
        status = 'active',
        current_period_end = excluded.current_period_end,
        updated_at = excluded.updated_at`,
    ).bind(target.uid, plan, currentPeriodEnd, now).run()

    const badgeDocument = await getFirestoreDocument(env, accessToken, `badgeAssignments/${target.uid}`)
    const badgeFields = badgeDocument?.fields ? firestoreFields(badgeDocument.fields) : {}
    const existingBadges = Array.isArray(badgeFields.badges)
      ? badgeFields.badges.filter((badge): badge is string => typeof badge === 'string')
      : []
    const planBadge = `nitro-${plan}`
    const grantedBadges = [...new Set([
      ...existingBadges.filter((badge) => ![
        'nitro',
        'nitro-perqui',
        'nitro-deluxe',
        'nitro-kaitoune',
        'exclusive',
      ].includes(badge)),
      planBadge,
      ...(plan === 'perqui' || plan === 'deluxe' ? ['exclusive'] : []),
    ])]
    const badgePath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/badgeAssignments/${encodeURIComponent(target.uid)}`
    const badgeUpdate = await fetch(`https://firestore.googleapis.com/v1/${badgePath}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          publicId: { stringValue: publicId },
          badges: { arrayValue: { values: grantedBadges.map((badge) => ({ stringValue: badge })) } },
          updatedAt: { timestampValue: new Date().toISOString() },
        },
      }),
    })
    if (!badgeUpdate.ok) throw new HttpError(502, 'Impossible d’attribuer les badges Nitro.')

    await env.DB.prepare(
      'INSERT INTO global_staff_audit_logs (id, actor_uid, target_type, target_id, details, action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).bind(crypto.randomUUID(), user.uid, 'nitro-grant', target.uid,
      `Nitro ${plan} attribué.`, 'nitro-granted', new Date().toISOString()).run()
    return response({ granted: true, plan })
  }
  if (action === 'revoke-nitro') {
    const publicId = typeof data.targetPublicId === 'string' ? data.targetPublicId.trim() : ''
    if (!/^\d{18}$/.test(publicId)) {
      throw new HttpError(400, 'Identifiant public NovaCord invalide.')
    }
    const actorBadges = await getUserBadges(env, user.uid)
    if (!actorBadges.has('owner') && user.uid !== rootOwnerUid) {
      throw new HttpError(403, 'Seul l’Owner peut retirer un Nitro.')
    }
    const accessToken = await getAdminAccessToken(env)
    const target = await findUserByPublicId(env, accessToken, publicId)
    await env.DB.prepare(
      'DELETE FROM nitro_subscriptions WHERE firebase_uid = ?',
    ).bind(target.uid).run()

    const badgeDocument = await getFirestoreDocument(env, accessToken, `badgeAssignments/${target.uid}`)
    const badgeFields = badgeDocument?.fields ? firestoreFields(badgeDocument.fields) : {}
    const existingBadges = Array.isArray(badgeFields.badges)
      ? badgeFields.badges.filter((badge): badge is string => typeof badge === 'string')
      : []
    const cleanedBadges = existingBadges.filter((badge) => ![
      'nitro',
      'nitro-perqui',
      'nitro-deluxe',
      'nitro-kaitoune',
      'exclusive',
    ].includes(badge))
    await fetch(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/badgeAssignments/${encodeURIComponent(target.uid)}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          publicId: { stringValue: publicId },
          badges: { arrayValue: { values: cleanedBadges.map((badge) => ({ stringValue: badge })) } },
          updatedAt: { timestampValue: new Date().toISOString() },
        },
      }),
    })
    await env.DB.prepare(
      'INSERT INTO global_staff_audit_logs (id, actor_uid, target_type, target_id, details, action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).bind(crypto.randomUUID(), user.uid, 'nitro-revoke', target.uid,
      `Nitro retiré.`, 'nitro-revoked', new Date().toISOString()).run()
    return response({ revoked: true })
  }
  if (action === 'revoke-nitro-all') {
    const actorBadges = await getUserBadges(env, user.uid)
    if (!actorBadges.has('owner') && user.uid !== rootOwnerUid) {
      throw new HttpError(403, 'Seul l’Owner peut retirer les Nitro.')
    }
    const subscriptions = await env.DB.prepare(
      'SELECT firebase_uid FROM nitro_subscriptions',
    ).all<{ firebase_uid: string }>()
    const accessToken = await getAdminAccessToken(env)
    for (const subscription of subscriptions.results) {
      const badges = await getUserBadges(env, subscription.firebase_uid)
      if (badges.has('owner') || subscription.firebase_uid === rootOwnerUid) continue
      const badgeDocument = await getFirestoreDocument(env, accessToken, `badgeAssignments/${subscription.firebase_uid}`)
      const badgeFields = badgeDocument?.fields ? firestoreFields(badgeDocument.fields) : {}
      const existingBadges = Array.isArray(badgeFields.badges)
        ? badgeFields.badges.filter((badge): badge is string => typeof badge === 'string')
        : []
      const cleanedBadges = existingBadges.filter((badge) => ![
        'nitro',
        'nitro-perqui',
        'nitro-deluxe',
        'nitro-kaitoune',
        'exclusive',
      ].includes(badge))
      await fetch(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/badgeAssignments/${encodeURIComponent(subscription.firebase_uid)}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            publicId: badgeFields.publicId ? { stringValue: String(badgeFields.publicId) } : {},
            badges: { arrayValue: { values: cleanedBadges.map((badge) => ({ stringValue: badge })) } },
            updatedAt: { timestampValue: new Date().toISOString() },
          },
        }),
      })
    }
    await env.DB.prepare(
      'DELETE FROM nitro_subscriptions',
    ).run()
    await env.DB.prepare(
      'INSERT INTO global_staff_audit_logs (id, actor_uid, target_type, target_id, details, action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).bind(crypto.randomUUID(), user.uid, 'nitro-global', 'all',
      'Tous les Nitro ont été retirés sauf les Owners.', 'nitro-revoke-all', new Date().toISOString()).run()
    return response({ revoked: true })
  }
  if (action === 'set-search-visibility') {
    const hide = data.hideFromSearch
    if (typeof hide !== 'boolean') throw new HttpError(400, 'Valeur de visibilité invalide.')
    if (hide) {
      const plan = await getUserNitroPlan(env, user)
      if (!plan) throw new HttpError(403, 'Cette option nécessite un abonnement Nitro actif.')
    }
    const accessToken = await getAdminAccessToken(env)
    const documentPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/users/${encodeURIComponent(user.uid)}`
    const updateUrl = new URL(`https://firestore.googleapis.com/v1/${documentPath}`)
    updateUrl.searchParams.append('updateMask.fieldPaths', 'hideFromSearch')
    const update = await fetch(updateUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: { hideFromSearch: { booleanValue: hide } },
      }),
    })
    if (!update.ok) throw new HttpError(502, 'Impossible de modifier la visibilité du profil.')
    return response({ updated: true })
  }

  const communityId = typeof data.communityId === 'string' ? data.communityId : ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(communityId)) throw new HttpError(400, 'Identifiant de serveur invalide.')
  const community = await getCommunity(env, communityId)

  if (action === 'list-online-members') {
    await requireOneOfCommunityPermissions(env, user, community, [
      'members.view',
      'roles.manage',
      'permissions.manage',
      'members.manage',
    ])
    const online = await env.DB.prepare(
      `SELECT m.firebase_uid
       FROM community_members m
       INNER JOIN user_presence p ON p.firebase_uid = m.firebase_uid
       WHERE m.community_id = ?
         AND p.expires_at > ?
         AND p.status != 'invisible'
       ORDER BY m.joined_at ASC`,
    ).bind(communityId, new Date().toISOString()).all<{ firebase_uid: string }>()
    return response({ onlineUids: online.results.map((row) => row.firebase_uid) })
  }

  if (action === 'channel-structure') {
    await requireCommunityPermission(env, user, community, 'channels.view')
    const stored = parseCommunityJson(community.community_json)
    return response({ channels: stored.channels, categories: stored.categories ?? [] })
  }

  if (action === 'get-native-bot') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare(
      `SELECT id, name, description, avatar_url, accent_color, enabled, configuration_json,
              code_language, code_source, code_status, last_execution_at, last_execution_result,
              created_at, updated_at
       FROM native_bots WHERE community_id = ?`,
    ).bind(communityId).first<{
      id: string
      name: string
      description: string
      avatar_url: string
      accent_color: string
      enabled: number
      configuration_json: string
      code_language: 'javascript' | 'python'
      code_source: string
      code_status: string
      last_execution_at: string | null
      last_execution_result: string
      created_at: string
      updated_at: string
    }>()
    if (!bot) return response({ bot: null })
    const modules = await env.DB.prepare(
      `SELECT module_id, enabled, configuration_json, updated_at
       FROM native_bot_modules WHERE bot_id = ? ORDER BY module_id`,
    ).bind(bot.id).all<{ module_id: string; enabled: number; configuration_json: string; updated_at: string }>()
    const commands = await env.DB.prepare(
      `SELECT id, name, description, trigger_text, response_text, permissions_json,
              conditions_json, actions_json, enabled, created_at, updated_at
       FROM native_bot_commands WHERE community_id = ? AND bot_id = ? ORDER BY created_at DESC`,
    ).bind(communityId, bot.id).all()
    const automations = await env.DB.prepare(
      `SELECT id, name, trigger_type, trigger_value, conditions_json, actions_json,
              enabled, created_at, updated_at
       FROM native_bot_automations WHERE community_id = ? AND bot_id = ? ORDER BY created_at DESC`,
    ).bind(communityId, bot.id).all()
    const history = await env.DB.prepare(
      `SELECT id, actor_uid, action, changes_json, created_at
       FROM native_bot_history WHERE community_id = ? AND bot_id = ? ORDER BY created_at DESC LIMIT 100`,
    ).bind(communityId, bot.id).all()
    let configuration: Record<string, unknown> = {}
    try { configuration = JSON.parse(bot.configuration_json) as Record<string, unknown> } catch {}
    const packageRow = await env.DB.prepare(
      `SELECT file_name, file_size, sha256, file_count, manifest_json, imported_at, updated_at
       FROM native_bot_packages WHERE bot_id = ?`,
    ).bind(bot.id).first<{
      file_name: string
      file_size: number
      sha256: string
      file_count: number
      manifest_json: string
      imported_at: string
      updated_at: string
    }>()
    const packageFiles = await env.DB.prepare(
      `SELECT path, content_type, file_size, source_code
       FROM native_bot_package_files WHERE bot_id = ? ORDER BY path`,
    ).bind(bot.id).all<{ path: string; content_type: string; file_size: number; source_code: number }>()
    let packageManifest: Record<string, unknown> = {}
    if (packageRow) {
      try { packageManifest = JSON.parse(packageRow.manifest_json) as Record<string, unknown> } catch {}
    }
    return response({
      bot: {
        id: bot.id,
        name: bot.name,
        description: bot.description,
        avatarUrl: bot.avatar_url,
        accentColor: bot.accent_color,
        enabled: bot.enabled === 1,
        configuration,
        codeLanguage: bot.code_language,
        codeSource: bot.code_source,
        codeStatus: bot.code_status,
        lastExecutionAt: bot.last_execution_at,
        lastExecutionResult: bot.last_execution_result,
        createdAt: bot.created_at,
        updatedAt: bot.updated_at,
      },
      package: packageRow ? {
        fileName: packageRow.file_name,
        fileSize: packageRow.file_size,
        sha256: packageRow.sha256,
        fileCount: packageRow.file_count,
        entrypoint: typeof packageManifest.entrypoint === 'string' ? packageManifest.entrypoint : '',
        files: packageFiles.results.map((item) => ({
          path: item.path,
          contentType: item.content_type,
          size: item.file_size,
          sourceCode: item.source_code === 1,
        })),
        importedAt: packageRow.imported_at,
      } : null,
      modules: modules.results.map((module) => {
        let config: Record<string, unknown> = {}
        try { config = JSON.parse(module.configuration_json) as Record<string, unknown> } catch {}
        return { id: module.module_id, enabled: module.enabled === 1, configuration: config, updatedAt: module.updated_at }
      }),
      commands: commands.results.map((row: any) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        trigger: row.trigger_text,
        response: row.response_text,
        permissions: JSON.parse(row.permissions_json || '[]'),
        conditions: JSON.parse(row.conditions_json || '{}'),
        actions: JSON.parse(row.actions_json || '[]'),
        enabled: row.enabled === 1,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
      automations: automations.results.map((row: any) => ({
        id: row.id,
        name: row.name,
        triggerType: row.trigger_type,
        triggerValue: row.trigger_value,
        conditions: JSON.parse(row.conditions_json || '{}'),
        actions: JSON.parse(row.actions_json || '[]'),
        enabled: row.enabled === 1,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
      history: history.results.map((row: any) => ({
        id: row.id,
        actorUid: row.actor_uid,
        action: row.action,
        changes: JSON.parse(row.changes_json || '{}'),
        createdAt: row.created_at,
      })),
    })
  }

  if (action === 'get-native-bot-hosting') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare(
      'SELECT id, name, description, avatar_url, enabled, created_at, updated_at FROM native_bots WHERE community_id = ?',
    ).bind(communityId).first<{ id: string; name: string; description: string; avatar_url: string; enabled: number; created_at: string; updated_at: string }>()
    if (!bot) return response({ hosting: null, logs: [], quota: null })
    await ensureNativeBotHostingInstance(env, bot.id, communityId, user.uid)
    const providerStatus = await callHostingProvider(env, bot.id, communityId, 'status', {})
    if (providerStatus.ok) {
      const snapshot = providerStatus.snapshot
      await env.DB.prepare(
        `UPDATE native_bot_hosting_instances
         SET status=?, health=?, process_id=?, deployment_id=?, started_at=?, stopped_at=?,
             uptime_seconds=?, restart_count=?, cpu_usage_pct=?, memory_usage_mb=?, disk_usage_mb=?,
             measured_at=?, last_error=?, updated_at=?
         WHERE bot_id=?`,
      ).bind(
        snapshot.status,
        snapshot.health,
        snapshot.processId ?? null,
        snapshot.deploymentId ?? null,
        snapshot.startedAt ?? null,
        snapshot.stoppedAt ?? null,
        snapshot.uptimeSeconds ?? 0,
        snapshot.restartCount ?? 0,
        snapshot.cpuUsagePct ?? 0,
        snapshot.memoryUsageMb ?? 0,
        snapshot.diskUsageMb ?? 0,
        snapshot.measuredAt ?? null,
        snapshot.lastError ?? '',
        new Date().toISOString(),
        bot.id,
      ).run()
    }
    const instance = await env.DB.prepare(
      `SELECT process_id, deployment_id, status, health, started_at, stopped_at, uptime_seconds,
              restart_count, max_restarts, last_error, cpu_limit_pct, memory_limit_mb,
              disk_limit_mb, network_restricted, cpu_usage_pct, memory_usage_mb,
              disk_usage_mb, commands_executed, events_processed, messages_sent,
              measured_at, updated_at
       FROM native_bot_hosting_instances WHERE bot_id = ?`,
    ).bind(bot.id).first<Record<string, unknown>>()
    const uptimeSeconds = providerStatus.ok ? providerStatus.snapshot.uptimeSeconds ?? 0 : 0
    const logs = await env.DB.prepare(
      `SELECT id, level, category, message, details_json, created_at
       FROM native_bot_host_logs WHERE bot_id = ? ORDER BY created_at DESC LIMIT 300`,
    ).bind(bot.id).all<{ id: string; level: string; category: string; message: string; details_json: string; created_at: string }>()
    let quota = await env.DB.prepare(
      `SELECT bot_count_limit, cpu_limit_pct, memory_limit_mb, disk_limit_mb,
              tasks_per_hour, commands_per_hour, events_per_hour, actions_per_hour,
              max_log_lines, max_log_size_kb
       FROM native_bot_host_quotas WHERE owner_uid = ?`,
    ).bind(user.uid).first<{
      bot_count_limit: number
      cpu_limit_pct: number
      memory_limit_mb: number
      disk_limit_mb: number
      tasks_per_hour: number
      commands_per_hour: number
      events_per_hour: number
      actions_per_hour: number
      max_log_lines: number
      max_log_size_kb: number
    }>()
    if (!quota) {
      await env.DB.prepare(
        `INSERT INTO native_bot_host_quotas
          (owner_uid, bot_count_limit, cpu_limit_pct, memory_limit_mb, disk_limit_mb, tasks_per_hour, updated_at)
         VALUES (?, 3, 25, 128, 256, 20, ?)`,
      ).bind(user.uid, new Date().toISOString()).run()
      quota = {
        bot_count_limit: 3,
        cpu_limit_pct: 25,
        memory_limit_mb: 128,
        disk_limit_mb: 256,
        tasks_per_hour: 20,
        commands_per_hour: 1000,
        events_per_hour: 5000,
        actions_per_hour: 1000,
        max_log_lines: 500,
        max_log_size_kb: 512,
      }
    }
    const botCount = await env.DB.prepare(
      'SELECT COUNT(*) AS count FROM native_bots WHERE community_id IN (SELECT id FROM communities WHERE owner_uid = ?)',
    ).bind(user.uid).first<{ count: number }>()
    return response({
      hosting: instance ? {
        processId: providerStatus.ok ? providerStatus.snapshot.processId ?? null : null,
        deploymentId: providerStatus.ok ? providerStatus.snapshot.deploymentId ?? null : null,
        status: providerStatus.ok ? providerStatus.snapshot.status : 'unknown',
        health: providerStatus.ok ? providerStatus.snapshot.health : 'unknown',
        startedAt: providerStatus.ok ? providerStatus.snapshot.startedAt ?? null : null,
        stoppedAt: providerStatus.ok ? providerStatus.snapshot.stoppedAt ?? null : null,
        uptimeSeconds,
        restartCount: providerStatus.ok ? providerStatus.snapshot.restartCount ?? 0 : 0,
        maxRestarts: typeof instance.max_restarts === 'number' ? instance.max_restarts : 3,
        lastError: providerStatus.ok ? providerStatus.snapshot.lastError ?? '' : providerStatus.error,
        cpuLimitPct: typeof instance.cpu_limit_pct === 'number' ? instance.cpu_limit_pct : 25,
        memoryLimitMb: typeof instance.memory_limit_mb === 'number' ? instance.memory_limit_mb : 128,
        diskLimitMb: typeof instance.disk_limit_mb === 'number' ? instance.disk_limit_mb : 256,
        networkRestricted: instance.network_restricted === 1,
        cpuUsagePct: providerStatus.ok ? providerStatus.snapshot.cpuUsagePct ?? 0 : 0,
        memoryUsageMb: providerStatus.ok ? providerStatus.snapshot.memoryUsageMb ?? 0 : 0,
        diskUsageMb: providerStatus.ok ? providerStatus.snapshot.diskUsageMb ?? 0 : 0,
        commandsExecuted: typeof instance.commands_executed === 'number' ? instance.commands_executed : 0,
        eventsProcessed: typeof instance.events_processed === 'number' ? instance.events_processed : 0,
        messagesSent: typeof instance.messages_sent === 'number' ? instance.messages_sent : 0,
        measuredAt: providerStatus.ok ? providerStatus.snapshot.measuredAt ?? null : null,
        updatedAt: typeof instance.updated_at === 'string' ? instance.updated_at : new Date().toISOString(),
        bot: { id: bot.id, name: bot.name, description: bot.description, avatarUrl: bot.avatar_url, enabled: bot.enabled === 1, createdAt: bot.created_at, updatedAt: bot.updated_at },
        botCount: botCount?.count ?? 0,
        consoleLines: providerStatus.ok ? providerStatus.snapshot.consoleLines ?? [] : [],
      } : null,
      logs: logs.results.map((log) => {
        let details: Record<string, unknown> = {}
        try { details = JSON.parse(log.details_json) as Record<string, unknown> } catch {}
        return { id: log.id, level: log.level, category: log.category, message: log.message, details, createdAt: log.created_at }
      }),
      quota: {
        botCountLimit: quota.bot_count_limit,
        cpuLimitPct: quota.cpu_limit_pct,
        memoryLimitMb: quota.memory_limit_mb,
        diskLimitMb: quota.disk_limit_mb,
        tasksPerHour: quota.tasks_per_hour,
        commandsPerHour: quota.commands_per_hour,
        eventsPerHour: quota.events_per_hour,
        actionsPerHour: quota.actions_per_hour,
        maxLogLines: quota.max_log_lines,
        maxLogSizeKb: quota.max_log_size_kb,
        botCount: botCount?.count ?? 0,
      },
    })
  }

  if (action === 'native-bot-host-action') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const hostAction = data.hostAction
    if (!['start', 'stop', 'restart', 'redeploy', 'pause', 'resume'].includes(String(hostAction))) {
      throw new HttpError(400, 'Action d’hébergement invalide.')
    }
    await ensureNativeBotHostingInstance(env, bot.id, communityId, user.uid)
    await enqueueNativeBotHostingTask(env, bot.id, communityId, user.uid, hostAction as 'start' | 'stop' | 'restart' | 'redeploy' | 'pause' | 'resume')
    await addNativeBotHostLog(
      env,
      bot.id,
      communityId,
      'info',
      'hosting',
      `Action ${String(hostAction)} mise en file d’attente.`,
    )
    return response({ queued: true, action: hostAction })
  }

  if (action === 'update-native-bot-hosting-resources') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    await ensureNativeBotHostingInstance(env, bot.id, communityId, user.uid)
    const cpuLimit = typeof data.cpuLimitPct === 'number' ? data.cpuLimitPct : 25
    const memoryLimit = typeof data.memoryLimitMb === 'number' ? data.memoryLimitMb : 128
    const diskLimit = typeof data.diskLimitMb === 'number' ? data.diskLimitMb : 256
    if (!Number.isInteger(cpuLimit) || cpuLimit < 1 || cpuLimit > 100
      || !Number.isInteger(memoryLimit) || memoryLimit < 32 || memoryLimit > 4096
      || !Number.isInteger(diskLimit) || diskLimit < 64 || diskLimit > 10240) {
      throw new HttpError(400, 'Limites d’hébergement invalides.')
    }
    const networkRestricted = data.networkRestricted !== false
    const providerResult = await callHostingProvider(env, bot.id, communityId, 'configure-limits', {
      cpuLimitPct: cpuLimit,
      memoryLimitMb: memoryLimit,
      diskLimitMb: diskLimit,
      networkRestricted,
    })
    if (!providerResult.ok) throw new HttpError(503, providerResult.error)
    await env.DB.prepare(
      `UPDATE native_bot_hosting_instances
       SET cpu_limit_pct=?, memory_limit_mb=?, disk_limit_mb=?,
           network_restricted=?, updated_at=? WHERE bot_id=?`,
    ).bind(cpuLimit, memoryLimit, diskLimit, networkRestricted ? 1 : 0, new Date().toISOString(), bot.id).run()
    await addNativeBotHostLog(env, bot.id, communityId, 'info', 'resources', 'Limites de ressources mises à jour.', {
      cpuLimitPct: cpuLimit,
      memoryLimitMb: memoryLimit,
      diskLimitMb: diskLimit,
    })
    return response({ updated: true })
  }

  if (action === 'clear-native-bot-host-logs') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    await env.DB.prepare('DELETE FROM native_bot_host_logs WHERE bot_id=? AND community_id=?').bind(bot.id, communityId).run()
    return response({ cleared: true })
  }

  if (action === 'update-native-bot-hosting-quota') {
    if (community.owner_uid !== user.uid) throw new HttpError(403, 'Seul le propriétaire du serveur peut modifier les quotas.')
    const botCountLimit = typeof data.botCountLimit === 'number' ? data.botCountLimit : 3
    const cpuLimitPct = typeof data.cpuLimitPct === 'number' ? data.cpuLimitPct : 25
    const memoryLimitMb = typeof data.memoryLimitMb === 'number' ? data.memoryLimitMb : 128
    const diskLimitMb = typeof data.diskLimitMb === 'number' ? data.diskLimitMb : 256
    const tasksPerHour = typeof data.tasksPerHour === 'number' ? data.tasksPerHour : 20
    const commandsPerHour = typeof data.commandsPerHour === 'number' ? data.commandsPerHour : 1000
    const eventsPerHour = typeof data.eventsPerHour === 'number' ? data.eventsPerHour : 5000
    const actionsPerHour = typeof data.actionsPerHour === 'number' ? data.actionsPerHour : 1000
    const maxLogLines = typeof data.maxLogLines === 'number' ? data.maxLogLines : 500
    const maxLogSizeKb = typeof data.maxLogSizeKb === 'number' ? data.maxLogSizeKb : 512
    const values = [botCountLimit, cpuLimitPct, memoryLimitMb, diskLimitMb, tasksPerHour, commandsPerHour, eventsPerHour, actionsPerHour, maxLogLines, maxLogSizeKb]
    if (values.some((value) => !Number.isInteger(value) || value < 1)
      || botCountLimit > 100 || cpuLimitPct > 100 || memoryLimitMb > 4096
      || diskLimitMb > 10240 || maxLogLines > 10000 || maxLogSizeKb > 10240) {
      throw new HttpError(400, 'Quota d’hébergement invalide.')
    }
    await env.DB.prepare(
      `INSERT INTO native_bot_host_quotas
        (owner_uid, bot_count_limit, cpu_limit_pct, memory_limit_mb, disk_limit_mb,
         tasks_per_hour, commands_per_hour, events_per_hour, actions_per_hour,
         max_log_lines, max_log_size_kb, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(owner_uid) DO UPDATE SET
        bot_count_limit=excluded.bot_count_limit,
        cpu_limit_pct=excluded.cpu_limit_pct,
        memory_limit_mb=excluded.memory_limit_mb,
        disk_limit_mb=excluded.disk_limit_mb,
        tasks_per_hour=excluded.tasks_per_hour,
        commands_per_hour=excluded.commands_per_hour,
        events_per_hour=excluded.events_per_hour,
        actions_per_hour=excluded.actions_per_hour,
        max_log_lines=excluded.max_log_lines,
        max_log_size_kb=excluded.max_log_size_kb,
        updated_at=excluded.updated_at`,
    ).bind(
      user.uid,
      botCountLimit,
      cpuLimitPct,
      memoryLimitMb,
      diskLimitMb,
      tasksPerHour,
      commandsPerHour,
      eventsPerHour,
      actionsPerHour,
      maxLogLines,
      maxLogSizeKb,
      new Date().toISOString(),
    ).run()
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id=?').bind(communityId).first<{ id: string }>()
    if (bot) await addNativeBotHostLog(env, bot.id, communityId, 'info', 'quotas', 'Quotas d’hébergement mis à jour.')
    return response({ updated: true })
  }

  if (action === 'list-native-bot-host-files') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const packageFiles = await env.DB.prepare(
      `SELECT path, content_type, file_size, source_code
       FROM native_bot_package_files WHERE bot_id=? ORDER BY path`,
    ).bind(bot.id).all<{ path: string; content_type: string; file_size: number; source_code: number }>()
    const hostFiles = await env.DB.prepare(
      `SELECT path, is_directory, content_type, size_bytes, updated_at
       FROM native_bot_host_files WHERE bot_id=? ORDER BY is_directory DESC, path`,
    ).bind(bot.id).all<{ path: string; is_directory: number; content_type: string; size_bytes: number; updated_at: string }>()
    const combined = [
      ...packageFiles.results.map((file) => ({
        path: file.path,
        isDirectory: false,
        contentType: file.content_type,
        size: file.file_size,
        source: 'package',
        updatedAt: null,
      })),
      ...hostFiles.results.map((file) => ({
        path: file.path,
        isDirectory: file.is_directory === 1,
        contentType: file.content_type,
        size: file.size_bytes,
        source: 'host',
        updatedAt: file.updated_at,
      })),
    ]
    const unique = new Map(combined.map((file) => [file.path, file]))
    return response({ files: [...unique.values()].sort((a, b) => a.path.localeCompare(b.path)) })
  }

  if (action === 'write-native-bot-host-file') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const path = typeof data.path === 'string' ? data.path.trim().replace(/^\/+/, '').slice(0, 500) : ''
    if (!path || path.includes('../') || path.includes('/..')) throw new HttpError(400, 'Chemin de fichier invalide.')
    if (path.includes('\u0000')) throw new HttpError(400, 'Chemin de fichier invalide.')
    const content = typeof data.content === 'string' ? data.content.slice(0, 100_000) : ''
    const now = new Date().toISOString()
    const objectKey = `native-bots/${communityId}/${bot.id}/host-files/${encodeURIComponent(path)}`
    await env.ATTACHMENTS.put(objectKey, content, { httpMetadata: { contentType: 'text/plain; charset=utf-8' } })
    await env.DB.prepare(
      `INSERT INTO native_bot_host_files
        (bot_id, community_id, path, is_directory, content_type, size_bytes, object_key, updated_at)
       VALUES (?, ?, ?, 0, 'text/plain', ?, ?, ?)
       ON CONFLICT(bot_id, path) DO UPDATE SET
        content_type = excluded.content_type,
        size_bytes = excluded.size_bytes,
        object_key = excluded.object_key,
        updated_at = excluded.updated_at`,
    ).bind(bot.id, communityId, path, new TextEncoder().encode(content).length, objectKey, now).run()
    await addNativeBotHostLog(env, bot.id, communityId, 'info', 'files', `Fichier enregistré : ${path}.`)
    const sync = await callHostingProvider(env, bot.id, communityId, 'sync-files', { path })
    if (!sync.ok) {
      await addNativeBotHostLog(env, bot.id, communityId, 'error', 'sync', `Synchronisation Pterodactyl échouée : ${sync.error}`)
      throw new HttpError(503, `R2 enregistré, mais la synchronisation Pterodactyl a échoué : ${sync.error}`)
    }
    return response({ written: true, path })
  }

  if (action === 'get-native-bot-host-file') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const path = typeof data.path === 'string' ? data.path.trim().replace(/^\/+/, '').slice(0, 500) : ''
    if (!path || path.includes('../') || path.includes('/..')) throw new HttpError(400, 'Chemin de fichier invalide.')
    const row = await env.DB.prepare(
      'SELECT object_key, size_bytes FROM native_bot_host_files WHERE bot_id=? AND path=?',
    ).bind(bot.id, path).first<{ object_key: string; size_bytes: number }>()
    if (!row) throw new HttpError(404, 'Ce fichier n’existe pas dans le stockage du bot.')
    if (row.size_bytes > 2_000_000) throw new HttpError(413, 'Le fichier est trop volumineux pour être ouvert ici.')
    const object = await env.ATTACHMENTS.get(row.object_key)
    if (!object) throw new HttpError(404, 'Le fichier est introuvable dans le stockage.')
    const content = await object.text()
    return response({ content })
  }

  if (action === 'delete-native-bot-host-file') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const path = typeof data.path === 'string' ? data.path.trim().replace(/^\/+/, '').slice(0, 500) : ''
    if (!path || path.includes('../') || path.includes('/..')) throw new HttpError(400, 'Chemin de fichier invalide.')
    const row = await env.DB.prepare(
      'SELECT object_key FROM native_bot_host_files WHERE bot_id=? AND path=?',
    ).bind(bot.id, path).first<{ object_key: string }>()
    if (row?.object_key) await env.ATTACHMENTS.delete(row.object_key)
    const deleted = await env.DB.prepare(
      'DELETE FROM native_bot_host_files WHERE bot_id=? AND community_id=? AND path=?',
    ).bind(bot.id, communityId, path).run()
    if (!deleted.meta.changes) throw new HttpError(404, 'Ce fichier n’existe pas.')
    await addNativeBotHostLog(env, bot.id, communityId, 'info', 'files', `Fichier supprimé : ${path}.`)
    const sync = await callHostingProvider(env, bot.id, communityId, 'sync-files', { path, deleted: true })
    if (!sync.ok) {
      await addNativeBotHostLog(env, bot.id, communityId, 'error', 'sync', `Synchronisation Pterodactyl échouée : ${sync.error}`)
      throw new HttpError(503, `R2 supprimé, mais la synchronisation Pterodactyl a échoué : ${sync.error}`)
    }
    return response({ deleted: true })
  }

  if (action === 'list-native-bot-host-variables') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const rows = await env.DB.prepare(
      'SELECT variable_key, secret, updated_at FROM native_bot_host_variables WHERE bot_id=? ORDER BY variable_key',
    ).bind(bot.id).all<{ variable_key: string; secret: number; updated_at: string }>()
    return response({ variables: rows.results.map((row) => ({ key: row.variable_key, secret: row.secret === 1, updatedAt: row.updated_at })) })
  }

  if (action === 'set-native-bot-host-variable') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const key = typeof data.key === 'string' ? data.key.trim().replace(/[^A-Za-z0-9_]/g, '').slice(0, 64) : ''
    const value = typeof data.value === 'string' ? data.value.slice(0, 4096) : ''
    if (!key) throw new HttpError(400, 'Nom de variable invalide.')
    const ciphertext = await encryptHostingVariable(env, value)
    await env.DB.prepare(
      `INSERT INTO native_bot_host_variables
        (bot_id, community_id, variable_key, secret, value_ciphertext, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(bot_id, variable_key) DO UPDATE SET
        secret=excluded.secret, value_ciphertext=excluded.value_ciphertext, updated_at=excluded.updated_at`,
    ).bind(bot.id, communityId, key, data.secret === true ? 1 : 0, ciphertext, new Date().toISOString()).run()
    await addNativeBotHostLog(env, bot.id, communityId, 'info', 'variables', `Variable ${key} enregistrée.`, { secret: data.secret === true })
    return response({ saved: true, key })
  }

  if (action === 'delete-native-bot-host-variable') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const key = typeof data.key === 'string' ? data.key.trim().slice(0, 64) : ''
    if (!key) throw new HttpError(400, 'Variable invalide.')
    const deleted = await env.DB.prepare(
      'DELETE FROM native_bot_host_variables WHERE bot_id=? AND community_id=? AND variable_key=?',
    ).bind(bot.id, communityId, key).run()
    if (!deleted.meta.changes) throw new HttpError(404, 'Cette variable n’existe pas.')
    await addNativeBotHostLog(env, bot.id, communityId, 'info', 'variables', `Variable ${key} supprimée.`)
    return response({ deleted: true })
  }

  if (action === 'list-native-bot-host-schedules') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const schedules = await env.DB.prepare(
      'SELECT id, name, cron_expression, payload_json, enabled, last_run_at, next_run_at, created_at, updated_at FROM native_bot_host_schedules WHERE bot_id=? ORDER BY created_at DESC',
    ).bind(bot.id).all<{ id: string; name: string; cron_expression: string; payload_json: string; enabled: number; last_run_at: string | null; next_run_at: string | null; created_at: string; updated_at: string }>()
    return response({ schedules: schedules.results.map((schedule) => {
      let payload: Record<string, unknown> = {}
      try { payload = JSON.parse(schedule.payload_json) as Record<string, unknown> } catch {}
      return { id: schedule.id, name: schedule.name, cronExpression: schedule.cron_expression, payload, enabled: schedule.enabled === 1, lastRunAt: schedule.last_run_at, nextRunAt: schedule.next_run_at, createdAt: schedule.created_at, updatedAt: schedule.updated_at }
    }) })
  }

  if (action === 'save-native-bot-host-schedule') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const name = typeof data.name === 'string' ? data.name.trim().slice(0, 64) : ''
    const cronExpression = typeof data.cronExpression === 'string' ? data.cronExpression.trim().slice(0, 128) : ''
    if (!name || cronExpression.split(/\s+/).length < 5) throw new HttpError(400, 'Nom ou expression cron invalide.')
    const id = typeof data.scheduleId === 'string' ? data.scheduleId : crypto.randomUUID()
    const payload = isRecord(data.payload) ? data.payload : {}
    const enabled = data.enabled !== false
    const now = new Date().toISOString()
    await env.DB.prepare(
      `INSERT INTO native_bot_host_schedules
        (id, bot_id, community_id, name, cron_expression, payload_json, enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
        name=excluded.name, cron_expression=excluded.cron_expression,
        payload_json=excluded.payload_json, enabled=excluded.enabled, updated_at=excluded.updated_at`,
    ).bind(id, bot.id, communityId, name, cronExpression, JSON.stringify(payload), enabled ? 1 : 0, now, now).run()
    await addNativeBotHostLog(env, bot.id, communityId, 'info', 'schedules', `Planification ${name} enregistrée.`, { cronExpression })
    return response({ saved: true, id })
  }

  if (action === 'delete-native-bot-host-schedule') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const id = typeof data.scheduleId === 'string' ? data.scheduleId : ''
    if (!/^[\da-f-]{36}$/i.test(id)) throw new HttpError(400, 'Planification invalide.')
    const deleted = await env.DB.prepare('DELETE FROM native_bot_host_schedules WHERE id=? AND bot_id=? AND community_id=?').bind(id, bot.id, communityId).run()
    if (!deleted.meta.changes) throw new HttpError(404, 'Planification introuvable.')
    return response({ deleted: true })
  }

  if (action === 'create-native-bot-backup') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const packageRow = await env.DB.prepare('SELECT file_name, object_key, file_size FROM native_bot_packages WHERE bot_id=?').bind(bot.id).first<{ file_name: string; object_key: string; file_size: number }>()
    const now = new Date().toISOString()
    const backupId = crypto.randomUUID()
    const fileName = `${packageRow?.file_name ?? 'bot-package'}.backup.zip`
    const objectKey = `native-bots/${communityId}/${bot.id}/backups/${backupId}.zip`
    if (packageRow?.object_key) {
      const source = await env.ATTACHMENTS.get(packageRow.object_key)
      if (source) await env.ATTACHMENTS.put(objectKey, source.body)
    }
    await env.DB.prepare(
      `INSERT INTO native_bot_host_backups
        (id, bot_id, community_id, file_name, object_key, file_size, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(backupId, bot.id, communityId, fileName, objectKey, packageRow?.file_size ?? 0, now).run()
    await addNativeBotHostLog(env, bot.id, communityId, 'success', 'backups', 'Sauvegarde créée.', { backupId })
    return response({ backup: { id: backupId, fileName, fileSize: packageRow?.file_size ?? 0, createdAt: now } })
  }

  if (action === 'list-native-bot-host-backups') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const backups = await env.DB.prepare(
      'SELECT id, file_name, file_size, created_at FROM native_bot_host_backups WHERE bot_id=? ORDER BY created_at DESC LIMIT 100',
    ).bind(bot.id).all<{ id: string; file_name: string; file_size: number; created_at: string }>()
    return response({ backups: backups.results.map((backup) => ({ id: backup.id, fileName: backup.file_name, fileSize: backup.file_size, createdAt: backup.created_at })) })
  }

  if (action === 'save-native-bot') {
    await requireNativeBotManager(env, user, community)
    const name = typeof data.name === 'string' ? data.name.trim().slice(0, 48) : ''
    if (!name) throw new HttpError(400, 'Le nom du bot est requis.')
    const description = typeof data.description === 'string' ? data.description.trim().slice(0, 500) : ''
    const avatarUrl = typeof data.avatarUrl === 'string' && /^https:\/\/[^ ]+$/.test(data.avatarUrl) ? data.avatarUrl : ''
    const accentColor = typeof data.accentColor === 'string' && /^#[\da-f]{6}$/i.test(data.accentColor) ? data.accentColor : '#806cff'
    const enabled = data.enabled === true
    const configuration = isRecord(data.configuration) ? data.configuration : {}
    const now = new Date().toISOString()
    let bot = await env.DB.prepare(
      'SELECT id FROM native_bots WHERE community_id = ?',
    ).bind(communityId).first<{ id: string }>()
    let botId = bot?.id
    if (!botId) {
      botId = crypto.randomUUID()
      await env.DB.prepare(
        `INSERT INTO native_bots
          (id, community_id, name, description, avatar_url, accent_color, enabled, configuration_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(botId, communityId, name, description, avatarUrl, accentColor, enabled ? 1 : 0, JSON.stringify(configuration), now, now).run()
      await addNativeBotHistory(env, botId, communityId, user.uid, 'bot-created', { name, enabled })
    } else {
      await env.DB.prepare(
        `UPDATE native_bots
         SET name = ?, description = ?, avatar_url = ?, accent_color = ?, enabled = ?, configuration_json = ?, updated_at = ?
         WHERE id = ? AND community_id = ?`,
      ).bind(name, description, avatarUrl, accentColor, enabled ? 1 : 0, JSON.stringify(configuration), now, botId, communityId).run()
      await addNativeBotHistory(env, botId, communityId, user.uid, 'bot-updated', { name, enabled })
    }
    return response({ bot: { id: botId, name, description, avatarUrl, accentColor, enabled, configuration, createdAt: bot ? now : now, updatedAt: now } })
  }

  if (action === 'save-native-bot-code') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const language = data.language
    if (language !== 'javascript' && language !== 'python') throw new HttpError(400, 'Langage du bot invalide.')
    const source = typeof data.source === 'string' ? data.source.slice(0, 100_000) : ''
    const now = new Date().toISOString()
    await env.DB.prepare(
      `UPDATE native_bots
       SET code_language = ?, code_source = ?, code_status = 'draft', updated_at = ?
       WHERE id = ? AND community_id = ?`,
    ).bind(language, source, now, bot.id, communityId).run()
    await addNativeBotHistory(env, bot.id, communityId, user.uid, 'code-saved', { language, length: source.length })
    return response({ codeLanguage: language, codeSource: source, codeStatus: 'draft', updated: true })
  }

  if (action === 'test-native-bot-code') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare(
      'SELECT id, code_language, code_source FROM native_bots WHERE community_id = ?',
    ).bind(communityId).first<{ id: string; code_language: 'javascript' | 'python'; code_source: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const result = await runNativeBotCode(
      env,
      bot.id,
      communityId,
      user.uid,
      bot.code_language,
      bot.code_source,
      { type: 'test', message: 'Test NovaCord', channelId: null },
    )
    const now = new Date().toISOString()
    await env.DB.prepare(
      `UPDATE native_bots
       SET code_status = ?, last_execution_at = ?, last_execution_result = ?, updated_at = ?
       WHERE id = ? AND community_id = ?`,
    ).bind(result.status, now, result.output.slice(0, 5000), now, bot.id, communityId).run()
    await addNativeBotHistory(env, bot.id, communityId, user.uid, 'code-tested', { status: result.status, output: result.output.slice(0, 500) })
    return response(result)
  }

  if (action === 'execute-native-bot-code') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare(
      'SELECT id, enabled, code_language, code_source FROM native_bots WHERE community_id = ?',
    ).bind(communityId).first<{ id: string; enabled: number; code_language: 'javascript' | 'python'; code_source: string }>()
    if (!bot) throw new HttpError(404, 'Aucun bot NovaCord n’existe pour ce serveur.')
    if (bot.enabled !== 1) throw new HttpError(403, 'Le bot NovaCord est désactivé.')
    const event = isRecord(data.event) ? data.event : { type: 'manual', message: '' }
    const result = await runNativeBotCode(env, bot.id, communityId, user.uid, bot.code_language, bot.code_source, event)
    const now = new Date().toISOString()
    await env.DB.prepare(
      `UPDATE native_bots
       SET code_status = ?, last_execution_at = ?, last_execution_result = ?, updated_at = ?
       WHERE id = ? AND community_id = ?`,
    ).bind(result.status, now, result.output.slice(0, 5000), now, bot.id, communityId).run()
    await addNativeBotHistory(env, bot.id, communityId, user.uid, 'code-executed', { status: result.status, eventType: typeof event.type === 'string' ? event.type : 'unknown' })
    return response(result)
  }

  if (action === 'delete-native-bot') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Aucun bot NovaCord n’existe pour ce serveur.')
    await env.DB.prepare('DELETE FROM native_bots WHERE id = ? AND community_id = ?').bind(bot.id, communityId).run()
    await logCommunityAction(env, communityId, user.uid, 'native-bot-deleted', 'Bot NovaCord supprimé.')
    return response({ deleted: true })
  }

  if (action === 'save-native-bot-module') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const moduleId = typeof data.moduleId === 'string' ? data.moduleId.trim().slice(0, 32) : ''
    if (!['welcome', 'farewell', 'tickets', 'suggestions', 'moderation', 'logs', 'automations', 'commands'].includes(moduleId)) {
      throw new HttpError(400, 'Module du bot invalide.')
    }
    const configuration = isRecord(data.configuration) ? data.configuration : {}
    const enabled = data.enabled === true
    const now = new Date().toISOString()
    await env.DB.prepare(
      `INSERT INTO native_bot_modules
        (id, bot_id, community_id, module_id, enabled, configuration_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(bot_id, module_id) DO UPDATE SET
        enabled = excluded.enabled,
        configuration_json = excluded.configuration_json,
        updated_at = excluded.updated_at`,
    ).bind(crypto.randomUUID(), bot.id, communityId, moduleId, enabled ? 1 : 0, JSON.stringify(configuration), now).run()
    await addNativeBotHistory(env, bot.id, communityId, user.uid, 'module-updated', { moduleId, enabled, configuration })
    return response({ updated: true })
  }

  if (action === 'save-native-bot-command') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const id = typeof data.commandId === 'string' ? data.commandId : crypto.randomUUID()
    const name = typeof data.name === 'string' ? data.name.trim().slice(0, 48) : ''
    const trigger = typeof data.trigger === 'string' ? data.trigger.trim().slice(0, 64).replace(/^[!/]/, '') : ''
    const responseText = typeof data.response === 'string' ? data.response.trim().slice(0, 2000) : ''
    if (!name || !trigger || !responseText) throw new HttpError(400, 'Nom, déclencheur et réponse sont requis.')
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(trigger)) throw new HttpError(400, 'Le déclencheur contient des caractères invalides.')
    const permissions = Array.isArray(data.permissions) ? data.permissions.filter((item): item is string => typeof item === 'string').slice(0, 20) : []
    const conditions = isRecord(data.conditions) ? data.conditions : {}
    const actions = Array.isArray(data.actions) ? data.actions.slice(0, 20) : []
    const enabled = data.enabled !== false
    const now = new Date().toISOString()
    await env.DB.prepare(
      `INSERT INTO native_bot_commands
        (id, bot_id, community_id, name, description, trigger_text, response_text,
         permissions_json, conditions_json, actions_json, enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        trigger_text = excluded.trigger_text,
        response_text = excluded.response_text,
        permissions_json = excluded.permissions_json,
        conditions_json = excluded.conditions_json,
        actions_json = excluded.actions_json,
        enabled = excluded.enabled,
        updated_at = excluded.updated_at`,
    ).bind(
      id, bot.id, communityId, name,
      typeof data.description === 'string' ? data.description.trim().slice(0, 500) : '',
      trigger, responseText, JSON.stringify(permissions), JSON.stringify(conditions), JSON.stringify(actions),
      enabled ? 1 : 0, now, now,
    ).run()
    await addNativeBotHistory(env, bot.id, communityId, user.uid, 'command-saved', { commandId: id, name, trigger, enabled })
    return response({ command: { id, name, trigger, response: responseText, enabled } })
  }

  if (action === 'delete-native-bot-command') {
    await requireNativeBotManager(env, user, community)
    const commandId = typeof data.commandId === 'string' ? data.commandId : ''
    if (!/^[\da-f-]{36}$/i.test(commandId)) throw new HttpError(400, 'Commande invalide.')
    const deleted = await env.DB.prepare(
      'DELETE FROM native_bot_commands WHERE id = ? AND community_id = ?',
    ).bind(commandId, communityId).run()
    if (!deleted.meta.changes) throw new HttpError(404, 'Commande introuvable.')
    await logCommunityAction(env, communityId, user.uid, 'native-bot-command-deleted', 'Commande personnalisée supprimée.')
    return response({ deleted: true })
  }

  if (action === 'save-native-bot-automation') {
    await requireNativeBotManager(env, user, community)
    const bot = await env.DB.prepare('SELECT id FROM native_bots WHERE community_id = ?').bind(communityId).first<{ id: string }>()
    if (!bot) throw new HttpError(404, 'Crée d’abord le bot NovaCord.')
    const id = typeof data.automationId === 'string' ? data.automationId : crypto.randomUUID()
    const name = typeof data.name === 'string' ? data.name.trim().slice(0, 48) : ''
    const triggerType = typeof data.triggerType === 'string' ? data.triggerType.trim().slice(0, 32) : ''
    if (!name || !['member_join', 'member_leave', 'message', 'reaction', 'schedule'].includes(triggerType)) {
      throw new HttpError(400, 'Nom ou déclencheur d’automatisation invalide.')
    }
    const triggerValue = typeof data.triggerValue === 'string' ? data.triggerValue.trim().slice(0, 500) : ''
    const conditions = isRecord(data.conditions) ? data.conditions : {}
    const actions = Array.isArray(data.actions) ? data.actions.slice(0, 20) : []
    const enabled = data.enabled !== false
    const now = new Date().toISOString()
    await env.DB.prepare(
      `INSERT INTO native_bot_automations
        (id, bot_id, community_id, name, trigger_type, trigger_value, conditions_json, actions_json, enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        trigger_type = excluded.trigger_type,
        trigger_value = excluded.trigger_value,
        conditions_json = excluded.conditions_json,
        actions_json = excluded.actions_json,
        enabled = excluded.enabled,
        updated_at = excluded.updated_at`,
    ).bind(id, bot.id, communityId, name, triggerType, triggerValue, JSON.stringify(conditions), JSON.stringify(actions), enabled ? 1 : 0, now, now).run()
    await addNativeBotHistory(env, bot.id, communityId, user.uid, 'automation-saved', { automationId: id, name, triggerType, enabled })
    return response({ automation: { id, name, triggerType, triggerValue, enabled } })
  }

  if (action === 'delete-native-bot-automation') {
    await requireNativeBotManager(env, user, community)
    const automationId = typeof data.automationId === 'string' ? data.automationId : ''
    if (!/^[\da-f-]{36}$/i.test(automationId)) throw new HttpError(400, 'Automatisation invalide.')
    const deleted = await env.DB.prepare(
      'DELETE FROM native_bot_automations WHERE id = ? AND community_id = ?',
    ).bind(automationId, communityId).run()
    if (!deleted.meta.changes) throw new HttpError(404, 'Automatisation introuvable.')
    await logCommunityAction(env, communityId, user.uid, 'native-bot-automation-deleted', 'Automatisation supprimée.')
    return response({ deleted: true })
  }

  if (action === 'my-permissions') {
    return response(await getCommunityPermissionContext(env, user, community))
  }
  if (action === 'get-server-settings') {
    await requireOneOfCommunityPermissions(env, user, community, [
      'settings.manage',
      'customization.manage',
      'channels.manage',
    ])
    return response({ settings: await getServerSettings(env, community) })
  }
  if (action === 'save-server-settings') {
    return saveServerSettings(env, user, community, data)
  }
  if (action === 'get-channel-permissions') {
    await requireOneOfCommunityPermissions(env, user, community, [
      'channels.permissions.view',
      'channels.permissions.edit',
      'channels.manage',
    ])
    const channelId = typeof data.channelId === 'string' ? data.channelId : ''
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(channelId)) throw new HttpError(400, 'Identifiant de salon invalide.')
    const dataServer = parseCommunityJson(community.community_json)
    const channel = Array.isArray(dataServer.channels)
      ? dataServer.channels.find((entry: unknown) => isRecord(entry) && entry.id === channelId)
      : null
    if (!isRecord(channel)) throw new HttpError(404, 'Ce salon est introuvable.')
    const overrides = await env.DB.prepare(
      `SELECT target_type, target_id, permission, state
       FROM channel_permission_overrides
       WHERE community_id = ? AND channel_id = ?`,
    ).bind(communityId, channelId).all<{
      target_type: 'role' | 'member'
      target_id: string
      permission: string
      state: 'allow' | 'deny' | 'inherit'
    }>()
    return response({ overrides: overrides.results, channel })
  }
  if (action === 'save-channel-permissions') {
    await requireOneOfCommunityPermissions(env, user, community, [
      'channels.permissions.edit',
      'channels.manage',
      'channels.manage_overwrites',
    ])
    const channelId = typeof data.channelId === 'string' ? data.channelId : ''
    const targetType = data.targetType
    const targetId = typeof data.targetId === 'string' ? data.targetId : ''
    const permission = typeof data.permission === 'string' ? data.permission.trim() : ''
    const state = data.state
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(channelId)
      || (targetType !== 'role' && targetType !== 'member')
      || !/^[A-Za-z0-9_-]{1,80}$/.test(targetId)
      || !permission
      || (state !== 'allow' && state !== 'deny' && state !== 'inherit')) {
      throw new HttpError(400, 'La configuration de permissions est invalide.')
    }
    const allowedPermissions = new Set([
      'channel.view', 'channel.connect', 'channel.manage', 'channel.edit', 'channel.delete',
      'channel.manage_permissions', 'message.send', 'message.read', 'message.edit_own',
      'message.delete_own', 'message.delete_all', 'message.pin', 'message.attach_files',
      'message.embed_links', 'message.mention_everyone', 'message.use_emojis',
      'messages.send', 'messages.delete_own', 'messages.delete_all',
      'members.view', 'members.manage', 'members.timeout', 'members.kick', 'members.ban',
      'voice.connect', 'voice.speak', 'voice.stream', 'voice.mute_members',
      'voice.deafen_members', 'voice.move_members',
    ])
    if (!allowedPermissions.has(permission)) throw new HttpError(400, 'Permission inconnue.')
    const serverData = parseCommunityJson(community.community_json)
    const channelExists = Array.isArray(serverData.channels)
      && serverData.channels.some((entry: unknown) => isRecord(entry) && entry.id === channelId)
    if (!channelExists) throw new HttpError(404, 'Ce salon est introuvable.')
    if (targetType === 'role') {
      const targetRole = Array.isArray(serverData.roles)
        ? serverData.roles.find((entry: unknown) => isRecord(entry) && entry.id === targetId)
        : null
      if (!isRecord(targetRole)) throw new HttpError(404, 'Ce rôle est introuvable.')
      if (community.owner_uid !== user.uid) {
        const actorMember = await env.DB.prepare(
          'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
        ).bind(communityId, user.uid).first<{ role_ids_json: string }>()
        const actorRoleIds = parseRoleIds(actorMember?.role_ids_json ?? '[]')
        const roles = serverData.roles as CommunityRoleConfiguration[]
        const targetIndex = roles.findIndex((role) => role.id === targetId)
        const actorIndexes = actorRoleIds.map((roleId) => roles.findIndex((role) => role.id === roleId)).filter((index) => index >= 0)
        const actorHighest = actorIndexes.length ? Math.max(...actorIndexes) : -1
        if (targetIndex >= 0 && targetIndex <= actorHighest) {
          throw new HttpError(403, 'Tu ne peux pas modifier les permissions d’un rôle supérieur ou égal au tien.')
        }
      }
    }
    if (state === 'inherit') {
      await env.DB.prepare(
        `DELETE FROM channel_permission_overrides
         WHERE community_id = ? AND channel_id = ? AND target_type = ? AND target_id = ? AND permission = ?`,
      ).bind(communityId, channelId, targetType, targetId, permission).run()
    } else {
      await env.DB.prepare(
        `INSERT INTO channel_permission_overrides
          (community_id, channel_id, target_type, target_id, permission, state, updated_by_uid, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(community_id, channel_id, target_type, target_id, permission)
         DO UPDATE SET state = excluded.state, updated_by_uid = excluded.updated_by_uid, updated_at = excluded.updated_at`,
      ).bind(communityId, channelId, targetType, targetId, permission, state, user.uid, new Date().toISOString()).run()
    }
    await logCommunityAction(env, communityId, user.uid, 'channel-permissions-updated',
      `Permission ${permission} du salon ${channelId} configurée sur ${state}.`)
    return response({ effective: await resolveChannelPermission(env, community, user.uid, channelId, permission) })
  }
  if (action === 'create-user-report-ticket') {
    if (community.id !== 'novacord-support' && community.id !== 'novacord-official') {
      throw new HttpError(400, 'Les signalements doivent être traités sur Novacord Officiel.')
    }
    const targetUid = typeof data.targetUid === 'string' ? data.targetUid.trim() : ''
    const reporterUid = typeof data.reporterUid === 'string' ? data.reporterUid.trim() : ''
    const reason = typeof data.reason === 'string' ? data.reason.trim() : ''
    const details = typeof data.details === 'string' ? data.details.trim().slice(0, 1000) : ''
    if (!targetUid || targetUid === user.uid || reporterUid !== user.uid) {
      throw new HttpError(400, 'Le signalement est invalide.')
    }
    if (!['spam', 'harassment', 'inappropriate', 'other'].includes(reason)) {
      throw new HttpError(400, 'Le motif du signalement est invalide.')
    }

    const existing = await env.DB.prepare(
      `SELECT id FROM support_tickets
       WHERE community_id = ? AND reporter_uid = ? AND target_uid = ? AND status NOT IN ('resolved', 'closed')
       ORDER BY created_at DESC LIMIT 1`,
    ).bind(communityId, user.uid, targetUid).first<{ id: string }>()
    if (existing) throw new HttpError(409, 'Tu as déjà signalé ce membre dans un ticket ouvert.')

    const accessToken = await getAdminAccessToken(env)
    const [reporterDocument, targetDocument] = await Promise.all([
      getFirestoreDocument(env, accessToken, `users/${user.uid}`),
      getFirestoreDocument(env, accessToken, `users/${targetUid}`),
    ])
    const reporterFields = reporterDocument?.fields ? firestoreFields(reporterDocument.fields) : {}
    const targetFields = targetDocument?.fields ? firestoreFields(targetDocument.fields) : {}
    const reporterName = typeof reporterFields.nickname === 'string' && reporterFields.nickname.trim()
      ? reporterFields.nickname.trim() : typeof reporterFields.username === 'string' ? reporterFields.username : user.uid
    const targetName = typeof targetFields.nickname === 'string' && targetFields.nickname.trim()
      ? targetFields.nickname.trim() : typeof targetFields.username === 'string' ? targetFields.username : targetUid

    const count = await env.DB.prepare(
      'SELECT COUNT(*) AS count FROM support_tickets WHERE community_id = ?',
    ).bind(communityId).first<{ count: number }>()
    const humanId = `NC-${new Date().getUTCFullYear()}-${String((count?.count ?? 0) + 1).padStart(4, '0')}`
    const ticketId = crypto.randomUUID()
    const now = new Date().toISOString()
    const reasonLabels: Record<string, string> = {
      spam: 'Spam',
      harassment: 'Harcèlement',
      inappropriate: 'Contenu inapproprié',
      other: 'Autre motif',
    }
    const title = `Signalement de ${targetName}`
    const description = `Signalé par : ${reporterName} (${user.uid})\nMembre signalé : ${targetName} (${targetUid})\nMotif : ${reasonLabels[reason] ?? reason}\nDétails : ${details}`
    const channelId = await createSupportTicketChannel(env, communityId, humanId, title)

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO support_tickets
          (id, human_id, community_id, creator_uid, reporter_uid, target_uid, report_reason,
           title, description, category, channel_id, status, assigned_uid, resolution_details, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Signalement', ?, 'open', NULL, NULL, ?, ?)`,
      ).bind(ticketId, humanId, communityId, user.uid, user.uid, targetUid, reasonLabels[reason] ?? reason,
        title, description, channelId, now, now),
      env.DB.prepare(
        `INSERT INTO support_ticket_participants
          (ticket_id, uid, participant_role, added_by_uid, created_at)
         VALUES (?, ?, 'creator', ?, ?)`,
      ).bind(ticketId, user.uid, user.uid, now),
      env.DB.prepare(
        `INSERT OR IGNORE INTO support_ticket_participants
          (ticket_id, uid, participant_role, added_by_uid, created_at)
         VALUES (?, ?, 'report-target', ?, ?)`,
      ).bind(ticketId, targetUid, user.uid, now),
    ])
    await logSupportTicketAction(env, ticketId, user.uid, 'report-created',
      `Signalement créé contre ${targetName} (${targetUid}) pour ${reasonLabels[reason] ?? reason}.`)
    await logCommunityAction(env, communityId, user.uid, 'report-created',
      `Signalement NC créé contre ${targetName} (${targetUid}).`)
    await addSupportNotification(env, communityId, user.uid, ticketId, 'report-created',
      `Signalement envoyé · ${humanId}`,
      `Ton signalement contre ${targetName} a été transmis à l’équipe NovaCord Official.`)
    await addSupportNotification(env, communityId, targetUid, ticketId, 'account-report',
      `Compte signalé · ${humanId}`,
      `Ton compte a été signalé pour ${reasonLabels[reason] ?? reason}. Une équipe NovaCord Official examine le signalement.`)

    const staffMembers = await env.DB.prepare(
      'SELECT firebase_uid, role_ids_json FROM community_members WHERE community_id = ?',
    ).bind(communityId).all<{ firebase_uid: string; role_ids_json: string }>()
    const staffRoles = new Set(['support-founder', 'support-admin', 'support-responsible', 'support-support'])
    const notified = new Set<string>()
    for (const member of staffMembers.results) {
      if (parseRoleIds(member.role_ids_json).some((roleId) => staffRoles.has(roleId))) notified.add(member.firebase_uid)
    }
    for (const recipient of notified) {
      await addSupportNotification(env, communityId, recipient, ticketId, 'ticket-created',
        `Nouveau signalement ${humanId}`, `${targetName} · ${reasonLabels[reason] ?? reason}`)
    }
    return response({ ticket: { id: ticketId, humanId, title, description, category: 'Signalement', status: 'open', creatorUid: user.uid, targetUid, reporterUid: user.uid, reportReason: reasonLabels[reason] ?? reason, createdAt: now, updatedAt: now } })
  }
  if (action === 'create-ticket') {
    if (community.id !== 'novacord-support') throw new HttpError(400, 'Les tickets ne sont disponibles que sur Novacord Support.')
    await requireCommunityPermission(env, user, community, 'channels.view')
    const title = typeof data.title === 'string' ? data.title.trim().slice(0, 120) : ''
    const description = typeof data.description === 'string' ? data.description.trim().slice(0, 5000) : ''
    const category = typeof data.category === 'string' ? data.category.trim().slice(0, 80) : ''
    if (!title || !description || !['Assistance générale', 'Problème technique', 'Signalement', 'Compte et connexion', 'Paiement et Premium', 'Proposition et partenariat', 'Autre demande'].includes(category)) {
      throw new HttpError(400, 'Le titre, la description ou la catégorie du ticket est invalide.')
    }
    const openCount = await env.DB.prepare(
      `SELECT COUNT(*) AS count FROM support_tickets
       WHERE community_id = ? AND creator_uid = ? AND status NOT IN ('resolved', 'closed')`,
    ).bind(communityId, user.uid).first<{ count: number }>()
    if ((openCount?.count ?? 0) >= 3) throw new HttpError(429, 'Tu as déjà atteint la limite de 3 tickets ouverts.')
    const count = await env.DB.prepare(
      'SELECT COUNT(*) AS count FROM support_tickets WHERE community_id = ?',
    ).bind(communityId).first<{ count: number }>()
    const humanId = `NC-${new Date().getUTCFullYear()}-${String((count?.count ?? 0) + 1).padStart(4, '0')}`
    const ticketId = crypto.randomUUID()
    const now = new Date().toISOString()
    const channelId = await createSupportTicketChannel(env, communityId, humanId, title)
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO support_tickets
          (id, human_id, community_id, creator_uid, title, description, category, channel_id, status, assigned_uid, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', NULL, ?, ?)`,
      ).bind(ticketId, humanId, communityId, user.uid, title, description, category, channelId, now, now),
      env.DB.prepare(
        `INSERT INTO support_ticket_participants
          (ticket_id, uid, participant_role, added_by_uid, created_at)
         VALUES (?, ?, 'creator', ?, ?)`,
      ).bind(ticketId, user.uid, user.uid, now),
    ])
    await logSupportTicketAction(env, ticketId, user.uid, 'ticket-created', `Ticket ${humanId} créé dans ${category}.`)
    await logCommunityAction(env, communityId, user.uid, 'ticket-created', `Ticket ${humanId} créé.`)

    const staffMembers = await env.DB.prepare(
      'SELECT firebase_uid, role_ids_json FROM community_members WHERE community_id = ?',
    ).bind(communityId).all<{ firebase_uid: string; role_ids_json: string }>()
    const staffRoles = new Set(['support-founder', 'support-admin', 'support-responsible', 'support-support'])
    const notified = new Set<string>()
    for (const member of staffMembers.results) {
      const roleIds = parseRoleIds(member.role_ids_json)
      if (roleIds.some((roleId) => staffRoles.has(roleId))) notified.add(member.firebase_uid)
    }
    for (const recipient of notified) {
      await addSupportNotification(env, communityId, recipient, ticketId, 'ticket-created',
        `Nouveau ticket ${humanId}`, `${title} — ${category}`)
    }
    return response({ ticket: { id: ticketId, humanId, title, description, category, status: 'open', creatorUid: user.uid, assignedUid: null, createdAt: now, updatedAt: now } })
  }
  if (action === 'list-tickets') {
    if (community.id !== 'novacord-support') throw new HttpError(400, 'Les tickets ne sont disponibles que sur Novacord Support.')
    const staff = await isSupportTicketStaff(env, community, user.uid)
    const status = typeof data.status === 'string' ? data.status : ''
    const category = typeof data.category === 'string' ? data.category : ''
    const assignedUid = typeof data.assignedUid === 'string' ? data.assignedUid : ''
    const conditions = ['community_id = ?']
    const params: string[] = [communityId]
    if (!staff) {
      conditions.push(`id IN (SELECT ticket_id FROM support_ticket_participants WHERE uid = ?)`)
      params.push(user.uid)
    }
    if (['open', 'claimed', 'waiting_user', 'waiting_staff', 'resolved', 'closed'].includes(status)) {
      conditions.push('status = ?')
      params.push(status)
    }
    if (category) {
      conditions.push('category = ?')
      params.push(category)
    }
    if (assignedUid && staff) {
      conditions.push('assigned_uid = ?')
      params.push(assignedUid)
    }
    const query = `SELECT id, human_id AS humanId, creator_uid AS creatorUid, reporter_uid AS reporterUid,
      target_uid AS targetUid, report_reason AS reportReason, resolution_details AS resolutionDetails,
      title, description, category, channel_id AS channelId, status, assigned_uid AS assignedUid,
      created_at AS createdAt, updated_at AS updatedAt, closed_at AS closedAt,
      closed_by_uid AS closedByUid
      FROM support_tickets
      WHERE ${conditions.join(' AND ')}
      ORDER BY updated_at DESC LIMIT 300`
    const tickets = await env.DB.prepare(query).bind(...params).all<Record<string, unknown>>()
    return response({ tickets: tickets.results, staff })
  }
  if (action === 'get-ticket' || action === 'ticket-history' || action === 'list-ticket-messages'
    || action === 'send-ticket-message' || action === 'claim-ticket' || action === 'assign-ticket'
    || action === 'set-ticket-status' || action === 'close-ticket' || action === 'reopen-ticket'
    || action === 'remove-reported-profile-assets' || action === 'add-ticket-participant' || action === 'remove-ticket-participant'
    || action === 'delete-ticket') {
    const ticketId = typeof data.ticketId === 'string' ? data.ticketId : ''
    if (!/^[\da-f-]{36}$/i.test(ticketId)) throw new HttpError(400, 'Identifiant de ticket invalide.')
    const access = await canAccessSupportTicket(env, community, user, ticketId)
    if (!access.allowed) throw new HttpError(403, 'Tu n’as pas accès à ce ticket.')
    const ticket = await env.DB.prepare(
      `SELECT id, human_id AS humanId, creator_uid AS creatorUid, reporter_uid AS reporterUid,
        target_uid AS targetUid, report_reason AS reportReason, resolution_details AS resolutionDetails,
        title, description, category, channel_id AS channelId, status, assigned_uid AS assignedUid,
        created_at AS createdAt, updated_at AS updatedAt,
        closed_at AS closedAt, closed_by_uid AS closedByUid
       FROM support_tickets WHERE id = ? AND community_id = ?`,
    ).bind(ticketId, communityId).first<Record<string, unknown>>()
    if (!ticket) throw new HttpError(404, 'Ce ticket est introuvable.')

    if (action === 'get-ticket') {
      const participants = await env.DB.prepare(
        `SELECT uid, participant_role AS participantRole, added_by_uid AS addedByUid, created_at AS createdAt
         FROM support_ticket_participants WHERE ticket_id = ? ORDER BY created_at`,
      ).bind(ticketId).all<Record<string, unknown>>()
      return response({ ticket, participants: participants.results })
    }
    if (action === 'ticket-history') {
      const history = await env.DB.prepare(
        `SELECT id, actor_uid AS actorUid, action, details, created_at AS createdAt
         FROM support_ticket_history WHERE ticket_id = ? ORDER BY created_at DESC`,
      ).bind(ticketId).all<Record<string, unknown>>()
      return response({ history: history.results })
    }
    if (action === 'list-ticket-messages') {
      let query = `SELECT id, sender_uid AS senderUid, body, is_internal AS isInternal, attachments_json AS attachmentsJson, created_at AS createdAt
                   FROM support_ticket_messages WHERE ticket_id = ?`
      if (!access.staff) query += ' AND is_internal = 0'
      query += ' ORDER BY created_at ASC'
      const messages = await env.DB.prepare(query).bind(ticketId).all<Record<string, unknown>>()
      return response({ messages: messages.results })
    }
    if (action === 'send-ticket-message') {
      const body = typeof data.body === 'string' ? data.body.trim().slice(0, 5000) : ''
      const internal = data.internal === true
      if (!body) throw new HttpError(400, 'Le message ne peut pas être vide.')
      if (internal && !access.staff) throw new HttpError(403, 'Seul le personnel peut publier une note interne.')
      if (ticket.status === 'closed' && !internal) throw new HttpError(409, 'Ce ticket est fermé.')
      let attachments: unknown[] = []
      if (Array.isArray(data.attachmentIds) && data.attachmentIds.length > 0) {
        attachments = await validateUploadedAttachments(env, data.attachmentIds, user, {
          type: 'server',
          communityId,
          channelId: 'support-open-ticket',
        })
      }
      const now = new Date().toISOString()
      const messageId = crypto.randomUUID()
      await env.DB.prepare(
        `INSERT INTO support_ticket_messages
          (id, ticket_id, sender_uid, body, is_internal, attachments_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(messageId, ticketId, user.uid, body, internal ? 1 : 0, JSON.stringify(attachments), now).run()
      await env.DB.prepare(
        `UPDATE support_tickets SET status = CASE WHEN status = 'closed' THEN status ELSE 'waiting_staff' END,
          updated_at = ? WHERE id = ?`,
      ).bind(now, ticketId).run()
      await logSupportTicketAction(env, ticketId, user.uid, internal ? 'internal-note-added' : 'ticket-message-added',
        internal ? 'Note interne ajoutée.' : 'Message ajouté.')
      if (!internal) {
        const participants = await env.DB.prepare(
          'SELECT uid FROM support_ticket_participants WHERE ticket_id = ?',
        ).bind(ticketId).all<{ uid: string }>()
        for (const participant of participants.results) {
          if (participant.uid !== user.uid) {
            await addSupportNotification(env, communityId, participant.uid, ticketId, 'ticket-message',
              `Nouveau message · ${String(ticket.humanId)}`, body.slice(0, 160))
          }
        }
      }
      return response({ message: { id: messageId, senderUid: user.uid, body, isInternal: internal, attachmentsJson: JSON.stringify(attachments), createdAt: now } })
    }
    if (action === 'claim-ticket') {
      if (!access.staff) throw new HttpError(403, 'Seul le personnel peut prendre en charge un ticket.')
      const now = new Date().toISOString()
      await env.DB.batch([
        env.DB.prepare(
          `UPDATE support_tickets SET assigned_uid = ?, status = 'claimed', updated_at = ? WHERE id = ?`,
        ).bind(user.uid, now, ticketId),
        env.DB.prepare(
          `INSERT OR REPLACE INTO support_ticket_participants
            (ticket_id, uid, participant_role, added_by_uid, created_at)
           VALUES (?, ?, 'support', ?, ?)`,
        ).bind(ticketId, user.uid, user.uid, now),
      ])
      await logSupportTicketAction(env, ticketId, user.uid, 'ticket-claimed', 'Ticket pris en charge.')
      await addSupportNotification(env, communityId, String(ticket.creatorUid), ticketId, 'ticket-assigned',
        `Ticket pris en charge · ${String(ticket.humanId)}`, 'Un membre du support a pris en charge votre demande.')
      return response({ updated: true })
    }
    if (action === 'assign-ticket') {
      if (!access.staff) throw new HttpError(403, 'Seul le personnel peut attribuer un ticket.')
      const assignedUid = typeof data.assignedUid === 'string' ? data.assignedUid : ''
      if (!assignedUid) throw new HttpError(400, 'Membre du support invalide.')
      const assignedStaff = await isSupportTicketStaff(env, community, assignedUid)
      if (!assignedStaff) throw new HttpError(403, 'Le membre ciblé ne fait pas partie du personnel Support autorisé.')
      const now = new Date().toISOString()
      await env.DB.batch([
        env.DB.prepare(
          `UPDATE support_tickets SET assigned_uid = ?, status = 'claimed', updated_at = ? WHERE id = ?`,
        ).bind(assignedUid, now, ticketId),
        env.DB.prepare(
          `INSERT OR REPLACE INTO support_ticket_participants
            (ticket_id, uid, participant_role, added_by_uid, created_at)
           VALUES (?, ?, 'support', ?, ?)`,
        ).bind(ticketId, assignedUid, user.uid, now),
      ])
      await logSupportTicketAction(env, ticketId, user.uid, 'ticket-assigned', `Ticket attribué à ${assignedUid}.`)
      await addSupportNotification(env, communityId, assignedUid, ticketId, 'ticket-assigned',
        `Ticket attribué · ${String(ticket.humanId)}`, 'Ce ticket vous a été attribué.')
      return response({ updated: true })
    }
    if (action === 'remove-reported-profile-assets') {
      if (!access.staff) throw new HttpError(403, 'Seul le personnel peut retirer des éléments du profil signalé.')
      const targetUid = typeof ticket.targetUid === 'string' ? ticket.targetUid : ''
      if (!targetUid) throw new HttpError(400, 'Ce ticket n’est pas lié à un compte signalé.')
      const removeAvatar = data.removeAvatar === true
      const removeBanner = data.removeBanner === true
      if (!removeAvatar && !removeBanner) throw new HttpError(400, 'Sélectionne au moins une image à retirer.')
      const accessToken = await getAdminAccessToken(env)
      const fields: Record<string, unknown> = {}
      const fieldPaths: string[] = []
      if (removeAvatar) {
        fields.avatar = firestoreString('')
        fields.avatarOverlay = firestoreString('')
        fields.avatarFrame = firestoreString('none')
        fields.avatarEffect = firestoreString('none')
        fieldPaths.push('avatar', 'avatarOverlay', 'avatarFrame', 'avatarEffect')
      }
      if (removeBanner) {
        fields.banner = firestoreString('')
        fieldPaths.push('banner')
      }
      const documentPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/users/${encodeURIComponent(targetUid)}`
      const updateUrl = new URL(`https://firestore.googleapis.com/v1/${documentPath}`)
      for (const fieldPath of fieldPaths) {
        updateUrl.searchParams.append('updateMask.fieldPaths', fieldPath)
      }
      const update = await fetch(updateUrl, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields }),
      })
      if (!update.ok) {
        await update.text().catch(() => '')
        throw new HttpError(502, 'Impossible de retirer les éléments du profil signalé.')
      }
      const actionDetails = [
        removeAvatar ? 'photo de profil retirée' : '',
        removeBanner ? 'bannière retirée' : '',
      ].filter(Boolean).join(' et ')
      await logSupportTicketAction(env, ticketId, user.uid, 'reported-profile-assets-removed', actionDetails)
      await logCommunityAction(env, communityId, user.uid, 'reported-profile-assets-removed',
        `${actionDetails} pour le compte ${targetUid} depuis ${String(ticket.humanId)}.`)
      await addSupportNotification(env, communityId, targetUid, ticketId, 'account-profile-action',
        `Action sur ton profil · ${String(ticket.humanId)}`,
        `L’équipe NovaCord Official a retiré : ${actionDetails}.`)
      return response({ updated: true, removed: { avatar: removeAvatar, banner: removeBanner } })
    }
    if (action === 'set-ticket-status') {
      if (!access.staff) throw new HttpError(403, 'Seul le personnel peut modifier le statut.')
      const status = typeof data.status === 'string' ? data.status : ''
      if (!['open', 'claimed', 'waiting_user', 'waiting_staff', 'resolved', 'closed'].includes(status)) {
        throw new HttpError(400, 'Statut de ticket invalide.')
      }
      const now = new Date().toISOString()
      await env.DB.prepare(
        `UPDATE support_tickets SET status = ?, updated_at = ?, closed_at = CASE WHEN ? = 'closed' THEN ? ELSE closed_at END,
          closed_by_uid = CASE WHEN ? = 'closed' THEN ? ELSE closed_by_uid END
         WHERE id = ?`,
      ).bind(status, now, status, now, status, user.uid, ticketId).run()
      await logSupportTicketAction(env, ticketId, user.uid, 'ticket-status-updated', `Statut changé en ${status}.`)
      await addSupportNotification(env, communityId, String(ticket.creatorUid), ticketId, 'ticket-status',
        `Statut mis à jour · ${String(ticket.humanId)}`, `Le ticket est maintenant ${status}.`)
      return response({ updated: true })
    }
    if (action === 'close-ticket' || action === 'reopen-ticket') {
      if (!access.staff) throw new HttpError(403, 'Seul le personnel peut fermer ou rouvrir ce ticket.')
      const closing = action === 'close-ticket'
      const now = new Date().toISOString()
      const resolutionDetails = closing
        ? (typeof data.resolutionDetails === 'string' ? data.resolutionDetails.trim().slice(0, 2000) : '')
        : ''
      if (closing && !resolutionDetails) throw new HttpError(400, 'Indique la décision ou le motif de clôture.')
      await env.DB.prepare(
        `UPDATE support_tickets SET status = ?, updated_at = ?, closed_at = ?, closed_by_uid = ?,
          resolution_details = ? WHERE id = ?`,
      ).bind(closing ? 'closed' : 'open', now, closing ? now : null, closing ? user.uid : null,
        closing ? resolutionDetails : null, ticketId).run()
      await logSupportTicketAction(env, ticketId, user.uid, closing ? 'ticket-closed' : 'ticket-reopened',
        closing ? `Ticket fermé. Décision : ${resolutionDetails}` : 'Ticket rouvert.')
      await addSupportNotification(env, communityId, String(ticket.creatorUid), ticketId,
        closing ? 'ticket-closed' : 'ticket-reopened',
        closing ? `Ticket fermé · ${String(ticket.humanId)}` : `Ticket rouvert · ${String(ticket.humanId)}`,
        closing ? `Votre signalement a été traité. Décision : ${resolutionDetails}` : 'Votre ticket a été rouvert.')
      if (closing && ticket.targetUid) {
        await addSupportNotification(env, communityId, String(ticket.targetUid), ticketId, 'account-report-resolved',
          `Signalement traité · ${String(ticket.humanId)}`,
          `Le signalement a été fermé. Action ou décision : ${resolutionDetails}`)
      }
      return response({ updated: true })
    }
    if (action === 'add-ticket-participant' || action === 'remove-ticket-participant') {
      if (!access.staff) throw new HttpError(403, 'Seul le personnel peut gérer les participants.')
      const participantUid = typeof data.participantUid === 'string' ? data.participantUid : ''
      if (!participantUid) throw new HttpError(400, 'Participant invalide.')
      if (participantUid === ticket.creatorUid && action === 'remove-ticket-participant') {
        throw new HttpError(400, 'Le créateur ne peut pas être retiré du ticket.')
      }
      if (action === 'add-ticket-participant') {
        await env.DB.prepare(
          `INSERT OR IGNORE INTO support_ticket_participants
            (ticket_id, uid, participant_role, added_by_uid, created_at)
           VALUES (?, ?, 'member', ?, ?)`,
        ).bind(ticketId, participantUid, user.uid, new Date().toISOString()).run()
        await logSupportTicketAction(env, ticketId, user.uid, 'ticket-participant-added', `Participant ajouté : ${participantUid}.`)
        await addSupportNotification(env, communityId, participantUid, ticketId, 'ticket-participant',
          `Accès autorisé · ${String(ticket.humanId)}`, 'Vous avez été ajouté à ce ticket.')
      } else {
        await env.DB.prepare(
          'DELETE FROM support_ticket_participants WHERE ticket_id = ? AND uid = ?',
        ).bind(ticketId, participantUid).run()
        await logSupportTicketAction(env, ticketId, user.uid, 'ticket-participant-removed', `Participant retiré : ${participantUid}.`)
      }
      return response({ updated: true })
    }
    if (action === 'delete-ticket') {
      if (community.owner_uid !== user.uid) {
        await requireCommunityPermission(env, user, community, 'settings.manage')
      }
      await removeSupportTicketChannel(env, communityId, typeof ticket.channelId === 'string' ? ticket.channelId : null)
      await env.DB.prepare('DELETE FROM support_tickets WHERE id = ? AND community_id = ?').bind(ticketId, communityId).run()
      await logCommunityAction(env, communityId, user.uid, 'ticket-deleted', `Ticket ${String(ticket.humanId)} supprimé.`)
      return response({ deleted: true })
    }
  }
  if (action === 'ticket-dashboard') {
    if (community.id !== 'novacord-support') throw new HttpError(400, 'Tableau Support indisponible pour ce serveur.')
    const staff = await isSupportTicketStaff(env, community, user.uid)
    if (!staff) throw new HttpError(403, 'Réservé à l’équipe Support.')
    const [open, waiting, closed, assigned, unclaimed, recent] = await Promise.all([
      env.DB.prepare(`SELECT COUNT(*) AS count FROM support_tickets WHERE community_id = ? AND status NOT IN ('resolved', 'closed')`).bind(communityId).first<{ count: number }>(),
      env.DB.prepare(`SELECT COUNT(*) AS count FROM support_tickets WHERE community_id = ? AND status IN ('waiting_user', 'waiting_staff')`).bind(communityId).first<{ count: number }>(),
      env.DB.prepare(`SELECT COUNT(*) AS count FROM support_tickets WHERE community_id = ? AND status = 'closed'`).bind(communityId).first<{ count: number }>(),
      env.DB.prepare(`SELECT COUNT(*) AS count FROM support_tickets WHERE community_id = ? AND assigned_uid = ?`).bind(communityId, user.uid).first<{ count: number }>(),
      env.DB.prepare(`SELECT COUNT(*) AS count FROM support_tickets WHERE community_id = ? AND assigned_uid IS NULL AND status NOT IN ('resolved', 'closed')`).bind(communityId).first<{ count: number }>(),
      env.DB.prepare(`SELECT id, human_id AS humanId, title, category, status, assigned_uid AS assignedUid, created_at AS createdAt, updated_at AS updatedAt
        FROM support_tickets WHERE community_id = ? ORDER BY updated_at DESC LIMIT 20`).bind(communityId).all<Record<string, unknown>>(),
    ])
    return response({
      dashboard: {
        open: open?.count ?? 0,
        waiting: waiting?.count ?? 0,
        closed: closed?.count ?? 0,
        assigned: assigned?.count ?? 0,
        unclaimed: unclaimed?.count ?? 0,
        recent: recent.results,
      },
    })
  }
  if (action === 'list-notifications') {
    const notifications = await env.DB.prepare(
      `SELECT id, ticket_id AS ticketId, type, title, body, read_at AS readAt, created_at AS createdAt
       FROM support_notifications WHERE community_id = ? AND recipient_uid = ?
       ORDER BY created_at DESC LIMIT 100`,
    ).bind(communityId, user.uid).all<Record<string, unknown>>()
    return response({ notifications: notifications.results })
  }
  if (action === 'mark-notification-read') {
    const notificationId = typeof data.notificationId === 'string' ? data.notificationId : ''
    if (!notificationId) throw new HttpError(400, 'Notification invalide.')
    await env.DB.prepare(
      `UPDATE support_notifications SET read_at = ? WHERE id = ? AND community_id = ? AND recipient_uid = ?`,
    ).bind(new Date().toISOString(), notificationId, communityId, user.uid).run()
    return response({ updated: true })
  }
  if (action === 'list-suggestions') {
    const settings = await getServerSettings(env, community)
    const suggestionSettings = isRecord(settings.suggestionSettings) ? settings.suggestionSettings : {}
    if (suggestionSettings.enabled !== true) return response({ suggestions: [] })
    const rows = await env.DB.prepare(
      `SELECT id, author_uid AS authorUid, title, description, status,
        positive_votes AS positiveVotes, negative_votes AS negativeVotes,
        created_at AS createdAt, updated_at AS updatedAt
       FROM community_suggestions WHERE community_id = ? ORDER BY updated_at DESC LIMIT 300`,
    ).bind(community.id).all<Record<string, unknown>>()
    return response({ suggestions: rows.results })
  }
  if (action === 'create-suggestion') {
    const settings = await getServerSettings(env, community)
    const suggestionSettings = isRecord(settings.suggestionSettings) ? settings.suggestionSettings : {}
    if (suggestionSettings.enabled !== true) throw new HttpError(403, 'Les suggestions sont désactivées sur ce serveur.')
    await requireCommunityPermission(env, user, community, 'channels.view')
    const title = typeof data.title === 'string' ? data.title.trim().slice(0, 120) : ''
    const description = typeof data.description === 'string' ? data.description.trim().slice(0, 3000) : ''
    if (!title || !description) throw new HttpError(400, 'Titre et description sont requis.')
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    await env.DB.prepare(
      `INSERT INTO community_suggestions
        (id, community_id, author_uid, title, description, status, positive_votes, negative_votes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'pending', 0, 0, ?, ?)`,
    ).bind(id, community.id, user.uid, title, description, now, now).run()
    await logCommunityAction(env, community.id, user.uid, 'suggestion-created', `Suggestion créée : ${title}.`)
    return response({ suggestion: { id, authorUid: user.uid, title, description, status: 'pending', positiveVotes: 0, negativeVotes: 0, createdAt: now, updatedAt: now } })
  }
  if (action === 'vote-suggestion') {
    const settings = await getServerSettings(env, community)
    const suggestionSettings = isRecord(settings.suggestionSettings) ? settings.suggestionSettings : {}
    if (suggestionSettings.enabled !== true) throw new HttpError(403, 'Les suggestions sont désactivées.')
    const suggestionId = typeof data.suggestionId === 'string' ? data.suggestionId : ''
    const vote = data.vote
    if (!/^[\da-f-]{36}$/i.test(suggestionId) || (vote !== 1 && vote !== -1)) {
      throw new HttpError(400, 'Vote de suggestion invalide.')
    }
    const suggestion = await env.DB.prepare(
      'SELECT id FROM community_suggestions WHERE id = ? AND community_id = ?',
    ).bind(suggestionId, community.id).first<{ id: string }>()
    if (!suggestion) throw new HttpError(404, 'Suggestion introuvable.')
    if (vote === -1 && suggestionSettings.negativeVotes !== true) {
      throw new HttpError(403, 'Les votes négatifs sont désactivés.')
    }
    const now = new Date().toISOString()
    await env.DB.prepare(
      `INSERT INTO community_suggestion_votes (suggestion_id, uid, vote, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(suggestion_id, uid) DO UPDATE SET vote = excluded.vote, updated_at = excluded.updated_at`,
    ).bind(suggestionId, user.uid, vote, now).run()
    const counts = await env.DB.prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN vote = 1 THEN 1 ELSE 0 END), 0) AS positive,
        COALESCE(SUM(CASE WHEN vote = -1 THEN 1 ELSE 0 END), 0) AS negative
       FROM community_suggestion_votes WHERE suggestion_id = ?`,
    ).bind(suggestionId).first<{ positive: number; negative: number }>()
    await env.DB.prepare(
      'UPDATE community_suggestions SET positive_votes = ?, negative_votes = ?, updated_at = ? WHERE id = ?',
    ).bind(counts?.positive ?? 0, counts?.negative ?? 0, now, suggestionId).run()
    return response({ positiveVotes: counts?.positive ?? 0, negativeVotes: counts?.negative ?? 0 })
  }
  if (action === 'update-suggestion-status') {
    await requireCommunityPermission(env, user, community, 'members.manage')
    const suggestionId = typeof data.suggestionId === 'string' ? data.suggestionId : ''
    const status = typeof data.status === 'string' ? data.status : ''
    if (!/^[\da-f-]{36}$/i.test(suggestionId)
      || !['pending', 'accepted', 'rejected', 'progress', 'completed'].includes(status)) {
      throw new HttpError(400, 'Statut de suggestion invalide.')
    }
    const result = await env.DB.prepare(
      'UPDATE community_suggestions SET status = ?, updated_at = ? WHERE id = ? AND community_id = ?',
    ).bind(status, new Date().toISOString(), suggestionId, community.id).run()
    if (!result.meta.changes) throw new HttpError(404, 'Suggestion introuvable.')
    await logCommunityAction(env, community.id, user.uid, 'suggestion-status-updated', `Suggestion passée en ${status}.`)
    return response({ updated: true })
  }
  if (action === 'list-messages') return listCommunityMessages(env, user, community, data)
  if (action === 'send-message') return sendCommunityMessage(env, user, community, data)
  if (action === 'delete-message') return deleteCommunityMessage(env, user, community, data)
  if (action === 'create-invite') return createCommunityInvite(env, user, data)
  if (action === 'list-members') {
    await requireOneOfCommunityPermissions(env, user, community, [
      'members.view',
      'roles.manage',
      'permissions.manage',
      'members.manage',
    ])
    const members = await env.DB.prepare(
      'SELECT firebase_uid, display_name, username, role_ids_json, joined_at FROM community_members WHERE community_id = ? ORDER BY joined_at ASC',
    ).bind(communityId).all<CommunityMemberRow>()
    return response({ members: members.results.map(toPublicCommunityMember) })
  }
  if (action === 'list-invites') {
    await requireCommunityPermission(env, user, community, 'invites.manage')
    const invites = await env.DB.prepare(
      'SELECT code, expires_at, max_uses, uses, revoked, created_at FROM community_invites WHERE community_id = ? ORDER BY created_at DESC LIMIT 100',
    ).bind(communityId).all<CommunityInviteRow>()
    return response({ invites: invites.results })
  }
  if (action === 'get-custom-invite') {
    if (community.owner_uid !== user.uid) throw new HttpError(403, 'Seul le propriétaire du serveur peut gérer son lien personnalisé.')
    const permission = await getCustomInvitePermission(env, communityId)
    const invite = await env.DB.prepare(
      'SELECT slug, active, uses, unique_uses, created_at, updated_at FROM community_custom_invites WHERE community_id = ?',
    ).bind(communityId).first<{ slug: string; active: number; uses: number; unique_uses: number; created_at: string; updated_at: string }>()
    return response({
      allowed: permission,
      invite: invite ? {
        slug: invite.slug,
        active: invite.active === 1,
        uses: invite.uses,
        uniqueUses: invite.unique_uses,
        createdAt: invite.created_at,
        updatedAt: invite.updated_at,
      } : null,
    })
  }
  if (action === 'save-custom-invite') {
    if (community.owner_uid !== user.uid) throw new HttpError(403, 'Seul le propriétaire du serveur peut gérer son lien personnalisé.')
    if (!await getCustomInvitePermission(env, communityId)) throw new HttpError(403, 'NovaCord n’a pas autorisé les liens personnalisés pour ce serveur.')
    const slug = normalizeCustomInviteSlug(data.slug)
    const existingSame = await env.DB.prepare(
      'SELECT community_id FROM community_custom_invites WHERE slug = ?',
    ).bind(slug).first<{ community_id: string }>()
    if (existingSame && existingSame.community_id !== communityId) throw new HttpError(409, 'Ce nom d’invitation est déjà utilisé.')
    const now = new Date().toISOString()
    const existing = await env.DB.prepare(
      'SELECT slug FROM community_custom_invites WHERE community_id = ?',
    ).bind(communityId).first<{ slug: string }>()
    if (existing) {
      if (existing.slug !== slug) {
        await env.DB.prepare(
          'DELETE FROM community_custom_invites WHERE community_id = ?',
        ).bind(communityId).run()
        await env.DB.prepare(
          'INSERT INTO community_custom_invites (slug, community_id, created_by_uid, active, uses, unique_uses, created_at, updated_at) VALUES (?, ?, ?, 0, 0, 0, ?, ?)',
        ).bind(slug, communityId, user.uid, now, now).run()
      } else {
        await env.DB.prepare(
          'UPDATE community_custom_invites SET active = 0, updated_at = ? WHERE community_id = ?',
        ).bind(now, communityId).run()
      }
    } else {
      await env.DB.prepare(
        'INSERT INTO community_custom_invites (slug, community_id, created_by_uid, active, uses, unique_uses, created_at, updated_at) VALUES (?, ?, ?, 0, 0, 0, ?, ?)',
      ).bind(slug, communityId, user.uid, now, now).run()
    }
    await logCommunityAction(env, communityId, user.uid, 'custom-invite-updated', `Lien personnalisé enregistré : ${slug}.`)
    return response({ slug, active: false })
  }
  if (action === 'set-custom-invite-active') {
    if (community.owner_uid !== user.uid) throw new HttpError(403, 'Seul le propriétaire du serveur peut gérer son lien personnalisé.')
    if (!await getCustomInvitePermission(env, communityId)) throw new HttpError(403, 'NovaCord n’a pas autorisé les liens personnalisés pour ce serveur.')
    const invite = await env.DB.prepare(
      'SELECT slug FROM community_custom_invites WHERE community_id = ?',
    ).bind(communityId).first<{ slug: string }>()
    if (!invite) throw new HttpError(404, 'Aucun lien personnalisé n’existe pour ce serveur.')
    const active = data.active === true
    await env.DB.prepare(
      'UPDATE community_custom_invites SET active = ?, updated_at = ? WHERE community_id = ?',
    ).bind(active ? 1 : 0, new Date().toISOString(), communityId).run()
    await logCommunityAction(env, communityId, user.uid, 'custom-invite-status',
      active ? `Lien personnalisé « ${invite.slug} » activé.` : `Lien personnalisé « ${invite.slug} » désactivé.`)
    return response({ active })
  }
  if (action === 'delete-custom-invite') {
    if (community.owner_uid !== user.uid) throw new HttpError(403, 'Seul le propriétaire du serveur peut gérer son lien personnalisé.')
    const deleted = await env.DB.prepare(
      'DELETE FROM community_custom_invites WHERE community_id = ?',
    ).bind(communityId).run()
    if (!deleted.meta.changes) throw new HttpError(404, 'Aucun lien personnalisé n’existe pour ce serveur.')
    await logCommunityAction(env, communityId, user.uid, 'custom-invite-deleted', 'Lien personnalisé supprimé.')
    return response({ deleted: true })
  }
  if (action === 'revoke-invite') {
    await requireCommunityPermission(env, user, community, 'invites.manage')
    const code = typeof data.code === 'string' ? data.code.toUpperCase() : ''
    const result = await env.DB.prepare(
      'UPDATE community_invites SET revoked = 1 WHERE community_id = ? AND code = ?',
    ).bind(communityId, code).run()
    if (!result.meta.changes) throw new HttpError(404, 'Cette invitation est introuvable.')
    await logCommunityAction(env, communityId, user.uid, 'invite-revoked', 'Une invitation a été révoquée.')
    return response({ revoked: true })
  }
  if (action === 'update-member-roles') {
    await requireCommunityPermission(env, user, community, 'members.manage')
    const targetUid = typeof data.targetUid === 'string' ? data.targetUid : ''
    const rawRoleIds = data.roleIds
    const roleIds = Array.isArray(rawRoleIds)
      ? [...new Set(rawRoleIds.filter((roleId): roleId is string => typeof roleId === 'string'))]
      : null
    if (!targetUid
      || !canManageCommunityMemberRoleTarget(user.uid, community.owner_uid, targetUid)
      || !Array.isArray(rawRoleIds)
      || !roleIds
      || rawRoleIds.some((roleId) => typeof roleId !== 'string')) {
      throw new HttpError(400, 'Les rôles du membre sont invalides.')
    }
    const communityData = parseCommunityJson(community.community_json)
    const roles = communityData.roles as CommunityRolePermissions[]
    const validRoles = new Set(roles.map((role) => role.id))
    if (roleIds.some((roleId) => !validRoles.has(roleId)) || new Set(roleIds).size !== roleIds.length) {
      throw new HttpError(400, 'Un rôle sélectionné n’existe pas ou a été dupliqué.')
    }
    const target = await env.DB.prepare(
      'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, targetUid).first<{ role_ids_json: string }>()
    if (!target) throw new HttpError(404, 'Ce membre est introuvable.')
    if (community.owner_uid !== user.uid) {
      const actor = await env.DB.prepare(
        'SELECT role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
      ).bind(communityId, user.uid).first<{ role_ids_json: string }>()
      const actorRoleIds = parseRoleIds(actor?.role_ids_json ?? '[]')
      if (!canAssignCommunityRoles(roles, actorRoleIds, roleIds, parseRoleIds(target.role_ids_json))) {
        throw new HttpError(403, 'Tu ne peux pas modifier des rôles à ta hauteur ou supérieurs, ni attribuer des permissions supérieures aux tiennes.')
      }
    }
    await env.DB.prepare(
      'UPDATE community_members SET role_ids_json = ? WHERE community_id = ? AND firebase_uid = ?',
    ).bind(JSON.stringify(roleIds), communityId, targetUid).run()
    await logCommunityAction(env, communityId, user.uid, 'member-roles-updated', 'Rôles du membre modifiés.', targetUid)
    return response({ updated: true })
  }
  if (action === 'kick-member') {
    await requireCommunityPermission(env, user, community, 'moderation.kick')
    const targetUid = typeof data.targetUid === 'string' ? data.targetUid : ''
    if (!targetUid || targetUid === community.owner_uid) throw new HttpError(400, 'Ce membre ne peut pas être expulsé.')
    const targetMember = await env.DB.prepare(
      'SELECT display_name, username FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, targetUid).first<{ display_name: string; username: string }>()
    const result = await env.DB.prepare(
      'DELETE FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, targetUid).run()
    if (!result.meta.changes) throw new HttpError(404, 'Ce membre est introuvable.')
    const settings = await getServerSettings(env, community)
    const farewell = isRecord(settings.farewellSettings) ? settings.farewellSettings : {}
    const farewellModuleEnabled = await isNativeBotModuleEnabled(env, communityId, 'farewell')
    if (farewellModuleEnabled !== false && farewell.enabled === true && typeof farewell.channelId === 'string' && farewell.channelId) {
      const username = targetMember?.username || targetUid.slice(0, 24)
      const serverName = String(parseCommunityJson(community.community_json).name)
      const messageText = String(farewell.message ?? '{username} a quitté {server}.')
        .replaceAll('{username}', username)
        .replaceAll('{user}', `@${username}`)
        .replaceAll('{server}', serverName)
        .replaceAll('{memberCount}', '1')
      await env.DB.prepare(
        'INSERT INTO community_messages (id, community_id, channel_id, sender_uid, author, message_text, attachments_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(
        crypto.randomUUID(),
        communityId,
        farewell.channelId,
        NOVACORD_SYSTEM_UID,
        'NovaCord',
        messageText,
        '[]',
        new Date().toISOString(),
      ).run()
    }
    await logCommunityAction(env, communityId, user.uid, 'member-kicked', 'Membre expulsé.', targetUid)
    return response({ kicked: true })
  }
  if (action === 'ban-member') {
    await requireCommunityPermission(env, user, community, 'moderation.ban')
    const targetUid = typeof data.targetUid === 'string' ? data.targetUid : ''
    const reason = typeof data.reason === 'string' ? data.reason.trim().slice(0, 300) : ''
    if (!targetUid || targetUid === community.owner_uid) throw new HttpError(400, 'Ce membre ne peut pas être banni.')
    const now = new Date().toISOString()
    await env.DB.batch([
      env.DB.prepare(
        'INSERT OR REPLACE INTO community_bans (community_id, firebase_uid, reason, actor_uid, created_at) VALUES (?, ?, ?, ?, ?)',
      ).bind(communityId, targetUid, reason || 'Aucun motif fourni.', user.uid, now),
      env.DB.prepare('DELETE FROM community_members WHERE community_id = ? AND firebase_uid = ?').bind(communityId, targetUid),
    ])
    const targetMember = await env.DB.prepare(
      'SELECT username FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, targetUid).first<{ username: string }>().catch(() => null)
    const settings = await getServerSettings(env, community)
    const farewell = isRecord(settings.farewellSettings) ? settings.farewellSettings : {}
    const farewellModuleEnabled = await isNativeBotModuleEnabled(env, communityId, 'farewell')
    if (farewellModuleEnabled !== false && farewell.enabled === true && typeof farewell.channelId === 'string' && farewell.channelId) {
      const username = targetMember?.username || targetUid.slice(0, 24)
      const serverName = String(parseCommunityJson(community.community_json).name)
      const messageText = String(farewell.message ?? '{username} a quitté {server}.')
        .replaceAll('{username}', username)
        .replaceAll('{user}', `@${username}`)
        .replaceAll('{server}', serverName)
        .replaceAll('{memberCount}', '1')
      await env.DB.prepare(
        'INSERT INTO community_messages (id, community_id, channel_id, sender_uid, author, message_text, attachments_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(crypto.randomUUID(), communityId, farewell.channelId, NOVACORD_SYSTEM_UID, 'NovaCord', messageText, '[]', now).run()
    }
    await logCommunityAction(env, communityId, user.uid, 'member-banned', reason || 'Aucun motif fourni.', targetUid)
    return response({ banned: true })
  }
  if (action === 'list-bans') {
    await requireOneOfCommunityPermissions(env, user, community, ['moderation.bans.view', 'moderation.unban'])
    const bans = await env.DB.prepare(
      'SELECT firebase_uid AS uid, reason, actor_uid AS actorUid, created_at AS createdAt FROM community_bans WHERE community_id = ? ORDER BY created_at DESC LIMIT 500',
    ).bind(communityId).all<{ uid: string; reason: string; actorUid: string; createdAt: string }>()
    return response({ bans: bans.results })
  }
  if (action === 'unban-member') {
    await requireCommunityPermission(env, user, community, 'moderation.unban')
    const targetUid = typeof data.targetUid === 'string' ? data.targetUid : ''
    const result = await env.DB.prepare(
      'DELETE FROM community_bans WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, targetUid).run()
    if (!result.meta.changes) throw new HttpError(404, 'Ce membre n’est pas banni.')
    await logCommunityAction(env, communityId, user.uid, 'member-unbanned', 'Membre débanni.', targetUid)
    return response({ unbanned: true })
  }
  if (action === 'list-audit') {
    await requireCommunityPermission(env, user, community, 'logs.activity.view')
    const logs = await env.DB.prepare(
      'SELECT id, actor_uid AS actorUid, action, target_uid AS targetUid, details, created_at AS createdAt FROM community_audit_logs WHERE community_id = ? ORDER BY created_at DESC LIMIT 200',
    ).bind(communityId).all<{ id: string; actorUid: string; action: string; targetUid: string | null; details: string; createdAt: string }>()
    return response({ logs: logs.results })
  }
  if (action === 'boost-status' || action === 'toggle-boost') {
    await requireCommunityPermission(env, user, community, 'channels.view')
    if (action === 'toggle-boost') {
      if (data.boosted === true) {
        const quota = await getUserBoostQuota(env, user)
        if (quota === 0) throw new HttpError(403, 'Un abonnement Nitro actif est requis pour booster ce serveur.')
        await env.DB.prepare(
          'DELETE FROM community_boost_allocations WHERE firebase_uid = ? AND slot > ?',
        ).bind(user.uid, quota).run()
        const allocation = await env.DB.prepare(`
          WITH candidate(slot) AS (VALUES (1), (2), (3))
          INSERT INTO community_boost_allocations (firebase_uid, slot, community_id, created_at)
          SELECT ?, candidate.slot, ?, ?
          FROM candidate
          WHERE candidate.slot <= ?
            AND NOT EXISTS (
              SELECT 1
              FROM community_boost_allocations existing
              WHERE existing.firebase_uid = ? AND existing.slot = candidate.slot
            )
          ORDER BY candidate.slot
          LIMIT 1
        `).bind(user.uid, communityId, new Date().toISOString(), quota, user.uid).run()
        if (!allocation.meta.changes) {
          throw new HttpError(409, 'Tous tes boosts Nitro sont déjà attribués. Retire-en un avant de continuer.')
        }
        await logCommunityAction(env, communityId, user.uid, 'boost-updated', 'Boost ajouté.')
      } else if (data.boosted === false) {
        const removed = await env.DB.prepare(`
          DELETE FROM community_boost_allocations
          WHERE firebase_uid = ? AND community_id = ?
            AND slot = (
              SELECT slot
              FROM community_boost_allocations
              WHERE firebase_uid = ? AND community_id = ?
              ORDER BY slot DESC
              LIMIT 1
            )
        `).bind(user.uid, communityId, user.uid, communityId).run()
        if (removed.meta.changes) {
          await logCommunityAction(env, communityId, user.uid, 'boost-updated', 'Boost retiré.')
        }
      } else {
        throw new HttpError(400, 'Le nombre de boosts à attribuer est invalide.')
      }
    }
    return response(await getCommunityBoostStatus(env, user, communityId))
  }
  throw new HttpError(400, 'Action serveur inconnue.')
}

async function handleCommunityBackend(request: Request, env: Env): Promise<Response> {
  try {
    return await communityAction(request, env)
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    if (!(error instanceof HttpError)) console.error('Community backend request failed.', error)
    return response(
      { error: error instanceof HttpError ? error.message : 'Le service serveur est momentanément indisponible.' },
      status,
    )
  }
}

async function purgeExpiredData(env: Env): Promise<void> {
  const now = new Date().toISOString()
  await env.DB.prepare('DELETE FROM staff_private_accounts WHERE expires_at <= ?').bind(now).run()
  await env.DB.prepare('DELETE FROM user_presence WHERE expires_at <= ?').bind(now).run()

  const token = await getAdminAccessToken(env)
  const projectPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents`
  const olderThan = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  let hasMore = true
  while (hasMore) {
    const queryResponse = await fetch(`https://firestore.googleapis.com/v1/${projectPath}:runQuery`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'directCalls' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'createdAt' },
              op: 'LESS_THAN_OR_EQUAL',
              value: { timestampValue: olderThan },
            },
          },
          limit: 500,
        },
      }),
    })
    const queryResult: unknown = await queryResponse.json().catch(() => null)
    if (!queryResponse.ok || !Array.isArray(queryResult)) {
      throw new Error(`Firestore direct-call cleanup failed (${queryResponse.status}).`)
    }
    const documentNames = queryResult.flatMap((entry) => (
      isRecord(entry)
      && isRecord(entry.document)
      && typeof entry.document.name === 'string'
        ? [entry.document.name]
        : []
    ))
    if (documentNames.length === 0) break
    const deleteResponse = await fetch(`https://firestore.googleapis.com/v1/${projectPath}:commit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ writes: documentNames.map((name) => ({ delete: name })) }),
    })
    if (!deleteResponse.ok) {
      throw new Error(`Firestore direct-call deletion failed (${deleteResponse.status}).`)
    }
    hasMore = documentNames.length === 500
  }
}

async function handleDesktopActivityBackend(
  request: Request,
  env: Env,
): Promise<Response> {
  const user = await authenticate(request, env)
  const data = await readJson(request)
  const action = typeof data.action === 'string' ? data.action : ''

  if (action === 'set-enabled') {
    const enabled = data.enabled === true
    const accessToken = await getAdminAccessToken(env)
    const documentPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/users/${encodeURIComponent(user.uid)}`
    const updateUrl = new URL(`https://firestore.googleapis.com/v1/${documentPath}`)
    updateUrl.searchParams.append('updateMask.fieldPaths', 'desktopActivityEnabled')
    const update = await fetch(updateUrl, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: { desktopActivityEnabled: { booleanValue: enabled } },
      }),
    })
    if (!update.ok) throw new HttpError(502, 'Impossible d’enregistrer le partage d’activité.')
    return response({ enabled })
  }

  if (action !== 'report') {
    throw new HttpError(400, 'Action d’activité desktop invalide.')
  }

  const kind = data.kind === 'game' ? 'game' : data.kind === 'app' ? 'app' : ''
  const name = typeof data.name === 'string' ? data.name.trim().slice(0, 64) : ''
  const processName = typeof data.processName === 'string' ? data.processName.trim().slice(0, 128) : ''
  const usageSecondsDelta = typeof data.usageSecondsDelta === 'number'
    && Number.isFinite(data.usageSecondsDelta)
    && data.usageSecondsDelta >= 1
    && data.usageSecondsDelta <= 3600
    ? Math.floor(data.usageSecondsDelta)
    : 0
  if (!kind || !name || !processName || !usageSecondsDelta) {
    throw new HttpError(400, 'Le rapport d’activité desktop est invalide.')
  }

  const accessToken = await getAdminAccessToken(env)
  const existing = await getFirestoreDocument(env, accessToken, `users/${user.uid}`)
  const existingFields = existing?.fields ? firestoreFields(existing.fields) : {}
  if (existingFields.desktopActivityEnabled !== true) {
    return response({ accepted: false, reason: 'disabled' })
  }

  const today = new Date().toISOString().slice(0, 10)
  const newDay = existingFields.desktopActivityDate !== today
  const desktopUsageSeconds = newDay
    ? usageSecondsDelta
    : Math.min(86400, (typeof existingFields.desktopUsageSeconds === 'number' ? existingFields.desktopUsageSeconds : 0) + usageSecondsDelta)

  const documentPath = `projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/users/${encodeURIComponent(user.uid)}`
  const updateUrl = new URL(`https://firestore.googleapis.com/v1/${documentPath}`)
  for (const field of [
    'desktopActivityKind',
    'desktopActivityName',
    'desktopProcessName',
    'desktopUsageSeconds',
    'desktopActivityDate',
    'desktopActivityUpdatedAt',
  ]) updateUrl.searchParams.append('updateMask.fieldPaths', field)

  const update = await fetch(updateUrl, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        desktopActivityKind: { stringValue: kind },
        desktopActivityName: { stringValue: name },
        desktopProcessName: { stringValue: processName },
        desktopUsageSeconds: { integerValue: String(desktopUsageSeconds) },
        desktopActivityDate: { stringValue: today },
        desktopActivityUpdatedAt: { timestampValue: new Date().toISOString() },
      },
    }),
  })
  if (!update.ok) throw new HttpError(502, 'Impossible de publier l’activité desktop.')
  return response({ accepted: true })
}

export async function handleFirebaseBackend(
  request: Request,
  env: Env,
): Promise<Response | null> {
  const pathname = new URL(request.url).pathname
  if (
    pathname === '/api/bot-runtime/poll'
    || pathname === '/api/bot-runtime/reply'
    || pathname === '/api/bot-runtime/ack'
  ) {
    try {
      return await handleNovaCordBotRuntime(request, env, pathname)
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500
      if (!(error instanceof HttpError)) console.error('NovaCord bot runtime request failed.', error)
      return response(
        { error: error instanceof HttpError ? error.message : 'Le runtime NovaCord est momentanément indisponible.' },
        status,
      )
    }
  }
  if (pathname === '/download/NovaCord-Desktop-Setup.exe') {
    if (request.method !== 'GET') return response({ error: 'Méthode non autorisée.' }, 405)
    const user = await authenticate(request, env)
    if (user.uid !== rootOwnerUid) {
      throw new HttpError(403, 'Le téléchargement est réservé à l’Owner NovaCord.')
    }
    const object = await env.ATTACHMENTS.get('desktop/NovaCord-Desktop-Setup.exe')
    if (!object) throw new HttpError(404, 'Installeur indisponible.')
    const downloadHeaders = new Headers({
      'Content-Type': 'application/vnd.microsoft.portable-executable',
      'Content-Disposition': 'attachment; filename="NovaCord-Desktop-Setup.exe"',
      'Content-Length': String(object.size),
      'Cache-Control': 'private, no-store',
    })
    return new Response(object.body, { status: 200, headers: downloadHeaders })
  }
  if (pathname === '/api/backend/desktop-config') {
    if (request.method !== 'GET') return response({ error: 'Méthode non autorisée.' }, 405)
    if (!env.FIREBASE_API_KEY) {
      return response({ error: 'La configuration desktop n’est pas disponible.' }, 503)
    }
    return response({
      apiKey: env.FIREBASE_API_KEY,
      authDomain: `${env.FIREBASE_PROJECT_ID}.firebaseapp.com`,
      projectId: env.FIREBASE_PROJECT_ID,
    })
  }
  if (/^\/api\/oauth\/(spotify|github|youtube|twitch)\/callback$/.test(pathname)) {
    return handleExternalOAuthCallback(request, env)
  }
  if (
    pathname === '/api/backend/friends-dashboard/get'
    || pathname === '/api/backend/friends-dashboard/save'
  ) {
    return handleFriendsDashboardBackend(request, env)
  }
  if (
    pathname === '/api/backend/interface-background/upload'
    || pathname === '/api/backend/interface-background/get'
    || pathname === '/api/backend/interface-background/preferences'
    || pathname === '/api/backend/interface-background/delete'
  ) {
    return handleInterfaceBackgroundBackend(request, env)
  }
  if (pathname === '/api/backend/partnership-asset') return handlePublicPartnershipAsset(request, env)
  if (pathname === '/api/backend/attachment') return handleAttachmentBackend(request, env)
  if (pathname === '/api/backend/native-bot-package') return handleNativeBotPackageBackend(request, env)
  if (pathname === '/api/backend/profile-avatar') return handleProfileAvatarBackend(request, env)
  if (pathname === '/api/backend/profile-banner') return handleProfileBannerBackend(request, env)
  const routes: Record<string, (request: Request, env: Env) => Promise<Response>> = {
    '/api/backend/account-status': getAccountStatus,
    '/api/backend/moderate-account': moderateAccount,
    '/api/backend/staff-account-details': getStaffAccountDetails,
    '/api/backend/record-login-ip': recordLoginIp,
    '/api/backend/voice-token': createVoiceToken,
    '/api/backend/direct-call-voice-token': createDirectCallVoiceToken,
    '/api/backend/community': handleCommunityBackend,
    '/api/backend/partnerships': handlePartnershipBackend,
    '/api/backend/partnership-assets': uploadPartnershipAsset,
    '/api/backend/assign-badge': assignBadgeToProfile,
    '/api/backend/remove-badge': removeBadgeFromProfile,
    '/api/backend/desktop-activity': handleDesktopActivityBackend,
  }
  const route = routes[pathname]
  if (!route) return null
  if (request.method !== 'POST') return response({ error: 'Méthode non autorisée.' }, 405)
  try {
    return await route(request, env)
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    if (!(error instanceof HttpError)) console.error('Firebase backend request failed.', error)
    return response(
      { error: error instanceof HttpError ? error.message : 'Le service NovaCord est momentanément indisponible.' },
      status,
    )
  }
}

async function handleNovaCordBotRuntime(
  request: Request,
  env: Env,
  pathname: string,
): Promise<Response> {
  if (request.method !== 'POST') throw new HttpError(405, 'Méthode non autorisée.')
  const authorization = request.headers.get('Authorization') ?? ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!token.startsWith('nc_') || token.length < 40 || token.length > 100) {
    throw new HttpError(401, 'Accès API NovaCord invalide.')
  }
  const tokenHash = await hashNativeBotRuntimeToken(token)
  const bot = await env.DB.prepare(
    `SELECT id, owner_uid, community_id, name, enabled
     FROM user_owned_bots
     WHERE runtime_token_hash=? AND platform='novacord'`,
  ).bind(tokenHash).first<{
    id: string
    owner_uid: string
    community_id: string | null
    name: string
    enabled: number
  }>()
  if (!bot) throw new HttpError(401, 'Accès API NovaCord invalide.')
  if (bot.enabled !== 1) throw new HttpError(403, 'Ce bot NovaCord est désactivé.')
  if (!bot.community_id) throw new HttpError(409, 'Ce bot n’est associé à aucune communauté NovaCord.')

  if (pathname === '/api/bot-runtime/poll') {
    const now = new Date()
    const nowIso = now.toISOString()
    const cutoff = new Date(now.getTime() - 5 * 60 * 1000).toISOString()
    const lease = new Date(now.getTime() + 30 * 1000).toISOString()
    await env.DB.prepare(
      'DELETE FROM user_owned_bot_events WHERE bot_id=? AND created_at<?',
    ).bind(bot.id, cutoff).run()
    const rows = await env.DB.prepare(
      `SELECT id, event_json
       FROM user_owned_bot_events
       WHERE bot_id=? AND owner_uid=? AND processed_at IS NULL
         AND created_at>=? AND (claimed_until IS NULL OR claimed_until<?)
       ORDER BY created_at ASC LIMIT 20`,
    ).bind(bot.id, bot.owner_uid, cutoff, nowIso).all<{ id: string; event_json: string }>()
    const events: Record<string, unknown>[] = []
    for (const row of rows.results) {
      const claim = await env.DB.prepare(
        `UPDATE user_owned_bot_events SET claimed_until=?
         WHERE id=? AND bot_id=? AND processed_at IS NULL
           AND (claimed_until IS NULL OR claimed_until<?)`,
      ).bind(lease, row.id, bot.id, nowIso).run()
      if ((claim.meta?.changes ?? 0) < 1) continue
      try {
        const event: unknown = JSON.parse(row.event_json)
        if (isRecord(event)) events.push(event)
      } catch {
        await env.DB.prepare(
          'UPDATE user_owned_bot_events SET processed_at=? WHERE id=? AND bot_id=?',
        ).bind(nowIso, row.id, bot.id).run()
      }
    }
    return response({ events })
  }

  const data = await readJson(request)
  const eventId = typeof data.eventId === 'string' ? data.eventId.trim() : ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(eventId)) throw new HttpError(400, 'Identifiant d’événement invalide.')
  const event = await env.DB.prepare(
    `SELECT id, community_id, channel_id, processed_at
     FROM user_owned_bot_events
     WHERE id=? AND bot_id=? AND owner_uid=?`,
  ).bind(eventId, bot.id, bot.owner_uid).first<{
    id: string
    community_id: string
    channel_id: string
    processed_at: string | null
  }>()
  if (!event) throw new HttpError(404, 'Événement NovaCord introuvable.')
  if (event.processed_at) return response({ accepted: true, duplicate: true })

  if (pathname === '/api/bot-runtime/reply') {
    const content = typeof data.content === 'string' ? data.content.trim().slice(0, 2000) : ''
    if (!content) throw new HttpError(400, 'La réponse du bot ne peut pas être vide.')
    const community = await getCommunity(env, event.community_id)
    communityTextChannel(community, event.channel_id)
    const now = new Date().toISOString()
    await env.DB.prepare(
      `INSERT INTO community_messages
        (id, community_id, channel_id, sender_uid, author, message_text, attachments_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, '[]', ?)`,
    ).bind(
      crypto.randomUUID(),
      event.community_id,
      event.channel_id,
      `novacord-bot-${bot.id}`,
      bot.name,
      content,
      now,
    ).run()
  }
  await env.DB.prepare(
    'UPDATE user_owned_bot_events SET processed_at=? WHERE id=? AND bot_id=? AND owner_uid=? AND processed_at IS NULL',
  ).bind(new Date().toISOString(), eventId, bot.id, bot.owner_uid).run()
  return response({ accepted: true })
}

export async function handleScheduledFirebaseBackend(env: Env): Promise<void> {
  await purgeExpiredData(env)
  await processNativeBotHostingTasks(env)
}

export async function handleScheduledNativeBotHostingTasks(env: Env): Promise<void> {
  await processNativeBotHostingTasks(env)
}

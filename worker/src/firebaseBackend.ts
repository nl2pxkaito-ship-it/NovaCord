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
import { hasFreeNitroEntitlement, rootOwnerUid } from './ownerNitro'

interface Env {
  DB: D1Database
  ATTACHMENTS: R2Bucket
  FIREBASE_PROJECT_ID: string
  APP_ORIGIN: string
  GOOGLE_SERVICE_ACCOUNT_JSON: string
  LIVEKIT_URL: string
  LIVEKIT_API_KEY: string
  LIVEKIT_API_SECRET: string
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
  fields?: Record<string, unknown>
}

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

const firebaseJwks = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
)
const adminScope = 'https://www.googleapis.com/auth/cloud-platform'
const officialCommunityId = 'novacord-official'
const badgeIds = new Set([
  'tenure', 'booster', 'nitro', 'exclusive', 'mutual', 'bot', 'partner',
  'event', 'reactive', 'eco', 'verified', 'moderator', 'manager-staff',
  'admin', 'support', 'owner',
])
const liveKitRoomPattern = /^[A-Za-z0-9_-]{16,64}$/
const maxPrivateDataAgeMs = 30 * 24 * 60 * 60 * 1000
let cachedAdminToken: { token: string; expiresAt: number } | null = null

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

function requireStaff(user: AuthenticatedUser): void {
  if (user.uid !== rootOwnerUid && !user.staff) {
    throw new HttpError(403, 'Une autorisation staff est nécessaire.')
  }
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

async function getAccountStatus(request: Request, env: Env): Promise<Response> {
  const user = await authenticate(request, env)
  const data = await readJson(request)
  const targetUid = typeof data.targetUid === 'string' ? data.targetUid.trim() : user.uid
  if (!targetUid || targetUid.length > 128) throw new HttpError(400, 'Identifiant Firebase invalide.')
  if (targetUid !== user.uid) requireStaff(user)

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
  requireStaff(user)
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

async function moderateAccount(request: Request, env: Env): Promise<Response> {
  const staff = await authenticate(request, env)
  requireStaff(staff)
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
  if (permanentlySuspended) await disableFirebaseUser(env, targetUid)
  return response({
    level: accountLevel(status?.active_warnings ?? 0, permanentlySuspended),
    permanentlySuspended,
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
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user.uid)))
  const metadata = `u_${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
  return response(await createLiveKitToken(env, crypto.randomUUID(), displayName, roomName, false, metadata))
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
    || createdAt < Date.now() - 15 * 60 * 1000
  ) {
    throw new HttpError(403, 'Cet appel n’est pas actif ou ne t’est pas destiné.')
  }

  const [firstUid, secondUid] = memberUids
  const relationshipDocs = await Promise.all([
    getFirestoreDocument(env, firestoreAccessToken, `users/${firstUid}/friends/${secondUid}`),
    getFirestoreDocument(env, firestoreAccessToken, `users/${secondUid}/friends/${firstUid}`),
    getFirestoreDocument(env, firestoreAccessToken, `users/${firstUid}/blocked/${secondUid}`),
    getFirestoreDocument(env, firestoreAccessToken, `users/${secondUid}/blocked/${firstUid}`),
  ])
  if (!relationshipDocs[0] || !relationshipDocs[1] || relationshipDocs[2] || relationshipDocs[3]) {
    throw new HttpError(403, 'Les appels sont réservés aux amis qui ne se sont pas bloqués.')
  }

  const displayName = user.uid === call.callerUid && typeof call.callerName === 'string'
    ? call.callerName.slice(0, 48)
    : 'Membre NovaCord'
  return response(await createLiveKitToken(env, crypto.randomUUID(), displayName, call.roomName, true))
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
      || (channel.type !== 'text' && channel.type !== 'voice')) return false
    channelIds.add(channel.id)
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
      && emoji.value.length <= 8)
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
        return new URL(sticker.url).protocol === 'https:'
      } catch {
        return false
      }
    })
  )) return false
  const allowedSoundIds = new Set<string>(COMMUNITY_SOUND_CATALOG.map((sound) => sound.id))
  if (value.soundboard !== undefined && (
    !Array.isArray(value.soundboard)
    || value.soundboard.length > limits.soundboardSlots
    || !value.soundboard.every((sound) => typeof sound === 'string' && allowedSoundIds.has(sound))
  )) return false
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
  if (!isRecord(channel) || channel.type !== 'text') {
    throw new HttpError(404, 'Ce salon textuel n’existe pas dans ce serveur.')
  }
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
  const code = typeof data.inviteCode === 'string' ? data.inviteCode.trim().toUpperCase() : ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(communityId) || !targetUid || targetUid.length > 128 || targetUid === user.uid) {
    throw new HttpError(400, 'Les informations d’invitation sont invalides.')
  }
  if (!/^[A-F0-9]{16}$/.test(code)) throw new HttpError(400, 'Le code d’invitation est invalide.')
  const [community, membership, invite] = await Promise.all([
    getCommunity(env, communityId),
    env.DB.prepare(
      'SELECT firebase_uid FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, user.uid).first(),
    env.DB.prepare(
      'SELECT code, community_id, created_by_uid, expires_at, max_uses, uses, revoked FROM community_invites WHERE code = ? AND community_id = ?',
    ).bind(code, communityId).first<{
      code: string
      community_id: string
      created_by_uid: string
      expires_at: string
      max_uses: number
      uses: number
      revoked: number
    }>(),
  ])
  if (!membership) throw new HttpError(403, 'Tu dois être membre du serveur pour envoyer une invitation.')
  if (
    !invite
    || invite.created_by_uid !== user.uid
    || invite.revoked
    || invite.uses >= invite.max_uses
    || !Number.isFinite(Date.parse(invite.expires_at))
    || Date.parse(invite.expires_at) <= Date.now()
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
  const inviteUrl = `${env.APP_ORIGIN.replace(/\/+$/, '')}/?invite=${encodeURIComponent(code)}`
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
    'roles',
    'description',
    'tag',
    'icon',
    'serverBanner',
    'activeBoostLevel',
    'emojis',
    'stickers',
    'soundboard',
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
  const channelsChanged = changedFields.has('channels')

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
  if (channelsChanged) {
    await requireCommunityPermission(env, user, existing, 'channels.manage')
  }
  if (['name', 'access', 'activeBoostLevel'].some((key) => changedFields.has(key))) {
    await requireCommunityPermission(env, user, existing, 'settings.manage')
  }
  if (['color', 'description', 'tag', 'icon', 'serverBanner', 'emojis', 'stickers', 'soundboard']
    .some((key) => changedFields.has(key))) {
    await requireCommunityPermission(env, user, existing, 'customization.manage')
  }

  const boostCount = await env.DB.prepare(
    'SELECT COUNT(*) AS count FROM community_boost_allocations WHERE community_id = ?',
  ).bind(community.id).first<{ count: number }>()
  const earnedLevel = getCommunityBoostLevel(boostCount?.count ?? 0)
  const requestedLevel = typeof community.activeBoostLevel === 'number' ? community.activeBoostLevel : 0
  const existingLevel = typeof existingData.activeBoostLevel === 'number' ? existingData.activeBoostLevel : 0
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
  if (invite.community_id === officialCommunityId && !userBadges.has('owner')) {
    throw new HttpError(403, 'Seuls les comptes portant le badge Owner peuvent rejoindre le serveur officiel.')
  }
  const existingMembership = await env.DB.prepare(
    'SELECT firebase_uid, role_ids_json FROM community_members WHERE community_id = ? AND firebase_uid = ?',
  ).bind(invite.community_id, user.uid).first<{ firebase_uid: string; role_ids_json: string }>()
  if (existingMembership) {
    if (invite.community_id === officialCommunityId && userBadges.has('owner')) {
      const currentRoleIds = parseRoleIds(existingMembership.role_ids_json)
      if (!currentRoleIds.includes('official-owner')) {
        await env.DB.prepare(
          'UPDATE community_members SET role_ids_json = ? WHERE community_id = ? AND firebase_uid = ?',
        ).bind(JSON.stringify([...currentRoleIds, 'official-owner']), invite.community_id, user.uid).run()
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
    ? ['official-owner']
    : defaultRole && typeof defaultRole.id === 'string' ? [defaultRole.id] : []
  const now = new Date().toISOString()
  const inviteUse = await env.DB.prepare(
    'UPDATE community_invites SET uses = uses + 1 WHERE code = ? AND community_id = ? AND revoked = 0 AND uses < max_uses AND expires_at > ?',
  ).bind(code, invite.community_id, now).run()
  if (!inviteUse.meta.changes) throw new HttpError(404, 'Cette invitation est invalide, expirée ou complète.')
  await env.DB.prepare(
    'INSERT INTO community_members (community_id, firebase_uid, display_name, username, role_ids_json, joined_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).bind(invite.community_id, user.uid, profile.displayName, profile.username, JSON.stringify(roleIds), now).run()
  await logCommunityAction(env, invite.community_id, user.uid, 'member-joined', `${profile.displayName} a rejoint le serveur.`, user.uid)
  return response({ community: publicCommunity(community, communityRow.owner_uid) })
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
    await requireCurrentFriendship(env, user.uid, peerUid)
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
    const peerUid = user.uid === attachment.sender_uid
      ? attachment.recipient_uid
      : user.uid === attachment.recipient_uid
        ? attachment.sender_uid
        : null
    if (!peerUid) throw new HttpError(403, 'Tu n’as pas accès à cette pièce jointe.')
    await requireCurrentFriendship(env, user.uid, peerUid)
  } else {
    if (!attachment.community_id || !attachment.channel_id) {
      throw new HttpError(500, 'La destination de cette pièce jointe est invalide.')
    }
    const community = await getCommunity(env, attachment.community_id)
    await requireCommunityPermission(env, user, community, 'channels.view')
    communityTextChannel(community, attachment.channel_id)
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

async function handleAttachmentBackend(request: Request, env: Env): Promise<Response> {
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
  }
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
  if (action === 'list') return listCommunities(env, user)
  if (action === 'search-all') return searchAllCommunities(env, user, data)
  if (action === 'official-invite') return officialCommunityInvite(env, user)
  if (action === 'send-invite-message') return sendInvitationSystemMessage(env, user, data)
  if (action === 'create') return createCommunity(env, user, data)
  if (action === 'join') return joinCommunity(env, user, data)
  if (action === 'preview-invite') return previewCommunityInvite(env, user, data)
  if (action === 'update') return updateCommunity(env, user, data)
  if (action === 'delete') return deleteCommunity(env, user, data)

  const communityId = typeof data.communityId === 'string' ? data.communityId : ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(communityId)) throw new HttpError(400, 'Identifiant de serveur invalide.')
  const community = await getCommunity(env, communityId)

  if (action === 'my-permissions') {
    return response(await getCommunityPermissionContext(env, user, community))
  }
  if (action === 'list-messages') return listCommunityMessages(env, user, community, data)
  if (action === 'send-message') return sendCommunityMessage(env, user, community, data)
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
      ? rawRoleIds.filter((roleId): roleId is string => typeof roleId === 'string')
      : null
    if (!targetUid
      || !canManageCommunityMemberRoleTarget(user.uid, community.owner_uid, targetUid)
      || !Array.isArray(rawRoleIds)
      || !roleIds
      || roleIds.length !== rawRoleIds.length) {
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
    const result = await env.DB.prepare(
      'DELETE FROM community_members WHERE community_id = ? AND firebase_uid = ?',
    ).bind(communityId, targetUid).run()
    if (!result.meta.changes) throw new HttpError(404, 'Ce membre est introuvable.')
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

export async function handleFirebaseBackend(
  request: Request,
  env: Env,
): Promise<Response | null> {
  const pathname = new URL(request.url).pathname
  if (pathname === '/api/backend/attachment') return handleAttachmentBackend(request, env)
  const routes: Record<string, (request: Request, env: Env) => Promise<Response>> = {
    '/api/backend/account-status': getAccountStatus,
    '/api/backend/moderate-account': moderateAccount,
    '/api/backend/staff-account-details': getStaffAccountDetails,
    '/api/backend/record-login-ip': recordLoginIp,
    '/api/backend/voice-token': createVoiceToken,
    '/api/backend/direct-call-voice-token': createDirectCallVoiceToken,
    '/api/backend/community': handleCommunityBackend,
    '/api/backend/assign-badge': assignBadgeToProfile,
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

export async function handleScheduledFirebaseBackend(env: Env): Promise<void> {
  await purgeExpiredData(env)
}

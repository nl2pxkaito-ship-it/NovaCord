import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from 'jose'
import { rootOwnerUid } from './ownerNitro'

interface Env {
  DB: D1Database
  FIREBASE_PROJECT_ID: string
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
}

interface AccountStatusRow {
  active_warnings: number
  permanently_suspended: number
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
  await authenticate(request, env)
  const data = await readJson(request)
  const roomName = typeof data.roomName === 'string' ? data.roomName.trim() : ''
  const displayName = typeof data.displayName === 'string' ? data.displayName.trim().slice(0, 48) : ''
  if (!liveKitRoomPattern.test(roomName)) throw new HttpError(400, 'Le code du salon vocal est invalide.')
  return response(await createLiveKitToken(env, crypto.randomUUID(), displayName, roomName, false))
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
  const routes: Record<string, (request: Request, env: Env) => Promise<Response>> = {
    '/api/backend/account-status': getAccountStatus,
    '/api/backend/moderate-account': moderateAccount,
    '/api/backend/staff-account-details': getStaffAccountDetails,
    '/api/backend/record-login-ip': recordLoginIp,
    '/api/backend/voice-token': createVoiceToken,
    '/api/backend/direct-call-voice-token': createDirectCallVoiceToken,
  }
  const route = routes[new URL(request.url).pathname]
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

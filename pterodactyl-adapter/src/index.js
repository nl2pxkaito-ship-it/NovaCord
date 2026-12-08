import http from 'node:http'
import crypto from 'node:crypto'
import AdmZip from 'adm-zip'
import WebSocket from 'ws'
import { planFileSync } from './syncPlan.js'
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'

const port = Number(process.env.PORT || 3000)
const pterodactylUrl = (process.env.PTERODACTYL_URL || '').replace(/\/+$/, '')
const appKey = process.env.PTERODACTYL_APPLICATION_API_KEY || ''
const clientKey = process.env.PTERODACTYL_CLIENT_API_KEY || ''
const providerSecret = process.env.HOSTING_PROVIDER_SECRET || ''
const r2Configured = Boolean(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID
  && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET)

const r2 = r2Configured ? new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
  forcePathStyle: true,
}) : null

function jsonResponse(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  })
  response.end(JSON.stringify(body))
}

function timingSafeSecret(value) {
  if (!providerSecret || !value?.startsWith('Bearer ')) return false
  const supplied = Buffer.from(value.slice(7))
  const expected = Buffer.from(providerSecret)
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected)
}

function redactSecrets(message, variables) {
  return (variables || []).reduce((safeMessage, variable) => {
    if (typeof variable?.value !== 'string' || !variable.value) return safeMessage
    return safeMessage.split(variable.value).join('[REDACTED]')
  }, String(message))
}

async function pteroRequest(scope, method, path, body) {
  if (!pterodactylUrl) throw new Error('PTERODACTYL_URL is not configured.')
  const key = scope === 'application' ? appKey : clientKey
  if (!key) throw new Error(scope === 'application'
    ? 'PTERODACTYL_APPLICATION_API_KEY is not configured.'
    : 'PTERODACTYL_CLIENT_API_KEY is not configured.')
  const result = await fetch(`${pterodactylUrl}${path}`, {
    method,
    headers: {
      Accept: 'Application/vnd.pterodactyl.v1+json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  })
  const text = await result.text()
  let parsed
  try { parsed = text ? JSON.parse(text) : {} } catch { parsed = { raw: text } }
  if (!result.ok) {
    const message = parsed?.errors?.[0]?.detail || parsed?.error || `Pterodactyl returned HTTP ${result.status}`
    throw new Error(String(message))
  }
  return parsed
}

async function pteroRaw(scope, method, path, body, contentType = 'application/octet-stream') {
  const key = scope === 'application' ? appKey : clientKey
  if (!key) throw new Error(scope === 'application'
    ? 'PTERODACTYL_APPLICATION_API_KEY is not configured.'
    : 'PTERODACTYL_CLIENT_API_KEY is not configured.')
  const result = await fetch(`${pterodactylUrl}${path}`, {
    method,
    headers: {
      Accept: 'Application/vnd.pterodactyl.v1+json',
      Authorization: `Bearer ${key}`,
      ...(body === undefined ? {} : { 'Content-Type': contentType }),
    },
    body,
    signal: AbortSignal.timeout(20_000),
  })
  if (!result.ok) {
    const text = await result.text()
    throw new Error(text.slice(0, 1000) || `Pterodactyl returned HTTP ${result.status}`)
  }
  return result
}

function parseEggEnvironment(value, variableName) {
  let environment
  try { environment = JSON.parse(value || '{}') } catch {
    throw new Error(`${variableName} is invalid JSON.`)
  }
  if (!environment || typeof environment !== 'object' || Array.isArray(environment)) {
    throw new Error(`${variableName} must be a JSON object.`)
  }
  return environment
}

async function findServer(externalId) {
  const query = `/api/application/servers?filter[external_id]=${encodeURIComponent(externalId)}`
  const result = await pteroRequest('application', 'GET', query)
  const server = result.data?.[0]?.attributes
  return server ? { internalId: server.id, identifier: server.identifier, name: server.name } : null
}

async function createServer({ botId, communityId, variables, cpuLimitPct, memoryLimitMb, diskLimitMb, language, projectType }) {
  const isPythonUserBot = projectType === 'user-bot' && language === 'python'
  const userId = Number(process.env.PTERODACTYL_USER_ID)
  const nestId = Number(isPythonUserBot ? process.env.PTERODACTYL_PYTHON_NEST_ID : process.env.PTERODACTYL_NEST_ID)
  const eggId = Number(isPythonUserBot ? process.env.PTERODACTYL_PYTHON_EGG_ID : process.env.PTERODACTYL_EGG_ID)
  const locationId = Number(process.env.PTERODACTYL_LOCATION_ID)
  const nodeId = Number(process.env.PTERODACTYL_NODE_ID)
  const allocationId = Number(process.env.PTERODACTYL_ALLOCATION_ID)
  if (!Number.isInteger(userId) || !Number.isInteger(nestId) || !Number.isInteger(eggId)) {
    throw new Error('Pterodactyl user, nest and egg IDs must be configured.')
  }
  const eggVariables = isPythonUserBot
    ? process.env.PTERODACTYL_PYTHON_EGG_VARIABLES_JSON
    : process.env.PTERODACTYL_EGG_VARIABLES_JSON
  const eggEnvironment = parseEggEnvironment(
    eggVariables,
    isPythonUserBot ? 'PTERODACTYL_PYTHON_EGG_VARIABLES_JSON' : 'PTERODACTYL_EGG_VARIABLES_JSON',
  )
  for (const variable of variables || []) {
    if (typeof variable?.key === 'string') eggEnvironment[variable.key] = variable.value
  }
  const body = {
    name: `NovaCord ${botId.slice(0, 8)}`,
    description: `NovaCord bot ${botId} in community ${communityId}`,
    external_id: botId,
    user: userId,
    nest: nestId,
    egg: eggId,
    docker_image: isPythonUserBot
      ? process.env.PTERODACTYL_PYTHON_DOCKER_IMAGE || 'ghcr.io/parkervcp/yolks:python_3.12'
      : process.env.PTERODACTYL_DOCKER_IMAGE || 'ghcr.io/parkervcp/yolks:nodejs_22',
    startup: isPythonUserBot
      ? process.env.PTERODACTYL_PYTHON_STARTUP || 'python3 novacord.py'
      : process.env.PTERODACTYL_STARTUP || 'npm start',
    skip_scripts: false,
    oom_disabled: false,
    environment: eggEnvironment,
    limits: {
      memory: memoryLimitMb || 128,
      swap: 0,
      disk: diskLimitMb || 256,
      io: 500,
      cpu: cpuLimitPct || 25,
      threads: null,
      databases: 1,
      backups: 1,
      allocations: 1,
    },
    feature_limits: { databases: 1, allocations: 1, backups: 1 },
  }
  if (Number.isInteger(allocationId) && allocationId > 0) {
    body.allocation = { default: allocationId, additional: [] }
  } else if (Number.isInteger(locationId) && locationId > 0) {
    body.deploy = { locations: [locationId], dedicated_ip: false, port_range: [] }
  } else if (Number.isInteger(nodeId) && nodeId > 0) {
    body.allocation = { default: 0 }
  } else {
    throw new Error('Pterodactyl location or allocation ID must be configured.')
  }
  const result = await pteroRequest('application', 'POST', '/api/application/servers', body)
  return { internalId: result.attributes.id, identifier: result.attributes.identifier, name: result.attributes.name }
}

async function updateServerStartup(server, { variables, language, projectType }) {
  const isPythonUserBot = projectType === 'user-bot' && language === 'python'
  const eggId = Number(isPythonUserBot ? process.env.PTERODACTYL_PYTHON_EGG_ID : process.env.PTERODACTYL_EGG_ID)
  if (!Number.isInteger(eggId)) throw new Error('Pterodactyl egg ID must be configured.')
  const image = isPythonUserBot
    ? process.env.PTERODACTYL_PYTHON_DOCKER_IMAGE || 'ghcr.io/parkervcp/yolks:python_3.12'
    : process.env.PTERODACTYL_DOCKER_IMAGE || 'ghcr.io/parkervcp/yolks:nodejs_22'
  const startup = isPythonUserBot
    ? process.env.PTERODACTYL_PYTHON_STARTUP || 'python3 novacord.py'
    : process.env.PTERODACTYL_STARTUP || 'npm start'
  const environmentJson = isPythonUserBot
    ? process.env.PTERODACTYL_PYTHON_EGG_VARIABLES_JSON
    : process.env.PTERODACTYL_EGG_VARIABLES_JSON
  const environment = parseEggEnvironment(
    environmentJson,
    isPythonUserBot ? 'PTERODACTYL_PYTHON_EGG_VARIABLES_JSON' : 'PTERODACTYL_EGG_VARIABLES_JSON',
  )
  for (const variable of variables || []) {
    if (typeof variable?.key === 'string') environment[variable.key] = variable.value
  }
  await pteroRequest('application', 'PATCH', `/api/application/servers/${server.internalId}/startup`, {
    startup,
    environment,
    egg: eggId,
    image,
    skip_scripts: false,
  })
}

async function ensureServer(input) {
  const found = await findServer(input.botId)
  if (found) {
    await updateServerStartup(found, input)
    return found
  }
  return createServer(input)
}

async function power(identifier, signal) {
  await pteroRequest('client', 'POST', `/api/client/servers/${identifier}/power`, { signal })
}

async function resources(identifier) {
  const result = await pteroRequest('client', 'GET', `/api/client/servers/${identifier}/resources`)
  const attributes = result.attributes
  const resources = attributes.resources || {}
  const currentState = attributes.current_state || 'offline'
  const isSuspended = attributes.is_suspended === true
  const status = isSuspended ? 'paused'
    : currentState === 'running' ? 'running'
      : currentState === 'starting' ? 'starting'
        : currentState === 'stopping' ? 'stopping'
          : 'stopped'
  return {
    status,
    cpuUsagePct: Number(resources.cpu_absolute || 0),
    memoryUsageMb: Number(resources.memory_bytes || 0) / 1024 / 1024,
    diskUsageMb: Number(resources.disk_bytes || 0) / 1024 / 1024,
    uptimeSeconds: Math.floor(Number(resources.uptime || 0) / 1000),
  }
}

async function r2Put(key, body, contentType = 'application/octet-stream') {
  if (!r2Configured) throw new Error('R2 is not configured.')
  await r2.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: key,
    Body: body,
    ContentType: contentType,
  }))
}

async function r2Get(key) {
  if (!r2Configured) throw new Error('R2 is not configured.')
  const result = await r2.send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }))
  return Buffer.from(await result.Body.transformToByteArray())
}

async function r2Delete(key) {
  if (!r2Configured) throw new Error('R2 is not configured.')
  await r2.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }))
}

async function r2List(prefix) {
  if (!r2Configured) throw new Error('R2 is not configured.')
  const keys = []
  let token
  do {
    const result = await r2.send(new ListObjectsV2Command({
      Bucket: process.env.R2_BUCKET,
      Prefix: prefix,
      ContinuationToken: token,
    }))
    for (const item of result.Contents || []) keys.push(item.Key)
    token = result.IsTruncated ? result.NextContinuationToken : undefined
  } while (token)
  return keys
}

function md5(body) {
  return crypto.createHash('md5').update(body).digest('hex')
}

async function pteroListFiles(identifier, directory = '/') {
  const result = await pteroRequest('client', 'GET', `/api/client/servers/${identifier}/files/list?directory=${encodeURIComponent(directory)}`)
  const entries = []
  for (const item of result.data || []) {
    const attributes = item.attributes
    const path = directory === '/' ? `/${attributes.name}` : `${directory}/${attributes.name}`
    if (attributes.is_file) entries.push(path.replace(/^\/+/, ''))
    if (attributes.is_directory) entries.push(...await pteroListFiles(identifier, path))
  }
  return entries
}

async function pteroReadFile(identifier, path) {
  const result = await pteroRaw('client', 'GET', `/api/client/servers/${identifier}/files/contents?file=${encodeURIComponent(`/${path}`)}`)
  return Buffer.from(await result.arrayBuffer())
}

async function pteroWriteFile(identifier, path, body) {
  await pteroRaw('client', 'PUT', `/api/client/servers/${identifier}/files/write?file=${encodeURIComponent(`/${path}`)}`,
    body instanceof Buffer ? body : Buffer.from(body), 'application/octet-stream')
}

async function pteroDeleteFile(identifier, path) {
  await pteroRequest('client', 'POST', `/api/client/servers/${identifier}/files/delete`, {
    root: '/',
    files: [path],
  })
}

async function readManifest(botId) {
  if (!r2Configured) return {}
  const key = `.nova-sync/${botId}/manifest.json`
  try {
    const body = await r2Get(key)
    return JSON.parse(body.toString('utf8'))
  } catch (error) {
    if (error?.name === 'NoSuchKey' || error?.$metadata?.httpStatusCode === 404) return {}
    throw error
  }
}

async function writeManifest(botId, manifest) {
  await r2Put(`.nova-sync/${botId}/manifest.json`, JSON.stringify(manifest, null, 2), 'application/json')
}

async function syncHostedFiles(input, identifier) {
  if (!r2Configured) throw new Error('R2 is not configured in the Pterodactyl adapter.')
  const isUserBot = input.payload?.projectType === 'user-bot'
  const ownerUid = typeof input.payload?.ownerUid === 'string' ? input.payload.ownerUid : ''
  if (isUserBot && !/^[A-Za-z0-9_-]{1,128}$/.test(ownerUid)) {
    throw new Error('A valid owner UID is required for NovaCord user bot files.')
  }
  const prefix = isUserBot
    ? `user-bots/${ownerUid}/${input.botId}/`
    : `native-bots/${input.communityId}/${input.botId}/host-files/`
  const r2Keys = (await r2List(prefix)).filter((key) => key !== prefix)
  const r2Files = new Map()
  for (const key of r2Keys) {
    let path = key.slice(prefix.length)
    try { path = decodeURIComponent(path) } catch { throw new Error('A stored project file path is invalid.') }
    if (!path || path.includes('\\') || path.includes('\0') || path.split('/').includes('..')) {
      throw new Error('A stored project file path is unsafe.')
    }
    if (path.startsWith('.nova-conflicts/') || /\.nova-conflict-\d+$/.test(path)) continue
    r2Files.set(path, await r2Get(key))
  }

  const pteroPaths = await pteroListFiles(identifier)
  const ignoredPteroPaths = pteroPaths.filter((path) =>
    !path.startsWith('.nova-sync/') && !path.startsWith('.nova-conflicts/')
      && !/\.nova-conflict-\d+$/.test(path)
      && path !== 'node_modules' && !path.startsWith('node_modules/')
  )
  const pteroFiles = new Map()
  for (const path of ignoredPteroPaths) {
    pteroFiles.set(path, await pteroReadFile(identifier, path))
  }

  const manifest = await readManifest(input.botId)
  const old = manifest.files && typeof manifest.files === 'object' ? manifest.files : {}
  const next = {}
  const allPaths = new Set([...r2Files.keys(), ...pteroFiles.keys()])

  for (const path of allPaths) {
    const r2Body = r2Files.get(path)
    const pteroBody = pteroFiles.get(path)
    const r2Hash = r2Body ? md5(r2Body) : null
    const pteroHash = pteroBody ? md5(pteroBody) : null
    const oldHash = typeof old[path] === 'string' ? old[path] : null

    const decision = planFileSync({ r2Hash, pterodactylHash: pteroHash, previousHash: oldHash })
    if (decision === 'pterodactyl-to-r2') {
      await r2Put(`${prefix}${path}`, pteroBody)
      next[path] = pteroHash
    } else if (decision === 'r2-to-pterodactyl') {
      await pteroWriteFile(identifier, path, r2Body)
      next[path] = r2Hash
    } else if (decision === 'preserve-conflict-and-use-r2') {
      const conflictKey = `${prefix}.nova-conflicts/${encodeURIComponent(path)}-${pteroHash}`
      await r2Put(conflictKey, pteroBody)
      await pteroWriteFile(identifier, path, r2Body)
      next[path] = r2Hash
      console.warn('R2/Pterodactyl file conflict archived.', { botId: input.botId, path, conflictKey })
    } else if (decision === 'delete-r2') {
      await r2Delete(`${prefix}${path}`)
    } else if (decision === 'delete-pterodactyl') {
      await pteroDeleteFile(identifier, path)
    } else {
      const currentHash = r2Hash || pteroHash
      if (currentHash) next[path] = currentHash
    }
  }
  await writeManifest(input.botId, { files: next, updatedAt: new Date().toISOString() })

  if (input.payload?.deleted === true && typeof input.payload?.path === 'string') {
    await pteroDeleteFile(identifier, input.payload.path)
  } else if (typeof input.payload?.path === 'string') {
    const body = r2Files.get(input.payload.path)
    if (body) await pteroWriteFile(identifier, input.payload.path, body)
  }

  if (input.payload?.package?.objectKey) {
    const archive = await r2Get(input.payload.package.objectKey)
    const zip = new AdmZip(archive)
    for (const entry of zip.getEntries()) {
      if (entry.isDirectory) continue
      const path = entry.entryName.replace(/^\/+/, '')
      if (!path || path.includes('../') || path.includes('\0')) continue
      await pteroWriteFile(identifier, path, entry.getData())
    }
  }
}

async function collectConsoleLines(identifier) {
  try {
    const tokenResult = await pteroRequest('client', 'GET', `/api/client/servers/${identifier}/websocket`)
    const socketUrl = tokenResult.data?.socket
    const token = tokenResult.data?.token
    if (!socketUrl || !token) return []
    return await new Promise((resolve) => {
      const socket = new WebSocket(socketUrl)
      const lines = []
      const timer = setTimeout(() => { socket.close(); resolve(lines.slice(-500)) }, 1800)
      socket.on('open', () => socket.send(JSON.stringify({ event: 'auth', args: [token] })))
      socket.on('message', (raw) => {
        try {
          const packet = JSON.parse(raw.toString())
          if (packet.event === 'auth success') socket.send(JSON.stringify({ event: 'send logs', args: [null] }))
          if (packet.event === 'console output') {
            for (const line of packet.args || []) lines.push(String(line).slice(0, 4000))
          }
        } catch {}
      })
      socket.on('error', () => { clearTimeout(timer); resolve(lines.slice(-500)) })
      socket.on('close', () => { clearTimeout(timer); resolve(lines.slice(-500)) })
    })
  } catch {
    return []
  }
}

async function readJsonBody(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  if (!chunks.length) return {}
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { return null }
}

const server = http.createServer(async (request, response) => {
  if (request.url === '/health' && request.method === 'GET') {
    return jsonResponse(response, 200, {
      ok: true,
      pterodactylConfigured: Boolean(pterodactylUrl && appKey && clientKey),
      r2Configured,
    })
  }
  if (request.method !== 'POST') return jsonResponse(response, 405, { ok: false, error: 'Method not allowed.' })
  if (!timingSafeSecret(request.headers.authorization)) {
    return jsonResponse(response, 401, { ok: false, error: 'Invalid hosting provider secret.' })
  }
  const body = await readJsonBody(request)
  if (!body || typeof body !== 'object') return jsonResponse(response, 400, { ok: false, error: 'Invalid JSON body.' })
  const botId = typeof body.botId === 'string' ? body.botId : ''
  const communityId = typeof body.communityId === 'string' ? body.communityId : ''
  const action = typeof body.action === 'string' ? body.action : ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(botId) || !/^[A-Za-z0-9_-]{1,80}$/.test(communityId)) {
    return jsonResponse(response, 400, { ok: false, error: 'Invalid bot or community identifier.' })
  }
  try {
    if (action === 'status') {
      const found = await findServer(botId)
      if (!found) return jsonResponse(response, 200, { ok: true, status: 'stopped', health: 'unknown', processId: null })
      const measured = await resources(found.identifier)
      const consoleLines = await collectConsoleLines(found.identifier)
      return jsonResponse(response, 200, {
        ok: true,
        status: measured.status,
        health: measured.status === 'running' ? 'healthy' : measured.status === 'stopped' ? 'unknown' : 'degraded',
        processId: found.identifier,
        deploymentId: String(found.internalId),
        cpuUsagePct: measured.cpuUsagePct,
        memoryUsageMb: measured.memoryUsageMb,
        diskUsageMb: measured.diskUsageMb,
        uptimeSeconds: measured.uptimeSeconds,
        measuredAt: new Date().toISOString(),
        consoleLines,
      })
    }
    if (action === 'sync-files') {
      const found = await findServer(botId)
      if (!found) return jsonResponse(response, 200, { ok: true, status: 'stopped', health: 'unknown', processId: null })
      await syncHostedFiles({ botId, communityId, payload: body.payload || {} }, found.identifier)
      return jsonResponse(response, 200, { ok: true, status: 'stopped', health: 'healthy', processId: found.identifier, deploymentId: String(found.internalId), measuredAt: new Date().toISOString() })
    }
    if (action === 'configure-limits') {
      const found = await findServer(botId)
      if (!found) return jsonResponse(response, 404, { ok: false, error: 'Pterodactyl server does not exist yet.' })
      const payload = body.payload || {}
      await pteroRequest('application', 'PATCH', `/api/application/servers/${found.internalId}/build`, {
        allocation: Number(process.env.PTERODACTYL_ALLOCATION_ID) || undefined,
        memory: Number(payload.memoryLimitMb) || 128,
        swap: 0,
        disk: Number(payload.diskLimitMb) || 256,
        io: 500,
        cpu: Number(payload.cpuLimitPct) || 25,
        threads: null,
        feature_limits: { databases: 1, allocations: 1, backups: 1 },
      })
      return jsonResponse(response, 200, { ok: true, status: 'running', health: 'healthy', limitsApplied: true })
    }
    if (!['start', 'stop', 'restart', 'redeploy', 'pause', 'resume'].includes(action)) {
      return jsonResponse(response, 400, { ok: false, error: 'Unknown hosting action.' })
    }
    const payload = body.payload || {}
    if (action === 'stop') {
      const existing = await findServer(botId)
      if (!existing) return jsonResponse(response, 200, { ok: true, status: 'stopped', health: 'unknown', processId: null })
      await power(existing.identifier, 'stop')
      const measured = await resources(existing.identifier)
      return jsonResponse(response, 200, {
        ok: true,
        status: measured.status,
        health: measured.status === 'stopped' ? 'unknown' : 'degraded',
        processId: existing.identifier,
        deploymentId: String(existing.internalId),
        measuredAt: new Date().toISOString(),
      })
    }
    const found = await ensureServer({
      botId,
      communityId,
      variables: Array.isArray(payload.variables) ? payload.variables : [],
      language: payload.language === 'python' ? 'python' : 'javascript',
      projectType: payload.projectType === 'user-bot' ? 'user-bot' : 'native-bot',
      cpuLimitPct: 25,
      memoryLimitMb: 128,
      diskLimitMb: 256,
    })
    await syncHostedFiles({ botId, communityId, payload }, found.identifier)
    if (action === 'start' || action === 'resume' || action === 'restart') await power(found.identifier, action === 'restart' ? 'restart' : 'start')
    if (action === 'redeploy') {
      await power(found.identifier, 'stop')
      await power(found.identifier, 'start')
    }
    if (action === 'pause') await pteroRequest('application', 'POST', `/api/application/servers/${found.internalId}/suspend`)
    const measured = await resources(found.identifier)
    return jsonResponse(response, 200, {
      ok: true,
      status: measured.status,
      health: measured.status === 'running' ? 'healthy' : measured.status === 'paused' ? 'degraded' : 'unknown',
      processId: found.identifier,
      deploymentId: String(found.internalId),
      startedAt: measured.status === 'running' ? new Date().toISOString() : undefined,
      restartCount: action === 'restart' || action === 'redeploy' ? 1 : 0,
      cpuUsagePct: measured.cpuUsagePct,
      memoryUsageMb: measured.memoryUsageMb,
      diskUsageMb: measured.diskUsageMb,
      uptimeSeconds: measured.uptimeSeconds,
      measuredAt: new Date().toISOString(),
    })
  } catch (error) {
    const safeError = redactSecrets(error instanceof Error ? error.message : 'Pterodactyl operation failed.', payload.variables)
    console.error('Pterodactyl adapter action failed.', { botId, action, error: safeError })
    jsonResponse(response, 502, {
      ok: false,
      status: 'error',
      error: safeError.slice(0, 1000),
    })
  }
})

server.listen(port, '0.0.0.0', () => {
  console.log(`NovaCord Pterodactyl adapter listening on port ${port}.`)
})

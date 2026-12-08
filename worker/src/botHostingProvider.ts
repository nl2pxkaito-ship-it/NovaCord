export type BotHostingStatus =
  | 'stopped'
  | 'starting'
  | 'running'
  | 'paused'
  | 'restarting'
  | 'redeploying'
  | 'stopping'
  | 'error'

export type BotHostingHealth = 'unknown' | 'healthy' | 'degraded' | 'unhealthy'

export type BotHostingSnapshot = {
  status: BotHostingStatus
  health: BotHostingHealth
  processId?: string
  deploymentId?: string
  startedAt?: string
  stoppedAt?: string
  uptimeSeconds?: number
  restartCount?: number
  cpuUsagePct?: number
  memoryUsageMb?: number
  diskUsageMb?: number
  measuredAt?: string
  lastError?: string
  limitsApplied?: boolean
  consoleLines?: string[]
}

export type ParsedBotHostingResponse =
  | { ok: true; snapshot: BotHostingSnapshot }
  | { ok: false; error: string }

const statuses = new Set<BotHostingStatus>([
  'stopped',
  'starting',
  'running',
  'paused',
  'restarting',
  'redeploying',
  'stopping',
  'error',
])
const healthStates = new Set<BotHostingHealth>(['unknown', 'healthy', 'degraded', 'unhealthy'])

function optionalNonNegativeNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

export function parseBotHostingResponse(value: unknown): ParsedBotHostingResponse {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ok: false, error: 'Le fournisseur a retourné une réponse invalide.' }
  }

  const body = value as Record<string, unknown>
  if (body.ok !== true) {
    return {
      ok: false,
      error: typeof body.error === 'string' && body.error.trim()
        ? body.error.slice(0, 1000)
        : 'Le fournisseur a refusé la demande.',
    }
  }
  if (typeof body.status !== 'string' || !statuses.has(body.status as BotHostingStatus)) {
    return { ok: false, error: 'Le fournisseur n’a pas confirmé l’état réel du processus.' }
  }
  if (body.health !== undefined && (typeof body.health !== 'string' || !healthStates.has(body.health as BotHostingHealth))) {
    return { ok: false, error: 'Le fournisseur a retourné un état de santé invalide.' }
  }
  const cpuUsagePct = optionalNonNegativeNumber(body.cpuUsagePct)
  if (body.cpuUsagePct !== undefined
    && (cpuUsagePct === undefined || cpuUsagePct > 100)) {
    return { ok: false, error: 'Le fournisseur a retourné une mesure CPU invalide.' }
  }
  for (const field of ['uptimeSeconds', 'restartCount', 'memoryUsageMb', 'diskUsageMb'] as const) {
    if (body[field] !== undefined && optionalNonNegativeNumber(body[field]) === undefined) {
      return { ok: false, error: `Le fournisseur a retourné une mesure ${field} invalide.` }
    }
  }
  if (body.measuredAt !== undefined
    && (typeof body.measuredAt !== 'string' || !Number.isFinite(Date.parse(body.measuredAt)))) {
    return { ok: false, error: 'Le fournisseur a retourné une date de mesure invalide.' }
  }
  if (body.limitsApplied !== undefined && typeof body.limitsApplied !== 'boolean') {
    return { ok: false, error: 'Le fournisseur a retourné une confirmation de limites invalide.' }
  }
  for (const field of ['startedAt', 'stoppedAt'] as const) {
    if (body[field] !== undefined
      && (typeof body[field] !== 'string' || !Number.isFinite(Date.parse(body[field] as string)))) {
      return { ok: false, error: `Le fournisseur a retourné une date ${field} invalide.` }
    }
    if (body.consoleLines !== undefined
      && (!Array.isArray(body.consoleLines)
        || !body.consoleLines.every((line) => typeof line === 'string')
        || body.consoleLines.length > 500)) {
      return { ok: false, error: 'Le fournisseur a retourné une console invalide.' }
    }
  }
  for (const field of ['processId', 'deploymentId'] as const) {
    if (body[field] !== undefined && body[field] !== null
      && (typeof body[field] !== 'string' || body[field].length > 256)) {
      return { ok: false, error: `Le fournisseur a retourné un identifiant ${field} invalide.` }
    }
  }

  return {
    ok: true,
    snapshot: {
      status: body.status as BotHostingStatus,
      health: body.health as BotHostingHealth | undefined ?? 'unknown',
      ...(typeof body.processId === 'string' ? { processId: body.processId } : {}),
      ...(typeof body.deploymentId === 'string' ? { deploymentId: body.deploymentId } : {}),
      ...(typeof body.startedAt === 'string' ? { startedAt: body.startedAt } : {}),
      ...(typeof body.stoppedAt === 'string' ? { stoppedAt: body.stoppedAt } : {}),
      ...(optionalNonNegativeNumber(body.uptimeSeconds) !== undefined
        ? { uptimeSeconds: body.uptimeSeconds as number }
        : {}),
      ...(optionalNonNegativeNumber(body.restartCount) !== undefined
        ? { restartCount: body.restartCount as number }
        : {}),
      ...(optionalNonNegativeNumber(body.cpuUsagePct) !== undefined
        ? { cpuUsagePct: body.cpuUsagePct as number }
        : {}),
      ...(optionalNonNegativeNumber(body.memoryUsageMb) !== undefined
        ? { memoryUsageMb: body.memoryUsageMb as number }
        : {}),
      ...(optionalNonNegativeNumber(body.diskUsageMb) !== undefined
        ? { diskUsageMb: body.diskUsageMb as number }
        : {}),
      ...(typeof body.measuredAt === 'string' ? { measuredAt: body.measuredAt } : {}),
      ...(typeof body.lastError === 'string' ? { lastError: body.lastError.slice(0, 1000) } : {}),
      ...(typeof body.limitsApplied === 'boolean' ? { limitsApplied: body.limitsApplied } : {}),
      ...(Array.isArray(body.consoleLines)
        ? { consoleLines: body.consoleLines.slice(0, 500).map((line) => String(line).slice(0, 4000)) }
        : {}),
    },
  }
}

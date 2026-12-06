import vm from 'node:vm'
import crypto from 'node:crypto'
import { loadPyodide, type PyodideInterface } from 'pyodide'

type RunnerRequest = {
  botId?: string
  communityId?: string
  userUid?: string
  language?: 'javascript' | 'python'
  source?: string
  event?: Record<string, unknown>
}

let pyodidePromise: Promise<PyodideInterface> | null = null

function jsonResponse(res: { statusCode: number; setHeader: (name: string, value: string) => void; end: (body: string) => void }, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

function secretMatches(header: string | null, secret: string): boolean {
  if (!header?.startsWith('Bearer ')) return false
  const supplied = Buffer.from(header.slice(7))
  const expected = Buffer.from(secret)
  return supplied.length === expected.length
    && crypto.timingSafeEqual(supplied, expected)
}

async function runJavaScript(source: string, event: Record<string, unknown>, context: Record<string, unknown>) {
  const sandbox: Record<string, unknown> = {
    event,
    context,
    console: {
      log: () => undefined,
      info: () => undefined,
      warn: () => undefined,
      error: () => undefined,
    },
  }
  vm.createContext(sandbox)
  const script = new vm.Script(`
    (async () => {
      ${source}
      if (typeof handle === 'function') {
        return await handle(event, context);
      }
      return null;
    })()
  `)
  const promise = script.runInContext(sandbox, { timeout: 750 })
  return await Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Délai d’exécution dépassé (750 ms).')), 800)),
  ])
}

async function runPython(source: string, event: Record<string, unknown>, context: Record<string, unknown>) {
  if (!pyodidePromise) {
    pyodidePromise = loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/',
    })
  }
  const pyodide = await pyodidePromise
  pyodide.globals.set('_novacord_event', JSON.stringify(event))
  pyodide.globals.set('_novacord_context', JSON.stringify(context))
  const wrapper = `
import json
event = json.loads(_novacord_event)
context = json.loads(_novacord_context)
${source}
result = handle(event, context) if 'handle' in globals() else None
json.dumps(result if result is not None else None)
`
  const result = await pyodide.runPythonAsync(wrapper)
  return JSON.parse(String(result))
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    jsonResponse(res, 405, { error: 'Méthode non autorisée.' })
    return
  }
  const secret = process.env.BOT_RUNNER_SECRET
  if (!secret) {
    jsonResponse(res, 503, { error: 'Runner NovaCord non configuré.' })
    return
  }
  if (!secretMatches(typeof req.headers?.authorization === 'string' ? req.headers.authorization : null, secret)) {
    jsonResponse(res, 401, { error: 'Clé runner invalide.' })
    return
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as RunnerRequest
  if (!body.botId || !body.communityId || !body.userUid) {
    jsonResponse(res, 400, { error: 'Identifiants du bot incomplets.' })
    return
  }
  if (body.language !== 'javascript' && body.language !== 'python') {
    jsonResponse(res, 400, { error: 'Langage invalide.' })
    return
  }
  if (typeof body.source !== 'string' || body.source.length > 100_000) {
    jsonResponse(res, 400, { error: 'Code invalide ou trop volumineux.' })
    return
  }

  try {
    const context = {
      botId: body.botId,
      communityId: body.communityId,
      userUid: body.userUid,
      limits: { maxActions: 5, maxOutputLength: 2000, timeoutMs: 750 },
    }
    const event = body.event ?? { type: 'test' }
    const result = body.language === 'python'
      ? await runPython(body.source, event, context)
      : await runJavaScript(body.source, event, context)
    let serialized: string
    try {
      serialized = JSON.stringify(result)
      if (serialized.length > 50_000) throw new Error('sortie')
    } catch {
      jsonResponse(res, 200, { status: 'error', result: null, output: 'La sortie du bot est invalide.' })
      return
    }
    const parsed = typeof result === 'object' && result !== null ? result as Record<string, unknown> : {}
    const messages = Array.isArray(parsed.messages)
      ? parsed.messages.filter((item): item is string => typeof item === 'string').slice(0, 5)
      : []
    const memory = typeof process.memoryUsage === 'function' ? process.memoryUsage() : null
    const cpu = typeof process.cpuUsage === 'function' ? process.cpuUsage() : null
    const cpuUsagePct = cpu
      ? Math.min(100, ((cpu.user + cpu.system) / 1000 / 100) * 100)
      : 0
    const memoryUsageMb = memory ? memory.rss / 1024 / 1024 : 0
    jsonResponse(res, 200, {
      status: 'ok',
      result: { ...parsed, messages },
      output: messages.length ? `${messages.length} action(s) générée(s).` : 'Code exécuté.',
      resources: {
        cpuUsagePct: Number(cpuUsagePct.toFixed(2)),
        memoryUsageMb: Number(memoryUsageMb.toFixed(2)),
      },
    })
  } catch (error) {
    jsonResponse(res, 200, {
      status: 'error',
      result: null,
      output: error instanceof Error ? error.message.slice(0, 500) : 'Erreur d’exécution du bot.',
    })
  }
}

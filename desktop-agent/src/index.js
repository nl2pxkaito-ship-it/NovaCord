import { execFile } from 'node:child_process'
import { chmod, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline'

const apiUrl = (process.env.NOVACORD_API_URL || 'https://novacord-api.nexdeskai-support.workers.dev').replace(/\/+$/, '')
const firebaseApiKey = process.env.NOVACORD_FIREBASE_API_KEY || ''
const configDir = path.join(os.homedir(), '.novacord')
const configPath = path.join(configDir, 'desktop-agent.json')

const games = [
  ['minecraft', 'Minecraft', ['minecraft', 'javaw']],
  ['fortnite', 'Fortnite', ['fortnite', 'fortniteclient-win64-shipping']],
  ['valorant', 'Valorant', ['valorant', 'valorant-win64-shipping']],
  ['roblox', 'Roblox', ['roblox', 'robloxplayerbeta']],
  ['league-of-legends', 'League of Legends', ['league', 'leagueclient', 'league of legends']],
  ['gta-v', 'Grand Theft Auto V', ['gta5', 'gtav', 'grand theft auto v']],
  ['rocket-league', 'Rocket League', ['rocketleague']],
  ['apex-legends', 'Apex Legends', ['r5apex', 'apex legends']],
  ['genshin-impact', 'Genshin Impact', ['genshinimpact']],
  ['call-of-duty', 'Call of Duty', ['cod', 'callofduty', 'modern warfare']],
]

function exec(command, args) {
  return new Promise((resolve, reject) => {
    execFile(command, args, { windowsHide: true }, (error, stdout) => {
      if (error) reject(error)
      else resolve(stdout.trim())
    })
  })
}

async function readConfig() {
  try {
    return JSON.parse(await readFile(configPath, 'utf8'))
  } catch {
    return null
  }
}

async function writeConfig(config) {
  await mkdir(configDir, { recursive: true })
  await writeFile(configPath, JSON.stringify(config, null, 2), { encoding: 'utf8', mode: 0o600 })
  if (process.platform !== 'win32') await chmod(configPath, 0o600)
}

async function prompt(question, hidden = false) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  if (hidden) {
    rl.stdoutMuted = true
    rl._writeToOutput = function _writeToOutput(stringToWrite) {
      if (stringToWrite.includes(question)) this.output.write(stringToWrite)
    }
  }
  return new Promise((resolve) => rl.question(question, (answer) => {
    rl.close()
    resolve(answer.trim())
  }))
}

async function login() {
  const apiKey = firebaseApiKey || await prompt('Clé API Firebase (VITE_FIREBASE_API_KEY): ')
  const email = process.env.NOVACORD_EMAIL || await prompt('E-mail NovaCord: ')
  const password = process.env.NOVACORD_PASSWORD || await prompt('Mot de passe NovaCord: ', true)
  if (!apiKey || !email || !password) throw new Error('Connexion incomplète.')

  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || !body?.refreshToken || !body?.localId) {
    throw new Error(body?.error?.message === 'EMAIL_NOT_VERIFIED'
      ? 'Vérifie ton e-mail avant de démarrer l’activité desktop.'
      : 'Connexion NovaCord refusée.')
  }
  await writeConfig({
    apiKey,
    refreshToken: body.refreshToken,
    uid: body.localId,
  })
  console.log('Compte lié à l’agent desktop.')
}

async function refreshIdToken(config) {
  const response = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(config.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: config.refreshToken }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || !body?.id_token) {
    throw new Error('Session NovaCord expirée. Relance la commande login.')
  }
  if (body.refresh_token) {
    config.refreshToken = body.refresh_token
    await writeConfig(config)
  }
  return body.id_token
}

async function getWindowsActivity() {
  const script = [
    'Add-Type @"',
    'using System;',
    'using System.Runtime.InteropServices;',
    'using System.Text;',
    'public class NovaCordWindow {',
    '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
    '[DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);',
    '[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);',
    '}',
    '"@',
    '$h = [NovaCordWindow]::GetForegroundWindow()',
    '$title = New-Object Text.StringBuilder 512',
    '[NovaCordWindow]::GetWindowText($h, $title, 512) | Out-Null',
    '$pid = 0',
    '[NovaCordWindow]::GetWindowThreadProcessId($h, [ref]$pid) | Out-Null',
    '$process = Get-Process -Id $pid -ErrorAction SilentlyContinue',
    "Write-Output (($process.ProcessName + '|' + $title.ToString()) -replace '[\\r\\n]', ' ')",
  ].join('\n')
  const output = await exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script])
  const separator = output.indexOf('|')
  return {
    processName: separator >= 0 ? output.slice(0, separator).trim() : 'unknown',
    title: separator >= 0 ? output.slice(separator + 1).trim() : output,
  }
}

async function getMacActivity() {
  const script = 'tell application "System Events" to get {name of first application process whose frontmost is true}'
  const processName = await exec('osascript', ['-e', script])
  return { processName: processName.replace(/"/g, '').trim(), title: processName }
}

async function getLinuxActivity() {
  try {
    const windowId = await exec('xdotool', ['getactivewindow'])
    const pid = await exec('xdotool', ['getwindowpid', windowId])
    const processName = await exec('ps', ['-p', pid, '-o', 'comm='])
    return { processName: processName.trim(), title: processName.trim() }
  } catch {
    return { processName: 'unknown', title: '' }
  }
}

async function getActivity() {
  if (process.platform === 'win32') return getWindowsActivity()
  if (process.platform === 'darwin') return getMacActivity()
  return getLinuxActivity()
}

function classifyActivity(activity) {
  const haystack = `${activity.processName} ${activity.title}`.toLowerCase()
  for (const [id, name, processes] of games) {
    if (processes.some((process) => haystack.includes(process))) return { kind: 'game', name, processName: activity.processName }
  }
  const processName = activity.processName.trim()
  if (!processName || processName === 'unknown') return null
  const name = activity.title?.trim() || processName
  return { kind: 'app', name: name.slice(0, 64), processName: processName.slice(0, 128) }
}

async function reportActivity(config, activity, idToken) {
  const result = await classifyActivity(activity)
  if (!result) return null
  const response = await fetch(`${apiUrl}/api/backend/desktop-activity`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'report',
      kind: result.kind,
      name: result.name,
      processName: result.processName,
      usageSecondsDelta: 15,
    }),
  })
  if (response.status === 401) throw new Error('expired-token')
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || `Rapport impossible (${response.status}).`)
  }
  return response.json()
}

async function start() {
  let config = await readConfig()
  if (!config?.refreshToken) throw new Error('Agent non connecté. Lance npm run login --prefix desktop-agent.')

  console.log('Agent desktop NovaCord démarré. Ctrl+C pour arrêter.')
  let idToken = await refreshIdToken(config)
  let lastKey = ''
  let lastActivity = null
  let tokenExpiry = Date.now() + 50 * 60 * 1000

  setInterval(async () => {
    try {
      if (Date.now() >= tokenExpiry) {
        config = await readConfig()
        idToken = await refreshIdToken(config)
        tokenExpiry = Date.now() + 50 * 60 * 1000
      }
      const activity = await getActivity()
      const classified = classifyActivity(activity)
      if (!classified) return
      const key = `${classified.kind}:${classified.processName}:${classified.name}`
      if (key !== lastKey) {
        lastKey = key
        lastActivity = activity
      }
      const report = await reportActivity(config, activity, idToken)
      if (report?.accepted === false) console.log('Partage d’activité désactivé dans les paramètres.')
    } catch (error) {
      if (error instanceof Error && error.message === 'expired-token') {
        tokenExpiry = 0
        return
      }
      console.error(error instanceof Error ? error.message : 'Impossible de détecter l’activité.')
    }
  }, 15_000)
  await new Promise(() => {})
}

async function logout() {
  await rm(configPath, { force: true })
  console.log('Agent desktop déconnecté.')
}

const command = process.argv[2] || 'start'
try {
  if (command === 'login') await login()
  else if (command === 'logout') await logout()
  else await start()
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Erreur inconnue.')
  process.exitCode = 1
}

const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage } = require('electron')
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

const apiUrl = process.env.NOVACORD_API_URL || 'https://novacord-api.nexdeskai-support.workers.dev'
const configPath = path.join(app.getPath('userData'), 'desktop-session.json')

let window
let tray
let timer = null
let idTokenCache = null
let idTokenExpiresAt = 0
let state = {
  authenticated: false,
  enabled: false,
  running: false,
  status: 'Non connecté',
  refreshToken: '',
  uid: '',
  apiKey: '',
}

function readSession() {
  try {
    const saved = JSON.parse(fs.readFileSync(configPath, 'utf8'))
    if (typeof saved.refreshToken === 'string') {
      state = { ...state, ...saved, authenticated: true, running: false }
      state.enabled = saved.enabled === true
      publishStatus(state.enabled ? 'Connecté — partage activé' : 'Connecté')
    }
  } catch {}
}

function saveSession() {
  fs.mkdirSync(path.dirname(configPath), { recursive: true })
  fs.writeFileSync(configPath, JSON.stringify({
    refreshToken: state.refreshToken,
    uid: state.uid,
    enabled: state.enabled,
  }, { mode: 0o600 }), 'utf8')
}

function exec(command, args) {
  return new Promise((resolve, reject) => {
    execFile(command, args, { windowsHide: true, timeout: 5_000, maxBuffer: 1024 * 1024 }, (error, stdout) => {
      if (error) reject(error)
      else resolve(stdout.trim())
    })
  })
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12_000) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timeout)
  }
}

function publishStatus(message) {
  state.status = message
  if (window && !window.isDestroyed()) {
    window.webContents.send('status', message)
  }
  if (tray) tray.setToolTip(`NovaCord Desktop — ${message}`)
}

async function getDesktopConfig() {
  if (state.apiKey) return
  const response = await fetchWithTimeout(`${apiUrl}/api/backend/desktop-config`, {
    headers: { Origin: 'https://www.novacord.fr' },
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || typeof body?.apiKey !== 'string') throw new Error(body?.error || 'Configuration desktop indisponible.')
  state.apiKey = body.apiKey
}

async function signIn(email, password) {
  await getDesktopConfig()
  const response = await fetchWithTimeout(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(state.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || !body?.refreshToken || !body?.localId) {
    throw new Error(body?.error?.message || 'Connexion NovaCord refusée.')
  }
  state.refreshToken = body.refreshToken
  state.uid = body.localId
  state.authenticated = true
  state.status = 'Connecté'
  saveSession()
}

async function refreshIdToken() {
  if (idTokenCache && Date.now() < idTokenExpiresAt) return idTokenCache
  await getDesktopConfig()
  const response = await fetchWithTimeout(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(state.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: state.refreshToken }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || !body?.id_token) throw new Error('Session expirée. Reconnecte-toi.')
  if (body.refresh_token) {
    state.refreshToken = body.refresh_token
    saveSession()
  }
  idTokenCache = body.id_token
  idTokenExpiresAt = Date.now() + 45 * 60 * 1000
  return body.id_token
}

async function setEnabled(enabled) {
  const idToken = await refreshIdToken()
  const response = await fetchWithTimeout(`${apiUrl}/api/backend/desktop-activity`, {
    method: 'POST',
    headers: {
      Origin: 'https://www.novacord.fr',
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'set-enabled', enabled }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(body?.error || 'Impossible de modifier le partage.')
  state.enabled = enabled
  saveSession()
  publishStatus(enabled ? 'Partage activé' : 'Partage désactivé')
}

async function getWindowsActivity() {
  const script = [
    'Add-Type @"',
    'using System;',
    'using System.Runtime.InteropServices;',
    'using System.Text;',
    'public class NCWindow {',
    '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
    '[DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);',
    '[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);',
    '}',
    '"@',
    '$h=[NCWindow]::GetForegroundWindow(); $title=New-Object Text.StringBuilder 512',
    '[NCWindow]::GetWindowText($h,$title,512)|Out-Null; $pid=0',
    '[NCWindow]::GetWindowThreadProcessId($h,[ref]$pid)|Out-Null',
    '$p=Get-Process -Id $pid -ErrorAction SilentlyContinue',
    "Write-Output (($p.ProcessName+'|'+$title.ToString()) -replace '[\\r\\n]',' ')",
  ].join('\n')
  const output = await exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script])
  const separator = output.indexOf('|')
  return {
    processName: separator >= 0 ? output.slice(0, separator).trim() : 'unknown',
    title: separator >= 0 ? output.slice(separator + 1).trim() : output,
  }
}

async function getMacActivity() {
  const output = await exec('osascript', ['-e', 'tell application "System Events" to get {name of first application process whose frontmost is true}'])
  const name = output.replace(/"/g, '').trim()
  return { processName: name, title: name }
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

function classify(activity) {
  const haystack = `${activity.processName} ${activity.title}`.toLowerCase()
  const games = [
    ['Minecraft', ['minecraft', 'javaw']],
    ['Fortnite', ['fortnite']],
    ['Valorant', ['valorant']],
    ['Roblox', ['roblox']],
    ['League of Legends', ['league of legends', 'leagueclient']],
    ['Grand Theft Auto V', ['gta5', 'gtav']],
    ['Rocket League', ['rocketleague']],
    ['Apex Legends', ['r5apex']],
    ['Genshin Impact', ['genshinimpact']],
    ['Call of Duty', ['callofduty', 'cod']],
  ]
  for (const [name, processNames] of games) {
    if (processNames.some((processName) => haystack.includes(processName))) return { kind: 'game', name, processName: activity.processName }
  }
  if (!activity.processName || activity.processName === 'unknown') return null
  return { kind: 'app', name: activity.title?.trim() || activity.processName, processName: activity.processName }
}

async function report() {
  if (!state.enabled) {
    publishStatus('Active « Partager mon activité » puis démarre la détection.')
    return
  }
  const activity = classify(await getActivity())
  if (!activity) {
    publishStatus('Aucune application détectée.')
    return
  }
  const idToken = await refreshIdToken()
  const response = await fetchWithTimeout(`${apiUrl}/api/backend/desktop-activity`, {
    method: 'POST',
    headers: {
      Origin: 'https://www.novacord.fr',
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'report',
      kind: activity.kind,
      name: activity.name.slice(0, 64),
      processName: activity.processName.slice(0, 128),
      usageSecondsDelta: 15,
    }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(body?.error || 'Impossible de publier l’activité.')
  publishStatus(`${activity.kind === 'game' ? 'Joue à' : 'Utilise'} ${activity.name}`)
}

function createWindow() {
  window = new BrowserWindow({
    width: 430,
    height: 520,
    resizable: false,
    title: 'NovaCord Desktop',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  window.loadFile(path.join(__dirname, 'index.html'))
  window.on('closed', () => { window = null })
}

function createTray() {
  tray = new Tray(nativeImage.createEmpty())
  tray.setToolTip('NovaCord Desktop')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Ouvrir NovaCord Desktop', click: () => window?.show() },
    { label: 'Quitter', click: () => app.quit() },
  ]))
  tray.on('click', () => window?.show())
}

ipcMain.handle('login', async (_event, input) => {
  try {
    await signIn(input.email, input.password)
    return { status: state.status }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Connexion impossible.' }
  }
})

ipcMain.handle('status', () => ({ ...state, refreshToken: '' }))
ipcMain.handle('set-enabled', async (_event, enabled) => {
  try {
    await setEnabled(enabled)
    return { status: state.status }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Modification impossible.' }
  }
})
ipcMain.handle('toggle', async (_event, running) => {
  if (running) {
    if (!state.enabled) {
      publishStatus('Active « Partager mon activité » puis démarre la détection.')
      return { status: state.status }
    }
    state.running = true
    publishStatus('Détection en cours')
    const runReport = () => {
      void report().catch((error) => {
        publishStatus(error instanceof Error ? error.message : 'Impossible de détecter l’activité.')
      })
    }
    runReport()
    timer = setInterval(runReport, 15_000)
  } else {
    state.running = false
    if (timer) clearInterval(timer)
    timer = null
    publishStatus('Détection arrêtée')
  }
  return { status: state.status }
})
ipcMain.handle('logout', () => {
  if (timer) clearInterval(timer)
  timer = null
  state = { authenticated: false, enabled: false, running: false, status: 'Non connecté', refreshToken: '', uid: '', apiKey: '' }
  idTokenCache = null
  idTokenExpiresAt = 0
  try { fs.unlinkSync(configPath) } catch {}
  return { status: state.status }
})

app.whenReady().then(() => {
  readSession()
  createWindow()
  createTray()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

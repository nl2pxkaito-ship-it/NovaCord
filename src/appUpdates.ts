const UPDATE_CHECK_INTERVAL_MS = 60_000
const UPDATE_RETRY_INTERVAL_MS = 1_000
const UPDATE_IDLE_THRESHOLD_MS = 15_000

type UpdateMonitorOptions = {
  currentVersion: string
  fetchVersion: () => Promise<string>
  refreshServiceWorker?: () => Promise<void>
  reload: () => void
  onPending: () => void
}

export function startAppUpdateMonitor(options: UpdateMonitorOptions): () => void {
  let stopped = false
  let checking = false
  let pending = false
  let reloading = false
  let reportedVersionError = false
  let reportedServiceWorkerError = false
  let lastInteraction = Date.now()

  const applyUpdateWhenSafe = () => {
    if (stopped || !pending || reloading || !isAppUpdateSafe(document, lastInteraction)) return
    reloading = true
    options.reload()
  }

  const check = async () => {
    if (stopped || checking || pending || document.visibilityState !== 'visible') return
    checking = true
    try {
      try {
        await options.refreshServiceWorker?.()
        reportedServiceWorkerError = false
      } catch (error) {
        if (!stopped && !reportedServiceWorkerError) {
          reportedServiceWorkerError = true
          console.warn('Impossible de vérifier le service worker de NovaCord.', error)
        }
      }

      const version = await options.fetchVersion()
      if (stopped) return
      reportedVersionError = false
      if (version !== options.currentVersion) {
        pending = true
        options.onPending()
        applyUpdateWhenSafe()
      }
    } catch (error) {
      if (!stopped && !reportedVersionError) {
        reportedVersionError = true
        console.warn('Impossible de vérifier les mises à jour de NovaCord.', error)
      }
    } finally {
      checking = false
    }
  }

  const onInteraction = () => {
    lastInteraction = Date.now()
  }
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      void check()
      applyUpdateWhenSafe()
    }
  }
  const checkTimer = window.setInterval(() => void check(), UPDATE_CHECK_INTERVAL_MS)
  const applyTimer = window.setInterval(applyUpdateWhenSafe, UPDATE_RETRY_INTERVAL_MS)

  document.addEventListener('pointerdown', onInteraction, { capture: true, passive: true })
  document.addEventListener('keydown', onInteraction, { capture: true })
  document.addEventListener('input', onInteraction, { capture: true })
  document.addEventListener('change', onInteraction, { capture: true })
  document.addEventListener('visibilitychange', onVisibilityChange)
  void check()

  return () => {
    stopped = true
    window.clearInterval(checkTimer)
    window.clearInterval(applyTimer)
    document.removeEventListener('pointerdown', onInteraction, true)
    document.removeEventListener('keydown', onInteraction, true)
    document.removeEventListener('input', onInteraction, true)
    document.removeEventListener('change', onInteraction, true)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }
}

export async function fetchAppVersion(): Promise<string> {
  const response = await fetch('/version.json', { cache: 'no-store' })
  if (!response.ok) throw new Error(`Vérification de la version impossible (${response.status}).`)
  const data: unknown = await response.json()
  if (!data || typeof data !== 'object' || !('version' in data)
    || typeof data.version !== 'string' || !data.version) {
    throw new Error('La version du site est invalide.')
  }
  return data.version
}

export function isAppUpdateSafe(document: Document, lastInteraction: number): boolean {
  if (document.visibilityState !== 'visible' || Date.now() - lastInteraction < UPDATE_IDLE_THRESHOLD_MS) {
    return false
  }
  if (document.querySelector('[data-update-busy="true"]')) return false
  return !document.activeElement?.matches(
    'input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"], [role="textbox"]',
  )
}

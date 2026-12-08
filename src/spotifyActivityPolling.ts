const refreshIntervalMs = 10_000

export function startSpotifyActivityPolling(refresh: () => Promise<void>): () => void {
  let stopped = false
  let running = false
  let refreshPending = false
  let timer: number | undefined

  const run = async () => {
    if (stopped || document.visibilityState !== 'visible') return
    if (running) {
      refreshPending = true
      return
    }
    running = true
    try {
      await refresh()
    } catch (error) {
      console.error('Impossible de synchroniser les activités Spotify.', error)
    } finally {
      running = false
      if (!stopped && document.visibilityState === 'visible') {
        if (refreshPending) {
          refreshPending = false
          void run()
        } else {
          timer = window.setTimeout(() => void run(), refreshIntervalMs)
        }
      }
    }
  }

  const onVisibilityChange = () => {
    window.clearTimeout(timer)
    timer = undefined
    if (document.visibilityState === 'visible') void run()
    else refreshPending = false
  }
  document.addEventListener('visibilitychange', onVisibilityChange)
  void run()
  return () => {
    stopped = true
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }
}

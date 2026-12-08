import { useEffect, useState } from 'react'
import { fetchAppVersion, startAppUpdateMonitor } from './appUpdates'
import { useNovaCordLanguage } from './i18n'

export function AppUpdateMonitor() {
  const [pending, setPending] = useState(false)
  const { t } = useNovaCordLanguage()

  useEffect(() => {
    if (!import.meta.env.PROD) return
    const stop = startAppUpdateMonitor({
      currentVersion: __APP_BUILD_ID__,
      fetchVersion: fetchAppVersion,
      refreshServiceWorker: async () => {
        if (!('serviceWorker' in navigator)) return
        const registration = await navigator.serviceWorker.getRegistration()
        await registration?.update()
      },
      reload: () => window.location.reload(),
      onPending: () => setPending(true),
    })
    return () => {
      stop()
    }
  }, [])

  return pending ? (
    <div className="app-update-notice" role="status">
      {t('updatePending')}
    </div>
  ) : null
}

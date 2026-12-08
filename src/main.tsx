import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AppUpdateMonitor } from './AppUpdateMonitor'
import { LanguageProvider } from './i18n'

if ('serviceWorker' in navigator && import.meta.env.MODE !== 'test') {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((registration) => {
      void registration.update()
    }).catch((error) => {
      console.warn('Installation hors ligne de NovaCord indisponible.', error)
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <App />
      <AppUpdateMonitor />
    </LanguageProvider>
  </StrictMode>,
)

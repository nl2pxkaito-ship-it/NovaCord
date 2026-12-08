import { useState } from 'react'
import { Check, Sparkles } from 'lucide-react'
import { useNovaCordLanguage } from './i18n'
import { hasUnreadUpdateAnnouncement, markUpdateAnnouncementRead, updateAnnouncementCopy } from './updateAnnouncements'

export default function UpdateAnnouncement({ accountId }: { accountId: string }) {
  const { language } = useNovaCordLanguage()
  const copy = updateAnnouncementCopy[language]
  const [visible, setVisible] = useState(() => hasUnreadUpdateAnnouncement(accountId, __APP_BUILD_ID__))
  const [error, setError] = useState('')

  if (!visible) return null

  const acknowledge = () => {
    if (!markUpdateAnnouncementRead(accountId, __APP_BUILD_ID__)) {
      setError(copy.saveError)
      return
    }
    setVisible(false)
  }

  return (
    <div className="update-announcement-backdrop" data-update-busy="true">
      <section
        className="update-announcement-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-announcement-title"
        aria-describedby="update-announcement-intro"
      >
        <div className="update-announcement-icon" aria-hidden="true"><Sparkles size={22} /></div>
        <p className="update-announcement-eyebrow">NOVACORD</p>
        <h2 id="update-announcement-title">{copy.title}</h2>
        <p id="update-announcement-intro">{copy.intro}</p>
        <ul>
          {copy.features.map((feature) => <li key={feature}><Check size={16} aria-hidden="true" /><span>{feature}</span></li>)}
        </ul>
        {error && <p className="update-announcement-error" role="alert">{error}</p>}
        <button type="button" className="update-announcement-confirm" onClick={acknowledge}>{copy.acknowledge}</button>
      </section>
    </div>
  )
}

import { ArrowRight, Languages, Sparkles } from 'lucide-react'
import { useNovaCordLanguage } from './i18n'
import LanguagePicker from './LanguagePicker'

export default function LanguageOnboarding({
  onContinue,
  error,
}: {
  onContinue: () => void
  error: string
}) {
  const { t } = useNovaCordLanguage()

  return (
    <main className="auth-screen language-onboarding-screen">
      <div className="auth-scene-overlay" aria-hidden="true">
        <div className="auth-neon-sign">NOVACORD</div>
      </div>
      <section className="auth-card language-onboarding-card" aria-labelledby="language-onboarding-title">
        <div className="auth-brand" aria-hidden="true"><span>N</span></div>
        <p className="auth-eyebrow"><Sparkles size={11} /> NovaCord · {t('language')}</p>
        <h1 id="language-onboarding-title">{t('languageIntroTitle')}</h1>
        <p className="auth-description">{t('languageIntroDescription')}</p>
        <LanguagePicker />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="button" className="auth-submit language-onboarding-continue" onClick={onContinue}>
          <Languages size={16} /> {t('continueToNovaCord')} <ArrowRight size={15} />
        </button>
      </section>
    </main>
  )
}

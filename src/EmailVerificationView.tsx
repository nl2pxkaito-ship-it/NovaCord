import { useState } from 'react'
import { CheckCircle2, Mail, RefreshCw, LogOut } from 'lucide-react'
import { refreshFirebaseVerification, resendFirebaseVerification } from './firebaseAuth'
import type { LocalAccount } from './localAuth'
import { useNovaCordLanguage } from './i18n'
import LanguagePicker from './LanguagePicker'

export default function EmailVerificationView({
  email,
  onVerified,
  onSignOut,
}: {
  email: string
  onVerified: (account: LocalAccount) => void
  onSignOut: () => void
}) {
  const { t } = useNovaCordLanguage()
  const [isSending, setIsSending] = useState(false)
  const [isChecking, setIsChecking] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const resend = async () => {
    setIsSending(true)
    setError('')
    setNotice('')
    try {
      await resendFirebaseVerification()
      setNotice(t('emailSent'))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible de renvoyer l’e-mail de vérification.')
    } finally {
      setIsSending(false)
    }
  }

  const checkVerification = async () => {
    setIsChecking(true)
    setError('')
    setNotice('')
    try {
      const account = await refreshFirebaseVerification()
      if (account) onVerified(account)
      else setNotice(t('emailNotVerified'))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible de vérifier le statut de l’adresse e-mail.')
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <main className="auth-screen">
      <LanguagePicker />
      <section className="auth-card" aria-labelledby="email-verification-title">
        <div className="auth-brand" aria-hidden="true">N</div>
        <p className="auth-eyebrow">NovaCord · {t('brand')}</p>
        <h1 id="email-verification-title">{t('verifyTitle')}</h1>
        <p className="auth-description">
          {t('verifyLead', { email })}
        </p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {notice && <p className="auth-verification-notice" role="status">{notice}</p>}
        <div className="auth-verification-actions">
          <button className="auth-submit" onClick={checkVerification} disabled={isChecking}>
            {isChecking ? <RefreshCw size={16} className="auth-spinning" /> : <CheckCircle2 size={16} />}
            {t('verifyButton')}
          </button>
          <button className="auth-secondary" onClick={resend} disabled={isSending}>
            <Mail size={15} /> {isSending ? t('sending') : t('resend')}
          </button>
          <button className="auth-signout" onClick={onSignOut}><LogOut size={14} /> {t('changeAccount')}</button>
        </div>
      </section>
    </main>
  )
}

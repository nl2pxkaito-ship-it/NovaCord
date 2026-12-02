import { useState } from 'react'
import { CheckCircle2, Mail, RefreshCw, LogOut } from 'lucide-react'
import { refreshFirebaseVerification, resendFirebaseVerification } from './firebaseAuth'
import type { LocalAccount } from './localAuth'

export default function EmailVerificationView({
  email,
  onVerified,
  onSignOut,
}: {
  email: string
  onVerified: (account: LocalAccount) => void
  onSignOut: () => void
}) {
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
      setNotice('Un nouvel e-mail de vérification a été envoyé.')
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
      else setNotice('L’adresse n’est pas encore vérifiée. Ouvre le lien reçu par e-mail, puis réessaie.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible de vérifier le statut de l’adresse e-mail.')
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="email-verification-title">
        <div className="auth-brand" aria-hidden="true">N</div>
        <p className="auth-eyebrow">NovaCord · VÉRIFICATION DU COMPTE</p>
        <h1 id="email-verification-title">Vérifie ton adresse e-mail</h1>
        <p className="auth-description">
          Un lien de confirmation a été demandé pour <strong>{email}</strong>. Ouvre-le dans ta boîte de réception, puis reviens ici pour vérifier ton compte.
        </p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {notice && <p className="auth-verification-notice" role="status">{notice}</p>}
        <div className="auth-verification-actions">
          <button className="auth-submit" onClick={checkVerification} disabled={isChecking}>
            {isChecking ? <RefreshCw size={16} className="auth-spinning" /> : <CheckCircle2 size={16} />}
            J’ai vérifié mon adresse
          </button>
          <button className="auth-secondary" onClick={resend} disabled={isSending}>
            <Mail size={15} /> {isSending ? 'Envoi…' : 'Renvoyer le lien'}
          </button>
          <button className="auth-signout" onClick={onSignOut}><LogOut size={14} /> Changer de compte</button>
        </div>
      </section>
    </main>
  )
}

import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, LogIn, Sparkles, UserPlus } from 'lucide-react'
import { registerFirebaseAccount, signInFirebaseAccount } from './firebaseAuth'
import type { LocalAccount } from './localAuth'
import { useNovaCordLanguage } from './i18n'
import LanguagePicker from './LanguagePicker'

type AuthViewProps = {
  onAuthenticated: (account: LocalAccount) => void
  onVerificationRequired: (email: string) => void
  initialError?: string
}

export default function AuthView({ onAuthenticated, onVerificationRequired, initialError = '' }: AuthViewProps) {
  const { t } = useNovaCordLanguage()
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [nickname, setNickname] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(initialError)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const result = mode === 'sign-up'
        ? await registerFirebaseAccount({ email, username, nickname, password })
        : await signInFirebaseAccount(email, password)
      if (result.status === 'verification-required') onVerificationRequired(result.email)
      else onAuthenticated(result.account)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'La connexion a échoué. Réessaie.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const switchMode = (nextMode: 'sign-in' | 'sign-up') => {
    setMode(nextMode)
    setError('')
    setShowPassword(false)
  }

  return (
    <main className="auth-screen">
      <div className="auth-scene-overlay" aria-hidden="true">
        <div className="auth-neon-sign">NOVACORD</div>
        <div className="auth-floating-particle auth-floating-particle-one" />
        <div className="auth-floating-particle auth-floating-particle-two" />
        <div className="auth-floating-particle auth-floating-particle-three" />
      </div>
      <LanguagePicker />
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand" aria-hidden="true"><span>N</span></div>
        <p className="auth-eyebrow"><Sparkles size={11} /> NovaCord · {t('brand')}</p>
        <h1 id="auth-title">{t(mode === 'sign-up' ? 'createAccount' : 'welcome')}</h1>
        <p className="auth-description">
          {t(mode === 'sign-up' ? 'signupDescription' : 'loginDescription')}
        </p>
        <div className="auth-mode-switch" role="tablist" aria-label={t('brand')}>
          <button type="button" role="tab" aria-selected={mode === 'sign-in'} onClick={() => switchMode('sign-in')}>{t('signInTab')}</button>
          <button type="button" role="tab" aria-selected={mode === 'sign-up'} onClick={() => switchMode('sign-up')}>{t('signUpTab')}</button>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <label>
            {t('email')}
            <input
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          {mode === 'sign-up' && (
            <>
              <label>
                {t('username')}
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  minLength={3}
                  maxLength={24}
                  pattern="[A-Za-z0-9._]+"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  required
                />
                <small>{t('usernameHint')}</small>
              </label>
              <label>
                {t('displayName')}
                <input
                  type="text"
                  name="nickname"
                  autoComplete="nickname"
                  minLength={2}
                  maxLength={32}
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  required
                />
              </label>
            </>
          )}
          <label>
            {t('password')}
            <div className="auth-password-field">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={t(showPassword ? 'hidePassword' : 'showPassword')}
                title={t(showPassword ? 'hidePassword' : 'showPassword')}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {mode === 'sign-up' && <small>{t('passwordHint')}</small>}
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={isSubmitting}>
            {mode === 'sign-up' ? <UserPlus size={16} /> : <LogIn size={16} />}
            {isSubmitting ? t('wait') : t(mode === 'sign-up' ? 'submitSignup' : 'submitLogin')}
          </button>
        </form>
        <p className="auth-local-notice">{t('securityNotice')}</p>
        <footer className="auth-legal-footer" aria-label="Liens légaux">
          <a href="/privacy">{t('privacy')}</a>
          <a href="/terms">{t('terms')}</a>
        </footer>
      </section>
    </main>
  )
}

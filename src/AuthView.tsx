import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, LogIn, Sparkles, UserPlus } from 'lucide-react'
import { registerFirebaseAccount, signInFirebaseAccount } from './firebaseAuth'
import type { LocalAccount } from './localAuth'

type AuthViewProps = {
  onAuthenticated: (account: LocalAccount) => void
  onVerificationRequired: (email: string) => void
  initialError?: string
}

export default function AuthView({ onAuthenticated, onVerificationRequired, initialError = '' }: AuthViewProps) {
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
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand" aria-hidden="true"><span>N</span></div>
        <p className="auth-eyebrow"><Sparkles size={11} /> NovaCord · COMPTE SÉCURISÉ</p>
        <h1 id="auth-title">{mode === 'sign-up' ? 'Créer un compte' : 'Bienvenue'}</h1>
        <p className="auth-description">
          {mode === 'sign-up'
            ? 'Inscris-toi avec ton adresse e-mail et choisis ton identité.'
            : 'Connecte-toi pour retrouver ton profil dans ce navigateur.'}
        </p>
        <div className="auth-mode-switch" role="tablist" aria-label="Mode d’authentification">
          <button type="button" role="tab" aria-selected={mode === 'sign-in'} onClick={() => switchMode('sign-in')}>Connexion</button>
          <button type="button" role="tab" aria-selected={mode === 'sign-up'} onClick={() => switchMode('sign-up')}>Inscription</button>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <label>
            Adresse e-mail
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
                Nom d’utilisateur unique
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
                <small>3 à 24 lettres, chiffres, points ou tirets bas.</small>
              </label>
              <label>
                Pseudo affiché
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
            Mot de passe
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
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                title={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {mode === 'sign-up' && <small>Au moins 8 caractères.</small>}
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={isSubmitting}>
            {mode === 'sign-up' ? <UserPlus size={16} /> : <LogIn size={16} />}
            {isSubmitting ? 'Patiente…' : mode === 'sign-up' ? 'Créer mon compte' : 'Se connecter'}
          </button>
        </form>
        <p className="auth-local-notice">
          La connexion est gérée par Firebase. La vérification de l’adresse e-mail est nécessaire avant d’accéder au compte. La dernière adresse IP de connexion est conservée 30 jours et visible uniquement par le staff autorisé. Le profil et les préférences de l’application restent enregistrés dans ce navigateur.
        </p>
        <footer className="auth-legal-footer" aria-label="Liens légaux">
          <a href="/privacy">Confidentialité</a>
          <a href="/terms">Conditions d’utilisation</a>
          <a href="/legal">Mentions légales</a>
        </footer>
      </section>
    </main>
  )
}

import { useState } from 'react'
import { Languages } from 'lucide-react'
import { NOVACORD_LANGUAGES } from './languagePreferences'
import { useNovaCordLanguage } from './i18n'

export default function LanguagePicker() {
  const { language, setLanguage, t } = useNovaCordLanguage()
  const [error, setError] = useState('')

  return (
    <div className="auth-language-picker-wrap">
      <label className="auth-language-picker">
        <Languages size={15} aria-hidden="true" />
        <span>{t('language')}</span>
        <select
          aria-label={t('language')}
          value={language}
          onChange={(event) => {
            const selectedLanguage = NOVACORD_LANGUAGES.find((option) => option.code === event.target.value)
            if (!selectedLanguage) return
            try {
              setLanguage(selectedLanguage.code)
              setError('')
            } catch (caught) {
              console.error('Impossible d’enregistrer la langue choisie.', caught)
              setError(t('languageError'))
            }
          }}
        >
          {NOVACORD_LANGUAGES.map((option) => (
            <option key={option.code} value={option.code}>{option.label} ({option.code})</option>
          ))}
        </select>
      </label>
      {error && <p className="auth-language-error" role="alert">{error}</p>}
    </div>
  )
}

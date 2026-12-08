export const NOVACORD_LANGUAGES = [
  { code: 'fr', label: '🇫🇷 Français' },
  { code: 'en', label: '🇬🇧 English' },
  { code: 'es', label: '🇪🇸 Español' },
  { code: 'de', label: '🇩🇪 Deutsch' },
  { code: 'pt', label: '🇵🇹 Português' },
  { code: 'pt-BR', label: '🇧🇷 Português (Brasil)' },
  { code: 'it', label: '🇮🇹 Italiano' },
  { code: 'nl', label: '🇳🇱 Nederlands' },
  { code: 'ru', label: '🇷🇺 Русский' },
  { code: 'uk', label: '🇺🇦 Українська' },
  { code: 'pl', label: '🇵🇱 Polski' },
  { code: 'tr', label: '🇹🇷 Türkçe' },
  { code: 'ar', label: '🇸🇦 العربية' },
  { code: 'ja', label: '🇯🇵 日本語' },
  { code: 'ko', label: '🇰🇷 한국어' },
  { code: 'zh-CN', label: '🇨🇳 简体中文' },
  { code: 'zh-TW', label: '🇹🇼 繁體中文' },
  { code: 'hi', label: '🇮🇳 हिन्दी' },
  { code: 'id', label: '🇮🇩 Bahasa Indonesia' },
  { code: 'th', label: '🇹🇭 ไทย' },
  { code: 'vi', label: '🇻🇳 Tiếng Việt' },
  { code: 'el', label: '🇬🇷 Ελληνικά' },
  { code: 'sv', label: '🇸🇪 Svenska' },
  { code: 'da', label: '🇩🇰 Dansk' },
  { code: 'no', label: '🇳🇴 Norsk' },
  { code: 'fi', label: '🇫🇮 Suomi' },
  { code: 'cs', label: '🇨🇿 Čeština' },
  { code: 'ro', label: '🇷🇴 Română' },
  { code: 'hu', label: '🇭🇺 Magyar' },
  { code: 'hr', label: '🇭🇷 Hrvatski' },
  { code: 'he', label: '🇮🇱 עברית' },
] as const

export type NovaCordLanguage = typeof NOVACORD_LANGUAGES[number]['code']

export function isNovaCordLanguage(value: string): value is NovaCordLanguage {
  return NOVACORD_LANGUAGES.some((language) => language.code === value)
}

function languageStorageKey(userId: string): string {
  return `novacord:${userId}:language`
}

const selectedLanguageStorageKey = 'novacord:language'
const languageSetupCompletedKey = 'novacord:language-setup-completed'

export function readSelectedNovaCordLanguage(): NovaCordLanguage {
  try {
    const savedLanguage = localStorage.getItem(selectedLanguageStorageKey)
    return savedLanguage && isNovaCordLanguage(savedLanguage) ? savedLanguage : 'fr'
  } catch (error) {
    console.error('Impossible de lire la préférence de langue.', error)
    return 'fr'
  }
}

export function saveSelectedNovaCordLanguage(language: NovaCordLanguage): void {
  localStorage.setItem(selectedLanguageStorageKey, language)
}

export function hasCompletedNovaCordLanguageSetup(): boolean {
  if (typeof localStorage === 'undefined') return false
  try {
    return localStorage.getItem(languageSetupCompletedKey) === 'true'
  } catch (error) {
    console.error('Impossible de lire la configuration de langue.', error)
    return false
  }
}

export function completeNovaCordLanguageSetup(): void {
  localStorage.setItem(languageSetupCompletedKey, 'true')
}

export function readNovaCordLanguage(userId: string): NovaCordLanguage {
  try {
    const savedLanguage = localStorage.getItem(languageStorageKey(userId))
    return savedLanguage && isNovaCordLanguage(savedLanguage) ? savedLanguage : readSelectedNovaCordLanguage()
  } catch (error) {
    console.error('Impossible de lire la préférence de langue.', error)
    return 'fr'
  }
}

export function saveNovaCordLanguage(userId: string, language: NovaCordLanguage): void {
  localStorage.setItem(languageStorageKey(userId), language)
  saveSelectedNovaCordLanguage(language)
}

export function applyNovaCordLanguage(language: NovaCordLanguage): void {
  document.documentElement.lang = language
  document.documentElement.dir = language === 'ar' || language === 'he' ? 'rtl' : 'ltr'
}

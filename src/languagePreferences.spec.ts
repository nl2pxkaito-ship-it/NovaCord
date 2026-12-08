import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  NOVACORD_LANGUAGES,
  applyNovaCordLanguage,
  isNovaCordLanguage,
  readNovaCordLanguage,
  readSelectedNovaCordLanguage,
  saveNovaCordLanguage,
  saveSelectedNovaCordLanguage,
} from './languagePreferences'
import { translate, translationKeys } from './i18n'

describe('NovaCord language preferences', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('offers the 31 supported languages and rejects unknown codes', () => {
    expect(NOVACORD_LANGUAGES).toHaveLength(31)
    expect(NOVACORD_LANGUAGES.map(({ code }) => code)).toEqual([
      'fr', 'en', 'es', 'de', 'pt', 'pt-BR', 'it', 'nl', 'ru', 'uk', 'pl', 'tr', 'ar',
      'ja', 'ko', 'zh-CN', 'zh-TW', 'hi', 'id', 'th', 'vi', 'el', 'sv', 'da', 'no',
      'fi', 'cs', 'ro', 'hu', 'hr', 'he',
    ])
    expect(isNovaCordLanguage('pt-BR')).toBe(true)
    expect(isNovaCordLanguage('xx')).toBe(false)
  })

  it('stores a language for the browser and each account, with a French fallback', () => {
    const values = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    })

    saveNovaCordLanguage('account-one', 'zh-TW')
    saveNovaCordLanguage('account-two', 'ar')
    saveSelectedNovaCordLanguage('en')

    expect(readNovaCordLanguage('account-one')).toBe('zh-TW')
    expect(readNovaCordLanguage('account-two')).toBe('ar')
    expect(readSelectedNovaCordLanguage()).toBe('en')
    values.set('novacord:account-one:language', 'unsupported')
    expect(readNovaCordLanguage('account-one')).toBe('en')
  })

  it('has a complete authentication catalog and substitutes dynamic text', () => {
    expect(translationKeys.length).toBeGreaterThan(30)
    expect(translate('en', 'welcome')).toBe('Welcome')
    expect(translate('fr', 'verifyLead', { email: 'user@example.com' })).toContain('user@example.com')
  })

  it('translates the primary workspace navigation', () => {
    expect(translate('fr', 'createServer')).toBe('Créer un serveur')
    expect(translate('en', 'home')).toBe('Home')
    expect(translate('ar', 'settings')).toBe('الإعدادات')
  })

  it('translates the settings navigation in every supported language', () => {
    expect(translate('en', 'myAccount')).toBe('My account')
    expect(translate('ja', 'settingsTitle')).toBe('NovaCordの設定')
    expect(translate('en', 'identityTitle')).toBe('Account and identity')
    expect(translate('en', 'languagePreferenceDescription')).toContain('preferred NovaCord language')
    expect(translate('en', 'privateCall')).toBe('PRIVATE CALL')
    const callKeys = [
      'privateCall', 'incomingCall', 'outgoingCall', 'answerCall', 'declineCall', 'cancelCall',
      'hangUpCall', 'retryCall', 'minimizeCall', 'connectingCall', 'connectedCall',
      'reconnectCall', 'liveCall', 'disconnectedCall', 'shareScreen', 'stopSharing', 'hangUpAndLeave',
    ] as const
    const voiceKeys = [
      'voiceRoom', 'voiceParticipants', 'readyToJoin', 'joinVoiceDescription', 'voiceRoomCode',
      'copyRoomCode', 'codeCopied', 'leaveVoiceRoom', 'voiceSoundboard', 'openVoiceSoundboard',
      'closeVoiceSoundboard', 'addSound', 'voiceSoundboardDescription', 'enableMicrophone',
      'disableMicrophone', 'microphoneMuted', 'microphoneEnabled', 'enableCamera', 'disableCamera',
      'cameraEnabled', 'cameraDisabled', 'joinVoiceButton',
    ] as const
    const inviteKeys = [
      'inviteToJoin', 'membersSingular', 'membersPlural', 'createdOn', 'bannedFromServer',
      'joinServer', 'openServer', 'accessDenied', 'invitationLoading', 'invitationLoadFailed',
      'joinServerFailed',
    ] as const
    for (const { code } of NOVACORD_LANGUAGES) {
      expect(translate(code, 'settingsOverview')).not.toBe('')
      expect(translate(code, 'identityTitle')).not.toBe('')
      expect(translate(code, 'updatePending')).not.toBe('')
      expect(translate(code, 'languagePreferenceDescription')).not.toBe('')
      for (const key of callKeys) expect(translate(code, key)).not.toBe('')
      for (const key of voiceKeys) expect(translate(code, key)).not.toBe('')
      for (const key of inviteKeys) expect(translate(code, key)).not.toBe('')
      expect(translate(code, 'createdOn', { date: 'DATE' })).toContain('DATE')
    }
  })

  it('sets right-to-left direction only for Arabic and Hebrew', () => {
    const documentElement = { lang: '', dir: '' }
    vi.stubGlobal('document', { documentElement })

    applyNovaCordLanguage('ar')
    expect(documentElement).toEqual({ lang: 'ar', dir: 'rtl' })
    applyNovaCordLanguage('fr')
    expect(documentElement).toEqual({ lang: 'fr', dir: 'ltr' })
  })
})

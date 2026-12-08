import { useEffect, useState } from 'react'
import { fetchFirebaseAccountStatus, formatFirebaseAccountStatusError, getFirebaseIdToken, requestFirebaseBackend, type FirebaseAccountStatus } from './firebaseAuth'
import { subscribeFirebasePublicProfile, updateFirebaseGameActivity } from './socialMessaging'
import { NOVACORD_LANGUAGES, isNovaCordLanguage, saveNovaCordLanguage, type NovaCordLanguage } from './languagePreferences'
import { useNovaCordLanguage } from './i18n'

type SettingsPage = 'privacy' | 'messaging' | 'notifications' | 'games' | 'language'
type Visibility = 'friends-and-servers' | 'small-servers' | 'friends-only'
type MediaFilter = 'blur' | 'show' | 'block'
type SpamFilter = 'all' | 'non-friends' | 'none'
type GameMessageVisibility = 'all' | 'same-game' | 'none'

export type NovaCordGame = { id: string; name: string; icon: string; accent: string }

export const NOVACORD_GAME_CATALOG: NovaCordGame[] = [
  { id: 'minecraft', name: 'Minecraft', icon: '🟩', accent: '#64a85a' },
  { id: 'fortnite', name: 'Fortnite', icon: '⚡', accent: '#6759d9' },
  { id: 'valorant', name: 'Valorant', icon: 'V', accent: '#ef5f6b' },
  { id: 'roblox', name: 'Roblox', icon: '◼', accent: '#e0e3ea' },
  { id: 'league-of-legends', name: 'League of Legends', icon: 'LoL', accent: '#b99a67' },
  { id: 'gta-v', name: 'Grand Theft Auto V', icon: 'V', accent: '#5fb0a6' },
  { id: 'rocket-league', name: 'Rocket League', icon: 'RL', accent: '#6ba7df' },
  { id: 'apex-legends', name: 'Apex Legends', icon: 'A', accent: '#d95c59' },
  { id: 'genshin-impact', name: 'Genshin Impact', icon: '✦', accent: '#89a9c9' },
  { id: 'call-of-duty', name: 'Call of Duty', icon: 'COD', accent: '#8f9a72' },
]

type AccountPreferences = {
  improveNovaCord: boolean
  personalizeNovaCord: boolean
  activityAds: boolean
  thirdPartyAds: boolean
  discoveryMessages: boolean
  profileVisibility: Visibility
  shareProfileUpdates: boolean
  activitySharing: boolean
  voiceVerification: boolean
  filterFriendsMedia: MediaFilter
  filterOtherMedia: MediaFilter
  filterServerMedia: MediaFilter
  allowAgeRestrictedContent: boolean
  spamFilter: SpamFilter
  allowServerDirectMessages: boolean
  allowMessageRequests: boolean
  friendRequestsFromEveryone: boolean
  friendRequestsFromMutuals: boolean
  friendRequestsFromServerMembers: boolean
  personalizedFriendRequests: boolean
  gameMessages: boolean
  gameInvites: boolean
  gameMessageVisibility: GameMessageVisibility
  selectedGame: string
  blockedUserIds: string[]
  desktopNotifications: boolean
  soundNotifications: boolean
  unreadBadges: boolean
}

const defaultPreferences: AccountPreferences = {
  improveNovaCord: true,
  personalizeNovaCord: true,
  activityAds: true,
  thirdPartyAds: true,
  discoveryMessages: false,
  profileVisibility: 'friends-and-servers',
  shareProfileUpdates: true,
  activitySharing: true,
  voiceVerification: false,
  filterFriendsMedia: 'blur',
  filterOtherMedia: 'block',
  filterServerMedia: 'blur',
  allowAgeRestrictedContent: false,
  spamFilter: 'all',
  allowServerDirectMessages: true,
  allowMessageRequests: true,
  friendRequestsFromEveryone: true,
  friendRequestsFromMutuals: true,
  friendRequestsFromServerMembers: true,
  personalizedFriendRequests: false,
  gameMessages: true,
  gameInvites: true,
  gameMessageVisibility: 'all',
  selectedGame: '',
  blockedUserIds: [],
  desktopNotifications: true,
  soundNotifications: true,
  unreadBadges: true,
}

const preferenceKeys = Object.keys(defaultPreferences) as (keyof AccountPreferences)[]

function isAccountPreferences(value: unknown): value is AccountPreferences {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const preferences = value as Record<string, unknown>
  return preferenceKeys.every((key) => (
    key === 'blockedUserIds'
      ? Array.isArray(preferences[key]) && preferences[key].every((item) => typeof item === 'string')
      : typeof preferences[key] === 'boolean'
        || (key === 'profileVisibility' && ['friends-and-servers', 'small-servers', 'friends-only'].includes(String(preferences[key])))
        || (['filterFriendsMedia', 'filterOtherMedia', 'filterServerMedia'].includes(key) && ['blur', 'show', 'block'].includes(String(preferences[key])))
        || (key === 'spamFilter' && ['all', 'non-friends', 'none'].includes(String(preferences[key])))
        || (key === 'gameMessageVisibility' && ['all', 'same-game', 'none'].includes(String(preferences[key])))
        || (key === 'selectedGame' && (typeof preferences[key] === 'string'))
  ))
}

function readPreferences(key: string): AccountPreferences {
  try {
    const saved = localStorage.getItem(key)
    if (!saved) return defaultPreferences
    const parsed: unknown = JSON.parse(saved)
    if (!isAccountPreferences(parsed)) throw new Error('Les préférences du compte ne sont pas valides.')
    return parsed
  } catch (error) {
    console.error('Impossible de lire les préférences du compte.', error)
    return defaultPreferences
  }
}

function preferenceStorageKey(userId: string): string {
  return `novacord:${userId}:account-preferences`
}

function SettingsSwitch({
  title,
  description,
  checked,
  onChange,
  disabled = false,
}: {
  title: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="settings-pref-row">
      <span><strong>{title}</strong>{description && <small>{description}</small>}</span>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}

function SettingsRadio<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string
  value: T
  options: { value: T; title: string; description?: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="settings-radio-list">
      {options.map((option) => (
        <label className="settings-radio-option" key={option.value}>
          <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
          <span><strong>{option.title}</strong>{option.description && <small>{option.description}</small>}</span>
        </label>
      ))}
    </div>
  )
}

export function AccountSettingsExtras({
  page,
  userId,
  gameUserId,
  friends,
  blockedUserIds,
  onBlockUser,
  onUnblockUser,
}: {
  page: SettingsPage
  userId: string
  gameUserId: string
  friends: { id: string; name: string; handle: string }[]
  blockedUserIds: string[]
  onBlockUser: (targetUid: string) => Promise<void>
  onUnblockUser: (targetUid: string) => Promise<void>
}) {
  const storageKey = preferenceStorageKey(userId)
  const [preferences, setPreferences] = useState(() => readPreferences(storageKey))
  const [storageNotice, setStorageNotice] = useState('')

  const updatePreference = <K extends keyof AccountPreferences>(key: K, value: AccountPreferences[K]) => {
    const updatedPreferences = { ...preferences, [key]: value }
    setPreferences(updatedPreferences)
    try {
      localStorage.setItem(storageKey, JSON.stringify(updatedPreferences))
      setStorageNotice('')
    } catch (error) {
      console.error('Impossible d’enregistrer les préférences du compte.', error)
      setStorageNotice('Impossible d’enregistrer ces réglages dans ce navigateur.')
    }
  }

  return (
    <div className="account-settings-content account-settings-extra">
      {page === 'privacy' && (
        <PrivacySettings preferences={preferences} updatePreference={updatePreference} />
      )}
      {page === 'messaging' && (
        <MessagingSettings
          preferences={preferences}
          updatePreference={updatePreference}
          friends={friends}
          blockedUserIds={blockedUserIds}
          onBlockUser={onBlockUser}
          onUnblockUser={onUnblockUser}
        />
      )}
      {page === 'notifications' && (
        <NotificationSettings preferences={preferences} updatePreference={updatePreference} />
      )}
      {page === 'games' && <GameActivitySettings userId={gameUserId} />}
      {page === 'language' && <LanguageSettings key={userId} userId={userId} />}
      {storageNotice && <p className="settings-storage-notice" role="alert">{storageNotice}</p>}
    </div>
  )
}

function LanguageSettings({ userId }: { userId: string }) {
  const { language, setLanguage, t } = useNovaCordLanguage()
  const [storageError, setStorageError] = useState('')

  const selectLanguage = (nextLanguage: NovaCordLanguage) => {
    try {
      saveNovaCordLanguage(userId, nextLanguage)
      setLanguage(nextLanguage)
      setStorageError('')
    } catch (error) {
      console.error('Impossible d’enregistrer la préférence de langue.', error)
      setStorageError(t('languageError'))
    }
  }

  return (
    <section className="account-settings-section">
      <h1>{t('language')}</h1>
      <p className="settings-page-description">{t('languagePreferenceDescription')}</p>
      <label className="settings-select-row" htmlFor="novacord-language">
        {t('language')}
        <select
          id="novacord-language"
          value={language}
          onChange={(event) => {
            if (isNovaCordLanguage(event.target.value)) selectLanguage(event.target.value)
          }}
        >
          {NOVACORD_LANGUAGES.map((option) => (
            <option key={option.code} value={option.code}>{option.label} ({option.code})</option>
          ))}
        </select>
      </label>
      {storageError && <p className="settings-storage-notice" role="alert">{storageError}</p>}
    </section>
  )
}

export function GameSelection({ selectedGame, disabled, onSelect }: {
  selectedGame: string
  disabled: boolean
  onSelect: (gameId: string) => void
}) {
  const { t } = useNovaCordLanguage()

  return (
    <>
      <div className="game-selection-grid" role="group" aria-label={t('gameActivity')}>
        {NOVACORD_GAME_CATALOG.map((game) => (
          <button
            type="button"
            key={game.id}
            aria-pressed={selectedGame === game.id}
            disabled={disabled}
            className={selectedGame === game.id ? 'selected' : ''}
            onClick={() => onSelect(game.id)}
          >
            <span style={{ background: `${game.accent}22`, color: game.accent }}>{game.icon}</span>
            <strong>{game.name}</strong>
            {selectedGame === game.id && <b>Joue actuellement</b>}
          </button>
        ))}
      </div>
      <button type="button" className="game-selection-clear" disabled={disabled || !selectedGame} onClick={() => onSelect('')}>
        Ne plus afficher de jeu
      </button>
    </>
  )
}

function GameActivitySettings({ userId }: { userId: string }) {
  const { t } = useNovaCordLanguage()
  const novaCordOwnerUid = '60Px00unZucT52b2DDAONEsqNj32'
  const canDownloadDesktopApp = userId === novaCordOwnerUid
  const [selectedGame, setSelectedGame] = useState('')
  const [desktopEnabled, setDesktopEnabled] = useState(false)
  const [desktopActivityName, setDesktopActivityName] = useState('')
  const [desktopActivityKind, setDesktopActivityKind] = useState<'game' | 'app' | ''>('')
  const [desktopUsageSeconds, setDesktopUsageSeconds] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => subscribeFirebasePublicProfile(userId, (profile) => {
    setSelectedGame(profile.gameId ?? '')
    setDesktopEnabled(profile.desktopActivityEnabled === true)
    setDesktopActivityName(profile.desktopActivityName ?? '')
    setDesktopActivityKind(profile.desktopActivityKind ?? '')
    setDesktopUsageSeconds(typeof profile.desktopUsageSeconds === 'number' ? profile.desktopUsageSeconds : 0)
    setLoading(false)
  }, (subscriptionError) => {
    console.error('Impossible de synchroniser l’activité de jeu.', subscriptionError)
    setError('Impossible de charger le jeu affiché sur ton profil.')
    setUnavailable(true)
    setLoading(false)
  }), [userId])

  const selectGame = async (gameId: string) => {
    const game = NOVACORD_GAME_CATALOG.find((item) => item.id === gameId)
    if (gameId && !game) {
      setError('Ce jeu ne figure pas dans le catalogue.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updateFirebaseGameActivity(gameId, game?.name ?? '')
    } catch (saveError) {
      console.error('Impossible de publier l’activité de jeu.', saveError)
      setError('Impossible de modifier le jeu affiché. Réessaie.')
    } finally {
      setSaving(false)
    }
  }

  const setDesktopActivitySharing = async (enabled: boolean) => {
    setSaving(true)
    setError('')
    try {
      await requestFirebaseBackend('/api/backend/desktop-activity', { action: 'set-enabled', enabled })
      setDesktopEnabled(enabled)
    } catch (saveError) {
      console.error('Impossible de modifier le partage d’activité desktop.', saveError)
      setError(saveError instanceof Error ? saveError.message : 'Impossible de modifier le partage d’activité.')
    } finally {
      setSaving(false)
    }
  }

  const downloadDesktopApp = async () => {
    if (!canDownloadDesktopApp) return
    setSaving(true)
    setError('')
    try {
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')
        || 'https://novacord-api.nexdeskai-support.workers.dev'
      const token = await getFirebaseIdToken()
      const response = await fetch(`${apiBaseUrl}/download/NovaCord-Desktop-Setup.exe`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw new Error(body && typeof body.error === 'string' ? body.error : 'Téléchargement refusé.')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'NovaCord-Desktop-Setup.exe'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (downloadError) {
      console.error('Impossible de télécharger NovaCord Desktop.', downloadError)
      setError(downloadError instanceof Error ? downloadError.message : 'Impossible de télécharger NovaCord Desktop.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="account-settings-section">
      <h1>{t('gameActivity')}</h1>
      <p className="settings-page-description">Choisis manuellement le jeu que les autres peuvent voir sur ton profil et dans les widgets de tes amis. Un seul jeu est affiché à la fois.</p>
      <p className="settings-page-description">La sélection manuelle reste disponible. Avec l’agent desktop autorisé, NovaCord peut remplacer automatiquement cette sélection selon l’application ou le jeu actif.</p>
      {canDownloadDesktopApp && (
        <div className="settings-pref-row">
          <span>
            <strong>Application desktop NovaCord</strong>
            <small>Installe l’application, connecte ton compte NovaCord et active ensuite le partage.</small>
          </span>
          <button
            type="button"
            className="settings-download-link"
            disabled={saving}
            onClick={() => void downloadDesktopApp()}
          >
            Télécharger
          </button>
        </div>
      )}
      <div className="settings-pref-row">
        <span>
          <strong>Détection depuis l’agent desktop</strong>
          <small>Autorise seulement cet ordinateur à publier l’application ou le jeu actif.</small>
        </span>
        <input
          type="checkbox"
          checked={desktopEnabled}
          disabled={loading || saving}
          onChange={(event) => void setDesktopActivitySharing(event.target.checked)}
        />
      </div>
      {desktopEnabled && desktopActivityName && (
        <p className="settings-page-description">
          Activité détectée : <strong>{desktopActivityKind === 'game' ? 'Joue à ' : 'Utilise '}{desktopActivityName}</strong>
          {desktopUsageSeconds > 0 ? ` — ${Math.max(1, Math.round(desktopUsageSeconds / 60))} min aujourd’hui` : ''}
        </p>
      )}
      {loading && <p role="status">Chargement du jeu affiché…</p>}
      {saving && <p role="status">Enregistrement du jeu…</p>}
      {error && <p className="settings-storage-notice" role="alert">{error}</p>}
      <GameSelection selectedGame={selectedGame} disabled={loading || saving || unavailable} onSelect={(gameId) => void selectGame(gameId)} />
    </section>
  )
}

function PrivacySettings({
  preferences,
  updatePreference,
}: {
  preferences: AccountPreferences
  updatePreference: <K extends keyof AccountPreferences>(key: K, value: AccountPreferences[K]) => void
}) {
  const { t } = useNovaCordLanguage()
  const [showDataDialog, setShowDataDialog] = useState(false)

  return (
    <>
      <h1>{t('privacySettings')}</h1>
      <p className="settings-local-notice">Ces choix sont enregistrés dans ce navigateur. Ils ne modifient pas encore la visibilité du profil côté serveur.</p>
      <section className="account-settings-section">
        <h2>Confidentialité du profil</h2>
        <p className="settings-page-description">Choisis qui peut consulter ton profil complet.</p>
        <SettingsRadio
          name="profile-visibility"
          value={preferences.profileVisibility}
          onChange={(value) => updatePreference('profileVisibility', value)}
          options={[
            { value: 'friends-and-servers', title: 'Ami(e)s et tous les serveurs', description: 'Ton profil complet est visible par tes ami(e)s et les serveurs que tu rejoins.' },
            { value: 'small-servers', title: 'Ami(e)s et petits serveurs uniquement', description: 'Ton profil complet est visible sur les serveurs de 200 membres ou moins.' },
            { value: 'friends-only', title: 'Ami(e)s uniquement', description: 'Toutes les autres personnes voient une version limitée.' },
          ]}
        />
        <SettingsSwitch
          title="Partager quand je mets mon profil à jour"
          description="Autorise tes ami(e)s à recevoir une notification lorsque tu modifies ton profil."
          checked={preferences.shareProfileUpdates}
          onChange={(value) => updatePreference('shareProfileUpdates', value)}
        />
        <SettingsSwitch
          title="Partager mon activité"
          description="Ce réglage n’est pas encore appliqué. Pour masquer un jeu, utilise Activité de jeu."
          checked={preferences.activitySharing}
          onChange={(value) => updatePreference('activitySharing', value)}
        />
      </section>
      <section className="account-settings-section">
        <h2>Confidentialité des activités</h2>
        <p className="settings-page-description">Contrôle si ton activité est visible par tes contacts.</p>
        <SettingsSwitch
          title="Afficher mon activité actuelle"
          description="Ce réglage n’est pas encore appliqué. Pour masquer un jeu, utilise Activité de jeu."
          checked={preferences.activitySharing}
          onChange={(value) => updatePreference('activitySharing', value)}
        />
      </section>
      <section className="account-settings-section">
        <h2>Chiffrement de bout en bout vocal</h2>
        <SettingsSwitch
          title="Activer les codes de vérification permanents"
          description="Le contrôle des appareils vocaux sera disponible quand les appels en ligne seront connectés."
          checked={preferences.voiceVerification}
          onChange={(value) => updatePreference('voiceVerification', value)}
        />
      </section>
      <section className="account-settings-section">
        <h2>Utilisation des données</h2>
        <p className="settings-page-description">Choisis comment NovaCord utilise les informations de ton compte.</p>
        <button className="settings-open-data-dialog" onClick={() => setShowDataDialog(true)}>Comment NovaCord utilise mes données</button>
      </section>
      {showDataDialog && (
        <div className="settings-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowDataDialog(false) }}>
          <section className="settings-data-dialog" role="dialog" aria-modal="true" aria-labelledby="data-dialog-title">
            <button className="settings-dialog-close" aria-label="Fermer" onClick={() => setShowDataDialog(false)}>×</button>
            <h2 id="data-dialog-title">Comment NovaCord utilise mes données</h2>
            <p>Les préférences ci-dessous sont enregistrées localement. Les options de personnalisation ne transmettent pas de données publicitaires.</p>
            <SettingsSwitch
              title="Utiliser les données pour que NovaCord fonctionne"
              description="Les données de compte et les messages sont nécessaires aux fonctions de base."
              checked
              disabled
              onChange={() => undefined}
            />
            <SettingsSwitch
              title="Utiliser les données pour améliorer NovaCord"
              checked={preferences.improveNovaCord}
              onChange={(value) => updatePreference('improveNovaCord', value)}
            />
            <SettingsSwitch
              title="Utiliser mes données pour personnaliser mon expérience"
              checked={preferences.personalizeNovaCord}
              onChange={(value) => updatePreference('personalizeNovaCord', value)}
            />
            <SettingsSwitch
              title="Utiliser mon activité pour personnaliser du contenu sponsorisé"
              checked={preferences.activityAds}
              onChange={(value) => updatePreference('activityAds', value)}
            />
            <SettingsSwitch
              title="Utiliser des données tierces pour personnaliser du contenu sponsorisé"
              checked={preferences.thirdPartyAds}
              onChange={(value) => updatePreference('thirdPartyAds', value)}
            />
            <SettingsSwitch
              title="Afficher le contenu des messages issus des salons Découverte sur les pages web"
              checked={preferences.discoveryMessages}
              onChange={(value) => updatePreference('discoveryMessages', value)}
            />
          </section>
        </div>
      )}
    </>
  )
}

function MessagingSettings({
  preferences,
  updatePreference,
  friends,
  blockedUserIds,
  onBlockUser,
  onUnblockUser,
}: {
  preferences: AccountPreferences
  updatePreference: <K extends keyof AccountPreferences>(key: K, value: AccountPreferences[K]) => void
  friends: { id: string; name: string; handle: string }[]
  blockedUserIds: string[]
  onBlockUser: (targetUid: string) => Promise<void>
  onUnblockUser: (targetUid: string) => Promise<void>
}) {
  const { t } = useNovaCordLanguage()
  const [section, setSection] = useState<'content' | 'spam' | 'direct' | 'requests' | 'games' | 'blocked'>('content')
  const [friendToBlock, setFriendToBlock] = useState('')
  const [blockActionError, setBlockActionError] = useState('')
  const [pendingBlockUid, setPendingBlockUid] = useState('')
  const sections = [
    { id: 'content', label: 'Filtres de contenu' },
    { id: 'spam', label: 'Filtres de spam' },
    { id: 'direct', label: 'Messages privés' },
    { id: 'requests', label: 'Demandes d’amis' },
    { id: 'games', label: 'Jeux connectés' },
    { id: 'blocked', label: 'Ignorer et bloquer' },
  ] as const
  const blockFriend = async () => {
    if (!friendToBlock) return
    setPendingBlockUid(friendToBlock)
    setBlockActionError('')
    try {
      await onBlockUser(friendToBlock)
      setFriendToBlock('')
    } catch (error) {
      setBlockActionError(error instanceof Error ? error.message : 'Impossible de bloquer ce compte.')
    } finally {
      setPendingBlockUid('')
    }
  }

  const unblockUser = async (targetUid: string) => {
    setPendingBlockUid(targetUid)
    setBlockActionError('')
    try {
      await onUnblockUser(targetUid)
    } catch (error) {
      setBlockActionError(error instanceof Error ? error.message : 'Impossible de débloquer ce compte.')
    } finally {
      setPendingBlockUid('')
    }
  }

  return (
    <div className="messaging-settings">
      <h1>{t('messagingSettings')}</h1>
      <nav className="messaging-settings-tabs" aria-label={t('messagingSettings')}>
        {sections.map((item) => (
          <button key={item.id} className={section === item.id ? 'active' : ''} onClick={() => setSection(item.id)}>{item.label}</button>
        ))}
      </nav>
      <p className="settings-local-notice">Ces réglages sont enregistrés dans ce navigateur. Les filtres et permissions ne sont pas encore appliqués aux messages en ligne.</p>
      <div className="messaging-settings-content">
        {section === 'content' && (
          <>
            <h2>Filtres de contenu</h2>
            <p className="settings-page-description">Choisis comment afficher les médias sensibles.</p>
            <MediaFilterSelect label="Messages privés des amis" value={preferences.filterFriendsMedia} onChange={(value) => updatePreference('filterFriendsMedia', value)} />
            <MediaFilterSelect label="Messages privés d’autres personnes" value={preferences.filterOtherMedia} onChange={(value) => updatePreference('filterOtherMedia', value)} />
            <MediaFilterSelect label="Messages dans les salons de serveur" value={preferences.filterServerMedia} onChange={(value) => updatePreference('filterServerMedia', value)} />
            <SettingsSwitch
              title="Autoriser l’accès aux commandes réservées aux adultes dans les messages privés"
              description="Cette option ne sera active qu’après une vérification d’âge."
              checked={preferences.allowAgeRestrictedContent}
              onChange={(value) => updatePreference('allowAgeRestrictedContent', value)}
            />
          </>
        )}
        {section === 'spam' && (
          <>
            <h2>Filtres de spam</h2>
            <p className="settings-page-description">Choisis le niveau de filtrage souhaité pour les messages indésirables.</p>
            <SettingsRadio
              name="spam-filter"
              value={preferences.spamFilter}
              onChange={(value) => updatePreference('spamFilter', value)}
              options={[
                { value: 'all', title: 'Filtrer tous les spams' },
                { value: 'non-friends', title: 'Filtrer les messages des personnes qui ne sont pas mes amis', description: 'Option recommandée.' },
                { value: 'none', title: 'Ne pas filtrer les spams' },
              ]}
            />
          </>
        )}
        {section === 'direct' && (
          <>
            <h2>Permissions des messages privés</h2>
            <label className="settings-select-row">Serveur sélectionné
              <select aria-label="Serveur pour les permissions de messages privés">
                <option>Tous les serveurs</option>
              </select>
            </label>
            <SettingsSwitch title="Messages privés" description="Autoriser les messages des membres de serveurs." checked={preferences.allowServerDirectMessages} onChange={(value) => updatePreference('allowServerDirectMessages', value)} />
            <SettingsSwitch title="Demandes de message" description="Filtrer les messages des personnes que tu ne connais pas." checked={preferences.allowMessageRequests} onChange={(value) => updatePreference('allowMessageRequests', value)} />
          </>
        )}
        {section === 'requests' && (
          <>
            <h2>Permissions des demandes d’amis</h2>
            <p className="settings-page-description">Choisis qui peut t’envoyer une demande d’ami.</p>
            <SettingsSwitch title="Tout le monde" checked={preferences.friendRequestsFromEveryone} onChange={(value) => updatePreference('friendRequestsFromEveryone', value)} />
            <SettingsSwitch title="Amis d’amis" checked={preferences.friendRequestsFromMutuals} onChange={(value) => updatePreference('friendRequestsFromMutuals', value)} />
            <SettingsSwitch title="Membres du serveur" description="Les membres peuvent envoyer une demande depuis les serveurs que tu autorises." checked={preferences.friendRequestsFromServerMembers} onChange={(value) => updatePreference('friendRequestsFromServerMembers', value)} />
            <SettingsSwitch title="Afficher les messages personnalisés" checked={preferences.personalizedFriendRequests} onChange={(value) => updatePreference('personalizedFriendRequests', value)} />
          </>
        )}
        {section === 'games' && (
          <>
            <h2>Messagerie dans les jeux connectés</h2>
            <p className="settings-page-description">Gère les messages et invitations liés à tes jeux connectés.</p>
            <SettingsSwitch title="Autoriser les amis des jeux à m’envoyer des messages privés et des invitations" checked={preferences.gameMessages} onChange={(value) => updatePreference('gameMessages', value)} />
            <SettingsSwitch title="Afficher les messages privés dans les jeux" checked={preferences.gameInvites} onChange={(value) => updatePreference('gameInvites', value)} />
            <SettingsRadio
              name="game-message-visibility"
              value={preferences.gameMessageVisibility}
              onChange={(value) => updatePreference('gameMessageVisibility', value)}
              options={[
                { value: 'all', title: 'Afficher tous les MP' },
                { value: 'same-game', title: 'Afficher uniquement les MP des personnes qui jouent aussi au jeu' },
                { value: 'none', title: 'N’afficher aucun MP' },
              ]}
            />
            <h3>Applications autorisées</h3>
            <p className="settings-page-description">Aucune application externe n’est actuellement connectée.</p>
          </>
        )}
        {section === 'blocked' && (
          <>
            <h2>Ignorer et bloquer</h2>
            <p className="settings-page-description">Les comptes bloqués ne peuvent plus t’envoyer de demandes d’amis ni de messages privés. Le blocage est synchronisé avec ton compte.</p>
            <div className="blocked-user-add">
              <select aria-label="Choisir un ami à bloquer" value={friendToBlock} onChange={(event) => setFriendToBlock(event.target.value)}>
                <option value="">Choisir un profil…</option>
                {friends.filter((friend) => !blockedUserIds.includes(friend.id)).map((friend) => (
                  <option key={friend.id} value={friend.id}>{friend.name} · @{friend.handle}</option>
                ))}
              </select>
              <button disabled={!friendToBlock || pendingBlockUid !== ''} onClick={() => void blockFriend()}>
                {pendingBlockUid === friendToBlock ? 'Blocage…' : 'Bloquer'}
              </button>
            </div>
            <div className="blocked-users-list">
              <strong>Comptes bloqués · {blockedUserIds.length}</strong>
              {blockedUserIds.length === 0 && <p>Aucun compte bloqué.</p>}
              {blockedUserIds.map((id) => {
                const friend = friends.find((item) => item.id === id)
                return (
                  <div className="blocked-user-row" key={id}>
                    <span><strong>{friend?.name ?? 'Profil local'}</strong><small>{friend ? `@${friend.handle}` : id}</small></span>
                    <button disabled={pendingBlockUid !== ''} onClick={() => void unblockUser(id)}>
                      {pendingBlockUid === id ? 'Déblocage…' : 'Débloquer'}
                    </button>
                  </div>
                )
              })}
            </div>
            {blockActionError && <p className="settings-storage-notice" role="alert">{blockActionError}</p>}
          </>
        )}
      </div>
    </div>
  )
}

function MediaFilterSelect({ label, value, onChange }: { label: string; value: MediaFilter; onChange: (value: MediaFilter) => void }) {
  return (
    <label className="settings-select-row">{label}
      <select value={value} onChange={(event) => {
        if (event.target.value === 'blur' || event.target.value === 'show' || event.target.value === 'block') onChange(event.target.value)
      }}>
        <option value="blur">Flou</option>
        <option value="show">Afficher</option>
        <option value="block">Bloquer</option>
      </select>
    </label>
  )
}

function NotificationSettings({
  preferences,
  updatePreference,
}: {
  preferences: AccountPreferences
  updatePreference: <K extends keyof AccountPreferences>(key: K, value: AccountPreferences[K]) => void
}) {
  const { t } = useNovaCordLanguage()

  return (
    <>
      <h1>{t('notificationSettings')}</h1>
      <section className="account-settings-section">
        <h2>Préférences de notification</h2>
        <SettingsSwitch title="Notifications sur le bureau" checked={preferences.desktopNotifications} onChange={(value) => updatePreference('desktopNotifications', value)} />
        <SettingsSwitch title="Sons de notification" checked={preferences.soundNotifications} onChange={(value) => updatePreference('soundNotifications', value)} />
        <SettingsSwitch title="Badge de messages non lus" checked={preferences.unreadBadges} onChange={(value) => updatePreference('unreadBadges', value)} />
      </section>
      <p className="settings-page-description">Ces préférences sont enregistrées dans ce navigateur. Active les notifications bureau depuis le bouton cloche. Un onglet NovaCord ouvert doit rester actif pour recevoir les notifications.</p>
    </>
  )
}

const accountStatusSteps: { id: FirebaseAccountStatus['level']; title: string; description: string }[] = [
  { id: 'good', title: 'C’est tout bon !', description: 'Aucune infraction active.' },
  { id: 'limited', title: 'Limité', description: 'Une infraction active.' },
  { id: 'very-limited', title: 'Très limité', description: 'Deux infractions actives.' },
  { id: 'at-risk', title: 'En danger', description: 'Trois infractions actives.' },
  { id: 'suspended', title: 'Suspendu', description: 'Compte désactivé définitivement.' },
]

export function AccountStatusSection({ userId }: { userId: string }) {
  const [status, setStatus] = useState<FirebaseAccountStatus | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshVersion, setRefreshVersion] = useState(0)

  useEffect(() => {
    let active = true
    void fetchFirebaseAccountStatus().then((result) => {
      if (active) {
        setStatus(result)
        setError('')
      }
    }).catch((loadError: unknown) => {
      console.error('Impossible de charger le statut du compte Firebase.', loadError)
      if (active) setError(formatFirebaseAccountStatusError(loadError))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [refreshVersion, userId])

  const level = status?.level ?? 'good'
  const currentStep = accountStatusSteps.findIndex((step) => step.id === level)
  const activeInfractions = status?.infractions.filter((infraction) => infraction.active) ?? []
  const expiredInfractions = status?.infractions.filter((infraction) => !infraction.active && infraction.type === 'warning') ?? []

  return (
    <section className="account-settings-section account-status-section" id="account-status">
      <div className="account-status-heading">
        <div><h2>Statut du compte</h2><p>Le niveau évolue selon les sanctions appliquées par l’équipe de modération.</p></div>
        <button onClick={() => { setLoading(true); setRefreshVersion((version) => version + 1) }} disabled={loading}>Actualiser</button>
      </div>
      {loading && <p role="status">Chargement du statut sécurisé…</p>}
      {error && <p className="settings-load-error" role="alert">{error}</p>}
      {status && (
        <>
          <div className={`account-status-summary ${status.permanentlySuspended ? 'suspended' : ''}`}>
            <div className="account-status-avatar">{status.permanentlySuspended ? '!' : '◈'}</div>
            <div><strong>Ton compte est <span>{accountStatusSteps[currentStep]?.title.replace(' !', '')}</span></strong>
              <small>{status.permanentlySuspended ? 'Ce compte est suspendu définitivement et désactivé dans Firebase Auth.' : accountStatusSteps[currentStep]?.description}</small>
            </div>
          </div>
          <div className="account-status-steps">
            {accountStatusSteps.map((step, index) => (
              <div className={index === currentStep ? 'current' : index < currentStep ? 'passed' : ''} key={step.id}>
                <i>{index < currentStep ? '✓' : index + 1}</i><span>{step.title.replace(' !', '')}</span>
              </div>
            ))}
          </div>
          <div className="account-status-infraction-group">
            <strong>Infractions actives — {activeInfractions.length}</strong>
            <p>Les infractions actives déterminent le statut du compte.</p>
            {activeInfractions.length === 0 && <small>Aucune infraction active.</small>}
            {activeInfractions.map((infraction) => (
              <article key={infraction.id}>
                <strong>{infraction.type === 'suspension' ? 'Suspension définitive' : 'Avertissement'}</strong>
                <p>{infraction.reason}</p>
                {infraction.createdAt && <time>{new Date(infraction.createdAt).toLocaleString('fr-FR')}</time>}
              </article>
            ))}
          </div>
          <div className="account-status-infraction-group expired">
            <strong>Infractions expirées — {expiredInfractions.length}</strong>
            <p>Ces infractions ne font plus évoluer le statut.</p>
            {expiredInfractions.map((infraction) => (
              <article key={infraction.id}>
                <strong>Avertissement expiré</strong>
                <p>{infraction.reason}</p>
                {infraction.expiredAt && <time>{new Date(infraction.expiredAt).toLocaleString('fr-FR')}</time>}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

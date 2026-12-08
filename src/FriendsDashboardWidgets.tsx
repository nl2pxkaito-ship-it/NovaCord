import { useEffect, useState } from 'react'
import { CalendarClock, Clock3, Gamepad2, Globe2, MessageCircle, Plus, Quote, Shuffle, StickyNote, Target, Users } from 'lucide-react'
import type { ExtraFriendWidgetId } from '../shared/friendsDashboard'
import type { FirebasePublicProfile, FriendContact } from './socialMessaging'

type FriendsDashboardExtraWidgetProps = {
  id: ExtraFriendWidgetId
  userId: string
  friends: FriendContact[]
  friendProfiles: Record<string, FirebasePublicProfile>
  onMessage: (friend: FriendContact) => void
  onAddFriend: () => void
}

type StoredWidgetState<T> = {
  value: T
  error: string
}

function useWidgetStorage<T>(key: string, initialValue: T, isValid: (value: unknown) => value is T) {
  const [stored, setStored] = useState<StoredWidgetState<T>>(() => {
    try {
      const saved = localStorage.getItem(key)
      if (saved === null) return { value: initialValue, error: '' }
      const parsed: unknown = JSON.parse(saved)
      if (!isValid(parsed)) throw new Error('Données locales invalides.')
      return { value: parsed, error: '' }
    } catch (error) {
      console.error('Impossible de lire les données du widget.', error)
      return { value: initialValue, error: 'Données locales illisibles; modifie ce widget pour les remplacer.' }
    }
  })

  const update = (value: T) => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
      setStored({ value, error: '' })
    } catch (error) {
      console.error('Impossible d’enregistrer les données du widget.', error)
      setStored({ value, error: 'Enregistrement local indisponible.' })
    }
  }

  return { value: stored.value, update, error: stored.error }
}

function useSessionSeconds(userId: string): number {
  const [startedAt] = useState(() => {
    const key = `novacord:${userId}:dashboard-session-start`
    try {
      const saved = Number(sessionStorage.getItem(key))
      if (Number.isFinite(saved) && saved > 0 && saved <= Date.now()) return saved
      const now = Date.now()
      sessionStorage.setItem(key, String(now))
      return now
    } catch (error) {
      console.error('Impossible de conserver le début de session dans cet onglet.', error)
      return Date.now()
    }
  })
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))

  useEffect(() => {
    const updateTime = () => setSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))
    const timer = window.setInterval(updateTime, 1000)
    return () => window.clearInterval(timer)
  }, [startedAt])

  return seconds
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainingSeconds = seconds % 60
  return [hours, minutes, remainingSeconds].map((value) => String(value).padStart(2, '0')).join(':')
}

function localDateKey(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatLocalDateTime(value: string): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

const quotes = [
  'Les petits pas font les grandes journées.',
  'Un bon moment partagé vaut mieux qu’un long discours.',
  'La curiosité ouvre des portes inattendues.',
  'Chaque rencontre peut devenir une belle histoire.',
  'Prends le temps de profiter du chemin.',
  'La bonne humeur se partage sans s’épuiser.',
  'Aujourd’hui est une bonne occasion de dire bonjour.',
]

const dailyChallenges = [
  'Prends des nouvelles d’un ami que tu n’as pas contacté récemment.',
  'Partage une musique que tu aimes avec ton cercle.',
  'Propose à un ami de jouer ou de discuter ensemble.',
  'Fais découvrir un nouveau jeu à un ami.',
  'Envoie un message positif à quelqu’un de ton cercle.',
  'Organise un petit moment avec tes amis cette semaine.',
  'Remercie un ami pour un bon souvenir partagé.',
]

function SessionTimerWidget({ userId }: { userId: string }) {
  const seconds = useSessionSeconds(userId)
  return (
    <>
      <header><h2>Chronomètre de session</h2><Clock3 size={14} /></header>
      <div className="friends-widget-body friends-widget-session">
        <strong>{formatDuration(seconds)}</strong>
        <small>Temps écoulé dans cet onglet</small>
      </div>
    </>
  )
}

function DailyGoalWidget({ userId }: { userId: string }) {
  const seconds = useSessionSeconds(userId)
  const key = `novacord:${userId}:dashboard-daily-goal`
  const goal = useWidgetStorage(key, 60, (value): value is number => (
    typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 720
  ))
  const progress = Math.min(100, seconds / (goal.value * 60) * 100)

  return (
    <>
      <header><h2>Objectif de connexion</h2><Target size={14} /></header>
      <div className="friends-widget-body friends-widget-goal">
        <label>Objectif quotidien <input type="number" min="1" max="720" step="5" value={goal.value} onChange={(event) => {
          const value = Number(event.target.value)
          if (Number.isInteger(value) && value >= 1 && value <= 720) goal.update(value)
        }} /> min</label>
        <progress value={progress} max="100" aria-label="Progression de l’objectif quotidien" />
        <small>{Math.floor(seconds / 60)} / {goal.value} min dans cet onglet</small>
        {goal.error && <small role="alert">{goal.error}</small>}
      </div>
    </>
  )
}

function DailyQuoteWidget() {
  const quote = quotes[Array.from(localDateKey()).reduce((sum, character) => sum + character.charCodeAt(0), 0) % quotes.length]
  return (
    <>
      <header><h2>Citation du jour</h2><Quote size={14} /></header>
      <div className="friends-widget-body friends-widget-quote"><blockquote>« {quote} »</blockquote></div>
    </>
  )
}

function FriendRouletteWidget({ friends, onMessage }: Pick<FriendsDashboardExtraWidgetProps, 'friends' | 'onMessage'>) {
  const [selectedFriend, setSelectedFriend] = useState<FriendContact | null>(null)
  const chooseFriend = () => {
    if (!friends.length) return
    const candidates = friends.filter((friend) => friend.id !== selectedFriend?.id)
    const pool = candidates.length ? candidates : friends
    setSelectedFriend(pool[Math.floor(Math.random() * pool.length)])
  }
  return (
    <>
      <header><h2>Roue des amis</h2><Shuffle size={14} /></header>
      <div className="friends-widget-body friends-widget-roulette">
        {selectedFriend ? <strong>{selectedFriend.name}</strong> : <small>Choisis un ami au hasard pour lancer une discussion.</small>}
        <div>
          <button type="button" disabled={!friends.length} onClick={chooseFriend}><Shuffle size={13} /> Tirer au sort</button>
          {selectedFriend && <button type="button" onClick={() => onMessage(selectedFriend)}><MessageCircle size={13} /> Écrire</button>}
        </div>
        {!friends.length && <small>Ajoute des amis pour utiliser la roue.</small>}
      </div>
    </>
  )
}

function QuickShortcutsWidget({ friends, onMessage, onAddFriend }: Pick<FriendsDashboardExtraWidgetProps, 'friends' | 'onMessage' | 'onAddFriend'>) {
  return (
    <>
      <header><h2>Raccourcis rapides</h2><Plus size={14} /></header>
      <div className="friends-widget-body friends-widget-shortcuts">
        <button type="button" onClick={onAddFriend}><Users size={14} /> Ajouter un ami</button>
        {friends[0] && <button type="button" onClick={() => onMessage(friends[0])}><MessageCircle size={14} /> Écrire à {friends[0].name}</button>}
      </div>
    </>
  )
}

function PersonalNotesWidget({ userId }: { userId: string }) {
  const note = useWidgetStorage(`novacord:${userId}:dashboard-personal-notes`, '', (value): value is string => (
    typeof value === 'string' && value.length <= 5000
  ))
  return (
    <>
      <header><h2>Bloc-notes personnel</h2><StickyNote size={14} /></header>
      <div className="friends-widget-body friends-widget-notes">
        <textarea value={note.value} maxLength={5000} onChange={(event) => note.update(event.target.value)} placeholder="Note visible uniquement dans ce navigateur…" aria-label="Bloc-notes personnel" />
        <small>{note.value.length} / 5000 caractères · Enregistré sur cet appareil</small>
        {note.error && <small role="alert">{note.error}</small>}
      </div>
    </>
  )
}

type CountdownValue = { title: string; date: string }

function CountdownWidget({ userId }: { userId: string }) {
  const key = `novacord:${userId}:dashboard-countdown`
  const countdown = useWidgetStorage<CountdownValue>(key, { title: '', date: '' }, (value): value is CountdownValue => (
    typeof value === 'object' && value !== null && !Array.isArray(value)
    && 'title' in value && typeof value.title === 'string' && value.title.length <= 60
    && 'date' in value && typeof value.date === 'string'
    && (value.date === '' || Number.isFinite(new Date(value.date).getTime()))
  ))
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const targetTime = countdown.value.date ? new Date(countdown.value.date).getTime() : Number.NaN
  const remaining = Number.isFinite(targetTime) ? Math.max(0, Math.floor((targetTime - now) / 1000)) : null
  const localDateTime = countdown.value.date ? formatLocalDateTime(countdown.value.date) : ''

  return (
    <>
      <header><h2>Compte à rebours</h2><CalendarClock size={14} /></header>
      <div className="friends-widget-body friends-widget-countdown">
        <input aria-label="Nom du compte à rebours" maxLength={60} value={countdown.value.title} onChange={(event) => countdown.update({ ...countdown.value, title: event.target.value })} placeholder="Nom de l’événement" />
        <input aria-label="Date du compte à rebours" type="datetime-local" value={localDateTime} onChange={(event) => countdown.update({ ...countdown.value, date: event.target.value ? new Date(event.target.value).toISOString() : '' })} />
        {remaining !== null && <strong>{remaining === 0 ? 'C’est maintenant !' : `${Math.floor(remaining / 86400)} j ${Math.floor((remaining % 86400) / 3600)} h ${Math.floor((remaining % 3600) / 60)} min`}</strong>}
        {countdown.error && <small role="alert">{countdown.error}</small>}
      </div>
    </>
  )
}

function WorldClockWidget() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const zones = [
    ['Paris', 'Europe/Paris'],
    ['Montréal', 'America/Montreal'],
    ['New York', 'America/New_York'],
    ['Tokyo', 'Asia/Tokyo'],
  ] as const
  return (
    <>
      <header><h2>Horloge mondiale</h2><Globe2 size={14} /></header>
      <div className="friends-widget-body friends-widget-world-clock">
        {zones.map(([city, timeZone]) => (
          <div key={timeZone}><span>{city}</span><strong>{new Intl.DateTimeFormat('fr-FR', { timeZone, hour: '2-digit', minute: '2-digit' }).format(now)}</strong></div>
        ))}
      </div>
    </>
  )
}

function DailyChallengeWidget({ userId, onMessage, friends }: Pick<FriendsDashboardExtraWidgetProps, 'userId' | 'onMessage' | 'friends'>) {
  const day = localDateKey()
  const key = `novacord:${userId}:dashboard-daily-challenge:${day}`
  const completed = useWidgetStorage(key, false, (value): value is boolean => typeof value === 'boolean')
  const challenge = dailyChallenges[Array.from(day).reduce((sum, character) => sum + character.charCodeAt(0), 0) % dailyChallenges.length]
  return (
    <>
      <header><h2>Défi du jour</h2><Target size={14} /></header>
      <div className="friends-widget-body friends-widget-challenge">
        <p>{challenge}</p>
        {!completed.value && friends[0] && <button type="button" onClick={() => onMessage(friends[0])}><MessageCircle size={13} /> Contacter {friends[0].name}</button>}
        <label><input type="checkbox" checked={completed.value} onChange={(event) => completed.update(event.target.checked)} /> Défi accompli</label>
        {completed.error && <small role="alert">{completed.error}</small>}
      </div>
    </>
  )
}

function GameRankingWidget({ friends, friendProfiles, onMessage }: Pick<FriendsDashboardExtraWidgetProps, 'friends' | 'friendProfiles' | 'onMessage'>) {
  const counts = new Map<string, { name: string; friends: FriendContact[] }>()
  for (const friend of friends) {
    const name = friendProfiles[friend.id]?.gameName?.trim()
    if (!name) continue
    const key = name.toLocaleLowerCase('fr-FR')
    const entry = counts.get(key) ?? { name, friends: [] }
    entry.friends.push(friend)
    counts.set(key, entry)
  }
  const games = [...counts.values()].sort((first, second) => second.friends.length - first.friends.length).slice(0, 4)
  return (
    <>
      <header><h2>Jeux du cercle</h2><Gamepad2 size={14} /></header>
      <div className="friends-widget-body friends-widget-game-ranking">
        {games.length ? games.map((game) => (
          <div key={game.name}>
            <span><strong>{game.name}</strong><small>{game.friends.map((friend) => friend.name).join(', ')}</small></span>
            <button type="button" aria-label={`Écrire à ${game.friends[0].name}`} onClick={() => onMessage(game.friends[0])}><MessageCircle size={13} /></button>
            <b>{game.friends.length}</b>
          </div>
        )) : <div className="friends-widget-empty"><Gamepad2 size={21} /><p>Aucun ami n’affiche de jeu actuellement.</p></div>}
      </div>
    </>
  )
}

export function FriendsDashboardExtraWidget(props: FriendsDashboardExtraWidgetProps) {
  switch (props.id) {
    case 'sessionTimer':
      return <SessionTimerWidget userId={props.userId} />
    case 'dailyGoal':
      return <DailyGoalWidget userId={props.userId} />
    case 'dailyQuote':
      return <DailyQuoteWidget />
    case 'friendRoulette':
      return <FriendRouletteWidget friends={props.friends} onMessage={props.onMessage} />
    case 'quickShortcuts':
      return <QuickShortcutsWidget friends={props.friends} onMessage={props.onMessage} onAddFriend={props.onAddFriend} />
    case 'personalNotes':
      return <PersonalNotesWidget userId={props.userId} />
    case 'countdown':
      return <CountdownWidget userId={props.userId} />
    case 'worldClock':
      return <WorldClockWidget />
    case 'dailyChallenge':
      return <DailyChallengeWidget userId={props.userId} friends={props.friends} onMessage={props.onMessage} />
    case 'gameRanking':
      return <GameRankingWidget friends={props.friends} friendProfiles={props.friendProfiles} onMessage={props.onMessage} />
    default:
      return null
  }
}


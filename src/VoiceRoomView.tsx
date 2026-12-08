import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, Copy, Mic, MicOff, Minimize2, MonitorUp, PhoneOff, Plus, Volume2, X } from 'lucide-react'
import type { Room, Track } from 'livekit-client'
import { fetchLiveKitVoiceCredentials, formatLiveKitCameraError, formatLiveKitVoiceError, getFirebaseIdToken } from './firebaseAuth'
import { COMMUNITY_SOUND_CATALOG } from '../shared/communityBoosts'
import { CallIdentity } from './CallIdentity'
import { callBannerStyle, type CallProfile } from './bannerCrop'
import { subscribeFirebasePublicProfile, type FirebasePublicProfile, type VoiceDisplayMode } from './socialMessaging'
import { liveKitIdentityForUid } from './voiceIdentity'
import { useNovaCordLanguage } from './i18n'

type VoiceChannel = { id: string; name: string }
type ParticipantCard = {
  id: string
  name: string
  profileKey: string
  uid: string
  isLocal: boolean
  speaking: boolean
  microphoneEnabled: boolean
  cameraEnabled: boolean
  screenShareEnabled: boolean
}
type MediaTile = {
  id: string
  participantId: string
  name: string
  isLocal: boolean
  source: Track.Source
  track: Track
}
type SoundClip = { id: string; file: File }
type VoiceCallProfile = CallProfile & { voiceDisplayMode?: VoiceDisplayMode }
const voiceApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')

const soundEffects = [
  { id: 'ping', startHz: 880, endHz: 660, duration: 0.18, wave: 'sine' as OscillatorType },
  { id: 'boop', startHz: 480, endHz: 260, duration: 0.28, wave: 'triangle' as OscillatorType },
  { id: 'alert', startHz: 740, endHz: 370, duration: 0.42, wave: 'square' as OscillatorType },
  { id: 'win', startHz: 520, endHz: 1040, duration: 0.55, wave: 'sawtooth' as OscillatorType },
  { id: 'chime', startHz: 1040, endHz: 780, duration: 0.34, wave: 'sine' as OscillatorType },
  { id: 'pop', startHz: 280, endHz: 90, duration: 0.13, wave: 'sine' as OscillatorType },
  { id: 'laser', startHz: 1320, endHz: 110, duration: 0.31, wave: 'triangle' as OscillatorType },
  { id: 'whoosh', startHz: 600, endHz: 180, duration: 0.4, wave: 'sawtooth' as OscillatorType },
  { id: 'heartbeat', startHz: 100, endHz: 70, duration: 0.25, wave: 'square' as OscillatorType },
  { id: 'bounce', startHz: 220, endHz: 660, duration: 0.3, wave: 'triangle' as OscillatorType },
  { id: 'glitch', startHz: 460, endHz: 120, duration: 0.2, wave: 'square' as OscillatorType },
  { id: 'spark', startHz: 1500, endHz: 800, duration: 0.28, wave: 'sine' as OscillatorType },
  { id: 'horn', startHz: 330, endHz: 220, duration: 0.5, wave: 'sawtooth' as OscillatorType },
  { id: 'boing', startHz: 180, endHz: 800, duration: 0.4, wave: 'triangle' as OscillatorType },
  { id: 'sweep', startHz: 300, endHz: 1200, duration: 0.5, wave: 'sine' as OscillatorType },
  { id: 'drum', startHz: 160, endHz: 60, duration: 0.22, wave: 'triangle' as OscillatorType },
].map((sound) => ({
  ...sound,
  label: COMMUNITY_SOUND_CATALOG.find((item) => item.id === sound.id)?.label ?? sound.id,
}))

function isRoomCode(value: string): boolean {
  return /^[A-Za-z0-9_-]{16,64}$/.test(value.trim())
}

export function createVoiceRoomCode(communityId: string, channelId: string): string {
  const hash = (value: string, seed: number) => {
    let result = seed >>> 0
    for (let index = 0; index < value.length; index += 1) {
      result ^= value.charCodeAt(index)
      result = Math.imul(result, 16777619)
      result >>>= 0
    }
    return result.toString(16).padStart(8, '0')
  }
  const source = `${communityId}:${channelId}`
  return `voice_${hash(source, 2166136261)}_${hash(source, 2246822507)}`
}

function snapshotParticipants(room: Room): ParticipantCard[] {
  return [room.localParticipant, ...room.remoteParticipants.values()].map((participant) => ({
    id: participant.identity,
    name: participant.name || 'Membre NovaCord',
    profileKey: participant.metadata ?? '',
    uid: participant.attributes.firebaseUid ?? '',
    isLocal: participant.isLocal,
    speaking: participant.isSpeaking,
    microphoneEnabled: participant.isMicrophoneEnabled,
    cameraEnabled: participant.isCameraEnabled,
    screenShareEnabled: participant.isScreenShareEnabled,
  }))
}

function snapshotMedia(room: Room): MediaTile[] {
  const participants = [room.localParticipant, ...room.remoteParticipants.values()]
  return participants.flatMap((participant) => [...participant.trackPublications.values()].flatMap((publication) => {
    if (!publication.track || (publication.kind === 'video' && publication.isMuted)) return []
    const visualTrack = publication.kind === 'video'
      && (publication.source === 'camera' || publication.source === 'screen_share')
    const remoteAudioTrack = !participant.isLocal && publication.kind === 'audio'
    if (!visualTrack && !remoteAudioTrack) return []
    return [{
      id: `${participant.identity}:${publication.trackSid}`,
      participantId: participant.identity,
      name: participant.name || 'Membre NovaCord',
      isLocal: participant.isLocal,
      source: publication.source,
      track: publication.track,
    }]
  }))
}

function clearRoomRef(roomRef: { current: Room | null }, room: Room): void {
  if (roomRef.current === room) roomRef.current = null
}

function VoiceMediaTile({ tile }: { tile: MediaTile }) {
  const { t } = useNovaCordLanguage()
  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null)

  useEffect(() => {
    const element = mediaRef.current
    if (!element) return
    tile.track.attach(element)
    return () => { tile.track.detach(element) }
  }, [tile.track])

  if (tile.track.kind === 'audio') {
    return <audio ref={mediaRef} autoPlay className="voice-remote-audio" />
  }

  return (
    <article className={tile.source === 'screen_share' ? 'direct-call-screen-share' : 'direct-call-camera'}>
      <video ref={mediaRef} autoPlay playsInline muted={tile.isLocal} />
      {tile.source === 'screen_share' && <span>{t('shareScreen')}</span>}
    </article>
  )
}

export function VoiceParticipants({ participants, mediaTiles, profiles, fallbackProfiles, ownProfile }: {
  participants: ParticipantCard[]
  mediaTiles: MediaTile[]
  profiles: Record<string, FirebasePublicProfile>
  fallbackProfiles: Record<string, VoiceCallProfile>
  ownProfile: VoiceCallProfile
}) {
  const { t } = useNovaCordLanguage()
  const resolvedParticipants = [...participants.filter((participant) => !participant.isLocal), ...participants.filter((participant) => participant.isLocal)]
    .map((participant) => ({
      participant,
      profile: participant.isLocal ? ownProfile : profiles[participant.profileKey] ?? fallbackProfiles[participant.profileKey],
    }))
  return (
    <>
      <section className={`voice-call-participants${resolvedParticipants.some(({ profile }) => profile?.voiceDisplayMode === 'avatar') ? ' has-avatar-only' : ''}`} aria-label={t('voiceParticipants')}>
        {resolvedParticipants.map(({ participant, profile }) => {
          const videos = mediaTiles.filter((tile) => tile.track.kind === 'video' && tile.participantId === participant.id)
          const avatarOnly = profile?.voiceDisplayMode === 'avatar'
          return (
            <article
              key={participant.id}
              className={`direct-call-participant voice-call-participant${avatarOnly ? ' is-avatar-only' : ''}${videos.length ? ' has-video' : ''}${participant.speaking ? ' speaking' : ''}${videos.some((tile) => tile.source === 'screen_share') ? ' has-screen-share' : ''}`}
              style={callBannerStyle(avatarOnly ? null : profile ?? null)}
              aria-label={profile?.name || participant.name}
            >
              {videos.map((tile) => <VoiceMediaTile key={tile.id} tile={tile} />)}
              <div className="voice-participant-status">
                {participant.microphoneEnabled ? t('microphoneEnabled') : t('microphoneMuted')}
                {participant.cameraEnabled ? ` · ${t('cameraEnabled')}` : ''}
                {participant.screenShareEnabled ? ` · ${t('shareScreen')}` : ''}
              </div>
              <CallIdentity name={profile?.name || participant.name} handle={profile?.handle || 'membre'} avatar={profile?.avatar} local={participant.isLocal} />
            </article>
          )
        })}
      </section>
    </>
  )
}

export function VoiceRoomView({
  channel,
  communityId,
  profileName,
  participantProfiles,
  ownProfile,
  visible,
  onExpand,
  availableSounds,
  customSounds,
  muted,
  onJoin,
  onLeave,
  onToggleMute,
}: {
  channel: VoiceChannel
  communityId: string
  profileName: string
  participantProfiles: Record<string, VoiceCallProfile>
  ownProfile: VoiceCallProfile
  visible: boolean
  onExpand: () => void
  availableSounds?: string[]
  customSounds?: { id: string; name: string; attachmentId: string }[]
  muted: boolean
  onJoin: () => void
  onLeave: () => void
  onToggleMute: () => void
}) {
  const { t } = useNovaCordLanguage()
  const visibleSoundEffects = availableSounds === undefined
    ? soundEffects.slice(0, 4)
    : soundEffects.filter((sound) => availableSounds.includes(sound.id))
  const roomCode = createVoiceRoomCode(communityId, channel.id)
  const [isConnecting, setIsConnecting] = useState(false)
  const [isConnected, setIsConnected] = useState(false)
  const [cameraEnabled, setCameraEnabled] = useState(false)
  const [screenShareEnabled, setScreenShareEnabled] = useState(false)
  const [soundboardOpen, setSoundboardOpen] = useState(false)
  const [soundClips, setSoundClips] = useState<SoundClip[]>([])
  const [participants, setParticipants] = useState<ParticipantCard[]>([])
  const [mediaTiles, setMediaTiles] = useState<MediaTile[]>([])
  const [profiles, setProfiles] = useState<Record<string, FirebasePublicProfile>>({})
  const [profileError, setProfileError] = useState('')
  const [minimized, setMinimized] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [connectedRoom, setConnectedRoom] = useState<Room | null>(null)
  const roomRef = useRef<Room | null>(null)
  const mountedRef = useRef(true)
  const soundContextsRef = useRef(new Set<AudioContext>())
  const stopSoundRef = useRef(new Set<() => void>())
  const soundFileInputRef = useRef<HTMLInputElement>(null)
  const liveKitModuleRef = useRef<typeof import('livekit-client') | null>(null)
  const callbacksRef = useRef({ onJoin, onLeave, onToggleMute })

  useEffect(() => {
    callbacksRef.current = { onJoin, onLeave, onToggleMute }
  }, [onJoin, onLeave, onToggleMute])
  const profileKeys = JSON.stringify(participants.filter((participant) => !participant.isLocal && participant.uid).map(({ uid, profileKey }) => [uid, profileKey]))
  useEffect(() => {
    let active = true
    const unsubscribes: Array<() => void> = []
    const keys: string[][] = JSON.parse(profileKeys)
    for (const [uid, profileKey] of keys) {
      void Promise.resolve().then(() => {
        if (!uid || uid.length > 128 || uid.includes('/')) throw new Error('Identifiant de profil vocal invalide.')
        return liveKitIdentityForUid(uid)
      }).then((expectedKey) => {
        if (!active) return
        if (expectedKey !== profileKey) {
          console.error('Identité de profil vocal incohérente.')
          setProfileError('Impossible de charger certains profils du salon vocal.')
          return
        }
        unsubscribes.push(subscribeFirebasePublicProfile(uid, (profile) => {
          if (active) setProfiles((current) => ({ ...current, [profileKey]: profile }))
        }, (profileLoadError) => {
          console.error('Impossible de charger un profil du salon vocal.', profileLoadError)
          if (active) setProfileError('Impossible de charger certains profils du salon vocal.')
        }))
      }).catch((profileLoadError: unknown) => {
        console.error('Impossible de vérifier une identité du salon vocal.', profileLoadError)
        if (active) setProfileError('Impossible de charger certains profils du salon vocal.')
      })
    }
    return () => {
      active = false
      unsubscribes.forEach((unsubscribe) => unsubscribe())
    }
  }, [profileKeys])

  useEffect(() => {
    mountedRef.current = true
  }, [])

  useEffect(() => {
    const room = connectedRoom
    if (!room) return
    const disconnectedState = liveKitModuleRef.current?.ConnectionState.Disconnected
    const stopSounds = () => stopSoundRef.current.forEach((stop) => stop())
    return () => {
      stopSounds()
      clearRoomRef(roomRef, room)
      if (!disconnectedState || room.state !== disconnectedState) {
        void room.disconnect().catch((disconnectError) => {
          console.error('Impossible de fermer le salon LiveKit.', disconnectError)
        })
      }
    }
  }, [connectedRoom])

  useEffect(() => () => {
    mountedRef.current = false
    callbacksRef.current.onLeave()
  }, [])

  const refreshRoom = (room: Room) => {
    if (roomRef.current !== room) return
    setParticipants(snapshotParticipants(room))
    setMediaTiles(snapshotMedia(room))
    setCameraEnabled(room.localParticipant.isCameraEnabled)
    setScreenShareEnabled(room.localParticipant.isScreenShareEnabled)
  }

  useEffect(() => {
    const room = roomRef.current
    if (!room || !isConnected || room.localParticipant.isMicrophoneEnabled !== muted) return
    void room.localParticipant.setMicrophoneEnabled(!muted).catch((microphoneError: unknown) => {
      setError(`Impossible de modifier le micro : ${formatLiveKitVoiceError(microphoneError)}`)
    })
  }, [isConnected, muted])

  const connectToVoice = async () => {
    const code = roomCode.trim()
    if (!isRoomCode(code)) {
      setError('Le code du salon doit contenir entre 16 et 64 lettres, chiffres, tirets ou tirets bas.')
      return
    }
    if (roomRef.current || isConnecting) return

    setError('')
    setNotice('')
    setProfileError('')
    setIsConnecting(true)
    let room: Room | null = null
    try {
      const liveKit = await import('livekit-client')
      if (!mountedRef.current) return
      liveKitModuleRef.current = liveKit
      const activeRoom = new liveKit.Room({ adaptiveStream: true, dynacast: true })
      room = activeRoom
      roomRef.current = activeRoom
      const refresh = () => refreshRoom(activeRoom)
      const onDisconnected = () => {
        if (!mountedRef.current || roomRef.current !== activeRoom) return
        roomRef.current = null
        setConnectedRoom(null)
        setIsConnected(false)
        setParticipants([])
        setMediaTiles([])
        setCameraEnabled(false)
        setScreenShareEnabled(false)
        setNotice('La connexion au salon vocal a été interrompue.')
      }
      activeRoom.on(liveKit.RoomEvent.ParticipantConnected, refresh)
      activeRoom.on(liveKit.RoomEvent.ParticipantDisconnected, refresh)
      activeRoom.on(liveKit.RoomEvent.TrackPublished, refresh)
      activeRoom.on(liveKit.RoomEvent.TrackUnpublished, refresh)
      activeRoom.on(liveKit.RoomEvent.TrackSubscribed, refresh)
      activeRoom.on(liveKit.RoomEvent.TrackUnsubscribed, refresh)
      activeRoom.on(liveKit.RoomEvent.LocalTrackPublished, refresh)
      activeRoom.on(liveKit.RoomEvent.LocalTrackUnpublished, refresh)
      activeRoom.on(liveKit.RoomEvent.TrackMuted, refresh)
      activeRoom.on(liveKit.RoomEvent.TrackUnmuted, refresh)
      activeRoom.on(liveKit.RoomEvent.ActiveSpeakersChanged, refresh)
      activeRoom.on(liveKit.RoomEvent.ParticipantAttributesChanged, refresh)
      activeRoom.on(liveKit.RoomEvent.ParticipantMetadataChanged, refresh)
      activeRoom.on(liveKit.RoomEvent.Disconnected, onDisconnected)

      const { serverUrl, token } = await fetchLiveKitVoiceCredentials(code, profileName, communityId, channel.id)
      if (!mountedRef.current) {
        roomRef.current = null
        await activeRoom.disconnect()
        return
      }
      await activeRoom.connect(serverUrl, token)
      if (!mountedRef.current) {
        roomRef.current = null
        await activeRoom.disconnect()
        return
      }
      setIsConnected(true)
      setConnectedRoom(activeRoom)
      callbacksRef.current.onJoin()
      refreshRoom(activeRoom)
    } catch (connectionError) {
      if (room && roomRef.current === room) roomRef.current = null
      if (room) {
        await room.disconnect().catch((disconnectError) => {
          console.error('Impossible de fermer la connexion LiveKit après un échec.', disconnectError)
        })
      }
      if (mountedRef.current) {
        setParticipants([])
        setMediaTiles([])
        console.error('Impossible de rejoindre le salon vocal.', connectionError)
        setError(formatLiveKitVoiceError(connectionError))
      }
    } finally {
      if (mountedRef.current) setIsConnecting(false)
    }
  }

  const leaveVoice = async () => {
    roomRef.current = null
    setConnectedRoom(null)
    setIsConnected(false)
    setCameraEnabled(false)
    setScreenShareEnabled(false)
    setParticipants([])
    setMediaTiles([])
    callbacksRef.current.onLeave()
  }

  const toggleMicrophone = async () => {
    const room = roomRef.current
    if (!room) return
    setError('')
    try {
      await room.localParticipant.setMicrophoneEnabled(muted)
      callbacksRef.current.onToggleMute()
    } catch (microphoneError) {
      setError(microphoneError instanceof Error ? microphoneError.message : 'Impossible de modifier le micro.')
    }
  }

  const toggleCamera = async () => {
    const room = roomRef.current
    if (!room) return
    setError('')
    try {
      await room.localParticipant.setCameraEnabled(!cameraEnabled)
      setCameraEnabled(!cameraEnabled)
      refreshRoom(room)
    } catch (cameraError) {
      setError(formatLiveKitCameraError(cameraError))
    }
  }

  const toggleScreenShare = async () => {
    const room = roomRef.current
    if (!room) return
    setError('')
    try {
      await room.localParticipant.setScreenShareEnabled(!screenShareEnabled, { audio: true })
      setScreenShareEnabled(!screenShareEnabled)
      refreshRoom(room)
    } catch (screenError) {
      setError(screenError instanceof Error ? screenError.message : 'Impossible de partager l’écran.')
    }
  }

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode)
      setNotice(t('codeCopied'))
    } catch (clipboardError) {
      console.error('Impossible de copier le code du salon vocal.', clipboardError)
      setError('Le presse-papiers est inaccessible. Sélectionne et copie le code manuellement.')
    }
  }

  const playSoundEffect = async (sound: typeof soundEffects[number]) => {
    const room = roomRef.current
    const liveKit = liveKitModuleRef.current
    if (!room || !liveKit || room.state !== liveKit.ConnectionState.Connected) return
    const context = new AudioContext()
    try {
      await context.resume()
      const output = context.createMediaStreamDestination()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const track = output.stream.getAudioTracks()[0]
      if (!track) throw new Error('Le navigateur n’a pas créé de piste audio.')

      oscillator.type = sound.wave
      oscillator.frequency.setValueAtTime(sound.startHz, context.currentTime)
      oscillator.frequency.exponentialRampToValueAtTime(sound.endHz, context.currentTime + sound.duration)
      gain.gain.setValueAtTime(0.35, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + sound.duration)
      oscillator.connect(gain)
      gain.connect(context.destination)
      gain.connect(output)

      await room.localParticipant.publishTrack(track, { name: `soundboard-${sound.id}`, source: liveKit.Track.Source.Unknown })
      soundContextsRef.current.add(context)
      let stopped = false
      const stop = () => {
        if (stopped) return
        stopped = true
        stopSoundRef.current.delete(stop)
        soundContextsRef.current.delete(context)
        void room.localParticipant.unpublishTrack(track).catch((publishError) => {
          console.error('Impossible de retirer le son du salon LiveKit.', publishError)
        }).finally(() => {
          if (context.state !== 'closed') void context.close()
        })
      }
      stopSoundRef.current.add(stop)
      oscillator.onended = stop
      oscillator.start()
      oscillator.stop(context.currentTime + sound.duration + 0.02)
    } catch (playbackError) {
      if (context.state !== 'closed') await context.close()
      setError(playbackError instanceof Error ? playbackError.message : 'Impossible de diffuser ce son.')
    }
  }

  const addSoundClip = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('audio/')) {
      setError('Choisis un fichier audio.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Le son doit faire 5 Mo ou moins.')
      return
    }
    if (soundClips.length >= 8) {
      setError('Tu peux ajouter jusqu’à 8 sons personnalisés pendant cet appel.')
      return
    }
    setSoundClips((current) => [...current, { id: crypto.randomUUID(), file }])
    setError('')
  }

  const playCustomSound = async (sound: { id: string; name: string; attachmentId: string }) => {
    if (!voiceApiBaseUrl) {
      setError('Le backend audio n’est pas configuré.')
      return
    }
    const room = roomRef.current
    const liveKit = liveKitModuleRef.current
    if (!room || !liveKit || room.state !== liveKit.ConnectionState.Connected) return
    try {
      const token = await getFirebaseIdToken()
      const response = await fetch(`${voiceApiBaseUrl}/api/backend/attachment?id=${encodeURIComponent(sound.attachmentId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) throw new Error('Impossible de charger ce son.')
      const blob = await response.blob()
      const audioUrl = URL.createObjectURL(blob)
      await playSoundClip({ id: sound.id, file: new File([blob], `${sound.name}.audio`, { type: blob.type }) })
      URL.revokeObjectURL(audioUrl)
    } catch (playbackError) {
      setError(playbackError instanceof Error ? playbackError.message : 'Impossible de lire ce son.')
    }
  }

  const playSoundClip = async (clip: SoundClip) => {
    const room = roomRef.current
    const liveKit = liveKitModuleRef.current
    if (!room || !liveKit || room.state !== liveKit.ConnectionState.Connected) return
    const audioUrl = URL.createObjectURL(clip.file)
    const audio = new Audio(audioUrl)
    const context = new AudioContext()
    let publishedTrack: MediaStreamTrack | null = null
    let released = false
    const release = () => {
      if (released) return
      released = true
      stopSoundRef.current.delete(release)
      audio.pause()
      URL.revokeObjectURL(audioUrl)
      const cleanup = async () => {
        if (publishedTrack) {
          await room.localParticipant.unpublishTrack(publishedTrack).catch((publishError) => {
            console.error('Impossible de retirer le son du salon LiveKit.', publishError)
          })
        }
        soundContextsRef.current.delete(context)
        if (context.state !== 'closed') await context.close()
      }
      void cleanup()
    }

    try {
      await context.resume()
      const source = context.createMediaElementSource(audio)
      const output = context.createMediaStreamDestination()
      source.connect(context.destination)
      source.connect(output)
      publishedTrack = output.stream.getAudioTracks()[0]
      if (!publishedTrack) throw new Error('Le navigateur n’a pas créé de piste audio.')
      await room.localParticipant.publishTrack(publishedTrack, {
        name: `soundboard-${clip.id}`,
        source: liveKit.Track.Source.Unknown,
      })
      soundContextsRef.current.add(context)
      stopSoundRef.current.add(release)
      audio.addEventListener('ended', release, { once: true })
      await audio.play()
    } catch (playbackError) {
      release()
      setError(playbackError instanceof Error ? playbackError.message : 'Impossible de diffuser ce fichier audio.')
    }
  }

  return (
    <div className={`voice-page${!visible || (isConnected && minimized) ? ' is-minimized' : ''}`} data-update-busy>
      {mediaTiles.filter((tile) => tile.track.kind === 'audio').map((tile) => <VoiceMediaTile key={tile.id} tile={tile} />)}
      {(!visible || (isConnected && minimized)) && (
        <div className="direct-call-compact">
          <button type="button" className="direct-call-compact-open" onClick={() => { setMinimized(false); onExpand() }}>
            <Volume2 size={17} /><span><strong>{channel.name}</strong><small>{isConnected ? t('voiceRoom') : t('disconnectedCall')}</small></span>
          </button>
          <button type="button" className="direct-call-compact-mic" disabled={!isConnected} onClick={() => void toggleMicrophone()} aria-label={muted ? t('enableMicrophone') : t('disableMicrophone')}>{muted ? <MicOff size={18} /> : <Mic size={18} />}</button>
          <button type="button" className="direct-call-compact-end" onClick={() => void leaveVoice()} aria-label={t('leaveVoiceRoom')}><PhoneOff size={18} /></button>
          {(error || profileError || notice) && <p className="direct-call-error" role="alert">{error || profileError || notice}</p>}
        </div>
      )}
      <main className="voice-call-layout">
        {isConnected ? (
          <VoiceParticipants participants={participants} mediaTiles={mediaTiles} profiles={profiles} fallbackProfiles={participantProfiles} ownProfile={ownProfile} />
        ) : (
          <section className="voice-empty-state">
            <div className="voice-stage-icon"><Volume2 size={28} /></div>
            <strong>{t('readyToJoin')}</strong>
            <span>{t('joinVoiceDescription')}</span>
          </section>
        )}
        <aside className="direct-call-panel voice-call-panel" aria-label={t('voiceRoom')}>
          <header className="direct-call-panel-header">
            <span>{t('voiceRoom')}</span>
            <strong>{isConnected ? t('connectedCall') : isConnecting ? t('connectingCall') : t('disconnectedCall')}</strong>
            {isConnected && <button type="button" className="direct-call-minimize" onClick={() => setMinimized(true)} aria-label={t('minimizeCall')} title={t('minimizeCall')}><Minimize2 size={17} /></button>}
          </header>
          <div className="direct-call-panel-copy">
            <h1>{channel.name}</h1>
            <p>{isConnected ? `${participants.length} · ${t('voiceParticipants')}` : t('joinVoiceDescription')}</p>
          </div>
          <label className="voice-room-code">
            {t('voiceRoomCode')}
            <span><input aria-label={t('voiceRoomCode')} value={roomCode} readOnly /><button type="button" title={t('copyRoomCode')} onClick={() => void copyRoomCode()}><Copy size={15} /></button></span>
          </label>
          {!isConnected ? (
            <button type="button" className="voice-join-button" onClick={() => void connectToVoice()} disabled={isConnecting || !isRoomCode(roomCode)}>
              <Volume2 size={17} /> {isConnecting ? t('connectingCall') : t('joinVoiceButton')}
            </button>
          ) : (
            <div className="direct-call-control-grid">
              <button type="button" className={`direct-call-control${muted ? ' is-muted' : ''}`} aria-label={muted ? t('enableMicrophone') : t('disableMicrophone')} aria-pressed={!muted} onClick={() => void toggleMicrophone()}>{muted ? <MicOff size={21} /> : <Mic size={21} />}<span>{muted ? t('microphoneMuted') : t('microphoneEnabled')}</span></button>
              <button type="button" className={`direct-call-control${!cameraEnabled ? ' is-muted' : ''}`} aria-label={cameraEnabled ? t('disableCamera') : t('enableCamera')} aria-pressed={cameraEnabled} onClick={() => void toggleCamera()}><Camera size={21} /><span>{cameraEnabled ? t('cameraEnabled') : t('cameraDisabled')}</span></button>
              <button type="button" className={`direct-call-control${!screenShareEnabled ? ' is-muted' : ''}`} aria-label={screenShareEnabled ? t('stopSharing') : t('shareScreen')} aria-pressed={screenShareEnabled} onClick={() => void toggleScreenShare()}><MonitorUp size={21} /><span>{screenShareEnabled ? t('stopSharing') : t('shareScreen')}</span></button>
              <button type="button" className={`direct-call-control${!soundboardOpen ? ' is-muted' : ''}`} aria-label={t('openVoiceSoundboard')} aria-expanded={soundboardOpen} onClick={() => setSoundboardOpen((open) => !open)}><Volume2 size={21} /><span>{t('voiceSoundboard')}</span></button>
              <button type="button" className="direct-call-end" onClick={() => void leaveVoice()} aria-label={t('leaveVoiceRoom')}><PhoneOff size={19} /> {t('leaveVoiceRoom')}</button>
            </div>
          )}
          {error && <p className="voice-message voice-error" role="alert">{error}</p>}
          {profileError && <p className="voice-message voice-error" role="alert">{profileError}</p>}
          {notice && <p className="voice-message" role="status">{notice}</p>}
          {isConnected && soundboardOpen && (
              <section className="voice-soundboard">
                <header><strong>{t('voiceSoundboard')}</strong><button title={t('closeVoiceSoundboard')} onClick={() => setSoundboardOpen(false)}><X size={15} /></button></header>
                <div className="voice-sound-grid">
                  {visibleSoundEffects.map((sound) => (
                    <button key={sound.id} onClick={() => void playSoundEffect(sound)}>{sound.label}</button>
                  ))}
                  {(customSounds ?? []).filter((sound) => availableSounds?.includes(sound.id)).map((sound) => (
                    <button key={sound.id} onClick={() => void playCustomSound(sound)}>{sound.name}</button>
                  ))}
                  {soundClips.map((clip) => (
                    <button key={clip.id} onClick={() => void playSoundClip(clip)}>{clip.file.name}</button>
                  ))}
                  <button className="voice-add-sound" onClick={() => soundFileInputRef.current?.click()}><Plus size={14} /> {t('addSound')}</button>
                  <input ref={soundFileInputRef} type="file" accept="audio/*" hidden onChange={addSoundClip} />
                </div>
                <small>{t('voiceSoundboardDescription')}</small>
              </section>
          )}
        </aside>
      </main>
    </div>
  )
}

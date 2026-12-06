import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, Copy, Mic, MicOff, MonitorUp, PhoneOff, Plus, Volume2, X } from 'lucide-react'
import type { Room, Track } from 'livekit-client'
import { fetchLiveKitVoiceCredentials, formatLiveKitCameraError, formatLiveKitVoiceError, getFirebaseIdToken } from './firebaseAuth'
import { COMMUNITY_SOUND_CATALOG } from '../shared/communityBoosts'

type VoiceChannel = { id: string; name: string }
type ParticipantCard = {
  id: string
  name: string
  avatarKey: string
  isLocal: boolean
  speaking: boolean
  microphoneEnabled: boolean
  cameraEnabled: boolean
  screenShareEnabled: boolean
}
type MediaTile = {
  id: string
  name: string
  isLocal: boolean
  source: Track.Source
  track: Track
}
type SoundClip = { id: string; file: File }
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

function snapshotParticipants(room: Room, participantAvatars: Record<string, string>, localAvatar: string): ParticipantCard[] {
  return [room.localParticipant, ...room.remoteParticipants.values()].map((participant) => ({
    id: participant.identity,
    name: participant.name || 'Membre NovaCord',
    avatarKey: participant.isLocal
      ? localAvatar
      : (participantAvatars[participant.metadata ?? ''] || ''),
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
    if (!publication.track) return []
    const visualTrack = publication.kind === 'video'
      && (publication.source === 'camera' || publication.source === 'screen_share')
    const remoteAudioTrack = !participant.isLocal && publication.kind === 'audio'
    if (!visualTrack && !remoteAudioTrack) return []
    return [{
      id: `${participant.identity}:${publication.trackSid}`,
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
    <article className="voice-video-tile">
      <video ref={mediaRef} autoPlay playsInline muted={tile.isLocal} />
      <span>{tile.source === 'screen_share' ? 'Écran partagé' : tile.name}{tile.isLocal ? ' · toi' : ''}</span>
    </article>
  )
}

export function VoiceRoomView({
  channel,
  communityId,
  profileName,
  participantAvatars,
  localAvatar,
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
  participantAvatars: Record<string, string>
  localAvatar: string
  availableSounds?: string[]
  customSounds?: { id: string; name: string; attachmentId: string }[]
  muted: boolean
  onJoin: () => void
  onLeave: () => void
  onToggleMute: () => void
}) {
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
  const participantAvatarsRef = useRef(participantAvatars)
  const localAvatarRef = useRef(localAvatar)

  useEffect(() => {
    callbacksRef.current = { onJoin, onLeave, onToggleMute }
  }, [onJoin, onLeave, onToggleMute])
  useEffect(() => {
    participantAvatarsRef.current = participantAvatars
    localAvatarRef.current = localAvatar
  }, [participantAvatars, localAvatar])

  useEffect(() => {
    mountedRef.current = true
  }, [])

  useEffect(() => {
    const room = connectedRoom
    if (!room) return
    const leave = callbacksRef.current.onLeave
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
      leave()
    }
  }, [connectedRoom])

  useEffect(() => () => { mountedRef.current = false }, [])

  const refreshRoom = (room: Room) => {
    if (roomRef.current !== room) return
    setParticipants(snapshotParticipants(room, participantAvatarsRef.current, localAvatarRef.current))
    setMediaTiles(snapshotMedia(room))
    setCameraEnabled(room.localParticipant.isCameraEnabled)
    setScreenShareEnabled(room.localParticipant.isScreenShareEnabled)
  }

  const connectToVoice = async () => {
    const code = roomCode.trim()
    if (!isRoomCode(code)) {
      setError('Le code du salon doit contenir entre 16 et 64 lettres, chiffres, tirets ou tirets bas.')
      return
    }
    if (roomRef.current || isConnecting) return

    setError('')
    setNotice('')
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
      if (!muted) {
        try {
          await activeRoom.localParticipant.setMicrophoneEnabled(true)
        } catch (microphoneError) {
          setNotice(microphoneError instanceof Error
            ? `Connecté, mais le micro n’a pas pu démarrer : ${microphoneError.message}`
            : 'Connecté, mais le micro n’a pas pu démarrer.')
        }
      }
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
    const room = roomRef.current
    if (!room) return
    roomRef.current = null
    setConnectedRoom(null)
    setIsConnected(false)
    setCameraEnabled(false)
    setScreenShareEnabled(false)
    setParticipants([])
    setMediaTiles([])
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
      setNotice('Code copié. Envoie-le aux personnes que tu veux inviter.')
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
    <div className="voice-page">
      <header className="topbar">
        <div className="channel-heading"><Volume2 size={18} /><strong>{channel.name}</strong><span className="heading-divider" /><small>Salon vocal</small></div>
      </header>
      <main className="voice-call">
        <div className="voice-call-heading">
          <div>
            <small>SALON VOCAL</small>
            <h1>{channel.name}</h1>
            <p>{isConnected ? `${participants.length} participant${participants.length === 1 ? '' : 's'} connecté${participants.length === 1 ? '' : 's'}` : 'Partage le code pour inviter les autres membres.'}</p>
          </div>
          <label className="voice-room-code">
            Code du salon
            <span><input aria-label="Code du salon vocal" value={roomCode} readOnly /><button title="Copier le code du salon" onClick={() => void copyRoomCode()}><Copy size={15} /></button></span>
          </label>
        </div>

        {error && <p className="voice-message voice-error" role="alert">{error}</p>}
        {notice && <p className="voice-message" role="status">{notice}</p>}

        {mediaTiles.length > 0 ? (
          <section className="voice-video-grid" aria-label="Flux vidéo du salon">
            {mediaTiles.map((tile) => <VoiceMediaTile key={tile.id} tile={tile} />)}
          </section>
        ) : !isConnected ? (
          <section className="voice-empty-state">
            <div className="voice-stage-icon"><Volume2 size={28} /></div>
            <strong>Prêt à rejoindre ?</strong>
            <span>Les personnes qui utilisent le même code rejoindront ce salon LiveKit.</span>
          </section>
        ) : null}

        {participants.length > 0 && (
          <section className="voice-participant-list" aria-label="Participants connectés">
            {participants.map((participant) => (
              <article className={`voice-participant-card ${participant.speaking ? 'speaking' : ''}`} key={participant.id}>
                <div className="voice-participant-avatar">
                  {(/^https?:\/\//.test(participant.avatarKey) || /^data:image\//.test(participant.avatarKey))
                    ? <img src={participant.avatarKey} alt="" />
                    : participantAvatars[participant.avatarKey]
                    ? <img src={participantAvatars[participant.avatarKey]} alt="" />
                    : participant.name.slice(0, 2).toUpperCase()}
                </div>
                <strong>{participant.name}{participant.isLocal ? ' (toi)' : ''}</strong>
                <span>{participant.microphoneEnabled ? 'Micro ouvert' : 'Micro coupé'}{participant.cameraEnabled ? ' · Caméra' : ''}{participant.screenShareEnabled ? ' · Écran' : ''}</span>
              </article>
            ))}
          </section>
        )}

        {!isConnected ? (
          <div className="voice-control-bar">
            <button className="join-voice" onClick={() => void connectToVoice()} disabled={isConnecting || !isRoomCode(roomCode)}>
              <Volume2 size={17} /> {isConnecting ? 'Connexion…' : 'Rejoindre le vocal'}
            </button>
          </div>
        ) : (
          <>
            <div className="voice-control-bar">
              <button className={muted ? 'voice-control-active' : ''} title={muted ? 'Activer le micro' : 'Couper le micro'} onClick={() => void toggleMicrophone()}>{muted ? <MicOff size={17} /> : <Mic size={17} />}<span>{muted ? 'Micro coupé' : 'Micro'}</span></button>
              <button className={cameraEnabled ? 'voice-control-active' : ''} title={cameraEnabled ? 'Arrêter la caméra' : 'Activer la caméra'} onClick={() => void toggleCamera()}><Camera size={17} /><span>{cameraEnabled ? 'Caméra active' : 'Caméra'}</span></button>
              <button className={screenShareEnabled ? 'voice-control-active' : ''} title={screenShareEnabled ? 'Arrêter le partage' : 'Partager l’écran'} onClick={() => void toggleScreenShare()}><MonitorUp size={17} /><span>{screenShareEnabled ? 'Arrêter le partage' : 'Partager l’écran'}</span></button>
              <button className={soundboardOpen ? 'voice-control-active' : ''} title="Ouvrir le soundboard" onClick={() => setSoundboardOpen((open) => !open)}><Volume2 size={17} /><span>Soundboard</span></button>
              <button className="voice-leave-button" title="Quitter le salon" onClick={() => void leaveVoice()}><PhoneOff size={17} /><span>Quitter</span></button>
            </div>
            {soundboardOpen && (
              <section className="voice-soundboard">
                <header><strong>Soundboard</strong><button title="Fermer le soundboard" onClick={() => setSoundboardOpen(false)}><X size={15} /></button></header>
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
                  <button className="voice-add-sound" onClick={() => soundFileInputRef.current?.click()}><Plus size={14} /> Ajouter un son</button>
                  <input ref={soundFileInputRef} type="file" accept="audio/*" hidden onChange={addSoundClip} />
                </div>
                <small>Les sons sont diffusés aux personnes présentes. Les fichiers personnalisés restent dans ce navigateur.</small>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}

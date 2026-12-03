import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, PhoneOff } from 'lucide-react'
import { Room, RoomEvent, type Track } from 'livekit-client'
import { fetchDirectCallVoiceCredentials, formatLiveKitVoiceError } from './firebaseAuth'

function RemoteAudio({ track }: { track: Track }) {
  const audioRef = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    track.attach(audio)
    return () => { track.detach(audio) }
  }, [track])

  return <audio ref={audioRef} autoPlay />
}

export function DirectCallView({
  callId,
  friendName,
  onLeave,
}: {
  callId: string
  friendName: string
  onLeave: () => void
}) {
  const roomRef = useRef<Room | null>(null)
  const mountedRef = useRef(true)
  const [tracks, setTracks] = useState<Track[]>([])
  const [connected, setConnected] = useState(false)
  const [muted, setMuted] = useState(false)
  const [error, setError] = useState('')
  const [isConnecting, setIsConnecting] = useState(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      const room = roomRef.current
      roomRef.current = null
      if (!room) return
      void room.disconnect().catch((caught: unknown) => {
        console.error('Impossible de fermer l’appel privé.', caught)
      })
    }
  }, [callId])

  const joinCall = async () => {
    if (roomRef.current || isConnecting) return
    const room = new Room({ adaptiveStream: true, dynacast: true })
    roomRef.current = room
    const refreshTracks = () => {
      if (roomRef.current !== room) return
      setTracks([...room.remoteParticipants.values()].flatMap((participant) =>
        [...participant.trackPublications.values()].flatMap((publication) =>
          publication.kind === 'audio' && publication.track ? [publication.track] : [],
        ),
      ))
    }
    room.on(RoomEvent.TrackSubscribed, refreshTracks)
    room.on(RoomEvent.TrackUnsubscribed, refreshTracks)
    room.on(RoomEvent.ParticipantDisconnected, refreshTracks)
    setIsConnecting(true)
    setError('')
    try {
      const credentials = await fetchDirectCallVoiceCredentials(callId)
      if (!mountedRef.current || roomRef.current !== room) return
      await room.connect(credentials.serverUrl, credentials.token)
      if (!mountedRef.current || roomRef.current !== room) {
        await room.disconnect()
        return
      }
      await room.localParticipant.setMicrophoneEnabled(true)
      setConnected(true)
      refreshTracks()
    } catch (caught) {
      if (mountedRef.current) {
        console.error('Impossible de rejoindre l’appel privé.', caught)
        setConnected(false)
        setTracks([])
        setError(formatLiveKitVoiceError(caught))
      }
      if (roomRef.current === room) roomRef.current = null
      await room.disconnect().catch((disconnectError: unknown) => {
        console.error('Impossible de fermer la connexion LiveKit après un échec.', disconnectError)
      })
    } finally {
      if (mountedRef.current) setIsConnecting(false)
    }
  }

  const toggleMicrophone = async () => {
    const room = roomRef.current
    if (!room || !connected) return
    try {
      await room.localParticipant.setMicrophoneEnabled(muted)
      setMuted(!muted)
      setError('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible de modifier le micro.')
    }
  }

  const leaveCall = async () => {
    const room = roomRef.current
    roomRef.current = null
    try {
      if (room) await room.disconnect()
    } catch (caught) {
      console.error('Impossible de fermer proprement l’appel privé.', caught)
      setError(caught instanceof Error ? caught.message : 'Impossible de fermer proprement l’appel.')
    } finally {
      onLeave()
    }
  }

  return (
    <section className="direct-call" aria-label="Appel vocal privé">
      <div>
        <strong>{connected ? `En appel avec ${friendName}` : `Appel vocal avec ${friendName}`}</strong>
        <span>{isConnecting ? 'Connexion au micro…' : connected ? 'Appel audio sécurisé' : error || 'Prêt à rejoindre'}</span>
      </div>
      {tracks.map((track) => <RemoteAudio key={track.sid} track={track} />)}
      {error && <p role="alert">{error}</p>}
      {!connected && <button type="button" disabled={isConnecting} onClick={() => void joinCall()}>
        {isConnecting ? 'Connexion…' : 'Rejoindre l’appel'}
      </button>}
      <button type="button" disabled={!connected} onClick={() => void toggleMicrophone()} aria-label={muted ? 'Activer le micro' : 'Couper le micro'}>
        {muted ? <MicOff size={16} /> : <Mic size={16} />}
        {muted ? 'Micro coupé' : 'Micro'}
      </button>
      <button type="button" className="direct-call-end" disabled={isConnecting && !connected} onClick={() => void leaveCall()} aria-label="Raccrocher">
        <PhoneOff size={16} /> Raccrocher
      </button>
    </section>
  )
}

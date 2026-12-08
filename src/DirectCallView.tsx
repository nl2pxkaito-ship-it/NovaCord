import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Camera, LoaderCircle, Mic, MicOff, Minimize2, MonitorUp, PhoneCall, PhoneOff } from 'lucide-react'
import { Room, RoomEvent, type Track } from 'livekit-client'
import { fetchDirectCallVoiceCredentials, formatLiveKitCameraError, formatLiveKitVoiceError } from './firebaseAuth'
import { callBannerStyle, type CallProfile } from './bannerCrop'
import { CallIdentity } from './CallIdentity'
import { useNovaCordLanguage } from './i18n'

type MediaTile = {
  id: string
  name: string
  local: boolean
  source: Track.Source
  track: Track
}

function CallMedia({ tile }: { tile: MediaTile }) {
  const { t } = useNovaCordLanguage()
  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null)

  useEffect(() => {
    const element = mediaRef.current
    if (!element) return
    tile.track.attach(element)
    return () => { tile.track.detach(element) }
  }, [tile.track])

  if (tile.track.kind === 'audio') return <audio ref={mediaRef} autoPlay />
  return (
    <article className={tile.source === 'screen_share' ? 'direct-call-screen-share' : 'direct-call-camera'}>
      <video ref={mediaRef} autoPlay playsInline muted={tile.local} />
      {tile.source === 'screen_share' && <span>{t('shareScreen')}</span>}
    </article>
  )
}

export function DirectCallParticipants({ friend, own, tiles, status }: {
  friend: CallProfile
  own: CallProfile
  tiles: MediaTile[]
  status: ReactNode
}) {
  return (
    <div className={`direct-call-hero${friend.voiceDisplayMode === 'avatar' || own.voiceDisplayMode === 'avatar' ? ' has-avatar-only' : ''}`}>
      {tiles.filter((tile) => tile.track.kind === 'audio').map((tile) => <CallMedia key={tile.id} tile={tile} />)}
      {[{ profile: friend, local: false }, { profile: own, local: true }].map(({ profile, local }) => {
        const videos = tiles.filter((tile) => tile.track.kind === 'video' && tile.local === local)
        const avatarOnly = profile.voiceDisplayMode === 'avatar'
        return (
          <section
            key={local ? 'own' : 'friend'}
            className={`direct-call-participant${avatarOnly ? ' is-avatar-only' : ''}${videos.length ? ' has-video' : ''}${videos.some((tile) => tile.source === 'screen_share') ? ' has-screen-share' : ''}`}
            aria-label={profile.name}
            style={callBannerStyle(avatarOnly ? null : profile)}
          >
            {videos.map((tile) => <CallMedia key={tile.id} tile={tile} />)}
            {!local && status}
            <CallIdentity name={profile.name} handle={profile.handle} avatar={profile.avatar} local={local} />
          </section>
        )
      })}
    </div>
  )
}

function callFriendProfile(name: string, handle: string, profile: CallProfile | null): CallProfile {
  return {
    name: profile?.name || name,
    handle: profile?.handle || handle,
    avatar: profile?.avatar ?? '',
    banner: profile?.banner ?? '',
    bannerColor: profile?.bannerColor ?? '#34314e',
    bannerPositionX: profile?.bannerPositionX ?? 50,
    bannerPositionY: profile?.bannerPositionY ?? 50,
    voiceDisplayMode: profile?.voiceDisplayMode,
  }
}

export function DirectCallView({ callId, friendName, friendHandle, friendProfile, ownProfile, navigationKey, callError, onLeave }: {
  callId: string
  friendName: string
  friendHandle: string
  friendProfile: CallProfile | null
  ownProfile: CallProfile
  navigationKey: string
  callError?: string
  onLeave: () => void
}) {
  const { t } = useNovaCordLanguage()
  const translateRef = useRef(t)
  useEffect(() => {
    translateRef.current = t
  }, [t])
  const roomRef = useRef<Room | null>(null)
  const leaveTimerRef = useRef<number | null>(null)
  const [tiles, setTiles] = useState<MediaTile[]>([])
  const [connected, setConnected] = useState(false)
  const [connecting, setConnecting] = useState(true)
  const [muted, setMuted] = useState(true)
  const [camera, setCamera] = useState(false)
  const [screen, setScreen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [closing, setClosing] = useState(false)
  const [expandedAt, setExpandedAt] = useState<string | null>(navigationKey)
  const minimized = expandedAt !== navigationKey

  useEffect(() => {
    let active = true
    const room = new Room({ adaptiveStream: true, dynacast: true })
    roomRef.current = room
    const refresh = () => {
      if (!active || roomRef.current !== room) return
      setTiles([room.localParticipant, ...room.remoteParticipants.values()].flatMap((participant) =>
        [...participant.trackPublications.values()].flatMap((publication) => {
          if (!publication.track || publication.isMuted) return []
          if (publication.kind !== 'video' && (participant.isLocal || publication.kind !== 'audio')) return []
          return [{
            id: `${participant.identity}:${publication.trackSid}`,
            name: participant.isLocal ? 'Caméra' : friendName,
            local: participant.isLocal,
            source: publication.source,
            track: publication.track,
          }]
        }),
      ))
      setMuted(!room.localParticipant.isMicrophoneEnabled)
      setCamera(room.localParticipant.isCameraEnabled)
      setScreen(room.localParticipant.isScreenShareEnabled)
    }
    room.on(RoomEvent.TrackSubscribed, refresh)
    room.on(RoomEvent.TrackUnsubscribed, refresh)
    room.on(RoomEvent.TrackMuted, refresh)
    room.on(RoomEvent.TrackUnmuted, refresh)
    room.on(RoomEvent.LocalTrackPublished, refresh)
    room.on(RoomEvent.LocalTrackUnpublished, refresh)
    room.on(RoomEvent.ParticipantDisconnected, refresh)
    room.on(RoomEvent.Disconnected, () => {
      if (!active || roomRef.current !== room) return
      roomRef.current = null
      setConnected(false)
      setTiles([])
      setError(translateRef.current('disconnectedCall'))
    })
    const connect = async () => {
      try {
        const credentials = await fetchDirectCallVoiceCredentials(callId)
        if (!active) return
        await room.connect(credentials.serverUrl, credentials.token)
        if (!active) {
          await room.disconnect()
          return
        }
        setConnected(true)
        refresh()
        try {
          await room.localParticipant.setMicrophoneEnabled(true)
          refresh()
        } catch (microphoneError) {
          if (active) setError(`Connecté, mais le micro n’a pas pu démarrer : ${formatLiveKitVoiceError(microphoneError)}`)
        }
      } catch (caught) {
        if (active) {
          console.error('Impossible de rejoindre l’appel privé.', caught)
          setError(formatLiveKitVoiceError(caught))
          setConnected(false)
          if (roomRef.current === room) roomRef.current = null
        }
        await room.disconnect().catch((disconnectError: unknown) => {
          console.error('Impossible de fermer la connexion LiveKit après un échec.', disconnectError)
        })
      } finally {
        if (active) setConnecting(false)
      }
    }
    void connect()
    return () => {
      active = false
      if (roomRef.current === room) roomRef.current = null
      void room.disconnect().catch((caught: unknown) => console.error('Impossible de fermer l’appel privé.', caught))
    }
  }, [attempt, callId, friendName])

  const toggle = async (kind: 'microphone' | 'camera' | 'screen') => {
    const room = roomRef.current
    if (!room || !connected || busy) return
    setBusy(true)
    setError('')
    try {
      if (kind === 'microphone') await room.localParticipant.setMicrophoneEnabled(muted)
      if (kind === 'camera') await room.localParticipant.setCameraEnabled(!camera)
      if (kind === 'screen') await room.localParticipant.setScreenShareEnabled(!screen, { audio: true })
      setMuted(!room.localParticipant.isMicrophoneEnabled)
      setCamera(room.localParticipant.isCameraEnabled)
      setScreen(room.localParticipant.isScreenShareEnabled)
    } catch (caught) {
      setError(kind === 'camera' ? formatLiveKitCameraError(caught)
        : caught instanceof Error ? caught.message : 'Impossible de modifier le média.')
    } finally {
      setBusy(false)
    }
  }

  const retry = () => {
    setConnecting(true)
    setError('')
    setAttempt((value) => value + 1)
  }

  const leave = () => {
    if (closing) return
    setClosing(true)
    onLeave()
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = null
      setClosing(false)
    }, 320)
  }

  useEffect(() => () => {
    if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current)
  }, [])

  const displayFriend = callFriendProfile(friendName, friendHandle, friendProfile)
  const displayName = displayFriend.name

  return (
    <section className={`direct-call-screen${minimized ? ' is-minimized' : ''}${closing ? ' is-closing' : ''}`} aria-label={t('privateCall')} data-update-busy>
      {minimized && (
        <div className="direct-call-compact">
          <button type="button" className="direct-call-compact-open" onClick={() => setExpandedAt(navigationKey)}>
            <PhoneCall size={17} />
            <span><strong>{displayName}</strong><small>{connecting ? t('connectingCall') : connected ? t('liveCall') : t('disconnectedCall')}</small></span>
          </button>
          <button type="button" className="direct-call-compact-mic" disabled={!connected || busy || closing} onClick={() => void toggle('microphone')} aria-label={muted ? t('enableMicrophone') : t('disableMicrophone')} aria-pressed={!muted}>
            {muted ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
          <button type="button" className="direct-call-compact-end" disabled={closing} onClick={leave} aria-label={t('hangUpAndLeave')}><PhoneOff size={18} /></button>
          {(callError || error) && <p className="direct-call-error" role="alert">{callError || error}</p>}
        </div>
      )}
      <DirectCallParticipants friend={displayFriend} own={ownProfile} tiles={tiles} status={(
        <div className={`direct-call-live-status${connected ? ' is-live' : ''}`} role="status">
          {connecting && <LoaderCircle size={14} className="direct-call-spinner" />}
          <span className="direct-call-status-dot" />
          {connecting ? t('connectingCall') : connected ? t('liveCall') : t('disconnectedCall')}
        </div>
      )} />
      <aside className="direct-call-panel" aria-label={t('privateCall')}>
        <header className="direct-call-panel-header">
          <span>{t('privateCall')}</span>
          <strong>{connected ? t('connectedCall') : connecting ? t('connectingCall') : t('reconnectCall')}</strong>
          <button type="button" className="direct-call-minimize" onClick={() => setExpandedAt(null)} aria-label={t('minimizeCall')} title={t('minimizeCall')}><Minimize2 size={17} /></button>
        </header>
        <div className="direct-call-panel-copy">
          <h1>{t('privateCall')} · {displayName}</h1>
          <p>{connecting ? t('connectingCall') : connected ? t('liveCall') : t('disconnectedCall')}</p>
        </div>
        <div className="direct-call-control-grid">
          <button
            type="button"
            className={`direct-call-control${muted ? ' is-muted' : ''}`}
            disabled={!connected || busy || closing}
            onClick={() => void toggle('microphone')}
            aria-label={muted ? t('enableMicrophone') : t('disableMicrophone')}
            aria-pressed={!muted}
          >
            {muted ? <MicOff size={21} /> : <Mic size={21} />}
            <span>{muted ? t('microphoneMuted') : t('microphoneEnabled')}</span>
          </button>
          <button
            type="button"
            className={`direct-call-control${!camera ? ' is-muted' : ''}`}
            disabled={!connected || busy || closing}
            onClick={() => void toggle('camera')}
            aria-label={camera ? t('disableCamera') : t('enableCamera')}
            aria-pressed={camera}
          >
            <Camera size={21} />
            <span>{camera ? t('cameraEnabled') : t('cameraDisabled')}</span>
          </button>
          <button
            type="button"
            className={`direct-call-control${!screen ? ' is-muted' : ''}`}
            disabled={!connected || busy || closing}
            onClick={() => void toggle('screen')}
            aria-label={screen ? t('stopSharing') : t('shareScreen')}
            aria-pressed={screen}
          >
            <MonitorUp size={21} />
            <span>{screen ? t('stopSharing') : t('shareScreen')}</span>
          </button>
          {!connected && !connecting && (
            <button type="button" className="direct-call-retry" onClick={retry}>
              {t('retryCall')}
            </button>
          )}
          <button type="button" className="direct-call-end" disabled={closing} onClick={leave} aria-label={t('hangUpAndLeave')}>
            <PhoneOff size={19} />
            {t('hangUpCall')}
          </button>
        </div>
        {(callError || error) && <p className="direct-call-error" role="alert">{callError || error}</p>}
      </aside>
    </section>
  )
}

export function DirectCallRingingView({ mode, friendName, friendHandle, friendProfile, ownProfile, navigationKey, callError, onAccept, onDecline }: {
  mode: 'incoming' | 'outgoing'
  friendName: string
  friendHandle: string
  friendProfile: CallProfile | null
  ownProfile: CallProfile
  navigationKey: string
  callError?: string
  onAccept?: () => void
  onDecline: () => void
}) {
  const { t } = useNovaCordLanguage()
  const displayFriend = callFriendProfile(friendName, friendHandle, friendProfile)
  const displayName = displayFriend.name
  const [expandedAt, setExpandedAt] = useState<string | null>(navigationKey)
  const minimized = expandedAt !== navigationKey

  return (
    <section className={`direct-call-screen direct-call-ringing-screen${minimized ? ' is-minimized' : ''}`} aria-label={mode === 'incoming' ? t('incomingCall') : t('outgoingCall')}>
      {minimized && (
        <div className="direct-call-compact">
          <button type="button" className="direct-call-compact-open" onClick={() => setExpandedAt(navigationKey)}>
            <PhoneCall size={17} />
            <span><strong>{displayName}</strong><small>{mode === 'incoming' ? t('incomingCall') : t('outgoingCall')}</small></span>
          </button>
          {mode === 'incoming' && onAccept && <button type="button" className="direct-call-compact-answer" onClick={onAccept} aria-label={t('answerCall')}><PhoneCall size={18} /></button>}
          <button type="button" className="direct-call-compact-end" onClick={onDecline} aria-label={mode === 'incoming' ? t('declineCall') : t('cancelCall')}><PhoneOff size={18} /></button>
          {callError && <p className="direct-call-error" role="alert">{callError}</p>}
        </div>
      )}
      <DirectCallParticipants friend={displayFriend} own={ownProfile} tiles={[]} status={(
        <div className="direct-call-live-status" role="status">
          <span className="direct-call-status-dot" />
          {mode === 'incoming' ? t('incomingCall') : t('liveCall')}
        </div>
      )} />
      <aside className="direct-call-panel direct-call-ringing-panel">
        <header className="direct-call-panel-header">
          <span>{t('privateCall')}</span>
          <strong>{mode === 'incoming' ? t('incomingCall') : t('outgoingCall')}</strong>
          <button type="button" className="direct-call-minimize" onClick={() => setExpandedAt(null)} aria-label={t('minimizeCall')} title={t('minimizeCall')}><Minimize2 size={17} /></button>
        </header>
        <div className="direct-call-panel-copy">
          <h1>{mode === 'incoming' ? `${t('incomingCall')} · ${displayName}` : `${t('outgoingCall')} · ${displayName}`}</h1>
          <p>{mode === 'incoming' ? t('answerCall') : t('connectingCall')}</p>
        </div>
        <div className="direct-call-ring-actions">
          {mode === 'incoming' && onAccept && (
            <button type="button" className="direct-call-answer" onClick={onAccept}>
              <PhoneCall size={19} />
              {t('answerCall')}
            </button>
          )}
          <button type="button" className="direct-call-end" onClick={onDecline}>
            <PhoneOff size={19} />
            {mode === 'incoming' ? t('declineCall') : t('cancelCall')}
          </button>
        </div>
        {callError && <p className="direct-call-error" role="alert">{callError}</p>}
      </aside>
    </section>
  )
}

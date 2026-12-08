import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Track } from 'livekit-client'
import { DirectCallParticipants, DirectCallRingingView, DirectCallView } from './DirectCallView'

const profile = {
  name: 'Nova Friend',
  handle: 'nova_friend',
  avatar: 'https://example.test/avatar.png',
  banner: 'https://example.test/banner.png',
  bannerColor: '#34314e',
  bannerScale: 1,
  bannerPositionX: 50,
  bannerPositionY: 50,
}

const ownProfile = {
  name: 'Mon profil',
  handle: 'mon_compte',
  avatar: 'https://example.test/mon-avatar.png',
  banner: 'https://example.test/ma-banniere.png',
  bannerColor: '#34314e',
  bannerPositionX: 50,
  bannerPositionY: 50,
}

describe('direct call interface', () => {
  it('shows the friend profile and existing media controls in the active call layout', () => {
    const markup = renderToStaticMarkup(createElement(DirectCallView, {
      callId: 'call-123',
      friendName: 'Friend',
      friendHandle: 'friend',
      friendProfile: profile,
      ownProfile,
      navigationKey: 'dm:friend',
      onLeave: () => {},
    }))

    expect(markup).toContain('direct-call-screen')
    expect(markup).toContain('Nova Friend')
    expect(markup).toContain('@nova_friend')
    expect(markup).toContain('src="https://example.test/mon-avatar.png"')
    expect(markup).toContain('Mon profil')
    expect(markup).toContain('@mon_compte')
    expect(markup).toContain('Toi')
    expect(markup).toContain('Activer le micro')
    expect(markup).toContain('Activer la caméra')
    expect(markup).toContain('Partager l’écran')
    expect(markup).toContain('Raccrocher et quitter l’appel')
    expect(markup).toContain('Réduire l’appel')
  })

  it('renders answer and reject actions immediately for an incoming call', () => {
    const markup = renderToStaticMarkup(createElement(DirectCallRingingView, {
      mode: 'incoming',
      friendName: 'Friend',
      friendHandle: 'friend',
      friendProfile: profile,
      ownProfile,
      navigationKey: 'dm:friend',
      onAccept: () => {},
      onDecline: () => {},
    }))

    expect(markup).toContain('direct-call-screen')
    expect(markup).toContain('Appel entrant · Nova Friend')
    expect(markup).toContain('Répondre')
    expect(markup).toContain('Refuser')
    expect(markup).toContain('Réduire l’appel')
    expect(markup).toContain('src="https://example.test/mon-avatar.png"')
  })

  it('offers cancellation while an outgoing call is ringing', () => {
    const markup = renderToStaticMarkup(createElement(DirectCallRingingView, {
      mode: 'outgoing',
      friendName: 'Friend',
      friendHandle: 'friend',
      friendProfile: profile,
      ownProfile: { ...ownProfile, avatar: '' },
      navigationKey: 'dm:friend',
      onDecline: () => {},
    }))

    expect(markup).toContain('Appel sortant · Nova Friend')
    expect(markup).toContain('Annuler l’appel')
    expect(markup).not.toContain('Répondre')
    expect(markup).toContain('>MO</span>')
  })

  it('uses each participant’s saved appearance in active and ringing calls', () => {
    const common = {
      friendName: 'Friend',
      friendHandle: 'friend',
      friendProfile: { ...profile, voiceDisplayMode: 'avatar' as const },
      ownProfile: { ...ownProfile, voiceDisplayMode: 'classic' as const },
      navigationKey: 'dm:friend',
    }
    const active = renderToStaticMarkup(createElement(DirectCallView, {
      ...common, callId: 'call-123', onLeave: () => {},
    }))
    const ringing = renderToStaticMarkup(createElement(DirectCallRingingView, {
      ...common, mode: 'incoming', onDecline: () => {},
    }))
    for (const markup of [active, ringing]) {
      expect(markup).toContain('direct-call-hero has-avatar-only')
      expect(markup).toContain('direct-call-participant is-avatar-only')
      expect(markup).not.toContain('example.test/banner.png')
      expect(markup).toContain('example.test/ma-banniere.png')
      expect(markup.indexOf('aria-label="Nova Friend"')).toBeLessThan(markup.indexOf('aria-label="Mon profil"'))
    }
  })

  it('keeps video and screen sharing on a square profile without showing its banner', () => {
    const video = { kind: 'video' } as Track
    const markup = renderToStaticMarkup(createElement(DirectCallParticipants, {
      friend: profile,
      own: { ...ownProfile, voiceDisplayMode: 'avatar' },
      status: null,
      tiles: [
        { id: 'local-camera', name: 'Caméra', local: true, source: Track.Source.Camera, track: video },
        { id: 'local-screen', name: 'Caméra', local: true, source: Track.Source.ScreenShare, track: video },
      ],
    }))
    const ownArea = markup.slice(markup.indexOf('aria-label="Mon profil"'))
    expect(markup).toContain('direct-call-participant is-avatar-only has-video has-screen-share')
    expect(markup).toContain('example.test/banner.png')
    expect(ownArea).not.toContain('example.test/ma-banniere.png')
    expect(ownArea).toContain('direct-call-camera')
    expect(ownArea).toContain('direct-call-screen-share')
    expect(ownArea).toContain('Mon profil')
  })

  it('keeps each camera and screen share in its owner’s vertical area', () => {
    const video = { kind: 'video' } as Track
    const audio = { kind: 'audio' } as Track
    const markup = renderToStaticMarkup(createElement(DirectCallParticipants, {
      friend: profile,
      own: ownProfile,
      status: null,
      tiles: [
        { id: 'remote-camera', name: 'Friend', local: false, source: Track.Source.Camera, track: video },
        { id: 'local-camera', name: 'Caméra', local: true, source: Track.Source.Camera, track: video },
        { id: 'local-screen', name: 'Caméra', local: true, source: Track.Source.ScreenShare, track: video },
        { id: 'remote-audio', name: 'Friend', local: false, source: Track.Source.Microphone, track: audio },
      ],
    }))
    const remote = markup.indexOf('aria-label="Nova Friend"')
    const local = markup.indexOf('aria-label="Mon profil"')
    expect(remote).toBeGreaterThan(-1)
    expect(local).toBeGreaterThan(remote)
    const remoteArea = markup.slice(remote, local)
    const ownArea = markup.slice(local)
    expect(remoteArea).toContain('example.test/banner.png')
    expect(remoteArea).toContain('direct-call-camera')
    expect(remoteArea).not.toContain('direct-call-screen-share')
    expect(ownArea).toContain('example.test/ma-banniere.png')
    expect(ownArea).toContain('direct-call-camera')
    expect(ownArea).toContain('direct-call-screen-share')
    expect(markup).toContain('<audio')
  })
})

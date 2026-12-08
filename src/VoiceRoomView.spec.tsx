import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Track } from 'livekit-client'
import { describe, expect, it } from 'vitest'
import { VoiceParticipants, VoiceRoomView } from './VoiceRoomView'

const ownProfile = {
  name: 'Moi', handle: 'moi', avatar: 'https://example.test/moi.png',
  banner: 'https://example.test/moi-banner.png', bannerColor: '#34314e', bannerPositionX: 50, bannerPositionY: 50,
}
const friend = {
  name: 'Alice', handle: 'alice', avatar: 'https://example.test/alice.png',
  banner: 'https://example.test/alice-banner.png', bannerColor: '#34314e', bannerPositionX: 30, bannerPositionY: 70,
}
const local = {
  id: 'local', name: 'Moi', uid: '', profileKey: '', isLocal: true,
  speaking: false, microphoneEnabled: true, cameraEnabled: false, screenShareEnabled: false,
}
const alice = {
  id: 'alice-room', name: 'Alice', uid: '', profileKey: 'alice-key', isLocal: false,
  speaking: true, microphoneEnabled: false, cameraEnabled: true, screenShareEnabled: false,
}
const bob = { ...alice, id: 'bob-room', name: 'Bob', profileKey: 'bob-key', speaking: false, cameraEnabled: false }

describe('server voice call layout', () => {
  it('adds and removes a large profile area as participants join and leave', () => {
    const render = (participants: typeof local[]) => renderToStaticMarkup(createElement(VoiceParticipants, {
      participants, mediaTiles: [], profiles: {}, fallbackProfiles: { 'alice-key': friend }, ownProfile,
    }))
    const alone = render([local])
    const together = render([local, alice, bob])
    const afterLeave = render([local, bob])
    expect((alone.match(/voice-call-participant(?="| )/g) ?? [])).toHaveLength(1)
    expect((together.match(/voice-call-participant(?="| )/g) ?? [])).toHaveLength(3)
    expect((afterLeave.match(/voice-call-participant(?="| )/g) ?? [])).toHaveLength(2)
    expect(together).toContain('example.test/alice-banner.png')
    expect(together).toContain('src="https://example.test/alice.png"')
    expect(together).toContain('@alice')
    expect(together).toContain('voice-call-participant speaking')
    expect(together.indexOf('aria-label="Alice"')).toBeLessThan(together.indexOf('aria-label="Moi"'))
    expect(afterLeave).not.toContain('aria-label="Alice"')
  })

  it('keeps each camera and screen share inside the correct participant area', () => {
    const video = { kind: 'video' } as Track
    const markup = renderToStaticMarkup(createElement(VoiceParticipants, {
      participants: [local, alice, bob],
      mediaTiles: [
        { id: 'alice-camera', participantId: alice.id, name: 'Alice', isLocal: false, source: Track.Source.Camera, track: video },
        { id: 'bob-screen', participantId: bob.id, name: 'Bob', isLocal: false, source: Track.Source.ScreenShare, track: video },
      ],
      profiles: {}, fallbackProfiles: { 'alice-key': friend }, ownProfile,
    }))
    const aliceArea = markup.slice(markup.indexOf('aria-label="Alice"'), markup.indexOf('aria-label="Bob"'))
    const bobArea = markup.slice(markup.indexOf('aria-label="Bob"'), markup.indexOf('aria-label="Moi"'))
    const localArea = markup.slice(markup.indexOf('aria-label="Moi"'))
    expect(aliceArea).toContain('direct-call-camera')
    expect(aliceArea).not.toContain('direct-call-screen-share')
    expect(bobArea).toContain('direct-call-screen-share')
    expect(bobArea).not.toContain('direct-call-camera')
    expect(localArea).not.toContain('<video')
  })

  it('keeps the existing explicit join and room code controls', () => {
    const markup = renderToStaticMarkup(createElement(VoiceRoomView, {
      channel: { id: 'voice', name: 'Général' }, communityId: 'community', profileName: 'Moi',
      participantProfiles: {}, ownProfile, visible: true, muted: false,
      onExpand: () => {}, onJoin: () => {}, onLeave: () => {}, onToggleMute: () => {},
    }))
    expect(markup).toContain('Rejoindre le vocal')
    expect(markup).toContain('Code du salon vocal')
  })

  it('uses each participant’s own appearance and keeps video in avatar mode', () => {
    const video = { kind: 'video' } as Track
    const markup = renderToStaticMarkup(createElement(VoiceParticipants, {
      participants: [local, alice],
      mediaTiles: [{ id: 'alice-camera', participantId: alice.id, name: 'Alice', isLocal: false, source: Track.Source.Camera, track: video }],
      profiles: {}, fallbackProfiles: { 'alice-key': { ...friend, voiceDisplayMode: 'avatar' } },
      ownProfile: { ...ownProfile, voiceDisplayMode: 'classic' },
    }))
    const aliceArea = markup.slice(markup.indexOf('voice-call-participant is-avatar-only'), markup.indexOf('aria-label="Moi"'))
    const ownArea = markup.slice(markup.indexOf('aria-label="Moi"'))
    expect(markup).toContain('voice-call-participants has-avatar-only')
    expect(aliceArea).not.toContain('example.test/alice-banner.png')
    expect(aliceArea).toContain('src="https://example.test/alice.png"')
    expect(aliceArea).toContain('<video')
    expect(markup).toContain('example.test/moi-banner.png')
    expect(ownArea).toContain('@moi')
  })
})

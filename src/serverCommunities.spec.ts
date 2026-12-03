import { describe, expect, it } from 'vitest'
import { isCommunity, isCommunityChatMessage, isMessageAttachment } from './serverCommunities'

const validCommunity = {
  id: 'community-1',
  name: 'Les créatifs',
  color: '#806cff',
  channels: [{ id: 'general', name: 'général', type: 'text' }],
  roles: [{ id: 'everyone', name: '@everyone', color: '#aeb2bf', permissions: ['viewChannels'] }],
  ownerUid: 'owner-1',
  tag: 'NOVA',
  emojis: [{ id: 'wave', name: 'salut', value: '👋' }],
  stickers: [{ id: 'cat', name: 'Chat', url: 'https://cdn.example.test/cat.png' }],
  soundboard: ['ping', 'boop'],
  access: { requireVerifiedEmail: true },
}

describe('shared community response validation', () => {
  it('accepts a valid shared server configuration', () => {
    expect(isCommunity(validCommunity)).toBe(true)
  })

  it('rejects unsafe sticker URLs and unknown soundboard entries', () => {
    expect(isCommunity({
      ...validCommunity,
      stickers: [{ id: 'x', name: 'unsafe', url: 'javascript:alert(1)' }],
    })).toBe(false)
    expect(isCommunity({ ...validCommunity, soundboard: ['unlisted-sound'] })).toBe(false)
  })

  it('rejects invalid role permissions before rendering them', () => {
    expect(isCommunity({
      ...validCommunity,
      roles: [{ ...validCommunity.roles[0], permissions: ['manage-everything'] }],
    })).toBe(false)
  })
})

describe('shared message validation', () => {
  const attachment = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    name: 'image.png',
    type: 'image/png',
    size: 1024,
  }

  it('accepts a shared channel message with a private attachment reference', () => {
    expect(isCommunityChatMessage({
      id: 'message-1',
      senderUid: 'member-1',
      author: 'Member',
      text: '',
      createdAt: '2026-12-03T12:00:00.000Z',
      attachments: [attachment],
    })).toBe(true)
  })

  it('rejects unsupported or oversized attachment metadata', () => {
    expect(isMessageAttachment({ ...attachment, type: 'application/x-executable' })).toBe(false)
    expect(isMessageAttachment({ ...attachment, size: 10 * 1024 * 1024 + 1 })).toBe(false)
  })
})

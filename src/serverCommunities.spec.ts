import { describe, expect, it } from 'vitest'
import { isCommunity } from './serverCommunities'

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

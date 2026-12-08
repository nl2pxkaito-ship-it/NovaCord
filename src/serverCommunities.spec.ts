import { describe, expect, it } from 'vitest'
import {
  createCommunityBlueprintStructure,
  removeCommunityCategory,
  filterOnlineCommunityMembers,
  groupCommunityMembersByRole,
  getCommunityInviteLink,
  getCommunityInviteCode,
  isCommunity,
  isCommunityChatMessage,
  isCommunityInvitePreview,
  isMessageAttachment,
  type CommunityMember,
  type CommunityRole,
  type Community,
} from './serverCommunities'

describe('removing a category', () => {
  const restricted = { id: 'everyone', type: 'role' as const, allow: [], deny: ['view'] }
  const extra = { id: 'member', type: 'member' as const, allow: ['view'], deny: [] }
  const community: Community = {
    id: 'server', name: 'Serveur', color: '#806cff', roles: [],
    categories: [{ id: 'private', name: 'Privé', overwrites: [restricted] }, { id: 'other', name: 'Autre' }],
    channels: [
      { id: 'text', name: 'secret', type: 'text', categoryId: 'private', overwrites: [extra] },
      { id: 'voice', name: 'vocal', type: 'voice', categoryId: 'private', syncPermissions: false },
      { id: 'other', name: 'autre', type: 'text', categoryId: 'other' },
    ],
  }

  it('keeps channels and their inherited restrictions while detaching them', () => {
    const updated = removeCommunityCategory(community, 'private')
    expect(updated.categories?.map((category) => category.id)).toEqual(['other'])
    expect(updated.channels[0]).toMatchObject({ id: 'text', overwrites: [restricted, extra] })
    expect(updated.channels[0].categoryId).toBeUndefined()
    expect(updated.channels[1].categoryId).toBeUndefined()
    expect(updated.channels[1].overwrites).toBeUndefined()
    expect(updated.channels[2]).toEqual(community.channels[2])
    expect(community.channels[0].categoryId).toBe('private')
  })

  it('refuses deletion rather than losing restrictions when too many overwrites would be needed', () => {
    const full = { ...community, channels: [{ ...community.channels[0], overwrites: Array(100).fill(extra) }] }
    expect(() => removeCommunityCategory(full, 'private')).toThrow('trop de permissions')
  })
})

describe('AI community blueprint', () => {
  it('creates linked categories and channels while leaving generated roles unprivileged', () => {
    const result = createCommunityBlueprintStructure({
      categories: [{ name: ' Jeux ' }],
      channels: [{ name: ' Parties ', type: 'voice', category: 0 }, { name: 'accueil', type: 'text', category: -1 }],
      roles: [{ name: ' Joueur ' }],
    })
    expect(result.categories[0].name).toBe('Jeux')
    expect(result.channels[0]).toMatchObject({ name: 'Parties', type: 'voice', categoryId: result.categories[0].id })
    expect(result.channels[1]).not.toHaveProperty('categoryId')
    expect(result.roles[0]).toMatchObject({ name: 'Joueur', permissions: [] })
  })
})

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

  it('stores an independent visual identity for each server', () => {
    const first = { ...validCommunity, id: 'community-a', icon: 'data:image/png;base64,aW1hZ2UtYQ==' }
    const second = { ...validCommunity, id: 'community-b', icon: 'data:image/png;base64,aW1hZ2UtYg==' }
    expect(isCommunity(first)).toBe(true)
    expect(isCommunity(second)).toBe(true)
    expect(first.icon).not.toBe(second.icon)
  })

  it('accepts categories and rich channel settings', () => {
    expect(isCommunity({
      ...validCommunity,
      categories: [{ id: 'staff', name: 'Équipe', position: 0, private: true }],
      channels: [{
        id: 'staff-voice',
        name: 'Réunion staff',
        type: 'private_voice',
        categoryId: 'staff',
        userLimit: 12,
        bitrate: 128,
        private: true,
        syncPermissions: true,
        overwrites: [{ id: 'everyone', type: 'role', allow: [], deny: ['view'] }],
      }],
    })).toBe(true)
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

describe('community invite links', () => {
  it('extracts an invite code from a raw code, a query link, or a path link', () => {
    expect(getCommunityInviteCode('ABCD1234')).toBe('ABCD1234')
    expect(getCommunityInviteCode('https://novacord.example/?invite=ABCD1234')).toBe('ABCD1234')
    expect(getCommunityInviteCode('https://novacord.example/invite/ABCD1234?source=share')).toBe('ABCD1234')
  })

  it('finds an invite URL in message text and ignores trailing punctuation', () => {
    expect(getCommunityInviteLink('Rejoins-nous : https://novacord.example/?invite=ABCDEF0123456789.')).toEqual({
      code: 'ABCDEF0123456789',
      url: 'https://novacord.example/?invite=ABCDEF0123456789',
    })
    expect(getCommunityInviteLink('https://example.test/?invite=nope')).toBeNull()
  })

  it('validates preview metadata without accepting malformed image or count values', () => {
    const preview = {
      code: 'ABCDEF0123456789',
      communityId: 'community-1',
      name: 'Les créatifs',
      color: '#806cff',
      memberCount: 12,
      createdAt: '2025-01-01T00:00:00.000Z',
      isMember: false,
      isBanned: false,
    }
    expect(isCommunityInvitePreview(preview)).toBe(true)
    expect(isCommunityInvitePreview({ ...preview, memberCount: -1 })).toBe(false)
    expect(isCommunityInvitePreview({ ...preview, icon: 'javascript:alert(1)' })).toBe(false)
  })
})

describe('community member role groups', () => {
  const members: CommunityMember[] = [
    { uid: 'owner', displayName: 'Owner', username: 'owner', roleIds: [], joinedAt: '' },
    { uid: 'admin', displayName: 'Admin', username: 'admin', roleIds: ['admin-role', 'moderator-role', 'everyone'], joinedAt: '' },
    { uid: 'moderator', displayName: 'Moderator', username: 'moderator', roleIds: ['moderator-role', 'everyone'], joinedAt: '' },
    { uid: 'member', displayName: 'Member', username: 'member', roleIds: ['everyone'], joinedAt: '' },
  ]
  const roles: CommunityRole[] = [
    { id: 'admin-role', name: 'Administrateur', color: '#f0b232', permissions: ['manageRoles'] },
    { id: 'moderator-role', name: 'Modérateur', color: '#806cff', permissions: ['viewChannels'] },
    { id: 'everyone', name: '@everyone', color: '#aeb2bf', permissions: ['viewChannels'] },
  ]

  it('groups everyone by role without a separate owner category', () => {
    const groups = groupCommunityMembersByRole(members, roles)

    expect(groups.map((group) => [group.name, group.members.map((member) => member.uid)])).toEqual([
      ['Administrateur', ['admin']],
      ['Modérateur', ['moderator']],
      ['Membres', ['owner', 'member']],
    ])
  })

  it('only keeps members with an active presence', () => {
    expect(filterOnlineCommunityMembers(members, ['moderator', 'member']).map((member) => member.uid))
      .toEqual(['moderator', 'member'])
    expect(filterOnlineCommunityMembers(members, [])).toEqual([])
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

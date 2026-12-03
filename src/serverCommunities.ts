export type CommunityPermission =
  | 'viewChannels'
  | 'sendMessages'
  | 'createChannels'
  | 'manageRoles'
  | 'joinVoice'
  | 'manageServer'

export type CommunityChannel = { id: string; name: string; type: 'text' | 'voice' }
export type CommunityRole = {
  id: string
  name: string
  color: string
  icon?: string
  permissions: CommunityPermission[]
}
export type CommunityEmoji = { id: string; name: string; value: string }
export type CommunitySticker = { id: string; name: string; url: string }
export type CommunityAccessSettings = { requireVerifiedEmail: boolean }
export type Community = {
  id: string
  name: string
  color: string
  channels: CommunityChannel[]
  roles: CommunityRole[]
  ownerUid?: string
  description?: string
  tag?: string
  emojis?: CommunityEmoji[]
  stickers?: CommunitySticker[]
  soundboard?: string[]
  access?: CommunityAccessSettings
}

export type CommunityMember = {
  uid: string
  displayName: string
  username: string
  roleIds: string[]
  joinedAt: string
}

export type CommunityInvite = {
  code: string
  expires_at: string
  max_uses: number
  uses: number
  revoked: number
  created_at: string
}

export type CommunityBan = {
  uid: string
  reason: string
  actorUid: string
  createdAt: string
}

export type CommunityAuditLog = {
  id: string
  actorUid: string
  action: string
  targetUid: string | null
  details: string
  createdAt: string
}

const permissions: CommunityPermission[] = [
  'viewChannels',
  'sendMessages',
  'createChannels',
  'manageRoles',
  'joinVoice',
  'manageServer',
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCommunityPermission(value: unknown): value is CommunityPermission {
  return permissions.some((permission) => permission === value)
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export function isCommunity(value: unknown): value is Community {
  return isRecord(value)
    && typeof value.id === 'string'
    && /^[A-Za-z0-9_-]{1,80}$/.test(value.id)
    && typeof value.name === 'string'
    && value.name.trim().length >= 2
    && value.name.length <= 50
    && typeof value.color === 'string'
    && /^#[0-9A-Fa-f]{6}$/.test(value.color)
    && (value.ownerUid === undefined || typeof value.ownerUid === 'string')
    && Array.isArray(value.channels)
    && value.channels.length <= 200
    && value.channels.every((channel) => (
      isRecord(channel)
      && typeof channel.id === 'string'
      && /^[A-Za-z0-9_-]{1,80}$/.test(channel.id)
      && typeof channel.name === 'string'
      && channel.name.trim().length > 0
      && channel.name.length <= 64
      && (channel.type === 'text' || channel.type === 'voice')
    ))
    && Array.isArray(value.roles)
    && value.roles.length <= 100
    && value.roles.every((role) => (
      isRecord(role)
      && typeof role.id === 'string'
      && /^[A-Za-z0-9_-]{1,80}$/.test(role.id)
      && typeof role.name === 'string'
      && role.name.trim().length > 0
      && role.name.length <= 32
      && typeof role.color === 'string'
      && /^#[0-9A-Fa-f]{6}$/.test(role.color)
      && Array.isArray(role.permissions)
      && role.permissions.every(isCommunityPermission)
      && (role.icon === undefined || (typeof role.icon === 'string' && role.icon.length <= 4))
    ))
    && (value.description === undefined || (typeof value.description === 'string' && value.description.length <= 300))
    && (value.tag === undefined || (typeof value.tag === 'string' && /^[A-Z0-9]{0,4}$/.test(value.tag)))
    && (value.emojis === undefined || (
      Array.isArray(value.emojis)
      && value.emojis.length <= 50
      && value.emojis.every((emoji) => isRecord(emoji)
        && typeof emoji.id === 'string'
        && /^[A-Za-z0-9_-]{1,80}$/.test(emoji.id)
        && typeof emoji.name === 'string'
        && /^[a-z0-9_]{1,32}$/.test(emoji.name)
        && typeof emoji.value === 'string'
        && emoji.value.length > 0
        && emoji.value.length <= 8)
    ))
    && (value.stickers === undefined || (
      Array.isArray(value.stickers)
      && value.stickers.length <= 30
      && value.stickers.every((sticker) => isRecord(sticker)
        && typeof sticker.id === 'string'
        && /^[A-Za-z0-9_-]{1,80}$/.test(sticker.id)
        && typeof sticker.name === 'string'
        && sticker.name.length <= 32
        && typeof sticker.url === 'string'
        && isHttpsUrl(sticker.url))
    ))
    && (value.soundboard === undefined || (
      Array.isArray(value.soundboard)
      && value.soundboard.length <= 4
      && value.soundboard.every((sound) => typeof sound === 'string' && ['ping', 'boop', 'alert', 'win'].includes(sound))
    ))
    && (value.access === undefined || (
      isRecord(value.access)
      && typeof value.access.requireVerifiedEmail === 'boolean'
    ))
}

export function isCommunityInvite(value: unknown): value is CommunityInvite {
  return isRecord(value)
    && typeof value.code === 'string'
    && /^[A-F0-9]{16}$/.test(value.code)
    && typeof value.expires_at === 'string'
    && typeof value.max_uses === 'number'
    && typeof value.uses === 'number'
    && (value.revoked === 0 || value.revoked === 1)
    && typeof value.created_at === 'string'
}

export function isCommunityBan(value: unknown): value is CommunityBan {
  return isRecord(value)
    && typeof value.uid === 'string'
    && typeof value.reason === 'string'
    && typeof value.actorUid === 'string'
    && typeof value.createdAt === 'string'
}

export function isCommunityAuditLog(value: unknown): value is CommunityAuditLog {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.actorUid === 'string'
    && typeof value.action === 'string'
    && (value.targetUid === null || typeof value.targetUid === 'string')
    && typeof value.details === 'string'
    && typeof value.createdAt === 'string'
}

export function isCommunityMember(value: unknown): value is CommunityMember {
  return isRecord(value)
    && typeof value.uid === 'string'
    && typeof value.displayName === 'string'
    && typeof value.username === 'string'
    && Array.isArray(value.roleIds)
    && value.roleIds.every((roleId) => typeof roleId === 'string')
    && typeof value.joinedAt === 'string'
}

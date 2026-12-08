import { COMMUNITY_SOUND_CATALOG } from '../shared/communityBoosts'
import { isStoredCommunityPermission, type StoredCommunityPermission } from '../shared/communityPermissions'
import type { CommunityBlueprint } from '../shared/communityBlueprint'

export type CommunityPermission = StoredCommunityPermission

export type CommunityChannelType =
  | 'text' | 'announcement' | 'discussion' | 'suggestion' | 'commands'
  | 'forum' | 'stage' | 'media' | 'voice' | 'private_voice' | 'afk'

export type CommunityChannelOverwrite = {
  id: string
  type: 'role' | 'member'
  allow: string[]
  deny: string[]
}

export type CommunityChannel = {
  id: string
  name: string
  type: CommunityChannelType
  categoryId?: string
  description?: string
  topic?: string
  position?: number
  userLimit?: number
  bitrate?: number
  slowmodeSeconds?: number
  nsfw?: boolean
  private?: boolean
  syncPermissions?: boolean
  overwrites?: CommunityChannelOverwrite[]
  temporary?: boolean
  createdAt?: string
}

export type CommunityChannelCategory = {
  id: string
  name: string
  position?: number
  private?: boolean
  syncPermissions?: boolean
  overwrites?: CommunityChannelOverwrite[]
}
export type CommunityRole = {
  id: string
  name: string
  color: string
  icon?: string
  permissions: CommunityPermission[]
}
export type CommunityEmoji = { id: string; name: string; value: string }
export type CommunityCustomSound = { id: string; name: string; attachmentId: string }
export type CommunitySticker = { id: string; name: string; url: string }
export type CommunityAccessSettings = { requireVerifiedEmail: boolean }
export type CommunityBoostStatus = {
  boosted: boolean
  boostCount: number
  count: number
  available: number
  spent: number
  total: number
  unlimited?: boolean
}
export type Community = {
  id: string
  name: string
  color: string
  channels: CommunityChannel[]
  categories?: CommunityChannelCategory[]
  roles: CommunityRole[]
  ownerUid?: string
  description?: string
  tag?: string
  icon?: string
  serverBanner?: string
  activeBoostLevel?: number
  boostPerks?: {
    serverTag: boolean
    badgePack: boolean
    roleStyles: boolean
  }
  emojis?: CommunityEmoji[]
  stickers?: CommunitySticker[]
  soundboard?: string[]
  customSounds?: CommunityCustomSound[]
  access?: CommunityAccessSettings
}

export function removeCommunityCategory(community: Community, categoryId: string): Community {
  const category = community.categories?.find((item) => item.id === categoryId)
  if (!category) throw new Error('Cette catégorie n’existe plus.')
  const channels = community.channels.map((channel) => {
    if (channel.categoryId !== categoryId) return channel
    const inherited = channel.syncPermissions !== false ? category.overwrites ?? [] : []
    const overwrites = [...inherited, ...(channel.overwrites ?? [])]
    if (overwrites.length > 100) {
      throw new Error(`Impossible de supprimer cette catégorie : trop de permissions à conserver pour « ${channel.name} ».`)
    }
    return {
      ...channel,
      categoryId: undefined,
      ...(inherited.length ? { overwrites } : {}),
    }
  })
  return { ...community, categories: community.categories?.filter((item) => item.id !== categoryId), channels }
}

export function createCommunityBlueprintStructure(blueprint: CommunityBlueprint): {
  categories: CommunityChannelCategory[]
  channels: CommunityChannel[]
  roles: CommunityRole[]
} {
  const categories = blueprint.categories.map((category) => ({ id: crypto.randomUUID(), name: category.name.trim() }))
  return {
    categories,
    channels: blueprint.channels.map((channel) => ({
      id: crypto.randomUUID(),
      name: channel.name.trim(),
      type: channel.type,
      ...(channel.category >= 0 ? { categoryId: categories[channel.category].id } : {}),
    })),
    roles: blueprint.roles.map((role) => ({
      id: crypto.randomUUID(), name: role.name.trim(), color: '#aeb2bf', permissions: [],
    })),
  }
}

export type CommunityMember = {
  uid: string
  displayName: string
  username: string
  roleIds: string[]
  joinedAt: string
}

export function filterOnlineCommunityMembers(
  members: readonly CommunityMember[],
  onlineUids: readonly string[],
): CommunityMember[] {
  const online = new Set(onlineUids)
  return members.filter((member) => online.has(member.uid))
}

export type CommunityMemberRoleGroup = {
  id: string
  roleId?: string
  name: string
  color: string
  icon?: string
  members: CommunityMember[]
}

export function groupCommunityMembersByRole(
  members: readonly CommunityMember[],
  roles: readonly CommunityRole[],
): CommunityMemberRoleGroup[] {
  const roleGroups = roles
    .filter((role) => role.name !== '@everyone')
    .map<CommunityMemberRoleGroup>((role) => ({
      id: `role-${role.id}`,
      roleId: role.id,
      name: role.name,
      color: role.color,
      ...(role.icon ? { icon: role.icon } : {}),
      members: [],
    }))
  const defaultGroup: CommunityMemberRoleGroup = {
    id: 'community-members',
    name: 'Membres',
    color: '#9296a5',
    members: [],
  }

  for (const member of members) {
    const assignedRole = roleGroups.find((group) => group.roleId && member.roleIds.includes(group.roleId))
    const group = assignedRole ?? defaultGroup
    group.members.push(member)
  }

  return [...roleGroups, defaultGroup].filter((group) => group.members.length > 0)
}

export type MessageAttachment = {
  id: string
  name: string
  type: string
  size: number
}

export type CommunityChatMessage = {
  id: string
  senderUid: string
  author: string
  text: string
  createdAt: string
  attachments: MessageAttachment[]
}

export type CommunityInvite = {
  code: string
  expires_at: string
  max_uses: number
  uses: number
  revoked: number
  created_at: string
}

export type CommunityInvitePreview = {
  code: string
  communityId: string
  name: string
  color: string
  icon?: string
  serverBanner?: string
  memberCount: number
  createdAt: string
  isMember: boolean
  isBanned: boolean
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCommunityPermission(value: unknown): value is CommunityPermission {
  return isStoredCommunityPermission(value)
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
      && ['text', 'announcement', 'discussion', 'suggestion', 'commands', 'forum', 'stage', 'media', 'voice', 'private_voice', 'afk'].includes(String(channel.type))
    ))
    && (value.categories === undefined || (
      Array.isArray(value.categories)
      && value.categories.length <= 100
      && value.categories.every((category) => isRecord(category)
        && typeof category.id === 'string'
        && /^[A-Za-z0-9_-]{1,80}$/.test(category.id)
        && typeof category.name === 'string'
        && category.name.trim().length > 0
        && category.name.length <= 64)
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
    && (value.icon === undefined || (
      typeof value.icon === 'string'
      && value.icon.length <= 25_000
      && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.icon)
    ))
    && (value.serverBanner === undefined || (
      typeof value.serverBanner === 'string'
      && value.serverBanner.length <= 60_000
      && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.serverBanner)
    ))
    && (value.activeBoostLevel === undefined || (
      typeof value.activeBoostLevel === 'number'
      && Number.isInteger(value.activeBoostLevel)
      && value.activeBoostLevel >= 0
      && value.activeBoostLevel <= 3
    ))
    && (value.boostPerks === undefined || (
      isRecord(value.boostPerks)
      && typeof value.boostPerks.serverTag === 'boolean'
      && typeof value.boostPerks.badgePack === 'boolean'
      && typeof value.boostPerks.roleStyles === 'boolean'
    ))
    && (value.emojis === undefined || (
      Array.isArray(value.emojis)
      && value.emojis.length <= 250
      && value.emojis.every((emoji) => isRecord(emoji)
        && typeof emoji.id === 'string'
        && /^[A-Za-z0-9_-]{1,80}$/.test(emoji.id)
        && typeof emoji.name === 'string'
        && /^[a-z0-9_]{1,32}$/.test(emoji.name)
        && typeof emoji.value === 'string'
        && emoji.value.length > 0
          && emoji.value.length <= 25_000)
    ))
    && (value.stickers === undefined || (
      Array.isArray(value.stickers)
      && value.stickers.length <= 60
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
      && value.soundboard.length <= COMMUNITY_SOUND_CATALOG.length + 60
      && value.soundboard.every((sound) => (
        typeof sound === 'string'
        && (COMMUNITY_SOUND_CATALOG.some((item) => item.id === sound) || /^custom-[A-Za-z0-9_-]{1,80}$/.test(sound))
      ))
    ))
    && (value.customSounds === undefined || (
      Array.isArray(value.customSounds)
      && value.customSounds.length <= 60
      && value.customSounds.every((sound) => isRecord(sound)
        && typeof sound.id === 'string'
        && /^custom-[A-Za-z0-9_-]{1,80}$/.test(sound.id)
        && typeof sound.name === 'string'
        && sound.name.length <= 32
        && typeof sound.attachmentId === 'string'
        && /^[\da-f-]{36}$/i.test(sound.attachmentId))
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

export function getCommunityInviteCode(input: string): string {
  const value = input.trim()
  const queryCode = /[?&]invite=([^&#]+)/.exec(value)?.[1]
  if (queryCode) return queryCode
  return value.split('/').filter(Boolean).at(-1)?.split(/[?#]/, 1)[0] ?? ''
}

export function getCommunityInviteLink(text: string): { code: string; url: string } | null {
  const links = text.match(/https?:\/\/[^\s<>"'`]+/gi) ?? []
  for (const candidate of links) {
    const url = candidate.replace(/[.,!?;:)\]]+$/, '')
    const code = getCommunityInviteCode(url).toUpperCase()
    if (/^[A-F0-9]{16}$/.test(code)) return { code, url }
  }
  return null
}

export function isCommunityInvitePreview(value: unknown): value is CommunityInvitePreview {
  return isRecord(value)
    && typeof value.code === 'string'
    && /^[A-F0-9]{16}$/.test(value.code)
    && typeof value.communityId === 'string'
    && /^[A-Za-z0-9_-]{1,80}$/.test(value.communityId)
    && typeof value.name === 'string'
    && value.name.trim().length >= 2
    && value.name.length <= 50
    && typeof value.color === 'string'
    && /^#[0-9A-Fa-f]{6}$/.test(value.color)
    && (value.icon === undefined || (
      typeof value.icon === 'string'
      && value.icon.length <= 25_000
      && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.icon)
    ))
    && (value.serverBanner === undefined || (
      typeof value.serverBanner === 'string'
      && value.serverBanner.length <= 60_000
      && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.serverBanner)
    ))
    && Number.isInteger(value.memberCount)
    && Number(value.memberCount) >= 0
    && typeof value.createdAt === 'string'
    && Number.isFinite(Date.parse(value.createdAt))
    && typeof value.isMember === 'boolean'
    && typeof value.isBanned === 'boolean'
}

export function isCommunityBoostStatus(value: unknown): value is CommunityBoostStatus {
  return isRecord(value)
    && typeof value.boosted === 'boolean'
    && Number.isInteger(value.boostCount)
    && Number(value.boostCount) >= 0
    && Number.isInteger(value.count)
    && Number(value.count) >= 0
    && Number.isInteger(value.available)
    && Number(value.available) >= 0
    && Number.isInteger(value.spent)
    && Number(value.spent) >= 0
    && Number.isInteger(value.total)
    && Number(value.total) >= 0
    && (value.unlimited === undefined || typeof value.unlimited === 'boolean')
    && (value.unlimited === true
      || Number(value.available) + Number(value.spent) === Number(value.total))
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

const sharedAttachmentTypes = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'application/zip',
])

export function isMessageAttachment(value: unknown): value is MessageAttachment {
  return isRecord(value)
    && typeof value.id === 'string'
    && /^[\da-f-]{36}$/i.test(value.id)
    && typeof value.name === 'string'
    && value.name.length > 0
    && value.name.length <= 120
    && typeof value.type === 'string'
    && sharedAttachmentTypes.has(value.type)
    && typeof value.size === 'number'
    && Number.isInteger(value.size)
    && value.size > 0
    && value.size <= 10 * 1024 * 1024
}

export function isCommunityChatMessage(value: unknown): value is CommunityChatMessage {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.senderUid === 'string'
    && typeof value.author === 'string'
    && typeof value.text === 'string'
    && typeof value.createdAt === 'string'
    && Array.isArray(value.attachments)
    && value.attachments.length <= 5
    && value.attachments.every(isMessageAttachment)
}

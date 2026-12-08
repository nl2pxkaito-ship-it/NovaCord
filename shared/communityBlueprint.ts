export type CommunityBlueprint = {
  categories: { name: string }[]
  channels: { name: string; type: 'text' | 'voice'; category: number }[]
  roles: { name: string }[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validName(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max
    && [...value].every((character) => character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127)
}

export function isCommunityBlueprint(value: unknown): value is CommunityBlueprint {
  if (!isRecord(value) || !Array.isArray(value.categories) || value.categories.length > 6
    || !value.categories.every((category) => isRecord(category) && validName(category.name, 64))
    || !Array.isArray(value.channels) || value.channels.length < 1 || value.channels.length > 16
    || !Array.isArray(value.roles) || value.roles.length > 8) return false
  const categories = value.categories
  return value.channels.every((channel) => isRecord(channel)
    && validName(channel.name, 64)
    && (channel.type === 'text' || channel.type === 'voice')
    && Number.isInteger(channel.category)
    && Number(channel.category) >= -1
    && Number(channel.category) < categories.length)
    && value.roles.every((role) => isRecord(role) && validName(role.name, 32)
      && !['@everyone', 'administrateur'].includes(role.name.trim().toLowerCase()))
}

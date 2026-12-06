export const DIRECT_MESSAGE_EMOJIS = [
  '😀', '😃', '😄', '😁', '😆', '😂', '🤣', '🥲', '😊', '😍', '🥰', '😎',
  '🤔', '😭', '😡', '👍', '👎', '👏', '🙌', '🙏', '🎉', '🔥', '✨', '❤️',
  '💜', '⭐', '🎮', '💯',
] as const

export type DirectMessageContentPart =
  | { type: 'text'; value: string }
  | { type: 'gif'; url: string }

export type DirectMessageTextLinkPart =
  | { type: 'text'; value: string }
  | { type: 'link'; value: string; href: string }

export function isCommunityGifUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.pathname.toLowerCase().endsWith('.gif')
  } catch {
    return false
  }
}

export function createDirectMessageGifToken(url: string): string {
  if (!isCommunityGifUrl(url)) {
    throw new Error('Le GIF du serveur doit utiliser une URL HTTPS terminée par .gif.')
  }
  return `[[novacord-gif:${encodeURIComponent(url)}]]`
}

export function parseDirectMessageContent(text: string): DirectMessageContentPart[] {
  const parts: DirectMessageContentPart[] = []
  const tokenPattern = /\[\[novacord-gif:([^\]]+)\]\]/g
  let lastIndex = 0

  for (const match of text.matchAll(tokenPattern)) {
    const tokenIndex = match.index
    const encodedUrl = match[1]
    if (tokenIndex === undefined || !encodedUrl) continue

    let url: string
    try {
      url = decodeURIComponent(encodedUrl)
    } catch {
      continue
    }
    if (!isCommunityGifUrl(url)) continue

    if (tokenIndex > lastIndex) {
      parts.push({ type: 'text', value: text.slice(lastIndex, tokenIndex) })
    }
    parts.push({ type: 'gif', url })
    lastIndex = tokenIndex + match[0].length
  }

  if (lastIndex < text.length) parts.push({ type: 'text', value: text.slice(lastIndex) })
  return parts.length ? parts : [{ type: 'text', value: text }]
}

export function parseMessageTextLinks(text: string): DirectMessageTextLinkPart[] {
  const parts: DirectMessageTextLinkPart[] = []
  const urlPattern = /(?:https?:\/\/|www\.)[^\s<]+/gi
  let lastIndex = 0

  for (const match of text.matchAll(urlPattern)) {
    const rawValue = match[0]
    const matchIndex = match.index
    if (matchIndex === undefined) continue
    const trailingPunctuation = rawValue.match(/[.,!?;:)]+$/)?.[0] ?? ''
    const value = trailingPunctuation ? rawValue.slice(0, -trailingPunctuation.length) : rawValue
    if (!value) continue

    if (matchIndex > lastIndex) {
      parts.push({ type: 'text', value: text.slice(lastIndex, matchIndex) })
    }
    const href = value.toLowerCase().startsWith('www.') ? `https://${value}` : value
    parts.push({ type: 'link', value, href })
    lastIndex = matchIndex + rawValue.length - trailingPunctuation.length
  }

  if (lastIndex < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIndex) })
  }
  return parts.length ? parts : [{ type: 'text', value: text }]
}

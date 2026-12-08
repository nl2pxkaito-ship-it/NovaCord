export const friendWidgetIds = [
  'friends',
  'myActivity',
  'requests',
  'activity',
  'topVoice',
  'topMessages',
  'sessionTimer',
  'dailyGoal',
  'dailyQuote',
  'friendRoulette',
  'quickShortcuts',
  'personalNotes',
  'countdown',
  'worldClock',
  'dailyChallenge',
  'gameRanking',
] as const
export type FriendWidgetId = typeof friendWidgetIds[number]
export type ExtraFriendWidgetId = Exclude<FriendWidgetId, 'friends' | 'myActivity' | 'requests' | 'activity' | 'topVoice' | 'topMessages'>

export function isExtraFriendWidgetId(id: FriendWidgetId): id is ExtraFriendWidgetId {
  return id !== 'friends'
    && id !== 'myActivity'
    && id !== 'requests'
    && id !== 'activity'
    && id !== 'topVoice'
    && id !== 'topMessages'
}

export type FriendWidget = {
  id: FriendWidgetId
  size: 'normal' | 'wide'
  color?: string
  gradientEndColor?: string
  appearance?: 'soft' | 'outlined'
}

export function parseFriendsDashboard(value: unknown): FriendWidget[] | null {
  if (!Array.isArray(value) || value.length > friendWidgetIds.length) return null
  const ids = new Set<string>()
  const widgets: FriendWidget[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null
    const widget = item as Record<string, unknown>
    if (typeof widget.id !== 'string' || !friendWidgetIds.some((id) => id === widget.id)
      || (widget.size !== 'normal' && widget.size !== 'wide')
      || (widget.color !== undefined && (typeof widget.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(widget.color)))
      || (widget.gradientEndColor !== undefined && (typeof widget.gradientEndColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(widget.gradientEndColor)))
      || (widget.appearance !== undefined && widget.appearance !== 'soft' && widget.appearance !== 'outlined')
      || ids.has(widget.id)) return null
    ids.add(widget.id)
    widgets.push({
      id: widget.id as FriendWidgetId,
      size: widget.size,
      ...(widget.color !== undefined ? { color: widget.color as string } : {}),
      ...(widget.gradientEndColor !== undefined ? { gradientEndColor: widget.gradientEndColor as string } : {}),
      ...(widget.appearance !== undefined ? { appearance: widget.appearance as 'soft' | 'outlined' } : {}),
    })
  }
  return widgets
}

export function changesWidgetAppearance(widgets: FriendWidget[], previous: FriendWidget[]): boolean {
  return widgets.some((widget) => {
    const old = previous.find((item) => item.id === widget.id)
    return widget.color !== old?.color || widget.gradientEndColor !== old?.gradientEndColor || widget.appearance !== old?.appearance
  })
}

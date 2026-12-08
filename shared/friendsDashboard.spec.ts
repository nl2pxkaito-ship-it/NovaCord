import { describe, expect, it } from 'vitest'
import { changesWidgetAppearance, isExtraFriendWidgetId, parseFriendsDashboard } from './friendsDashboard'

describe('friends dashboard preferences', () => {
  it('accepts empty and styled layouts and rejects malformed or duplicated widgets', () => {
    expect(parseFriendsDashboard([])).toEqual([])
    expect(parseFriendsDashboard([{ id: 'friends', size: 'wide', color: '#123abc', gradientEndColor: '#abcdef', appearance: 'soft' }]))
      .toEqual([{ id: 'friends', size: 'wide', color: '#123abc', gradientEndColor: '#abcdef', appearance: 'soft' }])
    expect(parseFriendsDashboard([{ id: 'friends', size: 'wide', color: 'red' }])).toBeNull()
    expect(parseFriendsDashboard([{ id: 'friends', size: 'wide', gradientEndColor: 'red' }])).toBeNull()
    expect(parseFriendsDashboard([{ id: 'friends', size: 'wide', appearance: 'other' }])).toBeNull()
    expect(parseFriendsDashboard([{ id: 'friends', size: 'wide' }, { id: 'friends', size: 'normal' }])).toBeNull()
  })

  it('allows layout edits without changing existing premium appearance', () => {
    const previous = [{ id: 'friends' as const, size: 'wide' as const, color: '#123abc', appearance: 'soft' as const }]
    expect(changesWidgetAppearance([
      { ...previous[0], size: 'normal' },
      { id: 'activity', size: 'normal' },
    ], previous)).toBe(false)
    expect(changesWidgetAppearance([], previous)).toBe(false)
    expect(changesWidgetAppearance([{ ...previous[0], color: '#ffffff' }], previous)).toBe(true)
    expect(changesWidgetAppearance([{ ...previous[0], gradientEndColor: '#ffffff' }], previous)).toBe(true)
    expect(changesWidgetAppearance([{ id: 'friends', size: 'wide' }], previous)).toBe(true)
    expect(changesWidgetAppearance([{ id: 'activity', size: 'normal', appearance: 'outlined' }], previous)).toBe(true)
  })

  it('accepts newly added personal dashboard widget IDs', () => {
    expect(parseFriendsDashboard([
      { id: 'sessionTimer', size: 'normal' },
      { id: 'personalNotes', size: 'wide' },
      { id: 'countdown', size: 'normal' },
      { id: 'worldClock', size: 'normal' },
    ])).toEqual([
      { id: 'sessionTimer', size: 'normal' },
      { id: 'personalNotes', size: 'wide' },
      { id: 'countdown', size: 'normal' },
      { id: 'worldClock', size: 'normal' },
    ])
    expect(isExtraFriendWidgetId('sessionTimer')).toBe(true)
    expect(isExtraFriendWidgetId('friends')).toBe(false)
  })
})

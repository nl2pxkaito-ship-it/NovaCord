import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FriendsDashboardExtraWidget } from './FriendsDashboardWidgets'

const props = {
  userId: 'user-123',
  friends: [],
  friendProfiles: {},
  onMessage: () => {},
  onAddFriend: () => {},
}

describe('friends dashboard widgets', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the daily quote widget', () => {
    const markup = renderToStaticMarkup(createElement(FriendsDashboardExtraWidget, {
      ...props,
      id: 'dailyQuote',
    }))

    expect(markup).toContain('Citation du jour')
    expect(markup).toContain('«')
  })

  it('explains that the friend roulette needs friends', () => {
    const markup = renderToStaticMarkup(createElement(FriendsDashboardExtraWidget, {
      ...props,
      id: 'friendRoulette',
    }))

    expect(markup).toContain('Ajoute des amis')
    expect(markup).toMatch(/button[^>]*disabled/)
  })

  it('restores personal notes from the current user’s local storage', () => {
    const noteKey = 'novacord:user-123:dashboard-personal-notes'
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => key === noteKey ? JSON.stringify('Notes privées de ce compte') : null,
      setItem: vi.fn(),
    })
    const markup = renderToStaticMarkup(createElement(FriendsDashboardExtraWidget, {
      ...props,
      id: 'personalNotes',
    }))

    expect(markup).toContain('Notes privées de ce compte')
    expect(markup).toContain('Enregistré sur cet appareil')
  })
})

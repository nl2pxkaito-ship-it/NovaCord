import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import App, { DirectMessageBanner, ExternalConnectionRow, GameActivityBadge, ServerMemberFriendButton } from './App'
import { GameSelection } from './AccountSettingsExtras'
import { bannerDragOverflow } from './bannerCrop'

describe('direct message banner crop', () => {
  it('renders the saved position and zoom on the image', () => {
    const markup = renderToStaticMarkup(createElement(DirectMessageBanner, {
      image: 'https://example.com/banner.png', color: '#34314e', scale: 1.5, positionX: 20, positionY: 75,
    }))
    expect(markup).toContain('object-position:20% 75%')
    expect(markup).toContain('transform-origin:20% 75%')
    expect(markup).toContain('transform:scale(1.5)')
  })

  it('keeps the color gradient when there is no image', () => {
    const markup = renderToStaticMarkup(createElement(DirectMessageBanner, {
      image: '', color: '#34314e', scale: 1, positionX: 50, positionY: 50,
    }))
    expect(markup).toContain('linear-gradient(135deg,#34314e,#15141c)')
    expect(markup).not.toContain('<img')
  })

  it('calculates the draggable area for tall and wide images, including zoom', () => {
    expect(bannerDragOverflow(400, 50, 100, 200, 1, 'cover')).toEqual({ x: 0, y: 750 })
    expect(bannerDragOverflow(400, 50, 2000, 100, 1, 'cover')).toEqual({ x: 600, y: 0 })
    expect(bannerDragOverflow(400, 50, 2000, 100, 2, 'cover')).toEqual({ x: 1600, y: 50 })
    expect(bannerDragOverflow(400, 50, 2000, 100, 2, 'width')).toEqual({ x: 400, y: 0 })
  })
})

describe('local account gate', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('server member friend action', () => {
    const render = (overrides: Partial<Parameters<typeof ServerMemberFriendButton>[0]> = {}) => renderToStaticMarkup(
      createElement(ServerMemberFriendButton, {
        isSelf: false, isFriend: false, isBlocked: false, hasIncoming: false, hasOutgoing: false,
        busy: false, onClick: () => {}, ...overrides,
      }),
    )

    it('offers to add another member and accepts incoming invitations', () => {
      expect(render()).toContain('Ajouter en ami')
      const incoming = render({ hasIncoming: true })
      expect(incoming).toContain('Accepter la demande')
      expect(incoming).not.toMatch(/<button[^>]*disabled/)
    })

    it.each([
      [{ isFriend: true }, 'Déjà ami'],
      [{ hasOutgoing: true }, 'Demande envoyée'],
      [{ isBlocked: true }, 'Compte bloqué'],
    ])('disables the action for %s', (flags, label) => {
      const markup = render(flags)
      expect(markup).toContain(label)
      expect(markup).toMatch(/<button[^>]*disabled/)
    })

    it('does not offer to add yourself', () => {
      expect(render({ isSelf: true })).toBe('')
    })
  })

  describe('external connection availability', () => {
    it('marks new Spotify connections as under development without disabling other services', () => {
      const render = (provider: 'spotify' | 'github', label: string) => renderToStaticMarkup(createElement(ExternalConnectionRow, {
        provider, label, connection: undefined, loading: false, onToggle: () => {},
      }))
      const spotify = render('spotify', 'Spotify')
      expect(spotify).toContain('En cours de développement')
      expect(spotify).toMatch(/<button[^>]*disabled/)
      const github = render('github', 'GitHub')
      expect(github).toContain('Connecter')
      expect(github).not.toMatch(/<button[^>]*disabled/)
    })

    describe('manual game activity', () => {
      it('shows the chosen game and offers a way to hide it', () => {
        const markup = renderToStaticMarkup(createElement(GameSelection, {
          selectedGame: 'minecraft', disabled: false, onSelect: () => {},
        }))
        expect(markup).toMatch(/aria-pressed="true"[^>]*>.*Minecraft/)
        expect(markup).toContain('Ne plus afficher de jeu')
        expect(renderToStaticMarkup(createElement(GameActivityBadge, { name: 'Minecraft' }))).toContain('Minecraft')
        expect(renderToStaticMarkup(createElement(GameActivityBadge, { name: '' }))).toBe('')
      })

      it('disables the selection while it cannot be saved', () => {
        const markup = renderToStaticMarkup(createElement(GameSelection, {
          selectedGame: '', disabled: true, onSelect: () => {},
        }))
        expect(markup).not.toContain('aria-pressed="true"')
        expect(markup).toMatch(/<button[^>]*disabled/)
      })
    })

    it('allows an existing Spotify connection to be disconnected', () => {
      const markup = renderToStaticMarkup(createElement(ExternalConnectionRow, {
        provider: 'spotify', label: 'Spotify', loading: false, onToggle: () => {},
        connection: {
          provider: 'spotify', providerUserId: 'user', username: null, displayName: 'Compte',
          avatarUrl: null, connectedAt: '', updatedAt: '', activity: null,
        },
      }))
      expect(markup).toContain('En cours de développement')
      expect(markup).toContain('Déconnecter')
      expect(markup).not.toMatch(/<button[^>]*disabled/)
    })
  })

  it('shows sign-in and registration when no local session exists', () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => key === 'novacord:language-setup-completed' ? 'true' : null,
    })

    const markup = renderToStaticMarkup(createElement(App))

    expect(markup).toContain('Bienvenue')
    expect(markup).toContain('Connexion')
    expect(markup).toContain('Inscription')
  })

  it('asks for a language before showing the sign-in form', () => {
    vi.stubGlobal('localStorage', { getItem: () => null })

    const markup = renderToStaticMarkup(createElement(App))

    expect(markup).toContain('Choisis ta langue')
    expect(markup).toContain('Continuer vers NovaCord')
    expect(markup).not.toContain('Se connecter')
  })
})

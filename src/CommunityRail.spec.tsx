import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import CommunityRail from './CommunityRail'
import type { Community } from './serverCommunities'

const community: Community = {
  id: 'creative',
  name: 'Les créatifs',
  color: '#806cff',
  channels: [],
  roles: [],
}

describe('community navigation rail', () => {
  it('renders the selected server, its tooltip, and an unread indicator', () => {
    const markup = renderToStaticMarkup(createElement(CommunityRail, {
      communities: [community],
      activeCommunityId: community.id,
      homeActive: false,
      unreadCommunityIds: new Set([community.id]),
      onHome: vi.fn(),
      onSelectCommunity: vi.fn(),
      onCreateOrJoin: vi.fn(),
      onDiscover: vi.fn(),
      onToggleSidebar: vi.fn(),
      onCommunityContextMenu: vi.fn(),
    }))

    expect(markup).toContain('aria-label="Les créatifs"')
    expect(markup).toContain('aria-pressed="true"')
    expect(markup).toContain('Messages non lus')
    expect(markup).toContain('Découvrir les serveurs')
    expect(markup).toContain('Rejoindre ou créer un serveur')
  })

  it('places servers into a collapsible folder', () => {
    const markup = renderToStaticMarkup(createElement(CommunityRail, {
      communities: [community],
      serverFolders: [{ id: 'folder-a', name: 'Création', communityIds: [community.id] }],
      activeCommunityId: '',
      homeActive: true,
      onHome: vi.fn(),
      onSelectCommunity: vi.fn(),
      onCreateOrJoin: vi.fn(),
      onDiscover: vi.fn(),
      onToggleSidebar: vi.fn(),
      onCommunityContextMenu: vi.fn(),
    }))

    expect(markup).toContain('aria-label="Dossier Création"')
    expect(markup).toContain('aria-label="Les créatifs"')
    expect(markup).not.toContain('rail-folder-empty')
  })
})

import { Compass, Menu, Plus } from 'lucide-react'
import type { MouseEvent } from 'react'
import { useNovaCordLanguage } from './i18n'
import type { Community } from './serverCommunities'

type CommunityRailProps = {
  communities: readonly Community[]
  activeCommunityId: string
  homeActive: boolean
  unreadCommunityIds?: ReadonlySet<string>
  onHome: () => void
  onSelectCommunity: (community: Community) => void
  onCreateOrJoin: () => void
  onDiscover: () => void
  onToggleSidebar: () => void
  onCommunityContextMenu: (communityId: string, event: MouseEvent<HTMLButtonElement>) => void
}

export default function CommunityRail({
  communities,
  activeCommunityId,
  homeActive,
  unreadCommunityIds = new Set(),
  onHome,
  onSelectCommunity,
  onCreateOrJoin,
  onDiscover,
  onToggleSidebar,
  onCommunityContextMenu,
}: CommunityRailProps) {
  const { t } = useNovaCordLanguage()

  return (
    <nav className="community-rail" aria-label={t('communities')}>
      <button
        type="button"
        className={`brand-mark ${homeActive ? 'active' : ''}`}
        aria-label={t('home')}
        aria-pressed={homeActive}
        onClick={onHome}
      >
        <img className="brand-logo" src="/novacord-logo.webp?v=20261204" alt="" />
        <span className="rail-tooltip" role="presentation">{t('home')}</span>
      </button>
      <button type="button" className="mobile-menu-button" aria-label="Afficher les salons" onClick={onToggleSidebar}>
        <Menu size={18} />
      </button>
      <div className="rail-divider" />
      <div className="rail-server-list">
        {communities.map((community) => {
          const isActive = activeCommunityId === community.id
          const isUnread = unreadCommunityIds?.has(community.id) ?? false
          return (
            <div className={`rail-server-item ${isActive ? 'active' : ''}`} key={community.id}>
              <button
                type="button"
                className="community-orb"
                style={{ '--server-accent': community.color } as React.CSSProperties}
                aria-label={community.name}
                title={community.name}
                aria-pressed={isActive}
                onClick={() => onSelectCommunity(community)}
                onContextMenu={(event) => onCommunityContextMenu(community.id, event)}
              >
                {community.icon
                  ? <img src={community.icon} alt="" />
                  : <span className="rail-server-fallback">{community.name.slice(0, 2).toUpperCase()}</span>}
                {isUnread && <span className="rail-unread-indicator" role="img" aria-label="Messages non lus" />}
              </button>
              <span className="rail-tooltip" role="presentation">{community.name}</span>
            </div>
          )
        })}
      </div>
      <div className="rail-actions">
        <button type="button" className="rail-action-button rail-discover-button" aria-label="Découvrir les serveurs" onClick={onDiscover}>
          <Compass size={18} strokeWidth={1.8} />
          <span className="rail-tooltip" role="presentation">Découvrir</span>
        </button>
        <button type="button" className="rail-action-button rail-create-button" aria-label="Rejoindre ou créer un serveur" onClick={onCreateOrJoin}>
          <Plus size={19} strokeWidth={2} />
          <span className="rail-tooltip" role="presentation">Rejoindre ou créer</span>
        </button>
      </div>
    </nav>
  )
}

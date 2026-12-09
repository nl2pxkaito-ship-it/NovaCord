import { ChevronDown, Compass, Folder, FolderPlus, Menu, Plus, Trash2 } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { useNovaCordLanguage } from './i18n'
import type { Community } from './serverCommunities'
import type { ServerFolder } from './serverFolders'

type CommunityRailProps = {
  communities: readonly Community[]
  serverFolders?: readonly ServerFolder[]
  activeCommunityId: string
  homeActive: boolean
  unreadCommunityIds?: ReadonlySet<string>
  onHome: () => void
  onSelectCommunity: (community: Community) => void
  onCreateOrJoin: () => void
  onDiscover: () => void
  onToggleSidebar: () => void
  onCommunityContextMenu: (communityId: string, event: MouseEvent<HTMLButtonElement>) => void
  onCreateFolder?: () => void
  onDeleteFolder?: (folderId: string) => void
}

export default function CommunityRail({
  communities,
  serverFolders = [],
  activeCommunityId,
  homeActive,
  unreadCommunityIds = new Set(),
  onHome,
  onSelectCommunity,
  onCreateOrJoin,
  onDiscover,
  onToggleSidebar,
  onCommunityContextMenu,
  onCreateFolder,
  onDeleteFolder,
}: CommunityRailProps) {
  const { t } = useNovaCordLanguage()
  const [collapsedFolders, setCollapsedFolders] = useState<ReadonlySet<string>>(new Set())
  const renderCommunity = (community: Community) => {
    const isActive = activeCommunityId === community.id
    const isUnread = unreadCommunityIds.has(community.id)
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
  }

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
        {communities.filter((community) => !serverFolders.some((folder) => folder.communityIds.includes(community.id))).map(renderCommunity)}
        {serverFolders.map((folder) => {
          const isCollapsed = collapsedFolders.has(folder.id)
          const folderCommunities = communities.filter((community) => folder.communityIds.includes(community.id))
          return (
            <section className="rail-server-folder" key={folder.id} aria-label={`Dossier ${folder.name}`}>
              <div className="rail-folder-heading">
                <button
                  type="button"
                  aria-expanded={!isCollapsed}
                  aria-label={`${isCollapsed ? 'Déplier' : 'Replier'} le dossier ${folder.name}`}
                  title={folder.name}
                  onClick={() => setCollapsedFolders((current) => {
                    const next = new Set(current)
                    if (next.has(folder.id)) next.delete(folder.id)
                    else next.add(folder.id)
                    return next
                  })}
                >
                  <ChevronDown size={11} className={isCollapsed ? 'collapsed' : ''} />
                  <Folder size={13} />
                  <span>{folder.name}</span>
                </button>
                {onDeleteFolder && (
                  <button type="button" className="rail-folder-delete" aria-label={`Supprimer le dossier ${folder.name}`} title="Supprimer le dossier" onClick={() => onDeleteFolder(folder.id)}>
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
              {!isCollapsed && folderCommunities.map(renderCommunity)}
              {!isCollapsed && folderCommunities.length === 0 && <span className="rail-folder-empty">Vide</span>}
            </section>
          )
        })}
      </div>
      <div className="rail-actions">
        {onCreateFolder && <button type="button" className="rail-action-button" aria-label="Créer un dossier de serveurs" onClick={onCreateFolder}>
          <FolderPlus size={17} />
          <span className="rail-tooltip" role="presentation">Créer un dossier</span>
        </button>}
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

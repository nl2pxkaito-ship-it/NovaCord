import { useEffect, useState } from 'react'
import { LoaderCircle, Users } from 'lucide-react'
import { fetchFirebaseCommunityInvitePreview } from './firebaseAuth'
import type { CommunityInvitePreview } from './serverCommunities'

type CommunityInviteCardProps = {
  code: string
  onJoin: (code: string) => Promise<void>
}

export default function CommunityInviteCard({ code, onJoin }: CommunityInviteCardProps) {
  const [preview, setPreview] = useState<CommunityInvitePreview | null>(null)
  const [loadError, setLoadError] = useState('')
  const [joinError, setJoinError] = useState('')
  const [isJoining, setIsJoining] = useState(false)

  useEffect(() => {
    let active = true
    void fetchFirebaseCommunityInvitePreview(code)
      .then((result) => {
        if (active) setPreview(result)
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Impossible de charger cette invitation.')
      })
    return () => {
      active = false
    }
  }, [code])

  const join = async () => {
    setJoinError('')
    setIsJoining(true)
    try {
      await onJoin(code)
    } catch (error) {
      setJoinError(error instanceof Error ? error.message : 'Impossible de rejoindre ce serveur.')
    } finally {
      setIsJoining(false)
    }
  }

  if (loadError) {
    return <div className="community-invite-preview-error" role="status">{loadError}</div>
  }

  if (!preview) {
    return (
      <div className="community-invite-preview-loading" aria-label="Chargement de l’aperçu de l’invitation">
        <LoaderCircle size={16} className="invite-preview-spinner" />
        <span>Chargement de l’invitation…</span>
      </div>
    )
  }

  const bannerStyle = preview.serverBanner
    ? { backgroundImage: `url("${preview.serverBanner}")` }
    : { background: `linear-gradient(115deg, ${preview.color}, #171923 85%)` }
  const createdDate = new Date(preview.createdAt).toLocaleDateString('fr-FR', {
    month: 'short',
    year: 'numeric',
  })

  return (
    <section className="community-invite-card" aria-label={`Invitation pour ${preview.name}`}>
      <div className="community-invite-preview-banner" style={bannerStyle}>
        {preview.icon
          ? <img src={preview.icon} alt="" className="community-invite-preview-icon" />
          : <span className="community-invite-preview-icon community-invite-preview-initials">{preview.name.slice(0, 2).toUpperCase()}</span>}
      </div>
      <div className="community-invite-preview-content">
        <div className="community-invite-preview-heading">
          <strong>{preview.name}</strong>
          <span>Invitation à rejoindre</span>
        </div>
        <div className="community-invite-preview-stats">
          <span><Users size={14} /> {preview.memberCount.toLocaleString('fr-FR')} {preview.memberCount > 1 ? 'membres' : 'membre'}</span>
          <span>Créé en {createdDate}</span>
        </div>
        {preview.isBanned
          ? <p className="community-invite-preview-status" role="status">Tu es banni de ce serveur.</p>
          : joinError && <p className="community-invite-preview-status" role="alert">{joinError}</p>}
        <button
          type="button"
          className="community-invite-preview-join"
          onClick={() => void join()}
          disabled={isJoining || preview.isBanned}
        >
          {isJoining
            ? <><LoaderCircle size={14} className="invite-preview-spinner" /> Connexion…</>
            : preview.isBanned
              ? 'Accès refusé'
              : preview.isMember
                ? 'Ouvrir le serveur'
                : 'Rejoindre le serveur'}
        </button>
      </div>
    </section>
  )
}

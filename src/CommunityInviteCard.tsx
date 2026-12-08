import { useEffect, useState } from 'react'
import { LoaderCircle, Users } from 'lucide-react'
import { fetchFirebaseCommunityInvitePreview } from './firebaseAuth'
import type { CommunityInvitePreview } from './serverCommunities'
import { useNovaCordLanguage } from './i18n'

type CommunityInviteCardProps = {
  code: string
  onJoin: (code: string) => Promise<void>
}

export default function CommunityInviteCard({ code, onJoin }: CommunityInviteCardProps) {
  const { language, t } = useNovaCordLanguage()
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
        if (active) setLoadError(error instanceof Error ? error.message : t('invitationLoadFailed'))
      })
    return () => {
      active = false
    }
  }, [code, t])

  const join = async () => {
    setJoinError('')
    setIsJoining(true)
    try {
      await onJoin(code)
    } catch (error) {
      setJoinError(error instanceof Error ? error.message : t('joinServerFailed'))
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
        <span>{t('invitationLoading')}</span>
      </div>
    )
  }

  const bannerStyle = preview.serverBanner
    ? { backgroundImage: `url("${preview.serverBanner}")` }
    : { background: `linear-gradient(115deg, ${preview.color}, #171923 85%)` }
  const createdDate = new Date(preview.createdAt).toLocaleDateString(language, {
    month: 'short',
    year: 'numeric',
  })

  return (
    <section className="community-invite-card" aria-label={`${t('inviteToJoin')}: ${preview.name}`}>
      <div className="community-invite-preview-banner" style={bannerStyle}>
        {preview.icon
          ? <img src={preview.icon} alt="" className="community-invite-preview-icon" />
          : <span className="community-invite-preview-icon community-invite-preview-initials">{preview.name.slice(0, 2).toUpperCase()}</span>}
      </div>
      <div className="community-invite-preview-content">
        <div className="community-invite-preview-heading">
          <strong>{preview.name}</strong>
          <span>{t('inviteToJoin')}</span>
        </div>
        <div className="community-invite-preview-stats">
          <span><Users size={14} /> {preview.memberCount.toLocaleString(language)} {new Intl.PluralRules(language).select(preview.memberCount) === 'one' ? t('membersSingular') : t('membersPlural')}</span>
          <span>{t('createdOn', { date: createdDate })}</span>
        </div>
        {preview.isBanned
          ? <p className="community-invite-preview-status" role="status">{t('bannedFromServer')}</p>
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
              ? t('accessDenied')
              : preview.isMember
                  ? t('openServer')
                  : t('joinServer')}
        </button>
      </div>
    </section>
  )
}

import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type Dispatch, type FormEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import {
  Bell, ChevronDown, ChevronRight, Headphones, Hash, Inbox, Menu, Users,
  Mic, Plus, Search, Settings, Sparkles, Video, Volume2, X, Zap, Send,
  CalendarDays, Pin, MessageCircle, Upload, UserRound, LogOut, Shield, Ban,
  Copy, Trash2, Flag, PhoneCall,
  ZoomIn, BadgeCheck, Check, Image as ImageIcon, Link2, LoaderCircle, Palette, RotateCcw,
  Save, SlidersHorizontal, GripVertical, ChevronUp, Smile,
} from 'lucide-react'
import AuthView from './AuthView'
import EmailVerificationView from './EmailVerificationView'
import { AccountSettingsExtras, AccountStatusSection } from './AccountSettingsExtras'
import {
  fetchFirebaseAccountStatus,
  fetchFirebaseOfficialCommunityInvite,
  banFirebaseCommunityMember,
  createFirebaseCommunity,
  createFirebaseCommunityInvite,
  deleteFirebaseCommunity,
  fetchFirebaseCommunities,
  fetchFirebaseCommunityAuditLogs,
  fetchFirebaseCommunityBans,
  fetchFirebaseCommunityBoostStatus,
  fetchFirebaseCommunityInvites,
  fetchFirebaseCommunityMessages,
  fetchFirebaseCommunityMembers,
  fetchFirebaseCommunityPermissionContext,
  searchFirebaseCommunities,
  downloadFirebaseMessageAttachment,
  joinFirebaseCommunity,
  fetchFirebaseStaffAccountDetails,
  kickFirebaseCommunityMember,
  observeFirebaseAuth,
  recordFirebaseLoginIp,
  revokeFirebaseCommunityInvite,
  setFirebaseCommunityBoost,
  signOutFirebase,
  sendFirebaseCommunityMessage,
  sendFirebaseCommunityInviteMessage,
  submitFirebaseModerationAction,
  unbanFirebaseCommunityMember,
  uploadFirebaseMessageAttachment,
  updateFirebaseCommunity,
  updateFirebaseCommunityMemberRoles,
  type FirebaseAccountStatus,
  type FirebaseAuthSnapshot,
} from './firebaseAuth'
import { grantFirebaseBadge, subscribeFirebaseBadgeAssignments, type BadgeId } from './firebaseBadges'
import { hasGlobalCommunityDeleteAccess } from '../shared/staffBadgePolicy'
import {
  acceptFirebaseFriendRequest,
  addFirebaseProfileFrame,
  blockFirebaseUser,
  declineFirebaseFriendRequest,
  deleteFirebaseProfileFrame,
  removeFirebaseFriend,
  reportFirebaseUser,
  searchFirebaseUsers,
  sendFirebaseDirectMessage,
  sendFirebaseFriendRequest,
  subscribeFirebaseDirectMessages,
  createFirebaseDirectCall,
  subscribeFirebaseDirectCall,
  subscribeFirebaseIncomingCalls,
  updateFirebaseDirectCallStatus,
  subscribeFirebaseBlockedUsers,
  subscribeFirebaseFriendRequests,
  subscribeFirebaseFriends,
  subscribeFirebasePublicProfile,
  subscribeFirebaseProfileFrames,
  unblockFirebaseUser,
  updateFirebasePublicProfile,
  updateFirebasePublicProfileSearchVisibility,
  updateFirebaseUsername,
  type DirectMessage,
  type FirebaseDirectCall,
  type FirebaseProfileAppearance,
  type FirebaseProfileFrame,
  type FirebasePublicProfile,
  type AvatarFrame,
  type ProfileEffect,
  type FirebaseUserSearchResult,
  type FriendContact,
  type FriendRequest,
  type UserReportReason,
  type NicknameStyle,
} from './socialMessaging'
import { fetchNitroSubscription, hasNitroFeature, openNitroCustomerPortal, startNitroCheckout, type NitroPlan } from './nitroBilling'
import {
  createDirectMessageGifToken,
  DIRECT_MESSAGE_EMOJIS,
  isCommunityGifUrl,
  parseDirectMessageContent,
} from './directMessageMedia'
import type { LocalAccount } from './localAuth'
import {
  COMMUNITY_BOOST_GOAL,
  COMMUNITY_BOOST_TIERS,
  COMMUNITY_SOUND_CATALOG,
  getCommunityBoostLevel,
  getCommunityBoostLimits,
} from '../shared/communityBoosts'
import {
  COMMUNITY_PERMISSION_DEFINITIONS,
  COMMUNITY_PERMISSION_GROUPS,
  hasCommunityPermission,
  normalizeCommunityPermissions,
  type CommunityPermission as CustomCommunityPermission,
  type CommunityPermissionGroupId,
} from '../shared/communityPermissions'
import {
  groupCommunityMembersByRole,
  type Community as SharedCommunity,
  type CommunityAuditLog,
  type CommunityBan,
  type CommunityBoostStatus,
  type CommunityChatMessage,
  type CommunityChannel,
  type CommunityInvite,
  type CommunityMember,
  type MessageAttachment,
  type CommunityRole,
  getCommunityInviteLink,
  getCommunityInviteCode,
} from './serverCommunities'
import CommunityInviteCard from './CommunityInviteCard'
import './App.css'

type View = 'friends' | 'dm' | 'home' | 'settings' | 'serverSettings' | 'voice'
type CommunityTemplate = 'custom' | 'gaming' | 'friends' | 'study' | 'school'
type ProfileAppearance = FirebaseProfileAppearance & { avatar: string; bannerImage: string; bannerColor: string }

const textZoomLevels = [100, 110, 120, 130, 140, 150]

function renderCommunityInviteText(
  text: string,
  inviteLink: { code: string; url: string } | null,
): ReactNode {
  if (!inviteLink) return text
  const index = text.indexOf(inviteLink.url)
  if (index < 0) return text
  return (
    <>
      {text.slice(0, index)}
      <a className="community-invite-message-link" href={inviteLink.url}>{inviteLink.url}</a>
      {text.slice(index + inviteLink.url.length)}
    </>
  )
}

function readTextZoom(key: string): number {
  const saved = localStorage.getItem(key)
  if (saved === null) return 100
  const zoom = Number(saved)
  if (!textZoomLevels.some((level) => level === zoom)) {
    console.error('Le niveau de zoom enregistré est invalide.')
    return 100
  }
  return zoom
}

function nicknameTextStyle(
  style: NicknameStyle,
  color = '#f5f2ff',
  size = 26,
  weight = 850,
  effect: FirebaseProfileAppearance['nameEffect'] = 'none',
  gradientEnd = '#ff8cb4',
): CSSProperties {
  return {
    color,
    fontSize: size,
    fontWeight: style === 'bold' || style === 'bold-italic' ? Math.max(weight, 700) : weight,
    ...(style === 'italic' || style === 'bold-italic' ? { fontStyle: 'italic' } : {}),
    ...(effect === 'gradient' ? {
      backgroundImage: `linear-gradient(90deg,${color},${gradientEnd})`,
      backgroundClip: 'text',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
    } : {}),
    ...(effect === 'glow' ? { textShadow: `0 0 16px ${color}66` } : {}),
  }
}

function colorWithOpacity(color: string, opacity: number): string {
  const channels = color.match(/[\da-f]{2}/gi)?.map((channel) => Number.parseInt(channel, 16))
  if (!channels || channels.length !== 3) return color
  return `rgba(${channels[0]},${channels[1]},${channels[2]},${opacity / 100})`
}

function profileCardStyle(appearance: FirebaseProfileAppearance): CSSProperties {
  const borderColor = colorWithOpacity(appearance.cardBorderColor, 42)
  const shadow = appearance.cardShadow === 'glow'
    ? `0 18px 48px ${colorWithOpacity(appearance.cardBorderColor, 30)}`
    : appearance.cardShadow === 'soft'
      ? '0 18px 48px rgba(0,0,0,.28)'
      : 'none'
  return {
    background: `linear-gradient(145deg,${colorWithOpacity(appearance.cardGradientStart, appearance.cardOpacity)},${colorWithOpacity(appearance.cardGradientEnd, appearance.cardOpacity)})`,
    border: `${appearance.cardBorderWidth}px solid ${borderColor}`,
    borderRadius: `${appearance.cardRadius}px`,
    boxShadow: shadow,
  }
}

function profileBannerStyle(image: string, color: string, scale = 1, positionX = 50, positionY = 50): CSSProperties {
  return image
    ? {
      backgroundImage: `url("${image}")`,
      backgroundColor: color,
      backgroundSize: `${scale * 100}%`,
      backgroundPosition: `${positionX}% ${positionY}%`,
    }
    : { backgroundImage: `linear-gradient(135deg,${color},#15141c)`, backgroundColor: color }
}

function ProfileAvatar({
  image,
  overlay,
  frame,
  effect,
  effectColor,
  fallback,
  className,
  backgroundColor,
  borderColor,
  presence,
  onClick,
  label,
  avatarScale = 1,
  avatarPositionX = 50,
  avatarPositionY = 50,
}: {
  image: string
  overlay: string
  frame: AvatarFrame
  effect: ProfileEffect
  effectColor: string
  fallback: ReactNode
  className: string
  backgroundColor: string
  borderColor?: string
  presence?: string
  onClick?: () => void
  label?: string
  avatarScale?: number
  avatarPositionX?: number
  avatarPositionY?: number
}) {
  const [failedImage, setFailedImage] = useState('')
  const imageIsAvailable = Boolean(image) && failedImage !== image
  const classes = ['profile-avatar', `profile-frame-${frame}`, `profile-effect-${effect}`, className].filter(Boolean).join(' ')
  const style = {
    backgroundColor,
    ...(borderColor ? { borderColor } : {}),
    '--profile-effect-color': effectColor,
    '--profile-avatar-border': borderColor ?? 'transparent',
  } as CSSProperties
  const content = (
    <>
      <span className="profile-avatar-fallback" aria-hidden="true">{fallback}</span>
      {imageIsAvailable && (
        <span className="profile-avatar-image-viewport" aria-hidden="true">
          <img
            className="profile-avatar-image"
            src={image}
            alt=""
            style={{
              objectPosition: `${avatarPositionX}% ${avatarPositionY}%`,
              transform: `scale(${avatarScale})`,
            }}
            onError={() => setFailedImage(image)}
          />
        </span>
      )}
      {overlay && <img className="profile-avatar-overlay" src={overlay} alt="" aria-hidden="true" />}
      {presence && <span className={`presence-dot ${presence}`} />}
    </>
  )

  if (onClick) {
    return <button type="button" className={classes} style={style} onClick={onClick} aria-label={label}>{content}</button>
  }

  return <span className={classes} style={style}>{content}</span>
}
type Channel = CommunityChannel
type Permission = CustomCommunityPermission
type Role = CommunityRole
type Community = SharedCommunity
type ChatMessage = CommunityChatMessage
type ScheduledMessage = { id: string; communityId: string; channelId: string; text: string; sendAt: number }
type Friend = FriendContact
type PresenceStatus = 'online' | 'idle' | 'dnd' | 'invisible'
const emptyChatMessages: ChatMessage[] = []
const emptyCommunityMembers: CommunityMember[] = []
const OWNER_FIREBASE_UID = '60Px00unZucT52b2DDAONEsqNj32'
const OWNER_PUBLIC_ID = '125561944236878744'

async function liveKitIdentityForUid(uid: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid)))
  return `u_${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
}

function messageTime(isoTime: string): string {
  const date = new Date(isoTime)
  return Number.isNaN(date.getTime()) ? '…' : date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

function ServerOwnerBadge() {
  return <span className="server-owner-badge" title="Owner de ce serveur">OWNER</span>
}

function CommunityMemberGroups({
  members,
  roles,
  profiles,
  ownerUid,
  communityColor,
  currentUid,
  currentAppearance,
  currentName,
  onSelect,
}: {
  members: CommunityMember[]
  roles: Role[]
  profiles: Record<string, FirebasePublicProfile>
  ownerUid?: string
  communityColor: string
  currentUid: string
  currentAppearance: ProfileAppearance
  currentName: string
  onSelect: (uid: string) => void
}) {
  const groups = groupCommunityMembersByRole(members, roles)
  if (!groups.length) return <p className="server-member-empty">Aucun membre à afficher.</p>

  return (
    <div className="server-member-groups">
      {groups.map((group) => (
        <section className="server-member-group" key={group.id}>
          <h3><span style={{ backgroundColor: group.color }} />{group.name} — {group.members.length}</h3>
          {group.members.map((member) => {
            const memberProfile = profiles[member.uid]
            const isSelf = member.uid === currentUid
            const name = memberProfile?.name ?? (isSelf ? currentName : member.displayName)
            const memberRoles = roles.filter((role) => role.name !== '@everyone' && member.roleIds.includes(role.id))
            return (
              <button
                type="button"
                className="server-member-sidebar-row"
                key={member.uid}
                title={`Voir le profil de ${name}`}
                onClick={() => onSelect(member.uid)}
              >
                <ProfileAvatar
                  image={memberProfile?.avatar ?? (isSelf ? currentAppearance.avatar : '')}
                  overlay={memberProfile?.avatarOverlay ?? (isSelf ? currentAppearance.avatarOverlay : '')}
                  frame={memberProfile?.avatarFrame ?? (isSelf ? currentAppearance.avatarFrame : 'none')}
                  effect={memberProfile?.avatarEffect ?? (isSelf ? currentAppearance.avatarEffect : 'none')}
                  effectColor={memberProfile?.effectColor ?? (isSelf ? currentAppearance.effectColor : '#8e7bff')}
                  avatarScale={memberProfile?.avatarScale ?? (isSelf ? currentAppearance.avatarScale : 1)}
                  avatarPositionX={memberProfile?.avatarPositionX ?? (isSelf ? currentAppearance.avatarPositionX : 50)}
                  avatarPositionY={memberProfile?.avatarPositionY ?? (isSelf ? currentAppearance.avatarPositionY : 50)}
                  fallback={name.slice(0, 2).toUpperCase()}
                  className="server-member-sidebar-avatar"
                  backgroundColor={communityColor}
                />
                <span className="server-member-details">
                  <span className="server-member-name-line">
                    <strong style={nicknameTextStyle(
                      memberProfile?.nameStyle ?? (isSelf ? currentAppearance.nameStyle : 'normal'),
                      memberProfile?.nameColor ?? (isSelf ? currentAppearance.nameColor : undefined),
                      11,
                      memberProfile?.nameWeight ?? (isSelf ? currentAppearance.nameWeight : 800),
                      memberProfile?.nameEffect ?? (isSelf ? currentAppearance.nameEffect : 'none'),
                      memberProfile?.nameGradientEnd ?? (isSelf ? currentAppearance.nameGradientEnd : '#ff8cb4'),
                    )}>{name}</strong>
                    {member.uid === ownerUid && <ServerOwnerBadge />}
                  </span>
                  {memberRoles.length > 0 && (
                    <span className="server-member-role-badges">
                      {memberRoles.map((role) => (
                        <small key={role.id} style={{ color: role.color, '--role-color': role.color } as CSSProperties}>
                          {role.icon && <i>{role.icon}</i>}{role.name}
                        </small>
                      ))}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </section>
      ))}
    </div>
  )
}

function ServerMemberProfileDialog({
  member,
  memberProfile,
  communityName,
  communityColor,
  communityOwnerUid,
  currentUid,
  roles,
  assignableRoles,
  canManageRoles,
  currentAppearance,
  currentName,
  currentHandle,
  currentAbout,
  onClose,
  onAssignRole,
}: {
  member: CommunityMember
  memberProfile?: FirebasePublicProfile
  communityName: string
  communityColor: string
  communityOwnerUid?: string
  currentUid: string
  roles: Role[]
  assignableRoles: Role[]
  canManageRoles: boolean
  currentAppearance: ProfileAppearance
  currentName: string
  currentHandle: string
  currentAbout: string
  onClose: () => void
  onAssignRole: (memberUid: string, roleId: string) => Promise<void>
}) {
  const [rolePickerOpen, setRolePickerOpen] = useState(false)
  const [savingRoleId, setSavingRoleId] = useState('')
  const [roleError, setRoleError] = useState('')
  const isSelf = member.uid === currentUid
  const name = memberProfile?.name ?? (isSelf ? currentName : member.displayName)
  const handle = memberProfile?.handle ?? (isSelf ? currentHandle : member.username)
  const about = memberProfile?.about ?? (isSelf ? currentAbout : '')
  const avatar = memberProfile?.avatar ?? (isSelf ? currentAppearance.avatar : '')
  const overlay = memberProfile?.avatarOverlay ?? (isSelf ? currentAppearance.avatarOverlay : '')
  const frame = memberProfile?.avatarFrame ?? (isSelf ? currentAppearance.avatarFrame : 'none')
  const effect = memberProfile?.avatarEffect ?? (isSelf ? currentAppearance.avatarEffect : 'none')
  const effectColor = memberProfile?.effectColor ?? (isSelf ? currentAppearance.effectColor : '#8e7bff')
  const avatarScale = memberProfile?.avatarScale ?? (isSelf ? currentAppearance.avatarScale : 1)
  const avatarPositionX = memberProfile?.avatarPositionX ?? (isSelf ? currentAppearance.avatarPositionX : 50)
  const avatarPositionY = memberProfile?.avatarPositionY ?? (isSelf ? currentAppearance.avatarPositionY : 50)
  const banner = memberProfile?.banner ?? (isSelf ? currentAppearance.bannerImage : '')
  const bannerColor = memberProfile?.bannerColor ?? (isSelf ? currentAppearance.bannerColor : communityColor)
  const themeColor = memberProfile?.themeColor ?? (isSelf ? currentAppearance.themeColor : '#25262d')
  const textColor = memberProfile?.textColor ?? (isSelf ? currentAppearance.textColor : '#f1f1f4')
  const cardAppearance = memberProfile ?? (isSelf ? currentAppearance : null)
  const assignedRoles = roles.filter((role) => role.name !== '@everyone' && member.roleIds.includes(role.id))

  const addRole = async (roleId: string) => {
    setSavingRoleId(roleId)
    setRoleError('')
    try {
      await onAssignRole(member.uid, roleId)
      setRolePickerOpen(false)
    } catch (error) {
      setRoleError(error instanceof Error ? error.message : 'Impossible d’ajouter ce rôle.')
    } finally {
      setSavingRoleId('')
    }
  }

  return (
    <div className="server-member-profile-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section
        className="server-member-profile"
        role="dialog"
        aria-modal="true"
        aria-labelledby="server-member-profile-name"
        style={{ ...(cardAppearance ? profileCardStyle(cardAppearance) : { backgroundColor: themeColor }), color: textColor }}
      >
        <button type="button" className="server-member-profile-close" aria-label="Fermer le profil" onClick={onClose}><X size={16} /></button>
        <div className="server-member-profile-banner" style={profileBannerStyle(
          banner,
          bannerColor,
          memberProfile?.bannerScale ?? (isSelf ? currentAppearance.bannerScale : 1),
          memberProfile?.bannerPositionX ?? (isSelf ? currentAppearance.bannerPositionX : 50),
          memberProfile?.bannerPositionY ?? (isSelf ? currentAppearance.bannerPositionY : 50),
        )} />
        <div className="server-member-profile-content">
          <ProfileAvatar
            image={avatar}
            overlay={overlay}
            frame={frame}
            effect={effect}
            effectColor={effectColor}
            avatarScale={avatarScale}
            avatarPositionX={avatarPositionX}
            avatarPositionY={avatarPositionY}
            fallback={name.slice(0, 2).toUpperCase()}
            className="server-member-profile-avatar"
            backgroundColor={communityColor}
          />
          <div className="server-member-profile-name">
            <h2 id="server-member-profile-name" style={nicknameTextStyle(
              memberProfile?.nameStyle ?? (isSelf ? currentAppearance.nameStyle : 'normal'),
              memberProfile?.nameColor ?? (isSelf ? currentAppearance.nameColor : undefined),
              memberProfile?.nameSize ?? (isSelf ? currentAppearance.nameSize : 26),
              memberProfile?.nameWeight ?? (isSelf ? currentAppearance.nameWeight : 800),
              memberProfile?.nameEffect ?? (isSelf ? currentAppearance.nameEffect : 'none'),
              memberProfile?.nameGradientEnd ?? (isSelf ? currentAppearance.nameGradientEnd : '#ff8cb4'),
            )}>{name}</h2>
            {member.uid === communityOwnerUid && <ServerOwnerBadge />}
          </div>
          <span className="server-member-profile-handle">@{handle}</span>
          <p className="server-member-profile-server">{communityName}</p>
          {about && <p className="server-member-profile-about">{about}</p>}
          <div className="server-member-profile-roles">
            <strong>Rôles</strong>
            {assignedRoles.length
              ? assignedRoles.map((role) => (
                <span key={role.id} style={{ color: role.color, '--role-color': role.color } as CSSProperties}>
                  {role.icon && <i>{role.icon}</i>}{role.name}
                </span>
              ))
              : <small>Aucun rôle attribué.</small>}
          </div>
          {canManageRoles && (member.uid !== communityOwnerUid || member.uid === currentUid) && (
            <div className="server-member-role-actions">
              <button
                type="button"
                className="server-member-add-role"
                aria-expanded={rolePickerOpen}
                onClick={() => { setRolePickerOpen((open) => !open); setRoleError('') }}
              >
                <Plus size={15} /> Ajouter un rôle
              </button>
              {rolePickerOpen && (
                <div className="server-member-role-picker" role="list" aria-label="Choisir un rôle">
                  {assignableRoles.length
                    ? assignableRoles.map((role) => (
                      <button type="button" role="listitem" key={role.id} disabled={Boolean(savingRoleId)} onClick={() => void addRole(role.id)}>
                        <i style={{ backgroundColor: role.color }} />
                        {role.icon && <span>{role.icon}</span>}
                        {role.name}
                        {savingRoleId === role.id && <small>Enregistrement…</small>}
                      </button>
                    ))
                    : <p>Aucun autre rôle disponible.</p>}
                </div>
              )}
              {roleError && <p className="server-member-role-error" role="alert">{roleError}</p>}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

function MessageAttachmentView({ attachment }: { attachment: MessageAttachment }) {
  const [imageUrl, setImageUrl] = useState('')
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState(false)
  const isImage = attachment.type.startsWith('image/')

  useEffect(() => {
    if (!isImage) return
    let active = true
    let objectUrl = ''
    void downloadFirebaseMessageAttachment(attachment.id).then((blob) => {
      objectUrl = URL.createObjectURL(blob)
      if (active) setImageUrl(objectUrl)
      else URL.revokeObjectURL(objectUrl)
    }, (downloadError: unknown) => {
      if (active) setError(downloadError instanceof Error ? downloadError.message : 'Impossible de charger l’image.')
    })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [attachment.id, isImage])

  const download = async () => {
    setDownloading(true)
    setError('')
    try {
      const blob = await downloadFirebaseMessageAttachment(attachment.id)
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = attachment.name
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : 'Impossible de télécharger ce fichier.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className={isImage ? 'message-image-attachment' : 'message-file-attachment'}>
      {isImage && imageUrl
        ? <a href={imageUrl} download={attachment.name}><img src={imageUrl} alt={attachment.name} loading="lazy" /></a>
        : <button type="button" onClick={() => void download()} disabled={downloading}>
          <Upload size={13} />{downloading ? 'Téléchargement…' : attachment.name}<small>{formatFileSize(attachment.size)}</small>
        </button>}
      {error && <span role="alert">{error}</span>}
    </div>
  )
}

const VoiceRoomView = lazy(() => import('./VoiceRoomView').then(({ VoiceRoomView }) => ({ default: VoiceRoomView })))
const DirectCallView = lazy(() => import('./DirectCallView').then(({ DirectCallView }) => ({ default: DirectCallView })))

const presenceOptions: { id: PresenceStatus; label: string; description: string }[] = [
  { id: 'online', label: 'En ligne', description: 'Disponible pour discuter' },
  { id: 'idle', label: 'Inactif', description: 'En pause pour le moment' },
  { id: 'dnd', label: 'Ne pas déranger', description: 'Ton statut indique que tu ne souhaites pas être dérangé.' },
  { id: 'invisible', label: 'Invisible', description: 'Tu apparaîtras hors ligne' },
]

const badgeCatalog: { id: BadgeId; icon: string; image?: string; name: string; description: string }[] = [
  { id: 'tenure', icon: '🌳', image: '/badges/tenure.png', name: 'Ancienneté du compte', description: 'Attribué aux comptes fidèles depuis au moins un an.' },
  { id: 'booster', icon: '🔷', image: '/badges/booster.png', name: 'Booster de serveur', description: 'Nécessite un Nitro actif et un serveur boosté.' },
  { id: 'nitro', icon: '💎', name: 'Nitro', description: 'Attribué avec une offre Nitro ou gratuitement avec le badge Owner.' },
  { id: 'exclusive', icon: '✨', image: '/badges/exclusive.png', name: 'Badge exclusif', description: 'Inclus avec les offres Perqui et Deluxe.' },
  { id: 'mutual', icon: '🤝', image: '/badges/mutual.png', name: 'Amis en commun', description: 'Attribué dès qu’au moins un ami est enregistré.' },
  { id: 'bot', icon: '🤖', image: '/badges/bot.png', name: 'Bot', description: 'Badge administré manuellement par le propriétaire ou un détenteur du badge Owner.' },
  { id: 'partner', icon: '🌐', image: '/badges/partner.png', name: 'Partenaire', description: 'Badge administré manuellement par le propriétaire ou un détenteur du badge Owner.' },
  { id: 'event', icon: '🌟', image: '/badges/event.png', name: 'Événement', description: 'Badge administré manuellement par le propriétaire ou un détenteur du badge Owner.' },
  { id: 'reactive', icon: '💖', image: '/badges/reactive.png', name: 'Super réactif', description: 'Attribué automatiquement après 50 messages.' },
  { id: 'eco', icon: '🍃', image: '/badges/eco.png', name: 'Éco-responsable', description: 'Attribué automatiquement dans cette simulation.' },
  { id: 'verified', icon: '🛡️', image: '/badges/verified.png', name: 'Vérifié', description: 'Attribué par le propriétaire ou un détenteur du badge Owner.' },
  { id: 'moderator', icon: '🔨', image: '/badges/moderator.png', name: 'Modérateur', description: 'Attribué par un Owner ou un Manager Staff.' },
  { id: 'manager-staff', icon: '🧭', image: '/badges/manager-staff.png', name: 'Manager Staff', description: 'Attribué par un Owner; gère les badges Admin, Modérateur et Support.' },
  { id: 'admin', icon: '🛡️', image: '/badges/admin.png', name: 'Admin', description: 'Badge de l’équipe d’administration NovaCord.' },
  { id: 'support', icon: '🎧', image: '/badges/support.png', name: 'Support', description: 'Badge de l’équipe de support NovaCord.' },
  { id: 'owner', icon: '👑', image: '/badges/owner.png', name: 'Owner', description: 'Badge global attribué par le propriétaire; il donne accès au panneau Owner et au serveur officiel.' },
]

function BadgeMark({ image, fallback, className }: {
  image?: string
  fallback: string
  className: string
}) {
  const [imageFailed, setImageFailed] = useState(false)

  if (!image || imageFailed) {
    return <span className={`badge-mark-fallback ${className}`} aria-hidden="true">{fallback}</span>
  }

  return <img className={`badge-mark-image ${className}`} src={image} alt="" onError={() => setImageFailed(true)} />
}

function ProfileBadgeIcon({ badge, nitroPlan }: {
  badge: (typeof badgeCatalog)[number]
  nitroPlan?: NitroPlan | null
}) {
  const tooltipId = useId()
  const triggerRef = useRef<HTMLSpanElement>(null)
  const activePlan = badge.id === 'nitro' && nitroPlan
    ? nitroPlans.find((plan) => plan.id === nitroPlan)
    : undefined
  const icon = activePlan?.icon ?? badge.icon
  const image = activePlan?.image ?? badge.image
  const name = activePlan?.name ?? badge.name
  const description = activePlan
    ? `${badge.description} Offre active : ${activePlan.name}.`
    : badge.description
  const [tooltipPosition, setTooltipPosition] = useState<{
    left: number
    top: number
    placement: 'above' | 'below'
  } | null>(null)

  const showTooltip = () => {
    const bounds = triggerRef.current?.getBoundingClientRect()
    if (!bounds || typeof window === 'undefined') return

    const tooltipWidth = Math.min(220, window.innerWidth - 16)
    const center = bounds.left + bounds.width / 2
    const left = Math.max(
      tooltipWidth / 2 + 8,
      Math.min(center, window.innerWidth - tooltipWidth / 2 - 8),
    )
    const placement = bounds.top > 145 ? 'above' : 'below'
    setTooltipPosition({
      left,
      top: placement === 'above' ? bounds.top - 8 : bounds.bottom + 8,
      placement,
    })
  }

  return (
    <>
      <span
        ref={triggerRef}
        className="profile-badge-icon-trigger"
        tabIndex={0}
        aria-label={`${name}. ${description}`}
        aria-describedby={tooltipPosition ? tooltipId : undefined}
        onMouseEnter={showTooltip}
        onMouseLeave={() => setTooltipPosition(null)}
        onFocus={showTooltip}
        onBlur={() => setTooltipPosition(null)}
      >
        <BadgeMark key={image ?? badge.id} image={image} fallback={icon} className="profile-badge-logo" />
      </span>
      {tooltipPosition && createPortal(
        <span
          id={tooltipId}
          className={`badge-tooltip-card ${tooltipPosition.placement}`}
          role="tooltip"
          style={{ left: tooltipPosition.left, top: tooltipPosition.top }}
        >
          <BadgeMark key={image ?? badge.id} image={image} fallback={icon} className="badge-tooltip-logo" />
          <strong>{name}</strong>
          <small>{description}</small>
        </span>,
        document.body,
      )}
    </>
  )
}

const nitroPlans: { id: NitroPlan; name: string; icon: string; image: string; price: string; features: string[] }[] = [
  {
    id: 'perqui',
    name: 'Le Perqui',
    icon: '🏆',
    image: '/badges/nitro-perqui.png',
    price: '9,99 €',
    features: ['Thèmes supplémentaires', 'Pseudo animé', 'Émojis de serveur dans les DM', 'Badge Nitro exclusif', 'Curseur personnalisé', 'Messages programmés', 'Rôles premium', 'Partage de fichiers avancé', 'Gaming Card animée', 'Niveau de compte personnalisé', 'Masquer le profil des résultats publics'],
  },
  {
    id: 'deluxe',
    name: 'Le Deluxe',
    icon: '💎',
    image: '/badges/nitro-deluxe.png',
    price: '5,99 €',
    features: ['Thèmes supplémentaires', 'Pseudo animé', 'Émojis de serveur dans les DM', 'Badge Nitro exclusif', 'Messages programmés', 'Rôles premium', 'Partage de fichiers avancé', 'Gaming Card personnalisable avancée', 'Niveau de compte personnalisé', 'Masquer le profil des résultats publics'],
  },
  {
    id: 'kaitoune',
    name: 'Le Kaitoune',
    icon: '🔷',
    image: '/badges/nitro-kaitoune.png',
    price: '2,99 €',
    features: ['Thèmes supplémentaires', 'Pseudo animé', 'Émojis de serveur dans les DM', 'Messages programmés', 'Rôles premium', 'Gaming Card standard', 'Niveau de compte personnalisé', 'Masquer le profil des résultats publics'],
  },
]

function readStoredStrings(key: string): string[] {
  const saved = localStorage.getItem(key)
  if (!saved) return []
  try {
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) throw new Error(`La valeur « ${key} » n’est pas une liste.`)
    return parsed.filter((value): value is string => typeof value === 'string')
  } catch (error) {
    console.error(`Impossible de lire « ${key} ».`, error)
    return []
  }
}

function readPresenceStatus(key: string): PresenceStatus {
  const saved = localStorage.getItem(key)
  if (!saved) return 'online'
  const status = presenceOptions.find((option) => option.id === saved)
  if (status) return status.id
  console.error(`Le statut de présence enregistré dans « ${key} » est invalide.`)
  return 'online'
}

function userStorageKey(userId: string, key: string): string {
  return `aura-user:${userId}:${key}`
}

function readProfileAutoSave(key: string): boolean {
  try {
    return localStorage.getItem(key) !== 'false'
  } catch (error) {
    console.error('Impossible de lire la préférence de sauvegarde du profil.', error)
    return true
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`
  const units = ['Ko', 'Mo', 'Go']
  let size = bytes / 1024
  let unitIndex = 0
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex += 1
  }
  return `${size.toFixed(1)} ${units[unitIndex]}`
}

function isBadgeId(value: unknown): value is BadgeId {
  return typeof value === 'string' && badgeCatalog.some((badge) => badge.id === value)
}

const permissionOptions = COMMUNITY_PERMISSION_DEFINITIONS.map(({ id, group, label, description }) => ({
  key: id,
  group,
  label,
  description,
}))

const permissionGroupIcons: Record<CommunityPermissionGroupId, typeof Shield> = {
  access: Shield,
  administration: Settings,
  channels: Hash,
  moderation: Ban,
  text: MessageCircle,
  voice: Volume2,
  logs: Inbox,
  customization: Palette,
}

const permissionGroups = COMMUNITY_PERMISSION_GROUPS.map(({ id, label, description }) => ({
  id,
  label,
  description,
  icon: permissionGroupIcons[id],
  keys: permissionOptions.filter((permission) => permission.group === id).map((permission) => permission.key),
}))

const memberListPermissionIds: Permission[] = [
  'members.view',
  'roles.manage',
  'permissions.manage',
  'members.manage',
]
const serverSettingsPermissionIds: Permission[] = [
  'channels.manage',
  'roles.manage',
  'permissions.manage',
  'members.view',
  'members.manage',
  'settings.manage',
  'invites.manage',
  'moderation.kick',
  'moderation.ban',
  'moderation.bans.view',
  'moderation.unban',
  'logs.activity.view',
  'customization.manage',
]

function readCommunities(key: string): Community[] {
  const saved = localStorage.getItem(key)
  if (!saved) return []
  try {
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) throw new Error('Les communautés enregistrées ne sont pas une liste.')
    return parsed.filter((item): item is Community => (
      typeof item === 'object' && item !== null &&
      'id' in item && typeof item.id === 'string' &&
      'name' in item && typeof item.name === 'string' &&
      'channels' in item && Array.isArray(item.channels) &&
      'roles' in item && Array.isArray(item.roles)
    ))
  } catch (error) {
    console.error('Impossible de lire les communautés enregistrées.', error)
    return []
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readAccountProfile(key: string, account: LocalAccount): Profile {
  const defaults: Profile = {
    name: account.nickname,
    handle: account.username,
    about: 'Créateur d’univers et explorateur.',
    status: 'Disponible pour discuter',
    serverTag: '',
    level: 1,
  }
  const saved = localStorage.getItem(key)
  if (!saved) return defaults
  try {
    const parsed: unknown = JSON.parse(saved)
    if (!isRecord(parsed)) throw new Error('Le profil enregistré est invalide.')
    return {
      name: typeof parsed.name === 'string' ? parsed.name : defaults.name,
      handle: typeof parsed.handle === 'string' && /^[a-zA-Z0-9._]{3,24}$/.test(parsed.handle)
        ? parsed.handle
        : defaults.handle,
      about: typeof parsed.about === 'string' ? parsed.about : defaults.about,
      status: typeof parsed.status === 'string' && parsed.status.length <= 60 ? parsed.status : defaults.status,
      serverTag: typeof parsed.serverTag === 'string' ? parsed.serverTag : defaults.serverTag,
      level: typeof parsed.level === 'number' && Number.isInteger(parsed.level) && parsed.level >= 1 && parsed.level <= 100
        ? parsed.level
        : defaults.level,
    }
  } catch (error) {
    console.error('Impossible de lire le profil du compte.', error)
    return defaults
  }
}

function readProfileAppearance(key: string): ProfileAppearance {
  const defaults: ProfileAppearance = {
    avatar: '',
    avatarOverlay: '',
    avatarEffect: 'none',
    effectColor: '#8e7bff',
    avatarScale: 1,
    avatarPositionX: 50,
    avatarPositionY: 50,
    bannerScale: 1,
    bannerPositionX: 50,
    bannerPositionY: 50,
    avatarFrame: 'none',
    bannerImage: '',
    bannerColor: '#392c47',
    nameColor: '#f5f2ff',
    nameStyle: 'normal',
    nameSize: 26,
    nameWeight: 800,
    nameEffect: 'none',
    nameGradientEnd: '#ff8cb4',
    badgeStyle: 'subtle',
    statsStyle: 'pills',
    themeColor: '#191923',
    textColor: '#f1eff7',
    cardGradientStart: '#231d32',
    cardGradientEnd: '#251c28',
    cardBorderColor: '#806cff',
    cardBorderWidth: 1,
    cardRadius: 18,
    cardOpacity: 100,
    cardShadow: 'soft',
    gamingCardColor: '#4e3772',
  }
  const saved = localStorage.getItem(key)
  if (!saved) return defaults
  try {
    const parsed: unknown = JSON.parse(saved)
    if (!isRecord(parsed)) throw new Error('Les préférences du profil sont invalides.')
    return {
      avatar: typeof parsed.avatar === 'string' ? parsed.avatar : defaults.avatar,
      avatarOverlay: typeof parsed.avatarOverlay === 'string' && parsed.avatarOverlay.length <= 100_000
        ? parsed.avatarOverlay
        : defaults.avatarOverlay,
      avatarEffect: parsed.avatarEffect === 'glow' || parsed.avatarEffect === 'pulse' || parsed.avatarEffect === 'orbit'
        ? parsed.avatarEffect
        : defaults.avatarEffect,
      effectColor: typeof parsed.effectColor === 'string' && /^#[\da-f]{6}$/i.test(parsed.effectColor)
        ? parsed.effectColor
        : defaults.effectColor,
      avatarScale: typeof parsed.avatarScale === 'number' && parsed.avatarScale >= 1 && parsed.avatarScale <= 2.5
        ? parsed.avatarScale
        : defaults.avatarScale,
      avatarPositionX: typeof parsed.avatarPositionX === 'number' && parsed.avatarPositionX >= 0 && parsed.avatarPositionX <= 100
        ? parsed.avatarPositionX
        : defaults.avatarPositionX,
      avatarPositionY: typeof parsed.avatarPositionY === 'number' && parsed.avatarPositionY >= 0 && parsed.avatarPositionY <= 100
        ? parsed.avatarPositionY
        : defaults.avatarPositionY,
      bannerScale: typeof parsed.bannerScale === 'number' && parsed.bannerScale >= 1 && parsed.bannerScale <= 2.5
        ? parsed.bannerScale
        : defaults.bannerScale,
      bannerPositionX: typeof parsed.bannerPositionX === 'number' && parsed.bannerPositionX >= 0 && parsed.bannerPositionX <= 100
        ? parsed.bannerPositionX
        : defaults.bannerPositionX,
      bannerPositionY: typeof parsed.bannerPositionY === 'number' && parsed.bannerPositionY >= 0 && parsed.bannerPositionY <= 100
        ? parsed.bannerPositionY
        : defaults.bannerPositionY,
      avatarFrame: parsed.avatarFrame === 'violet' || parsed.avatarFrame === 'gold' ? parsed.avatarFrame : 'none',
      bannerImage: typeof parsed.bannerImage === 'string' ? parsed.bannerImage : defaults.bannerImage,
      bannerColor: typeof parsed.bannerColor === 'string' && /^#[\da-f]{6}$/i.test(parsed.bannerColor) ? parsed.bannerColor : defaults.bannerColor,
      nameColor: typeof parsed.nameColor === 'string' && /^#[\da-f]{6}$/i.test(parsed.nameColor) ? parsed.nameColor : defaults.nameColor,
      nameStyle: parsed.nameStyle === 'bold' || parsed.nameStyle === 'italic' || parsed.nameStyle === 'bold-italic'
        ? parsed.nameStyle
        : defaults.nameStyle,
      nameSize: typeof parsed.nameSize === 'number' && Number.isInteger(parsed.nameSize) && parsed.nameSize >= 18 && parsed.nameSize <= 40
        ? parsed.nameSize
        : defaults.nameSize,
      nameWeight: typeof parsed.nameWeight === 'number' && [400, 500, 600, 700, 800, 900].includes(parsed.nameWeight)
        ? parsed.nameWeight
        : defaults.nameWeight,
      nameEffect: parsed.nameEffect === 'gradient' || parsed.nameEffect === 'glow' ? parsed.nameEffect : defaults.nameEffect,
      nameGradientEnd: typeof parsed.nameGradientEnd === 'string' && /^#[\da-f]{6}$/i.test(parsed.nameGradientEnd)
        ? parsed.nameGradientEnd
        : defaults.nameGradientEnd,
      badgeStyle: parsed.badgeStyle === 'solid' || parsed.badgeStyle === 'outline' ? parsed.badgeStyle : defaults.badgeStyle,
      statsStyle: parsed.statsStyle === 'cards' || parsed.statsStyle === 'minimal' ? parsed.statsStyle : defaults.statsStyle,
      themeColor: typeof parsed.themeColor === 'string' && /^#[\da-f]{6}$/i.test(parsed.themeColor) ? parsed.themeColor : defaults.themeColor,
      textColor: typeof parsed.textColor === 'string' && /^#[\da-f]{6}$/i.test(parsed.textColor) ? parsed.textColor : defaults.textColor,
      cardGradientStart: typeof parsed.cardGradientStart === 'string' && /^#[\da-f]{6}$/i.test(parsed.cardGradientStart) ? parsed.cardGradientStart : defaults.cardGradientStart,
      cardGradientEnd: typeof parsed.cardGradientEnd === 'string' && /^#[\da-f]{6}$/i.test(parsed.cardGradientEnd) ? parsed.cardGradientEnd : defaults.cardGradientEnd,
      cardBorderColor: typeof parsed.cardBorderColor === 'string' && /^#[\da-f]{6}$/i.test(parsed.cardBorderColor) ? parsed.cardBorderColor : defaults.cardBorderColor,
      cardBorderWidth: typeof parsed.cardBorderWidth === 'number' && Number.isInteger(parsed.cardBorderWidth) && parsed.cardBorderWidth >= 0 && parsed.cardBorderWidth <= 3
        ? parsed.cardBorderWidth
        : defaults.cardBorderWidth,
      cardRadius: typeof parsed.cardRadius === 'number' && Number.isInteger(parsed.cardRadius) && parsed.cardRadius >= 8 && parsed.cardRadius <= 28
        ? parsed.cardRadius
        : defaults.cardRadius,
      cardOpacity: typeof parsed.cardOpacity === 'number' && Number.isInteger(parsed.cardOpacity) && parsed.cardOpacity >= 40 && parsed.cardOpacity <= 100
        ? parsed.cardOpacity
        : defaults.cardOpacity,
      cardShadow: parsed.cardShadow === 'soft' || parsed.cardShadow === 'glow' ? parsed.cardShadow : defaults.cardShadow,
      gamingCardColor: typeof parsed.gamingCardColor === 'string' && /^#[\da-f]{6}$/i.test(parsed.gamingCardColor)
        ? parsed.gamingCardColor
        : defaults.gamingCardColor,
    }
  } catch (error) {
    console.error('Impossible de lire les préférences du profil.', error)
    return defaults
  }
}

function optimizeImage(
  source: string,
  maximumDimension: number,
  maximumLength: number,
  tooLargeMessage: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const sourceImage = new Image()
    sourceImage.onload = () => {
      const scales = [1, 0.75, 0.5, 0.375, 0.25]
      const qualities = [0.82, 0.68, 0.54, 0.4, 0.3]
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      if (!context) {
        reject(new Error('Cette image ne peut pas être optimisée dans ce navigateur.'))
        return
      }

      try {
        for (const scale of scales) {
          const dimensionScale = Math.min(1, maximumDimension * scale / Math.max(sourceImage.naturalWidth, sourceImage.naturalHeight))
          canvas.width = Math.max(1, Math.round(sourceImage.naturalWidth * dimensionScale))
          canvas.height = Math.max(1, Math.round(sourceImage.naturalHeight * dimensionScale))
          context.imageSmoothingQuality = 'high'
          context.drawImage(sourceImage, 0, 0, canvas.width, canvas.height)

          for (const quality of qualities) {
            const optimizedImage = canvas.toDataURL('image/webp', quality)
            if (optimizedImage.length <= maximumLength) {
              resolve(optimizedImage)
              return
            }
          }
        }
        reject(new Error(tooLargeMessage))
      } catch (error) {
        reject(error instanceof Error ? error : new Error("L'image n'a pas pu être optimisée."))
      }
    }
    sourceImage.onerror = () => reject(new Error("L'image n'a pas pu être décodée."))
    sourceImage.src = source
  })
}

function optimizeProfileImage(source: string, key: 'avatar' | 'bannerImage'): Promise<string> {
  return optimizeImage(
    source,
    key === 'avatar' ? 256 : 1600,
    500_000,
    key === 'avatar'
      ? 'Cette image reste trop volumineuse après optimisation.'
      : 'Cette bannière reste trop volumineuse après optimisation.',
  )
}

function readImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) return Promise.reject(new Error('Choisis un fichier image valide.'))
  if (file.size > 10 * 1024 * 1024) return Promise.reject(new Error('L’image doit faire 10 Mo maximum.'))
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error("L'image n'a pas pu être lue."))
    reader.onerror = () => reject(new Error("L'image n'a pas pu être lue."))
    reader.readAsDataURL(file)
  })
}

function App() {
  const [authState, setAuthState] = useState<FirebaseAuthSnapshot | { status: 'loading' }>(
    () => typeof window === 'undefined' ? { status: 'signed-out' } : { status: 'loading' },
  )
  const isInitialAuthEvent = useRef(true)

  useEffect(() => observeFirebaseAuth((snapshot) => {
    if (snapshot.status === 'verification-required' && !isInitialAuthEvent.current) return
    isInitialAuthEvent.current = false
    setAuthState(snapshot)
  }), [])

  const setAuthenticatedAccount = (account: LocalAccount) => setAuthState({ status: 'authenticated', account })
  const setVerificationRequired = (email: string) => setAuthState({ status: 'verification-required', email })

  const logout = async () => {
    try {
      await signOutFirebase()
      setAuthState({ status: 'signed-out' })
    } catch (error) {
      console.error('Impossible de fermer la session Firebase.', error)
      setAuthState({ status: 'error', message: error instanceof Error ? error.message : 'Impossible de fermer la session.' })
    }
  }

  if (authState.status === 'loading') {
    return <main className="auth-screen"><section className="auth-card"><p className="auth-eyebrow">NovaCord</p><p className="auth-description">Connexion à Firebase…</p></section></main>
  }
  if (authState.status === 'verification-required') {
    return <EmailVerificationView email={authState.email} onVerified={setAuthenticatedAccount} onSignOut={logout} />
  }
  if (authState.status === 'authenticated') {
    return <AppWorkspace key={authState.account.id} authUser={authState.account} onLogout={logout} />
  }

  return (
    <AuthView
      initialError={authState.status === 'error' ? authState.message : ''}
      onAuthenticated={setAuthenticatedAccount}
      onVerificationRequired={setVerificationRequired}
    />
  )
}

function AppWorkspace({ authUser, onLogout }: { authUser: LocalAccount; onLogout: () => void }) {
  const initialInviteCode = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('invite') ?? ''
  const [view, setView] = useState<View>('friends')
  const [showCommunityMenu, setShowCommunityMenu] = useState(false)
  const communityTitleRef = useRef<HTMLDivElement>(null)
  const [communities, setCommunities] = useState<Community[]>(() => readCommunities(userStorageKey(authUser.id, 'communities')))
  const [communitiesLoaded, setCommunitiesLoaded] = useState(false)
  const [communitySyncError, setCommunitySyncError] = useState('')
  const communitySaveTimers = useRef(new Map<string, number>())
  const communitySaveQueues = useRef(new Map<string, Promise<void>>())
  const [serverMembersResult, setServerMembersResult] = useState<{
    communityId: string
    members: CommunityMember[]
    error: string
  } | null>(null)
  const [serverPermissionContextResult, setServerPermissionContextResult] = useState<{
    communityId: string
    roleIds: string[]
    permissions: Permission[]
    error: string
  } | null>(null)
  const [selectedServerMemberUid, setSelectedServerMemberUid] = useState('')
  const [serverMemberProfiles, setServerMemberProfiles] = useState<Record<string, FirebasePublicProfile>>({})
  const [serverMessageError, setServerMessageError] = useState('')
  const [isSendingServerMessage, setIsSendingServerMessage] = useState(false)
  const [voiceAvatars, setVoiceAvatars] = useState<Record<string, string>>({})
  const [friends, setFriends] = useState<Friend[]>([])
  const [friendProfiles, setFriendProfiles] = useState<Record<string, FirebasePublicProfile>>({})
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([])
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([])
  const [socialError, setSocialError] = useState('')
  const [activeDmFriend, setActiveDmFriend] = useState<Friend | null>(null)
  const [friendProfileOpenUid, setFriendProfileOpenUid] = useState('')
  const [directMessages, setDirectMessages] = useState<DirectMessage[]>([])
  const [dmDraft, setDmDraft] = useState('')
  const [dmError, setDmError] = useState('')
  const [isStaffPanelOpen, setIsStaffPanelOpen] = useState(false)
  const [directCall, setDirectCall] = useState<FirebaseDirectCall | null>(null)
  const [incomingCalls, setIncomingCalls] = useState<FirebaseDirectCall[]>([])
  const [directCallError, setDirectCallError] = useState('')
  const [isStartingDirectCall, setIsStartingDirectCall] = useState(false)
  const [hasAcknowledgedIpNotice, setHasAcknowledgedIpNotice] = useState(false)
  const [isRecordingLoginIp, setIsRecordingLoginIp] = useState(false)
  const [activeCommunityId, setActiveCommunityId] = useState('')
  const [activeChannelId, setActiveChannelId] = useState('')
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({})
  const [draft, setDraft] = useState('')
  const [nitroPlan, setNitroPlan] = useState<NitroPlan | null>(null)
  const [nitroIsFree, setNitroIsFree] = useState(false)
  const [nitroHasStripeCustomer, setNitroHasStripeCustomer] = useState(false)
  const [nitroSubscriptionLoading, setNitroSubscriptionLoading] = useState(true)
  const [nitroBillingError, setNitroBillingError] = useState('')
  const [nitroBillingNotice, setNitroBillingNotice] = useState('')
  const [nitroBillingAction, setNitroBillingAction] = useState<NitroPlan | 'portal' | null>(null)
  const profileId = authUser.id
  const firebaseUid = authUser.authUid ?? authUser.id
  const publicProfileId = authUser.publicId ?? ''
  const profileCreatedAt = authUser.createdAt
  const [badgeAssignments, setBadgeAssignments] = useState<Record<string, BadgeId[]>>({})
  const [boostedServerIds, setBoostedServerIds] = useState<string[]>(() => readStoredStrings(userStorageKey(authUser.id, 'boosted-servers')))
  const [communityBoostStatuses, setCommunityBoostStatuses] = useState<Record<string, CommunityBoostStatus>>({})
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const [scheduledMessages, setScheduledMessages] = useState<ScheduledMessage[]>([])
  const [scheduleAt, setScheduleAt] = useState('')
  const [isScheduleOpen, setIsScheduleOpen] = useState(false)
  const [scheduleNotice, setScheduleNotice] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isMuted, setIsMuted] = useState(false)
  const [isDeafened, setIsDeafened] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [joinedVoiceChannelId, setJoinedVoiceChannelId] = useState('')
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<'community' | 'channel' | 'friend' | 'invite' | null>(initialInviteCode ? 'community' : null)
  const [communityStep, setCommunityStep] = useState<'choose' | 'name' | 'join'>(initialInviteCode ? 'join' : 'choose')
  const [communityTemplate, setCommunityTemplate] = useState<CommunityTemplate>('custom')
  const [communityName, setCommunityName] = useState('')
  const [channelName, setChannelName] = useState('')
  const [newChannelType, setNewChannelType] = useState<'text' | 'voice'>('text')
  const [inviteCode, setInviteCode] = useState(initialInviteCode)
  const [inviteNotice, setInviteNotice] = useState('')
  const [storageError, setStorageError] = useState('')
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [friendName, setFriendName] = useState('')
  const [friendSearchResults, setFriendSearchResults] = useState<FirebaseUserSearchResult[]>([])
  const [friendSearchNotice, setFriendSearchNotice] = useState('')
  const [friendSearchLoading, setFriendSearchLoading] = useState(false)
  const [friendRequestSentIds, setFriendRequestSentIds] = useState<string[]>([])
  const [friendActionPendingId, setFriendActionPendingId] = useState('')
  const [inviteFriendSearch, setInviteFriendSearch] = useState('')
  const [communityInviteLink, setCommunityInviteLink] = useState('')
  const [communityInviteLoading, setCommunityInviteLoading] = useState(false)
  const [communityInviteNotice, setCommunityInviteNotice] = useState('')
  const [communityInviteNoticeType, setCommunityInviteNoticeType] = useState<'error' | 'success'>('success')
  const [communityInviteSentIds, setCommunityInviteSentIds] = useState<string[]>([])
  const [communityInvitePendingId, setCommunityInvitePendingId] = useState('')
  const [friendFilter, setFriendFilter] = useState('')
  const [showProfile, setShowProfile] = useState(false)
  const [profileIdCopyStatus, setProfileIdCopyStatus] = useState('')
  const presenceStatusKey = userStorageKey(authUser.id, 'presence-status')
  const [presenceStatus, setPresenceStatus] = useState<PresenceStatus>(() => readPresenceStatus(presenceStatusKey))

  const [showPresenceMenu, setShowPresenceMenu] = useState(false)
  const [presenceMenuPosition, setPresenceMenuPosition] = useState<{ left: number; top: number } | null>(null)
  const [showBadges, setShowBadges] = useState(false)
  const [profile, setProfile] = useState(() => readAccountProfile(userStorageKey(authUser.id, 'profile'), authUser))
  const communityMemberProfile = useRef({ displayName: profile.name, username: profile.handle })
  const [profileAppearance, setProfileAppearance] = useState<ProfileAppearance>(() => readProfileAppearance(userStorageKey(authUser.id, 'appearance')))
  const [profileAutoSave, setProfileAutoSave] = useState(() => readProfileAutoSave(userStorageKey(authUser.id, 'profile-auto-save')))
  const [profileSaveState, setProfileSaveState] = useState<'loading' | 'saved' | 'saving' | 'unsaved' | 'error'>('loading')
  const [profileSaveError, setProfileSaveError] = useState('')
  const [profileSavedSnapshot, setProfileSavedSnapshot] = useState<ProfileDraftSnapshot | null>(null)
  const [profileSyncReady, setProfileSyncReady] = useState(false)
  const profileHydratedRef = useRef(false)
  const profileSaveTimerRef = useRef<number | null>(null)
  const profileDraftRef = useRef({ profile, appearance: profileAppearance })
  useEffect(() => {
    profileDraftRef.current = { profile, appearance: profileAppearance }
  }, [profile, profileAppearance])
  const [textZoom, setTextZoom] = useState(() => readTextZoom(userStorageKey(authUser.id, 'text-zoom')))
  const [hideFromSearch, setHideFromSearch] = useState(false)
  const displayFriends = useMemo(() => friends.map((friend) => ({
    ...friend,
    name: friendProfiles[friend.id]?.name ?? friend.name,
    handle: friendProfiles[friend.id]?.handle ?? friend.handle,
  })), [friends, friendProfiles])

  const refreshNitroSubscription = useCallback(async () => {
    setNitroSubscriptionLoading(true)
    try {
      const subscription = await fetchNitroSubscription()
      setNitroPlan(subscription.active ? subscription.plan : null)
      setNitroIsFree(subscription.free)
      setNitroHasStripeCustomer(subscription.hasStripeCustomer)
      setNitroBillingError('')
      return subscription
    } catch (error) {
      console.error('Impossible de vérifier l’abonnement Nitro auprès du serveur.', error)
      setNitroPlan(null)
      setNitroIsFree(false)
      setNitroHasStripeCustomer(false)
      setNitroBillingError(error instanceof Error ? error.message : 'Impossible de vérifier l’abonnement Nitro.')
      return null
    } finally {
      setNitroSubscriptionLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    let retryTimer = 0
    let retryCount = 0
    const checkoutResult = new URLSearchParams(window.location.search).get('nitro')
    if (checkoutResult) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
      setNitroBillingNotice(checkoutResult === 'cancelled'
        ? 'Le paiement a été annulé.'
        : 'Paiement reçu. Vérification de l’abonnement Stripe…')
    }

    const refresh = async () => {
      const subscription = await refreshNitroSubscription()
      if (!active || checkoutResult !== 'success') return
      if (subscription?.active) {
        setNitroBillingNotice(subscription.free
          ? 'Ton accès Nitro gratuit est actif grâce au badge Owner.'
          : 'Ton abonnement Nitro est actif.')
        return
      }
      if (retryCount < 10) {
        retryCount += 1
        retryTimer = window.setTimeout(() => { void refresh() }, 1500)
      } else {
        setNitroBillingNotice('Le paiement est reçu. L’activation peut prendre quelques instants; actualise cette page.')
      }
    }
    void refresh()
    return () => {
      active = false
      window.clearTimeout(retryTimer)
    }
  }, [authUser.id, refreshNitroSubscription])

  const beginNitroCheckout = async (plan: NitroPlan) => {
    setNitroBillingAction(plan)
    setNitroBillingError('')
    try {
      const checkoutUrl = await startNitroCheckout(plan)
      window.location.assign(checkoutUrl)
    } catch (error) {
      console.error('Impossible de démarrer le paiement Stripe Nitro.', error)
      setNitroBillingError(error instanceof Error ? error.message : 'Impossible de démarrer le paiement.')
    } finally {
      setNitroBillingAction(null)
    }
  }

  const manageNitroSubscription = async () => {
    setNitroBillingAction('portal')
    setNitroBillingError('')
    try {
      const portalUrl = await openNitroCustomerPortal()
      window.location.assign(portalUrl)
    } catch (error) {
      console.error('Impossible d’ouvrir le portail Stripe Nitro.', error)
      setNitroBillingError(error instanceof Error ? error.message : 'Impossible d’ouvrir la gestion de l’abonnement.')
    } finally {
      setNitroBillingAction(null)
    }
  }

  const updateProfileSearchVisibility = async (hide: boolean) => {
    await updateFirebasePublicProfileSearchVisibility(firebaseUid, hide)
    setHideFromSearch(hide)
  }

  const updateTextZoom = (zoom: number) => {
    setTextZoom(zoom)
    try {
      localStorage.setItem(userStorageKey(authUser.id, 'text-zoom'), String(zoom))
      setStorageError('')
    } catch (error) {
      console.error('Impossible d’enregistrer le niveau de zoom.', error)
      setStorageError('Impossible d’enregistrer le niveau de zoom dans ce navigateur.')
    }
  }

  const activeCommunity = communities.find((community) => community.id === activeCommunityId)
  const communityIdsKey = communities.map((community) => community.id).join('|')
  const activeChannel = activeCommunity?.channels.find((channel) => channel.id === activeChannelId)
  const textChannels = activeCommunity?.channels.filter((channel) => channel.type === 'text') ?? []
  const voiceChannels = activeCommunity?.channels.filter((channel) => channel.type === 'voice') ?? []
  const serverMembers = serverMembersResult?.communityId === activeCommunityId
    ? serverMembersResult.members
    : emptyCommunityMembers
  const serverMembersError = serverMembersResult?.communityId === activeCommunityId ? serverMembersResult.error : ''
  const selectedServerMember = serverMembers.find((member) => member.uid === selectedServerMemberUid)
  const serverPermissionContext = serverPermissionContextResult?.communityId === activeCommunityId
    ? serverPermissionContextResult
    : null
  const currentServerRoleIds = new Set(serverPermissionContext?.roleIds ?? [])
  const currentHighestServerRoleIndex = activeCommunity?.roles.findIndex((role) => currentServerRoleIds.has(role.id)) ?? -1
  const currentServerPermissions = new Set<Permission>(serverPermissionContext?.permissions ?? [])
  const isActiveCommunityOwner = activeCommunity?.ownerUid === firebaseUid
  const canViewCommunityMembers = Boolean(isActiveCommunityOwner
    || memberListPermissionIds.some((permission) => currentServerPermissions.has(permission)))
  const canViewCommunityChannels = Boolean(isActiveCommunityOwner || currentServerPermissions.has('channels.view'))
  const canSendCommunityMessages = Boolean(isActiveCommunityOwner || currentServerPermissions.has('messages.send'))
  const canJoinCommunityVoice = Boolean(isActiveCommunityOwner || currentServerPermissions.has('voice.join'))
  const canAccessCommunitySettings = Boolean(isActiveCommunityOwner
    || serverSettingsPermissionIds.some((permission) => currentServerPermissions.has(permission)))
  const canCreateCommunityChannels = Boolean(isActiveCommunityOwner || currentServerPermissions.has('channels.manage'))
  const canManageServerRoles = Boolean(isActiveCommunityOwner || currentServerPermissions.has('members.manage'))
  const assignableServerRoles = activeCommunity?.roles.filter((role) => (
    role.name !== '@everyone'
    && !selectedServerMember?.roleIds.includes(role.id)
    && (isActiveCommunityOwner || (
      activeCommunity?.roles.findIndex((item) => item.id === role.id) > currentHighestServerRoleIndex
      && normalizeCommunityPermissions(role.permissions).every((permission) => currentServerPermissions.has(permission))
    ))
  )) ?? []
  const activeMessages = activeChannel ? messages[activeChannel.id] ?? emptyChatMessages : emptyChatMessages
  const sentMessagesCount = Object.values(messages).reduce(
    (total, threadMessages) => total + threadMessages.filter((message) => message.author === profile.name).length,
    0,
  )
  const isOwner = firebaseUid === OWNER_FIREBASE_UID && publicProfileId === OWNER_PUBLIC_ID
  const activePresence = presenceOptions.find((option) => option.id === presenceStatus) ?? presenceOptions[0]
  const presenceDescription = presenceStatus === 'online'
    ? profile.status || activePresence.description
    : activePresence.description
  const currentBadges = new Set<BadgeId>(badgeAssignments[firebaseUid] ?? [])
  const dmFriendBadges = new Set<BadgeId>(activeDmFriend ? badgeAssignments[activeDmFriend.id] ?? [] : [])
  if (activeDmFriend?.id === OWNER_FIREBASE_UID) dmFriendBadges.add('owner')
  const hasStaffAccess = isOwner || currentBadges.has('moderator')
  const canManageBadges = isOwner || currentBadges.has('owner')
  const canManageStaffBadges = currentBadges.has('manager-staff')
  const canDeleteAnyServer = hasGlobalCommunityDeleteAccess([...currentBadges]) || isOwner
  const incomingCall = incomingCalls.find((call) => call.callerUid !== activeDmFriend?.id)
  const getServerMemberProfile = (uid: string) => serverMemberProfiles[uid]
  const earnedBadges = new Set<BadgeId>(currentBadges)
  if (isOwner) earnedBadges.add('owner')
  if (Date.parse(profileCreatedAt) + 365 * 24 * 60 * 60 * 1000 <= currentTime) earnedBadges.add('tenure')
  if (friends.length > 0) earnedBadges.add('mutual')
  if (sentMessagesCount >= 50) earnedBadges.add('reactive')
  earnedBadges.add('eco')
  if (nitroPlan) earnedBadges.add('nitro')
  if (hasNitroFeature(nitroPlan, 'exclusiveBadge')) earnedBadges.add('exclusive')
  if (nitroPlan && boostedServerIds.length > 0) earnedBadges.add('booster')

  useEffect(() => {
    let active = true
    const handleError = (error: Error) => {
      console.error('Impossible de synchroniser les amis avec Firestore.', error)
      if (active) setSocialError(error.message)
    }
    const unsubscribeFriends = subscribeFirebaseFriends(firebaseUid, (nextFriends) => {
      if (!active) return
      setFriends(nextFriends)
    }, handleError)
    const unsubscribeRequests = subscribeFirebaseFriendRequests(firebaseUid, (requests) => {
      if (!active) return
      setFriendRequests(requests)
    }, handleError)
    return () => {
      active = false
      unsubscribeFriends()
      unsubscribeRequests()
    }
  }, [firebaseUid])

  useEffect(() => subscribeFirebaseIncomingCalls(firebaseUid, setIncomingCalls, (error) => {
    console.error('Impossible de synchroniser les appels entrants.', error)
    setDirectCallError(error.message)
  }), [firebaseUid])

  useEffect(() => {
    let active = true
    const profileUids = [...new Set([
      ...friends.map((friend) => friend.id),
      ...friendRequests.map((request) => request.fromUid),
    ])]
    const unsubscribeProfiles = profileUids.map((uid) => subscribeFirebasePublicProfile(
      uid,
      (friendProfile) => {
        if (active) setFriendProfiles((current) => ({ ...current, [uid]: friendProfile }))
      },
      (error) => {
        console.error(`Impossible de synchroniser le profil de ${uid}.`, error)
        if (active) setSocialError(error.message)
      },
    ))
    return () => {
      active = false
      unsubscribeProfiles.forEach((unsubscribe) => unsubscribe())
    }
  }, [friends, friendRequests])

  useEffect(() => subscribeFirebasePublicProfile(firebaseUid, (publicProfile) => {
    setHideFromSearch(publicProfile.hideFromSearch)
    if (!profileHydratedRef.current) {
      profileHydratedRef.current = true
      const currentDraft = profileDraftRef.current
      const hydratedProfile: Profile = {
        ...currentDraft.profile,
        name: publicProfile.name,
        handle: publicProfile.handle,
        about: publicProfile.about,
        status: publicProfile.status,
        level: publicProfile.accountLevel,
      }
      const hydratedAppearance: ProfileAppearance = {
        ...currentDraft.appearance,
        avatar: publicProfile.avatar,
        avatarOverlay: publicProfile.avatarOverlay,
        avatarFrame: publicProfile.avatarFrame,
        avatarEffect: publicProfile.avatarEffect,
        effectColor: publicProfile.effectColor,
        avatarScale: publicProfile.avatarScale,
        avatarPositionX: publicProfile.avatarPositionX,
        avatarPositionY: publicProfile.avatarPositionY,
        bannerImage: publicProfile.banner,
        bannerColor: publicProfile.bannerColor,
        bannerScale: publicProfile.bannerScale,
        bannerPositionX: publicProfile.bannerPositionX,
        bannerPositionY: publicProfile.bannerPositionY,
        nameColor: publicProfile.nameColor,
        nameStyle: publicProfile.nameStyle,
        nameSize: publicProfile.nameSize,
        nameWeight: publicProfile.nameWeight,
        nameEffect: publicProfile.nameEffect,
        nameGradientEnd: publicProfile.nameGradientEnd,
        badgeStyle: publicProfile.badgeStyle,
        statsStyle: publicProfile.statsStyle,
        themeColor: publicProfile.themeColor,
        textColor: publicProfile.textColor,
        cardGradientStart: publicProfile.cardGradientStart,
        cardGradientEnd: publicProfile.cardGradientEnd,
        cardBorderColor: publicProfile.cardBorderColor,
        cardBorderWidth: publicProfile.cardBorderWidth,
        cardRadius: publicProfile.cardRadius,
        cardOpacity: publicProfile.cardOpacity,
        cardShadow: publicProfile.cardShadow,
        gamingCardColor: publicProfile.gamingCardColor,
      }
      setProfile(hydratedProfile)
      setProfileAppearance(hydratedAppearance)
      setProfileSavedSnapshot(createProfileDraftSnapshot(hydratedProfile, hydratedAppearance))
      setProfileSaveState('saved')
      setProfileSaveError('')
      setProfileSyncReady(true)
    } else {
      setProfile((current) => current.handle === publicProfile.handle
        ? current
        : { ...current, handle: publicProfile.handle })
    }
  }, (error) => {
    console.error('Impossible de synchroniser ton nom d’utilisateur.', error)
    setSocialError(error.message)
    if (!profileHydratedRef.current) {
      profileHydratedRef.current = true
      setProfileSyncReady(true)
      setProfileSaveState('error')
      setProfileSaveError(error.message)
    }
  }), [firebaseUid])

  useEffect(() => {
    if (
      nitroSubscriptionLoading
      || hasNitroFeature(nitroPlan, 'hideFromSearch')
      || !hideFromSearch
    ) return
    let active = true
    void updateFirebasePublicProfileSearchVisibility(firebaseUid, false).then(() => {
      if (active) setHideFromSearch(false)
    }, (error: unknown) => {
      console.error('Impossible de réactiver la visibilité publique après Nitro.', error)
      if (active) setSocialError(error instanceof Error ? error.message : 'Impossible de réactiver la visibilité publique.')
    })
    return () => { active = false }
  }, [firebaseUid, hideFromSearch, nitroPlan, nitroSubscriptionLoading])

  useEffect(() => subscribeFirebaseBadgeAssignments(setBadgeAssignments, (error) => {
    console.error('Impossible de synchroniser les badges.', error)
    setSocialError(error.message)
  }), [])

  useEffect(() => subscribeFirebaseBlockedUsers(firebaseUid, setBlockedUserIds, (error) => {
    console.error('Impossible de synchroniser les comptes bloqués.', error)
    setSocialError(error.message)
  }), [firebaseUid])

  useEffect(() => {
    if (view !== 'dm' || !activeDmFriend) return
    return subscribeFirebaseDirectMessages(firebaseUid, activeDmFriend.id, setDirectMessages, (error) => {
      console.error('Impossible de synchroniser les messages privés.', error)
      setDmError(error.message)
    })
  }, [activeDmFriend, firebaseUid, view])

  useEffect(() => {
    if (view !== 'dm' || !activeDmFriend) return
    return subscribeFirebaseDirectCall(firebaseUid, activeDmFriend.id, setDirectCall, (error) => {
      console.error('Impossible de synchroniser cet appel privé.', error)
      setDirectCallError(error.message)
    })
  }, [activeDmFriend, firebaseUid, view])

  useEffect(() => {
    if (!directCall || directCall.status !== 'ringing') return
    const expiresIn = Math.max(0, directCall.createdAtMillis + 3 * 60 * 1000 + 1000 - Date.now())
    const timer = window.setTimeout(() => {
      setDirectCall((current) => current?.id === directCall.id && current.status === 'ringing'
        ? { ...current, status: 'cancelled' }
        : current)
    }, expiresIn)
    return () => window.clearTimeout(timer)
  }, [directCall])

  useEffect(() => {
    const timers = incomingCalls.map((call) => window.setTimeout(() => {
      setIncomingCalls((current) => current.filter((candidate) => candidate.id !== call.id))
    }, Math.max(0, call.createdAtMillis + 3 * 60 * 1000 + 1000 - Date.now())))
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [incomingCalls])

  useEffect(() => {
    if (!showCommunityMenu) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !communityTitleRef.current?.contains(event.target)) {
        setShowCommunityMenu(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowCommunityMenu(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [showCommunityMenu])

  const copyPublicProfileId = async () => {
    try {
      if (!publicProfileId) throw new Error('Cet utilisateur ne possède pas encore d’identifiant public.')
      await navigator.clipboard.writeText(publicProfileId)
      setProfileIdCopyStatus('Identifiant copié.')
    } catch (error) {
      console.error('Impossible de copier l’identifiant public du profil.', error)
      setProfileIdCopyStatus('Copie impossible.')
    }
  }

  const togglePresenceMenu = (event: MouseEvent<HTMLButtonElement>) => {
    if (showPresenceMenu) {
      setShowPresenceMenu(false)
      return
    }

    const bounds = event.currentTarget.getBoundingClientRect()
    const menuWidth = Math.min(292, window.innerWidth - 16)
    const menuHeight = 240
    const rightSide = bounds.right + 8
    const left = rightSide + menuWidth <= window.innerWidth - 8
      ? rightSide
      : Math.max(8, bounds.left - menuWidth - 8)
    const top = Math.max(8, Math.min(bounds.top, window.innerHeight - menuHeight - 8))
    setPresenceMenuPosition({ left, top })
    setShowPresenceMenu(true)
  }

  const choosePresenceStatus = (status: PresenceStatus) => {
    setPresenceStatus(status)
    setShowPresenceMenu(false)
    try {
      localStorage.setItem(presenceStatusKey, status)
      setStorageError('')
    } catch (error) {
      console.error('Impossible d’enregistrer le statut de présence.', error)
      setStorageError('Impossible d’enregistrer votre statut dans ce navigateur.')
    }
  }

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey(authUser.id, 'communities'), JSON.stringify(communities))
      setStorageError('')
    } catch (error) {
      console.error('Impossible d’enregistrer les communautés.', error)
      setStorageError('Impossible d’enregistrer vos serveurs dans ce navigateur.')
    }
  }, [authUser.id, communities])

  useEffect(() => {
    communityMemberProfile.current = { displayName: profile.name, username: profile.handle }
  }, [profile.name, profile.handle])

  useEffect(() => {
    let active = true
    const communitiesKey = userStorageKey(authUser.id, 'communities')
    const migrationKey = userStorageKey(authUser.id, 'communities-shared-migrated')
    const cachedCommunities = readCommunities(communitiesKey)
    void (async () => {
      try {
        let sharedCommunities = await fetchFirebaseCommunities()
        if (cachedCommunities.length > 0 && localStorage.getItem(migrationKey) !== '1') {
          const sharedIds = new Set(sharedCommunities.map((community) => community.id))
          for (const community of cachedCommunities) {
            if (sharedIds.has(community.id)) continue
            try {
              await createFirebaseCommunity(community, communityMemberProfile.current)
              sharedIds.add(community.id)
            } catch (error) {
              const refreshed = await fetchFirebaseCommunities()
              if (!refreshed.some((item) => item.id === community.id)) throw error
              sharedIds.add(community.id)
            }
          }
          sharedCommunities = await fetchFirebaseCommunities()
        }
        try {
          localStorage.setItem(migrationKey, '1')
        } catch (error) {
          console.error('Impossible de mémoriser la migration des serveurs locaux.', error)
        }
        if (!active) return
        setCommunities(sharedCommunities)
        setCommunitySyncError('')
      } catch (error) {
        console.error('Impossible de synchroniser les serveurs partagés.', error)
        if (active) setCommunitySyncError(error instanceof Error ? error.message : 'La synchronisation des serveurs a échoué.')
      } finally {
        if (active) setCommunitiesLoaded(true)
      }
    })()
    return () => { active = false }
  }, [authUser.id])

  useEffect(() => {
    if (!communitiesLoaded) return
    let active = true
    const communityIds = communityIdsKey ? communityIdsKey.split('|') : []
    void Promise.all(communityIds.map((communityId) => fetchFirebaseCommunityBoostStatus(communityId)))
      .then((statuses) => {
        if (active) {
          setBoostedServerIds(communityIds.filter((_, index) => statuses[index]?.boostCount > 0))
          setCommunityBoostStatuses(Object.fromEntries(communityIds.map((id, index) => [id, statuses[index]])))
        }
      })
      .catch((error: unknown) => {
        console.error('Impossible de synchroniser les boosts des serveurs.', error)
        if (active) setCommunitySyncError(error instanceof Error ? error.message : 'Impossible de charger les boosts des serveurs.')
      })
    return () => { active = false }
  }, [communitiesLoaded, communityIdsKey])

  useEffect(() => {
    if (!activeCommunityId) return
    let active = true
    void (async () => {
      let context: Awaited<ReturnType<typeof fetchFirebaseCommunityPermissionContext>>
      try {
        context = await fetchFirebaseCommunityPermissionContext(activeCommunityId)
      } catch (error) {
        console.error('Impossible de charger les permissions du serveur.', error)
        if (!active) return
        const message = error instanceof Error ? error.message : 'Impossible de charger les permissions du serveur.'
        setServerPermissionContextResult({ communityId: activeCommunityId, roleIds: [], permissions: [], error: message })
        setServerMembersResult({ communityId: activeCommunityId, members: [], error: message })
        return
      }
      if (!active) return
      setServerPermissionContextResult({ communityId: activeCommunityId, ...context, error: '' })
      if (!context.permissions.some((permission) => memberListPermissionIds.includes(permission))) {
        setServerMembersResult({ communityId: activeCommunityId, members: [], error: '' })
        return
      }
      try {
        const members = await fetchFirebaseCommunityMembers(activeCommunityId)
        if (active) setServerMembersResult({ communityId: activeCommunityId, members, error: '' })
      } catch (error) {
        console.error('Impossible de charger les membres du serveur.', error)
        if (active) setServerMembersResult({
          communityId: activeCommunityId,
          members: [],
          error: error instanceof Error ? error.message : 'Impossible de charger les membres.',
        })
      }
    })()
    return () => { active = false }
  }, [activeCommunityId])

  useEffect(() => {
    let active = true
    const subscriptions = serverMembers
      .filter((member) => member.uid !== firebaseUid)
      .map((member) => subscribeFirebasePublicProfile(
        member.uid,
        (memberProfile) => {
          if (active) setServerMemberProfiles((current) => ({ ...current, [member.uid]: memberProfile }))
        },
        (error) => {
          console.error(`Impossible de charger le profil du membre ${member.uid}.`, error)
        },
      ))
    return () => {
      active = false
      subscriptions.forEach((unsubscribe) => unsubscribe())
    }
  }, [firebaseUid, serverMembers])

  useEffect(() => {
    let active = true
    void Promise.all(serverMembers.map(async (member) => {
      const identity = await liveKitIdentityForUid(member.uid)
      const avatar = member.uid === firebaseUid
        ? profileAppearance.avatar
        : serverMemberProfiles[member.uid]?.avatar ?? ''
      return [identity, avatar] as const
    })).then((entries) => {
      if (active) setVoiceAvatars(Object.fromEntries(entries))
    }).catch((error: unknown) => {
      console.error('Impossible de préparer les avatars des participants vocaux.', error)
    })
    return () => { active = false }
  }, [firebaseUid, profileAppearance.avatar, serverMemberProfiles, serverMembers])

  useEffect(() => {
    if (view !== 'home' || !activeCommunity || !activeChannel || activeChannel.type !== 'text') return
    let active = true
    let loading = false
    const refreshMessages = async () => {
      if (loading) return
      loading = true
      try {
        const nextMessages = await fetchFirebaseCommunityMessages(activeCommunity.id, activeChannel.id)
        if (active) {
          setMessages((current) => ({ ...current, [activeChannel.id]: nextMessages }))
          setServerMessageError('')
        }
      } catch (error) {
        console.error('Impossible de synchroniser les messages du salon.', error)
        if (active) setServerMessageError(error instanceof Error ? error.message : 'Impossible de charger les messages du salon.')
      } finally {
        loading = false
      }
    }
    void refreshMessages()
    const interval = window.setInterval(() => void refreshMessages(), 3000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [activeChannel, activeCommunity, view])

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey(authUser.id, 'boosted-servers'), JSON.stringify(boostedServerIds))
    } catch (error) {
      console.error('Impossible d’enregistrer les avantages Nitro.', error)
      setStorageError('Impossible d’enregistrer vos avantages Nitro dans ce navigateur.')
    }
  }, [authUser.id, boostedServerIds])

  useEffect(() => {
    localStorage.removeItem('aura-owner-id')
    localStorage.removeItem(userStorageKey(authUser.id, 'badge-assignments'))
  }, [authUser.id])

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey(authUser.id, 'profile'), JSON.stringify(profile))
      localStorage.setItem(userStorageKey(authUser.id, 'appearance'), JSON.stringify(profileAppearance))
    } catch (error) {
      console.error('Impossible d’enregistrer le profil local.', error)
    }
  }, [authUser.id, profile, profileAppearance])

    useEffect(() => {
      try {
        localStorage.setItem(userStorageKey(authUser.id, 'profile-auto-save'), String(profileAutoSave))
      } catch (error) {
        console.error('Impossible d’enregistrer la préférence de sauvegarde du profil.', error)
        setStorageError('Impossible d’enregistrer la préférence de sauvegarde du profil.')
      }
    }, [authUser.id, profileAutoSave])

  useEffect(() => {
    const avatar = profileAppearance.avatar
    if (
      avatar.length <= 500_000
      || !avatar.startsWith('data:image/')
      || /^data:image\/gif/i.test(avatar)
    ) return
    let active = true
    void optimizeProfileImage(avatar, 'avatar').then((optimizedAvatar) => {
      if (active) {
        setProfileAppearance((current) => current.avatar === avatar
          ? { ...current, avatar: optimizedAvatar }
          : current)
      }
    }).catch((error: unknown) => {
      console.error('Impossible de réduire automatiquement l’ancien avatar.', error)
      if (active) setSocialError(error instanceof Error ? error.message : 'Impossible d’optimiser l’avatar.')
    })
    return () => { active = false }
  }, [profileAppearance.avatar])

  const persistPublicProfile = useCallback(() => updateFirebasePublicProfile(firebaseUid, {
    name: profile.name,
    avatar: profileAppearance.avatar,
    status: profile.status,
    accountLevel: profile.level,
    avatarOverlay: profileAppearance.avatarOverlay,
    avatarFrame: profileAppearance.avatarFrame,
    avatarEffect: profileAppearance.avatarEffect,
    effectColor: profileAppearance.effectColor,
    avatarScale: profileAppearance.avatarScale,
    avatarPositionX: profileAppearance.avatarPositionX,
    avatarPositionY: profileAppearance.avatarPositionY,
    about: profile.about,
    banner: profileAppearance.bannerImage,
    bannerColor: profileAppearance.bannerColor,
    bannerScale: profileAppearance.bannerScale,
    bannerPositionX: profileAppearance.bannerPositionX,
    bannerPositionY: profileAppearance.bannerPositionY,
    nameColor: profileAppearance.nameColor,
    nameStyle: profileAppearance.nameStyle,
    nameSize: profileAppearance.nameSize,
    nameWeight: profileAppearance.nameWeight,
    nameEffect: profileAppearance.nameEffect,
    nameGradientEnd: profileAppearance.nameGradientEnd,
    badgeStyle: profileAppearance.badgeStyle,
    statsStyle: profileAppearance.statsStyle,
    themeColor: profileAppearance.themeColor,
    textColor: profileAppearance.textColor,
    cardGradientStart: profileAppearance.cardGradientStart,
    cardGradientEnd: profileAppearance.cardGradientEnd,
    cardBorderColor: profileAppearance.cardBorderColor,
    cardBorderWidth: profileAppearance.cardBorderWidth,
    cardRadius: profileAppearance.cardRadius,
    cardOpacity: profileAppearance.cardOpacity,
    cardShadow: profileAppearance.cardShadow,
    gamingCardColor: profileAppearance.gamingCardColor,
  }), [
    firebaseUid,
    profile.name,
    profile.status,
    profile.level,
    profile.about,
    profileAppearance.avatar,
    profileAppearance.avatarOverlay,
    profileAppearance.avatarFrame,
    profileAppearance.avatarEffect,
    profileAppearance.effectColor,
    profileAppearance.avatarScale,
    profileAppearance.avatarPositionX,
    profileAppearance.avatarPositionY,
    profileAppearance.bannerImage,
    profileAppearance.bannerColor,
    profileAppearance.bannerScale,
    profileAppearance.bannerPositionX,
    profileAppearance.bannerPositionY,
    profileAppearance.nameColor,
    profileAppearance.nameStyle,
    profileAppearance.nameSize,
    profileAppearance.nameWeight,
    profileAppearance.nameEffect,
    profileAppearance.nameGradientEnd,
    profileAppearance.badgeStyle,
    profileAppearance.statsStyle,
    profileAppearance.themeColor,
    profileAppearance.textColor,
    profileAppearance.cardGradientStart,
    profileAppearance.cardGradientEnd,
    profileAppearance.cardBorderColor,
    profileAppearance.cardBorderWidth,
    profileAppearance.cardRadius,
    profileAppearance.cardOpacity,
    profileAppearance.cardShadow,
    profileAppearance.gamingCardColor,
  ])

  const savePublicProfile = async (): Promise<boolean> => {
    if (profileSaveTimerRef.current !== null) {
      window.clearTimeout(profileSaveTimerRef.current)
      profileSaveTimerRef.current = null
    }
    const savedDraft = createProfileDraftSnapshot(profile, profileAppearance)
    setProfileSaveState('saving')
    setProfileSaveError('')
    try {
      await persistPublicProfile()
      setProfileSavedSnapshot(savedDraft)
      setProfileSaveState('saved')
      setSocialError('')
      return true
    } catch (error) {
      console.error('Impossible de synchroniser le profil public.', error)
      setProfileSaveState('error')
      const message = error instanceof Error ? error.message : 'Impossible de synchroniser le profil public.'
      setProfileSaveError(message)
      setSocialError(message)
      return false
    }
  }

  const restoreSavedProfileDraft = () => {
    if (!profileSavedSnapshot) return
    setProfile((current) => ({
      ...current,
      name: profileSavedSnapshot.name,
      about: profileSavedSnapshot.about,
      status: profileSavedSnapshot.status,
      level: profileSavedSnapshot.level,
    }))
    setProfileAppearance(profileSavedSnapshot.appearance)
    setProfileSaveError('')
    setProfileSaveState('saved')
  }

  const currentProfileDraft = createProfileDraftSnapshot(profile, profileAppearance)
  const profileHasUnsavedChanges = profileSavedSnapshot !== null
    && JSON.stringify(currentProfileDraft) !== JSON.stringify(profileSavedSnapshot)

  useEffect(() => {
    if (!profileSyncReady) return
    if (profileSaveTimerRef.current !== null) {
      window.clearTimeout(profileSaveTimerRef.current)
      profileSaveTimerRef.current = null
    }
    if (profileSavedSnapshot && !profileHasUnsavedChanges) {
      setProfileSaveState('saved')
      setProfileSaveError('')
      return
    }
    if (!profileAutoSave) {
      setProfileSaveState(profileHasUnsavedChanges ? 'unsaved' : 'saved')
      return
    }
    if (profile.name.trim().length < 2) {
      setProfileSaveState('unsaved')
      return
    }
    if (profileAppearance.avatar.length > 500_000) {
      if (!profileAppearance.avatar.startsWith('data:image/') || /^data:image\/gif/i.test(profileAppearance.avatar)) {
        setProfileSaveState('error')
        setSocialError(/^data:image\/gif/i.test(profileAppearance.avatar)
          ? 'Le GIF d’avatar est trop volumineux pour être partagé. Réimporte un GIF plus léger.'
          : 'L’avatar est trop volumineux pour être partagé. Choisis une image plus petite.')
        return
      }
      return
    }
    setProfileSaveState('saving')
    setProfileSaveError('')
    const timer = window.setTimeout(() => {
      profileSaveTimerRef.current = null
      const savedDraft = createProfileDraftSnapshot(profile, profileAppearance)
      void persistPublicProfile().then(() => {
        setProfileSavedSnapshot(savedDraft)
        setProfileSaveState('saved')
        setSocialError('')
      }, (error: unknown) => {
        console.error('Impossible de synchroniser le profil public.', error)
        setProfileSaveState('error')
        const message = error instanceof Error ? error.message : 'Impossible de synchroniser le profil public.'
        setProfileSaveError(message)
        setSocialError(message)
      })
    }, 450)
    profileSaveTimerRef.current = timer
    return () => {
      window.clearTimeout(timer)
      if (profileSaveTimerRef.current === timer) profileSaveTimerRef.current = null
    }
  }, [profileSyncReady, profileAutoSave, profile.name, profile, profileAppearance, profileHasUnsavedChanges, profileSavedSnapshot, persistPublicProfile])

  useEffect(() => {
    const remaining = Date.parse(profileCreatedAt) + 365 * 24 * 60 * 60 * 1000 - currentTime
    if (remaining <= 0) return
    const timer = window.setTimeout(() => setCurrentTime(Date.now()), Math.min(remaining, 60 * 60 * 1000))
    return () => window.clearTimeout(timer)
  }, [profileCreatedAt, currentTime])

  useEffect(() => {
    if (!canSendCommunityMessages || !hasNitroFeature(nitroPlan, 'scheduledMessages') || !scheduledMessages.length) return
    const nextSendAt = Math.min(...scheduledMessages.map((message) => message.sendAt))
    const delay = Math.max(0, Math.min(nextSendAt - Date.now(), 24 * 60 * 60 * 1000))
    const timer = window.setTimeout(() => {
      const now = Date.now()
      const dueMessages = scheduledMessages.filter((message) => message.sendAt <= now)
      if (dueMessages.length) {
        void Promise.all(dueMessages.map((scheduled) => sendFirebaseCommunityMessage(
          scheduled.communityId,
          scheduled.channelId,
          scheduled.text,
          [],
        ))).then(() => {
          setServerMessageError('')
          setScheduledMessages((current) => current.filter((message) => !dueMessages.some((due) => due.id === message.id)))
        }, (error: unknown) => {
          console.error('Impossible d’envoyer un message programmé.', error)
          setServerMessageError(error instanceof Error ? error.message : 'Impossible d’envoyer un message programmé.')
          setScheduledMessages((current) => current.map((message) => dueMessages.some((due) => due.id === message.id)
            ? { ...message, sendAt: now + 60_000 }
            : message))
        })
      }
    }, delay)
    return () => window.clearTimeout(timer)
  }, [canSendCommunityMessages, nitroPlan, scheduledMessages])

  const visibleFriends = useMemo(() => (
    displayFriends.filter((friend) =>
      `${friend.name} ${friend.handle}`.toLowerCase().includes(friendFilter.toLowerCase()),
    )
  ), [displayFriends, friendFilter])
  const inviteVisibleFriends = useMemo(() => (
    displayFriends.filter((friend) =>
      `${friend.name} ${friend.handle}`.toLowerCase().includes(inviteFriendSearch.trim().toLowerCase()),
    )
  ), [displayFriends, inviteFriendSearch])

  const filteredMessages = useMemo(() => {
    if (!search.trim()) return activeMessages
    return activeMessages.filter((message) =>
      `${message.author} ${message.text} ${message.attachments.map((attachment) => attachment.name).join(' ')}`.toLowerCase().includes(search.toLowerCase()),
    )
  }, [activeMessages, search])

  const createCommunity = async () => {
    const name = communityName.trim()
    if (!name) return
    if (!communitiesLoaded) {
      setCommunitySyncError('Attends la fin du chargement des serveurs avant d’en créer un.')
      return
    }
    const channelPresets: Record<CommunityTemplate, Pick<Channel, 'name' | 'type'>[]> = {
      custom: [{ name: 'général', type: 'text' }, { name: 'Vocal', type: 'voice' }],
      gaming: [{ name: 'général', type: 'text' }, { name: 'recherche-de-joueurs', type: 'text' }, { name: 'Vocal 1', type: 'voice' }, { name: 'Vocal 2', type: 'voice' }],
      friends: [{ name: 'général', type: 'text' }, { name: 'photos-et-vidéos', type: 'text' }, { name: 'Vocal', type: 'voice' }],
      study: [{ name: 'général', type: 'text' }, { name: 'ressources', type: 'text' }, { name: 'Salle de concentration', type: 'voice' }],
      school: [{ name: 'général', type: 'text' }, { name: 'annonces', type: 'text' }, { name: 'entraide', type: 'text' }, { name: 'Salle d’étude', type: 'voice' }],
    }
    const community: Community = {
      id: crypto.randomUUID(),
      name,
      color: ['#806cff', '#e65f9c', '#33a88a', '#db9a32'][communities.length % 4],
      channels: channelPresets[communityTemplate].map((channel) => ({ ...channel, id: crypto.randomUUID() })),
      roles: [
        { id: crypto.randomUUID(), name: 'Administrateur', color: '#f0b232', permissions: permissionOptions.map((permission) => permission.key) },
        { id: crypto.randomUUID(), name: '@everyone', color: '#aeb2bf', permissions: ['channels.view', 'members.view', 'messages.send', 'voice.join'] },
      ],
      soundboard: COMMUNITY_SOUND_CATALOG.slice(0, 4).map((sound) => sound.id),
    }
    try {
      const savedCommunity = await createFirebaseCommunity(community, {
        displayName: profile.name,
        username: profile.handle,
      })
      setCommunities((current) => [...current, savedCommunity])
      setActiveCommunityId(savedCommunity.id)
      setActiveChannelId(savedCommunity.channels[0]?.id ?? '')
      setCommunityName('')
      setDialog(null)
      setCommunityStep('choose')
      setView('home')
      setCommunitySyncError('')
    } catch (error) {
      console.error('Impossible de créer le serveur partagé.', error)
      setCommunitySyncError(error instanceof Error ? error.message : 'Impossible de créer le serveur.')
    }
  }

  const createChannel = () => {
    const name = channelName.trim()
    if (!name || !activeCommunity) return
    if (!canCreateCommunityChannels) {
      setCommunitySyncError('Tu n’as pas la permission de créer des salons sur ce serveur.')
      return
    }
    const channel: Channel = { id: crypto.randomUUID(), name, type: newChannelType }
    updateCommunity({ ...activeCommunity, channels: [...activeCommunity.channels, channel] })
    setChannelName('')
    setDialog(null)
    setActiveChannelId(channel.id)
    setView(channel.type === 'voice' ? 'voice' : 'home')
  }

  const updateCommunity = (updated: Community) => {
    setCommunities((current) => current.map((community) => community.id === updated.id ? updated : community))
    if (!communitiesLoaded) return
    const previousTimer = communitySaveTimers.current.get(updated.id)
    if (previousTimer !== undefined) window.clearTimeout(previousTimer)
    const timer = window.setTimeout(() => {
      const previousSave = communitySaveQueues.current.get(updated.id) ?? Promise.resolve()
      const save = previousSave.catch(() => undefined).then(async () => {
        await updateFirebaseCommunity(updated)
        setCommunitySyncError('')
      }).catch((error: unknown) => {
        console.error('Impossible d’enregistrer les paramètres du serveur.', error)
        setCommunitySyncError(error instanceof Error ? error.message : 'Impossible d’enregistrer les paramètres du serveur.')
      })
      communitySaveQueues.current.set(updated.id, save)
      void save.finally(() => {
        if (communitySaveQueues.current.get(updated.id) === save) communitySaveQueues.current.delete(updated.id)
      })
      communitySaveTimers.current.delete(updated.id)
    }, 400)
    communitySaveTimers.current.set(updated.id, timer)
  }

  const updateCommunityBoost = async (communityId: string, boosted: boolean) => {
    try {
      const status = await setFirebaseCommunityBoost(communityId, boosted)
      setBoostedServerIds((current) => status.boostCount > 0
        ? [...new Set([...current, communityId])]
        : current.filter((id) => id !== communityId))
      setCommunityBoostStatuses((current) => ({ ...current, [communityId]: status }))
      setCommunitySyncError('')
    } catch (error) {
      console.error('Impossible de modifier le boost du serveur.', error)
      setCommunitySyncError(error instanceof Error ? error.message : 'Impossible de modifier le boost du serveur.')
    }
  }

  const updateProfile = (updated: Profile) => {
    setProfile((current) => ({ ...updated, handle: current.handle }))
  }

  const saveUsername = async (username: string) => {
    const savedUsername = await updateFirebaseUsername(firebaseUid, username)
    setProfile((current) => ({ ...current, handle: savedUsername }))
    return savedUsername
  }

  const openCommunityDialog = () => {
    setCommunityStep('choose')
    setCommunityTemplate('custom')
    setInviteNotice('')
    setDialog('community')
  }

  const createCommunityInviteLink = async (communityId: string) => {
    setCommunityInviteLoading(true)
    setCommunityInviteNotice('')
    try {
      const invite = await createFirebaseCommunityInvite(communityId)
      const inviteUrl = new URL(window.location.href)
      inviteUrl.search = ''
      inviteUrl.hash = ''
      inviteUrl.searchParams.set('invite', invite.code)
      setCommunityInviteLink(inviteUrl.toString())
    } catch (error) {
      console.error('Impossible de créer le lien d’invitation du serveur.', error)
      setCommunityInviteNotice(error instanceof Error ? error.message : 'Impossible de créer un lien d’invitation.')
      setCommunityInviteNoticeType('error')
    } finally {
      setCommunityInviteLoading(false)
    }
  }

  const openCommunityInviteDialog = () => {
    if (!activeCommunity) return
    setInviteFriendSearch('')
    setCommunityInviteLink('')
    setCommunityInviteSentIds([])
    setCommunityInviteNotice('')
    setDialog('invite')
    void createCommunityInviteLink(activeCommunity.id)
  }

  const sendCommunityInviteToFriend = async (friend: Friend) => {
    if (!activeCommunity || !communityInviteLink) return
    setCommunityInvitePendingId(friend.id)
    setCommunityInviteNotice('')
    try {
      const inviteCode = new URL(communityInviteLink).searchParams.get('invite') ?? ''
      await sendFirebaseCommunityInviteMessage(activeCommunity.id, inviteCode, friend.id)
      setCommunityInviteSentIds((current) => [...current, friend.id])
      setCommunityInviteNotice(`Invitation envoyée par NovaCord à ${friend.name}.`)
      setCommunityInviteNoticeType('success')
    } catch (error) {
      console.error(`Impossible d’envoyer une invitation à ${friend.name}.`, error)
      setCommunityInviteNotice(error instanceof Error ? error.message : `Impossible d’envoyer une invitation à ${friend.name}.`)
      setCommunityInviteNoticeType('error')
    } finally {
      setCommunityInvitePendingId('')
    }
  }

  const copyCommunityInviteLink = async () => {
    if (!communityInviteLink) return
    try {
      await navigator.clipboard.writeText(communityInviteLink)
      setCommunityInviteNotice('Lien copié dans le presse-papiers.')
      setCommunityInviteNoticeType('success')
    } catch (error) {
      console.error('Impossible de copier le lien d’invitation.', error)
      setCommunityInviteNotice('Impossible de copier le lien. Vérifie les autorisations du navigateur.')
      setCommunityInviteNoticeType('error')
    }
  }

  const searchForFriend = async () => {
    setFriendSearchLoading(true)
    setFriendSearchNotice('')
    setFriendSearchResults([])
    try {
      const results = await searchFirebaseUsers(friendName, firebaseUid)
      setFriendSearchResults(results)
      if (!results.length) setFriendSearchNotice('Aucun compte trouvé. Essaie son identifiant public à 18 chiffres.')
    } catch (error) {
      setFriendSearchNotice(error instanceof Error ? error.message : 'La recherche de comptes a échoué.')
    } finally {
      setFriendSearchLoading(false)
    }
  }

  const requestFriendship = async (target: FirebaseUserSearchResult) => {
    setFriendActionPendingId(target.id)
    setFriendSearchNotice('')
    try {
      await sendFirebaseFriendRequest(authUser, target)
      setFriendRequestSentIds((current) => [...current, target.id])
      setFriendSearchNotice(`Demande envoyée à @${target.handle}.`)
    } catch (error) {
      setFriendSearchNotice(error instanceof Error ? error.message : 'Impossible d’envoyer la demande d’ami.')
    } finally {
      setFriendActionPendingId('')
    }
  }

  const acceptFriendship = async (request: FriendRequest) => {
    setFriendActionPendingId(request.id)
    setSocialError('')
    try {
      await acceptFirebaseFriendRequest(firebaseUid, request.id)
    } catch (error) {
      setSocialError(error instanceof Error ? error.message : 'Impossible d’accepter cette demande.')
    } finally {
      setFriendActionPendingId('')
    }
  }

  const declineFriendship = async (request: FriendRequest) => {
    setFriendActionPendingId(request.id)
    setSocialError('')
    try {
      await declineFirebaseFriendRequest(firebaseUid, request.id)
    } catch (error) {
      setSocialError(error instanceof Error ? error.message : 'Impossible de refuser cette demande.')
    } finally {
      setFriendActionPendingId('')
    }
  }

  const removeFriend = async (friendId: string) => {
    setSocialError('')
    try {
      await removeFirebaseFriend(firebaseUid, friendId)
      return true
    } catch (error) {
      setSocialError(error instanceof Error ? error.message : 'Impossible de retirer cet ami.')
      return false
    }
  }

  const removeFriendFromProfile = async (friendId: string) => {
    if (!await removeFriend(friendId)) return
    setActiveDmFriend(null)
    setFriendProfileOpenUid('')
    setDirectMessages([])
    setView('friends')
  }

  const toggleBlockedUser = async (targetUid: string) => {
    if (blockedUserIds.includes(targetUid)) {
      await unblockFirebaseUser(firebaseUid, targetUid)
      return
    }
    await blockFirebaseUser(firebaseUid, targetUid)
  }

  const submitUserReport = (targetUid: string, reason: UserReportReason, details: string) =>
    reportFirebaseUser(firebaseUid, targetUid, reason, details)

  const openDirectMessage = (friend: Friend, showProfile = false) => {
    setActiveDmFriend(friend)
    setDirectMessages([])
    setDmDraft('')
    setDmError('')
    setDirectCall(null)
    setDirectCallError('')
    setFriendProfileOpenUid(showProfile ? friend.id : '')
    setView('dm')
    setMobileSidebarOpen(false)
  }

  const startDirectCall = async () => {
    if (!activeDmFriend || blockedUserIds.includes(activeDmFriend.id)
      || !friends.some((friend) => friend.id === activeDmFriend.id) || isStartingDirectCall) return
    setDirectCallError('')
    setIsStartingDirectCall(true)
    try {
      await createFirebaseDirectCall(firebaseUid, activeDmFriend.id, profile.name)
    } catch (error) {
      console.error('Impossible de lancer l’appel privé.', error)
      setDirectCallError(error instanceof Error ? error.message : 'Impossible de lancer cet appel.')
    } finally {
      setIsStartingDirectCall(false)
    }
  }

  const updateDirectCall = async (
    call: FirebaseDirectCall,
    status: Extract<FirebaseDirectCall['status'], 'accepted' | 'declined' | 'cancelled' | 'ended'>,
  ) => {
    setDirectCallError('')
    try {
      await updateFirebaseDirectCallStatus(call.callerUid, call.calleeUid, status)
    } catch (error) {
      console.error('Impossible de mettre à jour l’appel privé.', error)
      setDirectCallError(error instanceof Error ? error.message : 'Impossible de mettre à jour cet appel.')
    }
  }

  const acknowledgeIpNotice = async () => {
    setIsRecordingLoginIp(true)
    setSocialError('')
    try {
      await recordFirebaseLoginIp()
      setHasAcknowledgedIpNotice(true)
    } catch (error) {
      console.error('Impossible d’enregistrer la dernière IP de connexion.', error)
      setSocialError(error instanceof Error ? error.message : 'Impossible d’enregistrer les informations de connexion.')
    } finally {
      setIsRecordingLoginIp(false)
    }
  }

  const openFriendProfile = (friend: Friend) => openDirectMessage(friend, true)

  const sendDirectMessage = async (file: File | null): Promise<boolean> => {
    if (!activeDmFriend) return false
    const text = dmDraft.trim()
    if (!text && !file) return false
    if (blockedUserIds.includes(activeDmFriend.id)) {
      setDmError('Tu as bloqué ce compte. Débloque-le depuis son profil pour envoyer un message.')
      return false
    }
    if (!friends.some((friend) => friend.id === activeDmFriend.id)) {
      setDmError('Cette personne n’est plus dans tes amis. Envoie-lui une nouvelle demande pour reprendre la conversation.')
      return false
    }
    setDmError('')
    try {
      const attachments = file
        ? [await uploadFirebaseMessageAttachment(file, { type: 'dm', peerUid: activeDmFriend.id })]
        : []
      await sendFirebaseDirectMessage(firebaseUid, activeDmFriend.id, profile.name, text, attachments)
      setDmDraft('')
      return true
    } catch (error) {
      setDmError(error instanceof Error ? error.message : 'Impossible d’envoyer ce message.')
      return false
    }
  }

  const addCommunityMemberRole = async (targetUid: string, roleId: string): Promise<void> => {
    if (!activeCommunity) throw new Error('Aucun serveur actif.')
    const member = serverMembers.find((item) => item.uid === targetUid)
    if (!member) throw new Error('Ce membre ne fait plus partie du serveur.')
    if (!activeCommunity.roles.some((role) => role.id === roleId)) {
      throw new Error('Ce rôle n’existe plus dans le serveur.')
    }
    if (member.roleIds.includes(roleId)) return

    const roleIds = [...member.roleIds, roleId]
    await updateFirebaseCommunityMemberRoles(activeCommunity.id, targetUid, roleIds)
    setServerMembersResult((current) => current?.communityId === activeCommunity.id
      ? {
        ...current,
        members: current.members.map((item) => item.uid === targetUid ? { ...item, roleIds } : item),
      }
      : current)
  }

  const sendMessage = async () => {
    const text = draft.trim()
    if (!canSendCommunityMessages) {
      setServerMessageError('Tu n’as pas la permission d’envoyer des messages dans ce serveur.')
      return
    }
    if ((!text && !selectedFile) || !activeCommunity || !activeChannel || activeChannel.type !== 'text' || isSendingServerMessage) return
    setIsSendingServerMessage(true)
    setServerMessageError('')
    try {
      const attachments = selectedFile
        ? [await uploadFirebaseMessageAttachment(selectedFile, {
          type: 'server',
          communityId: activeCommunity.id,
          channelId: activeChannel.id,
        })]
        : []
      const message = await sendFirebaseCommunityMessage(activeCommunity.id, activeChannel.id, text, attachments)
      setMessages((current) => ({
        ...current,
        [activeChannel.id]: [...(current[activeChannel.id] ?? []).filter((item) => item.id !== message.id), message]
          .sort((first, second) => first.createdAt.localeCompare(second.createdAt)),
      }))
      setDraft('')
      setSelectedFile(null)
      setFileError('')
    } catch (error) {
      console.error('Impossible d’envoyer le message du serveur.', error)
      setServerMessageError(error instanceof Error ? error.message : 'Impossible d’envoyer le message.')
    } finally {
      setIsSendingServerMessage(false)
    }
  }

  const scheduleMessage = (now: number) => {
    const text = draft.trim()
    const sendAt = new Date(scheduleAt).getTime()
    if (!hasNitroFeature(nitroPlan, 'scheduledMessages') || !activeCommunity || !activeChannel || activeChannel.type !== 'text') return
    if (!text) {
      setScheduleNotice('Écris un message avant de le programmer.')
      return
    }
    if (selectedFile) {
      setScheduleNotice('La programmation concerne uniquement les messages texte.')
      return
    }
    if (!Number.isFinite(sendAt) || sendAt <= now) {
      setScheduleNotice('Choisis une date et une heure futures.')
      return
    }
    setScheduledMessages((current) => [...current, {
      id: crypto.randomUUID(),
      communityId: activeCommunity.id,
      channelId: activeChannel.id,
      text,
      sendAt,
    }])
    setDraft('')
    setScheduleAt('')
    setScheduleNotice('Message programmé.')
    setIsScheduleOpen(false)
  }

  const selectCommunity = (community: Community) => {
    setShowCommunityMenu(false)
    setSelectedServerMemberUid('')
    setActiveCommunityId(community.id)
    const firstChannel = community.channels.find((channel) => channel.type === 'text') ?? community.channels[0]
    setActiveChannelId(firstChannel?.id ?? '')
    setView(firstChannel?.type === 'voice' ? 'voice' : 'home')
    setMobileSidebarOpen(false)
  }

  const deleteActiveCommunity = async () => {
    if (!activeCommunity || !window.confirm(`Supprimer le serveur « ${activeCommunity.name} » ?`)) return
    const pendingTimer = communitySaveTimers.current.get(activeCommunity.id)
    if (pendingTimer !== undefined) window.clearTimeout(pendingTimer)
    communitySaveTimers.current.delete(activeCommunity.id)
    await communitySaveQueues.current.get(activeCommunity.id)?.catch(() => undefined)
    try {
      await deleteFirebaseCommunity(activeCommunity.id)
    } catch (error) {
      console.error('Impossible de supprimer le serveur partagé.', error)
      setCommunitySyncError(error instanceof Error ? error.message : 'Impossible de supprimer le serveur.')
      return
    }
    setCommunities((current) => current.filter((community) => community.id !== activeCommunity.id))
    setActiveCommunityId('')
    setActiveChannelId('')
    setView('home')
    setShowCommunityMenu(false)
    setCommunitySyncError('')
  }

  const deleteAnyCommunity = async (communityId: string) => {
    const pendingTimer = communitySaveTimers.current.get(communityId)
    if (pendingTimer !== undefined) window.clearTimeout(pendingTimer)
    communitySaveTimers.current.delete(communityId)
    await communitySaveQueues.current.get(communityId)?.catch(() => undefined)
    try {
      await deleteFirebaseCommunity(communityId)
    } catch (error) {
      console.error('Impossible de supprimer le serveur partagé.', error)
      throw error
    }
    setCommunities((current) => current.filter((community) => community.id !== communityId))
    if (activeCommunityId === communityId) {
      setActiveCommunityId('')
      setActiveChannelId('')
      setView('friends')
      setShowCommunityMenu(false)
    }
  }

  const joinCommunityFromCode = async (input: string) => {
    const code = getCommunityInviteCode(input)
    const community = await joinFirebaseCommunity(code, {
      displayName: profile.name,
      username: profile.handle,
    })
    setCommunities((current) => current.some((item) => item.id === community.id)
      ? current.map((item) => item.id === community.id ? community : item)
      : [...current, community])
    setInviteCode('')
    setInviteNotice(`Tu as rejoint « ${community.name} ».`)
    setCommunitySyncError('')
    const currentUrl = new URL(window.location.href)
    currentUrl.searchParams.delete('invite')
    window.history.replaceState(null, '', `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`)
    selectCommunity(community)
    setDialog(null)
  }

  const joinCommunity = async () => {
    try {
      await joinCommunityFromCode(inviteCode)
    } catch (error) {
      console.error('Impossible de rejoindre le serveur.', error)
      setInviteNotice(error instanceof Error ? error.message : 'Impossible de rejoindre ce serveur.')
    }
  }

  return (
    <main className={`app text-zoom-${textZoom}${hasNitroFeature(nitroPlan, 'animatedNickname') ? ' nitro-animated-nickname' : ''}${hasNitroFeature(nitroPlan, 'customCursor') ? ' perqui-custom-cursor' : ''}`}>
      <nav className="community-rail" aria-label="Communautés">
        <button className={`brand-mark ${view === 'friends' || view === 'dm' ? 'active' : ''}`} aria-label="Accueil" title="Amis" onClick={() => { setView('friends'); setMobileSidebarOpen(false) }}>
          <span className="brand-glyph">N</span>
        </button>
        <button className="mobile-menu-button" aria-label="Afficher les salons" onClick={() => setMobileSidebarOpen((open) => !open)}><Menu size={18} /></button>
        <div className="rail-divider" />
        {communities.map((community) => (
          <button
            key={community.name}
            className={`community-orb ${activeCommunityId === community.id ? 'active' : ''}`}
            style={{ '--orb': community.color } as React.CSSProperties}
            title={community.name}
            onClick={() => selectCommunity(community)}
          >
            {community.icon
              ? <img src={community.icon} alt="" />
              : community.name.slice(0, 2).toUpperCase()}
          </button>
        ))}
        <button className="community-orb add" aria-label="Créer un serveur" title="Créer un serveur" onClick={openCommunityDialog}><Plus size={19} /></button>
      </nav>

      <aside className={`channel-sidebar ${mobileSidebarOpen ? 'mobile-open' : ''}`}>
        {activeCommunity?.serverBanner && view !== 'friends' && view !== 'dm' && (
          <div
            className="community-server-banner"
            style={{ backgroundImage: `url("${activeCommunity.serverBanner}")` }}
            role="img"
            aria-label={`Bannière de ${activeCommunity.name}`}
          />
        )}
        <div className="community-title-container" ref={communityTitleRef}>
          <button
            className="community-title"
            aria-haspopup={view !== 'friends' && view !== 'dm' && activeCommunity ? 'menu' : undefined}
            aria-expanded={view !== 'friends' && view !== 'dm' && activeCommunity ? showCommunityMenu : undefined}
            onClick={() => {
              if (view === 'friends' || view === 'dm' || !activeCommunity) {
                setView('friends')
                setShowCommunityMenu(false)
              } else {
                setShowCommunityMenu((open) => !open)
              }
              setMobileSidebarOpen(false)
            }}
          >
            {view !== 'friends' && view !== 'dm' && activeCommunity && (
              activeCommunity.icon
                ? <img className="community-title-icon" src={activeCommunity.icon} alt="" />
                : <span className="community-status-dot" />
            )}
            <span>{view === 'dm' ? activeDmFriend?.name ?? 'Messages' : view === 'friends' ? 'Accueil' : activeCommunity?.name ?? 'Aucun serveur'}</span>
            <ChevronDown size={16} />
          </button>
          {showCommunityMenu && activeCommunity && view !== 'friends' && view !== 'dm' && (
            <div className="community-menu" role="menu" aria-label={`Actions pour ${activeCommunity.name}`}>
              {currentServerPermissions.has('invites.manage') && <button role="menuitem" onClick={() => { setShowCommunityMenu(false); openCommunityInviteDialog() }}>
                <Send size={15} /> Inviter des amis
              </button>}
              {canAccessCommunitySettings && <button role="menuitem" onClick={() => { setView('serverSettings'); setShowCommunityMenu(false) }}>
                <Settings size={15} /> Paramètres du serveur
              </button>}
              {canCreateCommunityChannels && <button role="menuitem" onClick={() => { setNewChannelType('text'); setDialog('channel'); setShowCommunityMenu(false) }}>
                <Hash size={15} /> Créer un salon textuel
              </button>}
              {canCreateCommunityChannels && <button role="menuitem" onClick={() => { setNewChannelType('voice'); setDialog('channel'); setShowCommunityMenu(false) }}>
                <Volume2 size={15} /> Créer un salon vocal
              </button>}
              {isActiveCommunityOwner && <button className="danger" role="menuitem" onClick={deleteActiveCommunity}>
                <Trash2 size={15} /> Supprimer le serveur
              </button>}
            </div>
          )}
        </div>

        <div className="sidebar-scroll">
          {view === 'friends' || view === 'dm' ? (
            <div className="home-sidebar">
              <button className={view === 'friends' ? 'home-sidebar-active' : ''} onClick={() => setView('friends')}><Users size={16} /> Amis</button>
              <div className="friend-sidebar-heading">AMIS <button aria-label="Ajouter un ami" onClick={() => { setFriendName(''); setDialog('friend') }}><Plus size={14} /></button></div>
              {displayFriends.length === 0 ? <p className="friend-sidebar-empty">Votre liste d’amis est vide.</p> : displayFriends.map((friend) => (
                <div className={`friend-sidebar-row ${activeDmFriend?.id === friend.id && view === 'dm' ? 'active' : ''}`} key={friend.id}>
                  <ProfileAvatar
                    image={friendProfiles[friend.id]?.avatar ?? ''}
                    overlay={friendProfiles[friend.id]?.avatarOverlay ?? ''}
                    frame={friendProfiles[friend.id]?.avatarFrame ?? 'none'}
                    effect={friendProfiles[friend.id]?.avatarEffect ?? 'none'}
                    effectColor={friendProfiles[friend.id]?.effectColor ?? '#8e7bff'}
                    avatarScale={friendProfiles[friend.id]?.avatarScale ?? 1}
                    avatarPositionX={friendProfiles[friend.id]?.avatarPositionX ?? 50}
                    avatarPositionY={friendProfiles[friend.id]?.avatarPositionY ?? 50}
                    fallback={friend.name.slice(0, 2).toUpperCase()}
                    className="friend-sidebar-avatar"
                    backgroundColor={friend.color}
                    onClick={() => openFriendProfile(friend)}
                    label={`Voir le profil de ${friend.name}`}
                  />
                  <button className="friend-sidebar-user" type="button" onClick={() => openDirectMessage(friend)}>
                    <b style={nicknameTextStyle(friendProfiles[friend.id]?.nameStyle ?? 'normal', friendProfiles[friend.id]?.nameColor, 10, 700, friendProfiles[friend.id]?.nameEffect, friendProfiles[friend.id]?.nameGradientEnd)}>{friend.name}</b>
                    <small>@{friend.handle}</small>
                  </button>
                  <button className="friend-sidebar-message" type="button" aria-label={`Envoyer un message à ${friend.name}`} onClick={() => openDirectMessage(friend)}>
                    <MessageCircle size={13} />
                  </button>
                </div>
              ))}
            </div>
          ) : activeCommunity ? (
            <>
              {canViewCommunityChannels ? <>
                <div className="channel-group">
                  <div className="group-label"><ChevronDown size={13} /> SALONS TEXTUELS {canCreateCommunityChannels && <button aria-label="Créer un salon textuel" onClick={() => { setNewChannelType('text'); setDialog('channel') }}><Plus size={14} /></button>}</div>
                  {textChannels.map((channel) => (
                    <button
                      key={channel.id}
                      className={`channel ${activeChannelId === channel.id && view === 'home' ? 'active' : ''}`}
                      onClick={() => { setActiveChannelId(channel.id); setView('home'); setMobileSidebarOpen(false) }}
                    >
                      <Hash size={16} /><span>{channel.name}</span>
                    </button>
                  ))}
                </div>

                <div className="channel-group voices">
                  <div className="group-label"><ChevronDown size={13} /> SALONS VOCAUX {canCreateCommunityChannels && <button aria-label="Créer un salon vocal" onClick={() => { setNewChannelType('voice'); setDialog('channel') }}><Plus size={14} /></button>}</div>
                  {voiceChannels.map((channel) => (
                    <div className="voice-room" key={channel.id}>
                      <button disabled={!canJoinCommunityVoice} className={activeChannelId === channel.id && view === 'voice' ? 'active' : ''} onClick={() => { setActiveChannelId(channel.id); setView('voice'); setMobileSidebarOpen(false) }}>
                        <Volume2 size={16} /> {channel.name}
                      </button>
                      {joinedVoiceChannelId === channel.id && (
                        <div className="voice-user"><span>{profile.name.slice(0, 2).toUpperCase()}</span><Mic size={12} /></div>
                      )}
                    </div>
                  ))}
                  {!canJoinCommunityVoice && <p className="server-member-error">Ton rôle ne permet pas de rejoindre les salons vocaux.</p>}
                </div>
              </> : <p className="server-member-error">Ton rôle ne permet pas de consulter les salons.</p>}

              {canViewCommunityMembers && <div className={`channel-group server-member-sidebar ${view === 'voice' ? 'voice-member-sidebar' : ''}`}>
                <div className="group-label"><Users size={13} /> MEMBRES <span>{serverMembers.length}</span></div>
                {serverMembersError && <p className="server-member-error" role="alert">{serverMembersError}</p>}
                <CommunityMemberGroups
                  members={serverMembers}
                  roles={activeCommunity.roles}
                  profiles={serverMemberProfiles}
                  ownerUid={activeCommunity.ownerUid}
                  communityColor={activeCommunity.color}
                  currentUid={firebaseUid}
                  currentAppearance={profileAppearance}
                  currentName={profile.name}
                  onSelect={setSelectedServerMemberUid}
                />
              </div>}
            </>
          ) : (
            <div className="empty-sidebar">
              <p>Vos serveurs apparaîtront ici.</p>
              <button onClick={openCommunityDialog}><Plus size={14} /> Créer mon serveur</button>
            </div>
          )}
        </div>

        <div className="user-bar">
          <button className="user-profile-trigger" aria-label="Ouvrir mon profil" aria-expanded={showProfile} onClick={() => setShowProfile((open) => !open)}>
            <ProfileAvatar
              image={profileAppearance.avatar}
              overlay={profileAppearance.avatarOverlay}
              frame={profileAppearance.avatarFrame}
              effect={profileAppearance.avatarEffect}
              effectColor={profileAppearance.effectColor}
              fallback={profile.name.slice(0, 2).toUpperCase()}
              className="avatar self"
              backgroundColor="#7765c8"
              presence={presenceStatus}
              avatarScale={profileAppearance.avatarScale}
              avatarPositionX={profileAppearance.avatarPositionX}
              avatarPositionY={profileAppearance.avatarPositionY}
            />
            <div className="user-meta"><strong style={nicknameTextStyle(profileAppearance.nameStyle, profileAppearance.nameColor, 12, 700, profileAppearance.nameEffect, profileAppearance.nameGradientEnd)}>{profile.name}</strong><small>{activePresence.label}</small></div>
          </button>
          <button title="Micro" className={isMuted ? 'toggled' : ''} onClick={() => setIsMuted(!isMuted)}><Mic size={15} /></button>
          <button title="Casque" className={isDeafened ? 'toggled' : ''} onClick={() => setIsDeafened(!isDeafened)}><Headphones size={15} /></button>
          <button title="Paramètres" onClick={() => { setShowProfile(false); setView('settings') }}><Settings size={15} /></button>
          <button title="Se déconnecter" aria-label="Se déconnecter" onClick={onLogout}><LogOut size={15} /></button>
        </div>
        {showProfile && (
          <>
          <aside className="profile-popover" style={{ ...profileCardStyle(profileAppearance), color: profileAppearance.textColor }}>
            <button className="profile-popover-close" aria-label="Fermer le profil" onClick={() => setShowProfile(false)}><X size={15} /></button>
            <div className="profile-popover-banner" style={profileBannerStyle(profileAppearance.bannerImage, profileAppearance.bannerColor, profileAppearance.bannerScale, profileAppearance.bannerPositionX, profileAppearance.bannerPositionY)} />
            <div className="profile-popover-content">
              <ProfileAvatar
                image={profileAppearance.avatar}
                overlay={profileAppearance.avatarOverlay}
                frame={profileAppearance.avatarFrame}
                effect={profileAppearance.avatarEffect}
                effectColor={profileAppearance.effectColor}
                fallback={profile.name.slice(0, 2).toUpperCase()}
                className="profile-popover-avatar avatar"
                backgroundColor="#5d5064"
                presence={presenceStatus}
                avatarScale={profileAppearance.avatarScale}
                avatarPositionX={profileAppearance.avatarPositionX}
                avatarPositionY={profileAppearance.avatarPositionY}
              />
              <div className="profile-status-bubble">{presenceDescription}</div>
              <h2 style={nicknameTextStyle(profileAppearance.nameStyle, profileAppearance.nameColor, 16, 700, profileAppearance.nameEffect, profileAppearance.nameGradientEnd)}>{profile.name}</h2>
              <span className="profile-handle">@{profile.handle}</span>
              <div className="profile-public-id">
                <span>ID utilisateur</span>
                <code>{publicProfileId || 'Indisponible'}</code>
              </div>
              <p className="profile-about">{profile.about || 'Ajoutez une courte présentation dans votre profil.'}</p>
              <div className="profile-stats">
                <span><b>{friends.length}</b> amis</span><span><b>{communities.length}</b> serveurs</span>
              </div>
              <button className="profile-action edit-profile" onClick={() => { setShowProfile(false); setView('settings') }}>✎ <span>Modifier le profil</span><b>NOUVEAU</b></button>
              <button
                className="profile-action presence-trigger"
                aria-haspopup="menu"
                aria-expanded={showPresenceMenu}
                onClick={togglePresenceMenu}
              >
                <span className={`presence-choice-icon ${presenceStatus}`} aria-hidden="true" />
                {activePresence.label}
                <ChevronDown size={14} />
              </button>
              <button className="profile-action" onClick={() => setShowBadges((open) => !open)}><span>♙</span>Badges<ChevronDown className={showBadges ? 'rotated' : ''} size={14} /></button>
              <button
                className="profile-action copy-id-action"
                onClick={() => void copyPublicProfileId()}
                disabled={!publicProfileId}
              >
                <Copy size={14} />
                <span>Copier l'identifiant de l'utilisateur</span>
              </button>
              {profileIdCopyStatus && <span className="profile-id-copy-status" role="status">{profileIdCopyStatus}</span>}
              {showBadges && (
                <div className="profile-badges-empty">
                  {earnedBadges.size
                    ? [...earnedBadges].map((badgeId) => {
                      const badge = badgeCatalog.find((item) => item.id === badgeId)
                      return badge ? <ProfileBadgeIcon key={badge.id} badge={badge} nitroPlan={nitroPlan} /> : null
                    })
                    : 'Aucun badge pour le moment.'}
                </div>
              )}
            </div>
          </aside>
          {showPresenceMenu && presenceMenuPosition && (
            <div className="presence-options" role="menu" aria-label="Choisir un statut" style={presenceMenuPosition}>
              {presenceOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={presenceStatus === option.id}
                  onClick={() => choosePresenceStatus(option.id)}
                >
                  <span className={`presence-choice-icon ${option.id}`} aria-hidden="true" />
                  <span className="presence-option-text">
                    <strong>{option.label}</strong>
                    <small>{option.description}</small>
                  </span>
                  {presenceStatus === option.id && <span className="presence-option-selected" aria-hidden="true">✓</span>}
                </button>
              ))}
            </div>
          )}
          </>
        )}
      </aside>
      {mobileSidebarOpen && <button className="mobile-sidebar-scrim" aria-label="Fermer les salons" onClick={() => setMobileSidebarOpen(false)} />}

      <section className="workspace">
        {!hasAcknowledgedIpNotice && (
          <div className="ip-disclosure-banner" role="status">
            <span>NovaCord conserve ta dernière adresse IP de connexion pendant 30 jours. Elle est visible uniquement par le staff autorisé.</span>
            <button type="button" disabled={isRecordingLoginIp} onClick={() => void acknowledgeIpNotice()}>
              {isRecordingLoginIp ? 'Enregistrement…' : 'Continuer'}
            </button>
          </div>
        )}
        {socialError && <p className="social-error" role="alert">{socialError}</p>}
        {incomingCall && (
          <div className="direct-call-toast" role="status">
            <span>Appel entrant de {incomingCall.callerName}.</span>
            <button type="button" onClick={() => {
              const caller = friends.find((friend) => friend.id === incomingCall.callerUid)
              if (caller) openDirectMessage(caller)
            }}>Ouvrir le DM</button>
          </div>
        )}
        {view === 'friends' ? (
          <FriendsView
            friends={visibleFriends}
            incomingRequests={friendRequests}
            totalFriends={friends.length}
            filter={friendFilter}
            onFilterChange={setFriendFilter}
            onAdd={() => { setFriendName(''); setFriendSearchResults([]); setFriendSearchNotice(''); setDialog('friend') }}
            onRemove={(friendId) => void removeFriend(friendId)}
            onMessage={openDirectMessage}
            onOpenProfile={openFriendProfile}
            friendProfiles={friendProfiles}
            onAccept={(request) => void acceptFriendship(request)}
            onDecline={(request) => void declineFriendship(request)}
            pendingActionId={friendActionPendingId}
            showStaffButton={hasStaffAccess}
            onOpenStaff={() => setIsStaffPanelOpen(true)}
          />
        ) : view === 'dm' && activeDmFriend ? (
          <DirectMessageView
            friend={activeDmFriend}
            communities={communities}
            canUseServerEmojis={nitroIsFree || hasNitroFeature(nitroPlan, 'serverEmojis')}
            profile={friendProfiles[activeDmFriend.id] ?? null}
            badges={[...dmFriendBadges]}
            isBlocked={blockedUserIds.includes(activeDmFriend.id)}
            hasFriendship={friends.some((friend) => friend.id === activeDmFriend.id)}
            currentUserId={firebaseUid}
            currentAppearance={profileAppearance}
            messages={directMessages}
            draft={dmDraft}
            error={dmError}
            isProfileOpen={friendProfileOpenUid === activeDmFriend.id}
            directCall={directCall}
            directCallError={directCallError}
            isStartingDirectCall={isStartingDirectCall}
            onOpenProfile={() => setFriendProfileOpenUid(activeDmFriend.id)}
            onCloseProfile={() => setFriendProfileOpenUid('')}
            onDraftChange={setDmDraft}
            onSend={sendDirectMessage}
            onJoinCommunity={async (code) => { await joinCommunityFromCode(code) }}
            onRemoveFriend={() => removeFriendFromProfile(activeDmFriend.id)}
            onToggleBlock={() => toggleBlockedUser(activeDmFriend.id)}
            onReport={(reason, details) => submitUserReport(activeDmFriend.id, reason, details)}
            onStartCall={() => void startDirectCall()}
            onCallStatus={(status) => {
              if (directCall) void updateDirectCall(directCall, status)
            }}
          />
        ) : view === 'settings' ? (
          <SettingsView
            profile={profile}
            onProfileChange={updateProfile}
            onUpdateUsername={saveUsername}
            authUser={authUser}
            appearance={profileAppearance}
            onAppearanceChange={setProfileAppearance}
            profileSyncReady={profileSyncReady}
            profileAutoSave={profileAutoSave}
            profileSaveState={profileSaveState}
            profileSaveError={profileSaveError}
            profileHasUnsavedChanges={profileHasUnsavedChanges}
            onProfileAutoSaveChange={setProfileAutoSave}
            onSaveProfile={savePublicProfile}
            onRestoreProfileDraft={restoreSavedProfileDraft}
            textZoom={textZoom}
            onTextZoomChange={updateTextZoom}
            communities={communities}
            friends={displayFriends}
            friendsCount={friends.length}
            nitroPlan={nitroPlan}
            hideFromSearch={hideFromSearch}
            onUpdateProfileSearchVisibility={updateProfileSearchVisibility}
            nitroIsFree={nitroIsFree}
            nitroHasStripeCustomer={nitroHasStripeCustomer}
            nitroSubscriptionLoading={nitroSubscriptionLoading}
            nitroBillingError={nitroBillingError}
            nitroBillingNotice={nitroBillingNotice}
            nitroBillingAction={nitroBillingAction}
            onStartNitroCheckout={beginNitroCheckout}
            onManageNitroSubscription={manageNitroSubscription}
            onRefreshNitroSubscription={() => void refreshNitroSubscription()}
            profileId={profileId}
            publicId={publicProfileId}
            isOwner={isOwner}
            canManageBadges={canManageBadges}
            canManageStaffBadges={canManageStaffBadges}
            canDeleteAnyServer={canDeleteAnyServer}
            onDeleteAnyCommunity={deleteAnyCommunity}
            earnedBadges={earnedBadges}
            onAssignBadge={grantFirebaseBadge}
            boostedServerIds={boostedServerIds}
            communityBoostStatuses={communityBoostStatuses}
            communitySyncError={communitySyncError}
            onBoostedServerChange={(communityId, boosted) => void updateCommunityBoost(communityId, boosted)}
            blockedUserIds={blockedUserIds}
            onBlockUser={(targetUid) => blockFirebaseUser(firebaseUid, targetUid)}
            onUnblockUser={(targetUid) => unblockFirebaseUser(firebaseUid, targetUid)}
            presenceStatus={presenceStatus}
            onClose={() => setView(activeCommunityId ? 'home' : 'friends')}
          />
        ) : view === 'serverSettings' && activeCommunity && canAccessCommunitySettings ? (
          <ServerSettingsView
            key={activeCommunity.id}
            community={activeCommunity}
            currentUid={firebaseUid}
            currentRoleIds={[...currentServerRoleIds]}
            currentPermissions={[...currentServerPermissions]}
            memberProfiles={serverMemberProfiles}
            currentAvatar={profileAppearance.avatar}
            syncError={communitySyncError}
            nitroPlan={nitroPlan}
            onBoostStatusChange={(status) => {
              setCommunityBoostStatuses((current) => ({ ...current, [activeCommunity.id]: status }))
              setBoostedServerIds((current) => status.boostCount > 0
                ? [...new Set([...current, activeCommunity.id])]
                : current.filter((id) => id !== activeCommunity.id))
            }}
            showStaffButton={hasStaffAccess}
            onMembersChange={(change) => setServerMembersResult((current) => current?.communityId === activeCommunity.id
              ? { ...current, members: change(current.members) }
              : current)}
            onOpenStaff={() => setIsStaffPanelOpen(true)}
            onUpdate={updateCommunity}
            onDelete={deleteActiveCommunity}
            onCreateChannel={(type) => { setNewChannelType(type); setDialog('channel') }}
          />
        ) : view === 'serverSettings' && activeCommunity ? (
          <div className="settings-access-denied" role="alert">Tu n’as aucune permission donnant accès aux paramètres de ce serveur.</div>
        ) : view === 'voice' && activeCommunity && activeChannel?.type === 'voice' ? (
          canJoinCommunityVoice
            ? <Suspense fallback={<div className="voice-loading">Chargement des fonctions vocales…</div>}>
              <VoiceRoomView
                key={activeChannel.id}
                channel={activeChannel}
                communityId={activeCommunity.id}
                profileName={profile.name}
                participantAvatars={voiceAvatars}
                availableSounds={activeCommunity.soundboard}
                muted={isMuted}
                onJoin={() => setJoinedVoiceChannelId(activeChannel.id)}
                onLeave={() => setJoinedVoiceChannelId('')}
                onToggleMute={() => setIsMuted((current) => !current)}
              />
            </Suspense>
            : <div className="settings-access-denied" role="alert">Tu n’as pas la permission de rejoindre les salons vocaux de ce serveur.</div>
        ) : view === 'home' && activeCommunity && activeChannel?.type === 'text' ? (
          canViewCommunityChannels ? (
          <>
            <header className="topbar">
              <div className="channel-heading">
                <Hash size={19} />
                <strong>{activeChannel.name}</strong>
                <span className="heading-divider" />
                <small>{activeCommunity.name}</small>
              </div>
              <div className="top-actions">
                {hasStaffAccess && <button className="staff-open-button" title="Panel Staff" aria-label="Ouvrir le panel Staff" onClick={() => setIsStaffPanelOpen(true)}><Shield size={17} /><span>Staff</span></button>}
                <button title="Fil vidéo"><Video size={17} /></button>
                <button title="Épingles"><Pin size={17} /></button>
                <label className="search-box">
                  <Search size={15} />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher" />
                  {search && <X size={13} onClick={() => setSearch('')} />}
                </label>
                <button title="Notification"><Bell size={17} /></button>
                <button title="Aide"><Inbox size={17} /></button>
                <button className={`ai-button ${aiOpen ? 'active' : ''}`} onClick={() => setAiOpen(!aiOpen)}>
                  <Sparkles size={16} /> IA
                </button>
              </div>
            </header>

            <div className="chat-layout">
              <div className="chat-column">
                <div className="chat-scroll">
                  <div className="channel-hero">
                    <div className="hero-icon"><Hash size={30} /></div>
                    <h1>Bienvenue dans #{activeChannel.name}</h1>
                    <p>Les messages sont partagés avec les membres du serveur.</p>
                  </div>

                  {serverMessageError && <p className="server-message-error" role="alert">{serverMessageError}</p>}
                  {filteredMessages.map((message) => {
                    const memberProfile = getServerMemberProfile(message.senderUid)
                    const isSelf = message.senderUid === firebaseUid
                    const author = memberProfile?.name ?? message.author
                    const inviteLink = getCommunityInviteLink(message.text)
                    return (
                      <article className="message" key={message.id}>
                        <ProfileAvatar
                          image={memberProfile?.avatar ?? (isSelf ? profileAppearance.avatar : '')}
                          overlay={memberProfile?.avatarOverlay ?? (isSelf ? profileAppearance.avatarOverlay : '')}
                          frame={memberProfile?.avatarFrame ?? (isSelf ? profileAppearance.avatarFrame : 'none')}
                          effect={memberProfile?.avatarEffect ?? (isSelf ? profileAppearance.avatarEffect : 'none')}
                          effectColor={memberProfile?.effectColor ?? (isSelf ? profileAppearance.effectColor : '#8e7bff')}
                          avatarScale={memberProfile?.avatarScale ?? (isSelf ? profileAppearance.avatarScale : 1)}
                          avatarPositionX={memberProfile?.avatarPositionX ?? (isSelf ? profileAppearance.avatarPositionX : 50)}
                          avatarPositionY={memberProfile?.avatarPositionY ?? (isSelf ? profileAppearance.avatarPositionY : 50)}
                          fallback={author.slice(0, 2).toUpperCase()}
                          className="avatar message-avatar"
                          backgroundColor={activeCommunity.color}
                          onClick={canViewCommunityMembers ? () => setSelectedServerMemberUid(message.senderUid) : undefined}
                          label={canViewCommunityMembers ? `Voir le profil de ${author}` : author}
                        />
                        <div className="message-body">
                          <div className="message-meta">
                            <strong style={nicknameTextStyle(
                              memberProfile?.nameStyle ?? 'normal',
                              memberProfile?.nameColor,
                              11,
                              700,
                              memberProfile?.nameEffect,
                              memberProfile?.nameGradientEnd,
                            )}>{author}</strong>
                            {message.senderUid === activeCommunity.ownerUid && <ServerOwnerBadge />}
                            <time>{messageTime(message.createdAt)}</time>
                          </div>
                          {message.text && <p>{renderCommunityInviteText(message.text, inviteLink)}</p>}
                          {inviteLink && (
                            <CommunityInviteCard
                              key={`invite-${message.id}-${inviteLink.code}`}
                              code={inviteLink.code}
                              onJoin={async (code) => { await joinCommunityFromCode(code) }}
                            />
                          )}
                          {message.attachments.map((attachment) => (
                            <MessageAttachmentView key={attachment.id} attachment={attachment} />
                          ))}
                        </div>
                      </article>
                    )
                  })}
                </div>

                {canSendCommunityMessages ? <div className="composer-wrap">
                  <div className="composer">
                    <button className="add-button" aria-label="Joindre un fichier" onClick={() => fileInputRef.current?.click()}><Plus size={18} /></button>
                    <input
                      ref={fileInputRef}
                      className="composer-file-input"
                      type="file"
                      aria-label="Choisir un fichier à joindre"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (!file) return
                        const limit = 10 * 1024 * 1024
                        if (file.size > limit) {
                          setFileError(`La limite est de ${formatFileSize(limit)} par fichier.`)
                          setSelectedFile(null)
                        } else {
                          setSelectedFile(file)
                          setFileError('')
                        }
                        event.target.value = ''
                      }}
                    />
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && void sendMessage()}
                      placeholder={`Écrire à #${activeChannel.name}`}
                    />
                    <button className="schedule-toggle" title={hasNitroFeature(nitroPlan, 'scheduledMessages') ? 'Programmer un message' : 'Messages programmés : offre Nitro requise'} disabled={!hasNitroFeature(nitroPlan, 'scheduledMessages')} onClick={() => setIsScheduleOpen((open) => !open)}><CalendarDays size={15} /></button>
                    <button className="send" title="Envoyer" disabled={isSendingServerMessage} onClick={() => void sendMessage()}><Send size={16} /></button>
                  </div>
                  {selectedFile && <div className="composer-file-chip">{selectedFile.name} <button type="button" aria-label="Retirer le fichier" onClick={() => setSelectedFile(null)}><X size={12} /></button></div>}
                  {fileError && <p className="composer-feedback" role="alert">{fileError}</p>}
                  {isScheduleOpen && (
                    <div className="scheduled-compose-controls">
                      <input aria-label="Date et heure d’envoi" type="datetime-local" value={scheduleAt} onChange={(event) => setScheduleAt(event.target.value)} />
                      <button onClick={() => scheduleMessage(Date.now())}>Programmer</button>
                    </div>
                  )}
                  {scheduleNotice && <p className="composer-feedback" role="status">{scheduleNotice}</p>}
                  {scheduledMessages.filter((message) => message.channelId === activeChannel.id).map((message) => (
                    <div className="scheduled-message-row" key={message.id}>
                      <span>Programmé pour {new Date(message.sendAt).toLocaleString('fr-FR')}</span>
                      <button aria-label="Annuler le message programmé" onClick={() => setScheduledMessages((current) => current.filter((scheduled) => scheduled.id !== message.id))}><X size={13} /></button>
                    </div>
                  ))}
                </div> : <p className="server-message-error" role="status">Tu n’as pas la permission d’envoyer des messages dans ce salon.</p>}
              </div>

              {aiOpen && (
                <aside className="ai-panel">
                  <div className="ai-panel-head"><span><Sparkles size={16} /> Companion</span><button onClick={() => setAiOpen(false)}><X size={15} /></button></div>
                  <div className="ai-summary">
                    <small>RÉSUMÉ DU JOUR</small>
                    <p>Votre serveur contient {activeCommunity.channels.length} salons et {activeCommunity.roles.length} rôles.</p>
                  </div>
                  <button className="ai-action"><Zap size={15} /> Créer un sondage intelligent</button>
                  <button className="ai-action"><CalendarDays size={15} /> Organiser un événement</button>
                  <button className="ai-action"><MessageCircle size={15} /> Résumer la conversation</button>
                </aside>
              )}

              <aside className="right-panel server-member-panel">
                <div className="right-tabs">
                  <button className="active">Membres {canViewCommunityMembers && <b>{serverMembers.length}</b>}</button>
                </div>
                {serverMembersError && <p className="server-member-error" role="alert">{serverMembersError}</p>}
                {canViewCommunityMembers
                  ? <CommunityMemberGroups
                    members={serverMembers}
                    roles={activeCommunity.roles}
                    profiles={serverMemberProfiles}
                    ownerUid={activeCommunity.ownerUid}
                    communityColor={activeCommunity.color}
                    currentUid={firebaseUid}
                    currentAppearance={profileAppearance}
                    currentName={profile.name}
                    onSelect={setSelectedServerMemberUid}
                  />
                  : <p className="server-member-error">Ton rôle ne permet pas de consulter la liste des membres.</p>}
                {canAccessCommunitySettings && <button className="manage-server-button" onClick={() => setView('serverSettings')}><Settings size={14} /> Paramètres du serveur</button>}
              </aside>
            </div>
          </>
          ) : <div className="settings-access-denied" role="alert">Tu n’as pas la permission de consulter les messages de ce serveur.</div>
        ) : (
          <EmptyWorkspace onCreate={openCommunityDialog} />
        )}
      </section>
      {selectedServerMember && activeCommunity && (view === 'home' || view === 'voice') && (
        <ServerMemberProfileDialog
          member={selectedServerMember}
          memberProfile={getServerMemberProfile(selectedServerMember.uid)}
          communityName={activeCommunity.name}
          communityColor={activeCommunity.color}
          communityOwnerUid={activeCommunity.ownerUid}
          currentUid={firebaseUid}
          roles={activeCommunity.roles}
          assignableRoles={assignableServerRoles}
          canManageRoles={canManageServerRoles}
          currentAppearance={profileAppearance}
          currentName={profile.name}
          currentHandle={profile.handle}
          currentAbout={profile.about}
          onClose={() => setSelectedServerMemberUid('')}
          onAssignRole={addCommunityMemberRole}
        />
      )}
      {storageError && <div className="storage-warning" role="alert">{storageError}</div>}
      {dialog && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null) }}>
          {dialog === 'community' ? (
            <div className="create-dialog create-server-dialog">
              <button type="button" className="dialog-close" aria-label="Fermer" onClick={() => setDialog(null)}><X size={17} /></button>
              {communityStep === 'choose' ? (
                <>
                  <small>NOUVEAU SERVEUR</small>
                  <h2>Crée ton serveur</h2>
                  <p>Ton serveur est l’endroit où tu retrouves tes amis. Crée le tien et lance une discussion.</p>
                  <button className="create-mine-option" onClick={() => { setCommunityTemplate('custom'); setCommunityStep('name') }}>
                    <span className="template-emoji">🌱</span><span><b>Créer le mien</b><small>Partir d’un espace vierge</small></span><ChevronDown size={16} />
                  </button>
                  <div className="template-heading">COMMENCER À PARTIR D’UN MODÈLE</div>
                  {([
                    ['gaming', '🎮', 'Gaming'],
                    ['friends', '💗', 'Amis'],
                    ['study', '📚', 'Groupe d’étude'],
                    ['school', '🏫', 'Club scolaire'],
                  ] as const).map(([template, emoji, label]) => (
                    <button className="template-option" key={template} onClick={() => { setCommunityTemplate(template); setCommunityStep('name') }}>
                      <span className="template-emoji">{emoji}</span><b>{label}</b><ChevronDown size={16} />
                    </button>
                  ))}
                  <div className="join-server-block">
                    <strong>Tu as déjà une invitation ?</strong>
                    <button onClick={() => { setInviteNotice(''); setCommunityStep('join') }}>Rejoindre un serveur</button>
                  </div>
                </>
              ) : communityStep === 'name' ? (
                <form onSubmit={(event) => { event.preventDefault(); void createCommunity() }}>
                  <button type="button" className="dialog-back" onClick={() => setCommunityStep('choose')}>← Retour</button>
                  <small>CRÉER UN SERVEUR</small>
                  <h2>Personnalise ton serveur</h2>
                  <p>Tu pourras ajouter des salons et configurer les rôles juste après.</p>
                  <label><span>Nom du serveur</span><input autoFocus maxLength={50} value={communityName} onChange={(event) => setCommunityName(event.target.value)} placeholder="Ex. Les créatifs" required /></label>
                  {communitySyncError && <p className="invite-notice" role="alert">{communitySyncError}</p>}
                  <button className="dialog-submit" type="submit"><Plus size={15} /> Créer le serveur</button>
                </form>
              ) : (
                <form onSubmit={(event) => { event.preventDefault(); void joinCommunity() }}>
                  <button type="button" className="dialog-back" onClick={() => setCommunityStep('choose')}>← Retour</button>
                  <small>REJOINDRE UNE COMMUNAUTÉ</small>
                  <h2>Rejoindre un serveur</h2>
                  <p>Colle un lien ou un code d’invitation pour rejoindre une communauté.</p>
                  <label><span>Lien ou code d’invitation</span><input autoFocus value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} placeholder="https://… ou code" required /></label>
                  {inviteNotice && <p className="invite-notice" role="status">{inviteNotice}</p>}
                  {communitySyncError && <p className="invite-notice" role="alert">{communitySyncError}</p>}
                  <button className="dialog-submit" type="submit" disabled={!communitiesLoaded}>Rejoindre le serveur</button>
                </form>
              )}
            </div>
          ) : dialog === 'invite' ? (
            <section className="create-dialog community-invite-dialog" aria-labelledby="community-invite-title">
              <button type="button" className="dialog-close" aria-label="Fermer" onClick={() => setDialog(null)}><X size={17} /></button>
              <header className="community-invite-heading">
                <h2 id="community-invite-title">Inviter des amis sur {activeCommunity?.name ?? 'ce serveur'}</h2>
                <p>Les personnes invitées pourront rejoindre ce serveur.</p>
              </header>
              <label className="community-invite-search">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  autoFocus
                  value={inviteFriendSearch}
                  onChange={(event) => setInviteFriendSearch(event.target.value)}
                  placeholder="Rechercher des amis"
                  aria-label="Rechercher des amis"
                />
              </label>
              <p className="community-invite-permission-note">
                <Shield size={13} aria-hidden="true" />
                L’accès aux salons dépend des rôles et permissions du serveur.
              </p>
              <div className="community-invite-friends" aria-label="Liste des amis">
                {inviteVisibleFriends.length ? inviteVisibleFriends.map((friend) => {
                  const friendProfile = friendProfiles[friend.id]
                  const isBlocked = blockedUserIds.includes(friend.id)
                  const hasBeenInvited = communityInviteSentIds.includes(friend.id)
                  const isSendingInvite = communityInvitePendingId === friend.id
                  return (
                    <div className="community-invite-friend" key={friend.id}>
                      <ProfileAvatar
                        image={friendProfile?.avatar ?? ''}
                        overlay={friendProfile?.avatarOverlay ?? ''}
                        frame={friendProfile?.avatarFrame ?? 'none'}
                        effect={friendProfile?.avatarEffect ?? 'none'}
                        effectColor={friendProfile?.effectColor ?? '#8e7bff'}
                        avatarScale={friendProfile?.avatarScale ?? 1}
                        avatarPositionX={friendProfile?.avatarPositionX ?? 50}
                        avatarPositionY={friendProfile?.avatarPositionY ?? 50}
                        fallback={friend.name.slice(0, 2).toUpperCase()}
                        className="community-invite-avatar"
                        backgroundColor={friend.color}
                      />
                      <span className="community-invite-identity">
                        <strong>{friend.name}</strong>
                        <small>@{friend.handle}</small>
                      </span>
                      <button
                        type="button"
                        className="community-invite-send"
                        disabled={!communityInviteLink || communityInviteLoading || Boolean(communityInvitePendingId) || hasBeenInvited || isBlocked}
                        onClick={() => void sendCommunityInviteToFriend(friend)}
                      >
                        {isBlocked ? 'Bloqué' : hasBeenInvited ? 'Envoyée' : isSendingInvite ? 'Envoi…' : 'Inviter'}
                      </button>
                    </div>
                  )
                }) : (
                  <p className="community-invite-empty">
                    {displayFriends.length ? 'Aucun ami ne correspond à cette recherche.' : 'Ajoute des amis pour les inviter sur ce serveur.'}
                  </p>
                )}
              </div>
              {communityInviteNotice && (
                <p className={`community-invite-notice ${communityInviteNoticeType}`} role={communityInviteNoticeType === 'error' ? 'alert' : 'status'}>
                  {communityInviteNotice}
                </p>
              )}
              <footer className="community-invite-link-section">
                <h3>Ou envoyer un lien d’invitation à un ami</h3>
                <div className="community-invite-link-row">
                  <input
                    readOnly
                    value={communityInviteLink}
                    placeholder={communityInviteLoading ? 'Création du lien…' : 'Lien indisponible'}
                    aria-label="Lien d’invitation du serveur"
                  />
                  <button type="button" disabled={!communityInviteLink || communityInviteLoading} onClick={() => void copyCommunityInviteLink()}>
                    <Copy size={14} /> Copier
                  </button>
                </div>
                <p>Ce lien d’invitation expire après 7 jours.</p>
              </footer>
            </section>
          ) : dialog === 'friend' ? (
            <form className="create-dialog friend-dialog" onSubmit={(event) => { event.preventDefault(); void searchForFriend() }}>
              <button type="button" className="dialog-close" aria-label="Fermer" onClick={() => setDialog(null)}><X size={17} /></button>
              <small>VOTRE CARNET D’AMIS</small>
              <h2>Ajouter un ami</h2>
              <p>Recherche son nom d’utilisateur ou colle son identifiant public à 18 chiffres pour lui envoyer une demande.</p>
              <label><span>Nom d’utilisateur ou identifiant public</span><input autoFocus value={friendName} maxLength={32} onChange={(event) => { setFriendName(event.target.value); setFriendSearchResults([]); setFriendSearchNotice('') }} placeholder="ex. alex_42 ou 123456789012345678" required /></label>
              <button className="dialog-submit" type="submit" disabled={!friendName.trim() || friendSearchLoading}>{friendSearchLoading ? 'Recherche…' : 'Rechercher'}</button>
              {friendSearchNotice && <p className="friend-search-notice" role="status">{friendSearchNotice}</p>}
              {friendSearchResults.map((result) => {
                const isFriend = friends.some((friend) => friend.id === result.id)
                const alreadyRequested = friendRequestSentIds.includes(result.id)
                return (
                  <div className="friend-search-result" key={result.id}>
                    <span className="friend-card-avatar" style={{ backgroundColor: '#806cff' }}>{result.name.slice(0, 2).toUpperCase()}</span>
                    <span><strong>{result.name}</strong><small>@{result.handle} · {result.publicId}</small></span>
                    <button type="button" disabled={isFriend || alreadyRequested || friendActionPendingId === result.id} onClick={() => void requestFriendship(result)}>
                      {isFriend ? 'Déjà ami' : alreadyRequested ? 'Envoyée' : friendActionPendingId === result.id ? 'Envoi…' : 'Ajouter'}
                    </button>
                  </div>
                )
              })}
            </form>
          ) : (
            <form className="create-dialog" onSubmit={(event) => { event.preventDefault(); createChannel() }}>
              <button type="button" className="dialog-close" aria-label="Fermer" onClick={() => setDialog(null)}><X size={17} /></button>
              <small>NOUVEAU SALON {newChannelType === 'voice' ? 'VOCAL' : 'TEXTUEL'}</small>
              <h2>Créez un salon</h2>
              <p>Ajoutez un nouvel espace à votre serveur.</p>
              <label><span>Nom du salon</span><input autoFocus maxLength={50} value={channelName} onChange={(event) => setChannelName(event.target.value)} placeholder={newChannelType === 'voice' ? 'Ex. Salon vocal' : 'Ex. discussions'} required /></label>
              <button className="dialog-submit" type="submit"><Plus size={15} /> Créer le salon</button>
            </form>
          )}
        </div>
      )}
      {isStaffPanelOpen && hasStaffAccess && (
        <StaffPanel
          members={displayFriends}
          onClose={() => setIsStaffPanelOpen(false)}
        />
      )}
    </main>
  )
}

function FriendsView({
  friends,
  friendProfiles,
  incomingRequests,
  totalFriends,
  filter,
  onFilterChange,
  onAdd,
  onRemove,
  onMessage,
  onOpenProfile,
  onAccept,
  onDecline,
  pendingActionId,
  showStaffButton,
  onOpenStaff,
}: {
  friends: Friend[]
  friendProfiles: Record<string, FirebasePublicProfile>
  incomingRequests: FriendRequest[]
  totalFriends: number
  filter: string
  onFilterChange: (value: string) => void
  onAdd: () => void
  onRemove: (friendId: string) => void
  onMessage: (friend: Friend) => void
  onOpenProfile: (friend: Friend) => void
  onAccept: (request: FriendRequest) => void
  onDecline: (request: FriendRequest) => void
  pendingActionId: string
  showStaffButton: boolean
  onOpenStaff: () => void
}) {
  return (
    <div className="friends-page">
      <header className="friends-topbar">
        <div><Users size={18} /><strong>Amis</strong></div>
        <div className="friends-topbar-actions">
          {showStaffButton && <button className="staff-open-button" onClick={onOpenStaff}><Shield size={15} /> Panel Staff</button>}
          <button className="friends-add-button" onClick={onAdd}><Plus size={15} /> Ajouter un ami</button>
        </div>
      </header>
      <div className="friends-main">
        <div className="friends-title-row"><div><small>VOTRE CERCLE</small><h1>Amis</h1></div>
          <label className="friends-search"><Search size={15} /><input value={filter} onChange={(event) => onFilterChange(event.target.value)} placeholder="Rechercher un ami" />{filter && <button aria-label="Effacer la recherche" onClick={() => onFilterChange('')}><X size={13} /></button>}</label>
        </div>
        {incomingRequests.length > 0 && (
          <section className="friends-list-card friend-requests-card">
            <header><h2>Demandes reçues</h2><span>{incomingRequests.length}</span></header>
            <div className="friends-rows">
              {incomingRequests.map((request) => (
                <article className="friend-card-row" key={request.id}>
                  <div className="friend-card-avatar" style={{ backgroundColor: '#806cff' }}>{(friendProfiles[request.fromUid]?.name ?? request.fromName).slice(0, 2).toUpperCase()}<span /></div>
                  <div className="friend-card-identity"><strong>{friendProfiles[request.fromUid]?.name ?? request.fromName}</strong><small>@{friendProfiles[request.fromUid]?.handle ?? request.fromHandle}</small></div>
                  <button className="accept-friend-button" disabled={pendingActionId === request.id} onClick={() => onAccept(request)}>{pendingActionId === request.id ? '…' : 'Accepter'}</button>
                  <button className="remove-friend-button" title="Refuser la demande" aria-label={`Refuser la demande de ${request.fromName}`} disabled={pendingActionId === request.id} onClick={() => onDecline(request)}><X size={15} /></button>
                </article>
              ))}
            </div>
          </section>
        )}
        <section className="friends-list-card">
          <header><h2>Tous les amis</h2><span>{totalFriends}</span></header>
          {friends.length === 0 ? (
            <div className="friends-empty">
              <div><Users size={25} /></div>
              <h3>{totalFriends === 0 ? 'Votre liste est encore vide' : 'Aucun résultat'}</h3>
              <p>{totalFriends === 0 ? 'Ajoutez des amis pour les retrouver ici.' : 'Essayez un autre nom ou identifiant.'}</p>
              {totalFriends === 0 && <button onClick={onAdd}><Plus size={14} /> Ajouter un ami</button>}
            </div>
          ) : (
            <div className="friends-rows">
              {friends.map((friend) => (
                <article className="friend-card-row" key={friend.id}>
                  <ProfileAvatar
                    image={friendProfiles[friend.id]?.avatar ?? ''}
                    overlay={friendProfiles[friend.id]?.avatarOverlay ?? ''}
                    frame={friendProfiles[friend.id]?.avatarFrame ?? 'none'}
                    effect={friendProfiles[friend.id]?.avatarEffect ?? 'none'}
                    effectColor={friendProfiles[friend.id]?.effectColor ?? '#8e7bff'}
                    avatarScale={friendProfiles[friend.id]?.avatarScale ?? 1}
                    avatarPositionX={friendProfiles[friend.id]?.avatarPositionX ?? 50}
                    avatarPositionY={friendProfiles[friend.id]?.avatarPositionY ?? 50}
                    fallback={friend.name.slice(0, 2).toUpperCase()}
                    className="friend-card-avatar"
                    backgroundColor={friend.color}
                    onClick={() => onOpenProfile(friend)}
                    label={`Voir le profil de ${friend.name}`}
                  />
                  <div className="friend-card-identity">
                    <strong style={nicknameTextStyle(friendProfiles[friend.id]?.nameStyle ?? 'normal', friendProfiles[friend.id]?.nameColor, 11, 700, friendProfiles[friend.id]?.nameEffect, friendProfiles[friend.id]?.nameGradientEnd)}>{friend.name}</strong>
                    <small>@{friend.handle}</small>
                  </div>
                  <button className="accept-friend-button" onClick={() => onMessage(friend)}><MessageCircle size={13} /> Message</button>
                  <button className="remove-friend-button" title={`Retirer ${friend.name}`} aria-label={`Retirer ${friend.name}`} onClick={() => onRemove(friend.id)}><X size={15} /></button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function DirectMessageView({
  friend,
  communities,
  canUseServerEmojis,
  profile,
  badges,
  isBlocked,
  hasFriendship,
  currentUserId,
  currentAppearance,
  messages,
  draft,
  error,
  isProfileOpen,
  directCall,
  directCallError,
  isStartingDirectCall,
  onOpenProfile,
  onCloseProfile,
  onDraftChange,
  onSend,
  onJoinCommunity,
  onRemoveFriend,
  onToggleBlock,
  onReport,
  onStartCall,
  onCallStatus,
}: {
  friend: Friend
  communities: SharedCommunity[]
  canUseServerEmojis: boolean
  profile: FirebasePublicProfile | null
  badges: BadgeId[]
  isBlocked: boolean
  hasFriendship: boolean
  currentUserId: string
  currentAppearance: ProfileAppearance
  messages: DirectMessage[]
  draft: string
  error: string
  isProfileOpen: boolean
  directCall: FirebaseDirectCall | null
  directCallError: string
  isStartingDirectCall: boolean
  onOpenProfile: () => void
  onCloseProfile: () => void
  onDraftChange: (value: string) => void
  onSend: (file: File | null) => Promise<boolean>
  onJoinCommunity: (code: string) => Promise<void>
  onRemoveFriend: () => Promise<void>
  onToggleBlock: () => Promise<void>
  onReport: (reason: UserReportReason, details: string) => Promise<void>
  onStartCall: () => void
  onCallStatus: (status: Extract<FirebaseDirectCall['status'], 'accepted' | 'declined' | 'cancelled' | 'ended'>) => void
}) {
  const messageListRef = useRef<HTMLDivElement>(null)
  const cooldownTimer = useRef<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const gifInputRef = useRef<HTMLInputElement>(null)
  const messageInputRef = useRef<HTMLInputElement>(null)
  const [isSending, setIsSending] = useState(false)
  const [isCoolingDown, setIsCoolingDown] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [composerError, setComposerError] = useState('')
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [showGifPicker, setShowGifPicker] = useState(false)
  const [showReportForm, setShowReportForm] = useState(false)
  const [reportReason, setReportReason] = useState<UserReportReason>('spam')
  const [reportDetails, setReportDetails] = useState('')
  const [profileActionError, setProfileActionError] = useState('')
  const [profileActionNotice, setProfileActionNotice] = useState('')
  const [profileActionPending, setProfileActionPending] = useState(false)
  const friendName = profile?.name ?? friend.name
  const friendHandle = profile?.handle ?? friend.handle
  const friendAvatar = profile?.avatar ?? ''
  const friendAppearance = profile
  const serverEmojis = useMemo(() => communities.flatMap((community) =>
    (community.emojis ?? []).map((emoji) => ({
      ...emoji,
      communityId: community.id,
      communityName: community.name,
    })),
  ), [communities])
  const serverGifs = useMemo(() => communities.flatMap((community) =>
    (community.stickers ?? [])
      .filter((sticker) => isCommunityGifUrl(sticker.url))
      .map((sticker) => ({
        ...sticker,
        communityId: community.id,
        communityName: community.name,
      })),
  ), [communities])
  const activeCall = directCall && (directCall.status === 'ringing' || directCall.status === 'accepted')
    ? directCall
    : null
  const callIsIncoming = activeCall?.status === 'ringing' && activeCall.calleeUid === currentUserId

  const selectFile = (file: File | undefined, gifOnly = false) => {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      setFileError('La limite est de 10 Mo par fichier.')
      setSelectedFile(null)
    } else if (gifOnly && (
      !/\.gif$/i.test(file.name)
      || (file.type !== '' && file.type !== 'image/gif')
    )) {
      setFileError('Choisis un fichier GIF valide.')
      setSelectedFile(null)
    } else {
      setSelectedFile(file)
      setFileError('')
      setShowGifPicker(false)
    }
  }

  const insertAtCursor = (value: string) => {
    const input = messageInputRef.current
    const start = input?.selectionStart ?? draft.length
    const end = input?.selectionEnd ?? draft.length
    const nextDraft = `${draft.slice(0, start)}${value}${draft.slice(end)}`
    if (nextDraft.length > 2000) {
      setComposerError('Un message ne peut pas dépasser 2 000 caractères.')
      return
    }
    setComposerError('')
    onDraftChange(nextDraft)
    window.requestAnimationFrame(() => {
      input?.focus()
      input?.setSelectionRange(start + value.length, start + value.length)
    })
  }

  const insertServerGif = (url: string) => {
    insertAtCursor(` ${createDirectMessageGifToken(url)} `)
    setShowGifPicker(false)
  }

  useEffect(() => {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight })
  }, [messages])

  useEffect(() => () => {
    if (cooldownTimer.current !== null) window.clearTimeout(cooldownTimer.current)
  }, [])

  const sendMessage = async () => {
    if (isSending || isCoolingDown || isBlocked || !hasFriendship || (!draft.trim() && !selectedFile)) return
    setIsSending(true)
    try {
      if (await onSend(selectedFile)) {
        setSelectedFile(null)
        setFileError('')
        setComposerError('')
        setIsCoolingDown(true)
        cooldownTimer.current = window.setTimeout(() => {
          setIsCoolingDown(false)
          cooldownTimer.current = null
        }, 1000)
      }
    } finally {
      setIsSending(false)
    }
  }

  const toggleBlock = async () => {
    setProfileActionError('')
    setProfileActionNotice('')
    setProfileActionPending(true)
    try {
      await onToggleBlock()
      setProfileActionNotice(isBlocked
        ? 'Compte débloqué. Envoie une nouvelle demande d’ami pour reprendre la conversation.'
        : 'Compte bloqué et retiré de tes amis.')
    } catch (error) {
      setProfileActionError(error instanceof Error ? error.message : 'Impossible de modifier le blocage.')
    } finally {
      setProfileActionPending(false)
    }
  }

  const submitReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setProfileActionError('')
    setProfileActionNotice('')
    setProfileActionPending(true)
    try {
      await onReport(reportReason, reportDetails)
      setReportDetails('')
      setShowReportForm(false)
      setProfileActionNotice('Ton signalement a été envoyé à l’équipe de modération.')
    } catch (error) {
      setProfileActionError(error instanceof Error ? error.message : 'Impossible d’envoyer le signalement.')
    } finally {
      setProfileActionPending(false)
    }
  }

  return (
    <div className="dm-page">
      <header className="topbar">
        <div className="channel-heading">
          <MessageCircle size={18} />
          <button type="button" className="dm-profile-name-trigger" onClick={onOpenProfile}>{friendName}</button>
          <span className="heading-divider" />
          <small>@{friendHandle}</small>
        </div>
        <div className="top-actions">
          <button
            type="button"
            className="dm-call-button"
            title={activeCall ? 'Un appel est déjà en cours' : `Appeler ${friendName}`}
            aria-label={`Appeler ${friendName}`}
            disabled={!hasFriendship || isBlocked || Boolean(activeCall) || isStartingDirectCall}
            onClick={onStartCall}
          ><PhoneCall size={17} /></button>
        </div>
      </header>
      <div className="dm-conversation">
        {activeCall?.status === 'accepted' && (
          <Suspense fallback={<div className="direct-call">Connexion à l’appel vocal…</div>}>
            <DirectCallView
              key={activeCall.id}
              callId={activeCall.id}
              friendName={friendName}
              onLeave={() => onCallStatus('ended')}
            />
          </Suspense>
        )}
        {activeCall?.status === 'ringing' && (
          <section className="direct-call-prompt" aria-live="polite">
            <span>{callIsIncoming ? `${activeCall.callerName} t’appelle.` : `Appel en cours vers ${friendName}…`}</span>
            <div>
              {callIsIncoming ? (
                <>
                  <button type="button" onClick={() => onCallStatus('accepted')}>Répondre</button>
                  <button type="button" className="direct-call-end" onClick={() => onCallStatus('declined')}>Refuser</button>
                </>
              ) : (
                <button type="button" className="direct-call-end" onClick={() => onCallStatus('cancelled')}>Annuler</button>
              )}
            </div>
          </section>
        )}
        {isStartingDirectCall && <p className="dm-call-notice" role="status">Lancement de l’appel…</p>}
        {directCallError && <p className="dm-error" role="alert">{directCallError}</p>}
        <div className="dm-messages" ref={messageListRef} aria-live="polite">
          <div className="dm-welcome">
            <button
              type="button"
              className="dm-friend-avatar-trigger dm-welcome-avatar"
              onClick={onOpenProfile}
              aria-label={`Voir le profil de ${friendName}`}
            >
              <ProfileAvatar
                image={friendAvatar}
                overlay={friendAppearance?.avatarOverlay ?? ''}
                frame={friendAppearance?.avatarFrame ?? 'none'}
                effect={friendAppearance?.avatarEffect ?? 'none'}
                effectColor={friendAppearance?.effectColor ?? '#8e7bff'}
                avatarScale={friendAppearance?.avatarScale ?? 1}
                avatarPositionX={friendAppearance?.avatarPositionX ?? 50}
                avatarPositionY={friendAppearance?.avatarPositionY ?? 50}
                fallback={friendName.slice(0, 2).toUpperCase()}
                className="dm-avatar-content"
                backgroundColor={friend.color}
              />
            </button>
            <h1 style={nicknameTextStyle(friendAppearance?.nameStyle ?? 'normal', friendAppearance?.nameColor, 16, 700, friendAppearance?.nameEffect, friendAppearance?.nameGradientEnd)}>{friendName}</h1>
            <small>@{friendHandle}</small>
            <p>C’est le début de votre conversation privée.</p>
          </div>
          {messages.map((message) => {
            const isFriendMessage = message.senderUid === friend.id
              || (message.senderUid !== currentUserId && message.author === friendName)
            const isSystemMessage = message.senderUid === 'novacord-system'
            const inviteLink = getCommunityInviteLink(message.text)
            return (
            <article className={`message${isSystemMessage ? ' message-system' : ''}`} key={message.id}>
              {isSystemMessage ? (
                <div className="avatar message-avatar novacord-system-avatar" aria-label="Message automatique de NovaCord">NC</div>
              ) : isFriendMessage ? (
                <button
                  type="button"
                  className="dm-friend-avatar-trigger avatar message-avatar"
                  onClick={onOpenProfile}
                  aria-label={`Voir le profil de ${friendName}`}
                >
                  <ProfileAvatar
                    image={friendAvatar}
                    overlay={friendAppearance?.avatarOverlay ?? ''}
                    frame={friendAppearance?.avatarFrame ?? 'none'}
                    effect={friendAppearance?.avatarEffect ?? 'none'}
                    effectColor={friendAppearance?.effectColor ?? '#8e7bff'}
                    avatarScale={friendAppearance?.avatarScale ?? 1}
                    avatarPositionX={friendAppearance?.avatarPositionX ?? 50}
                    avatarPositionY={friendAppearance?.avatarPositionY ?? 50}
                    fallback={friendName.slice(0, 2).toUpperCase()}
                    className="dm-avatar-content"
                    backgroundColor={friend.color}
                  />
                </button>
              ) : (
                <ProfileAvatar
                  image={currentAppearance.avatar}
                  overlay={currentAppearance.avatarOverlay}
                  frame={currentAppearance.avatarFrame}
                  effect={currentAppearance.avatarEffect}
                  effectColor={currentAppearance.effectColor}
                  avatarScale={currentAppearance.avatarScale}
                  avatarPositionX={currentAppearance.avatarPositionX}
                  avatarPositionY={currentAppearance.avatarPositionY}
                  fallback={message.author.slice(0, 2).toUpperCase()}
                  className="avatar message-avatar"
                  backgroundColor="#7967c8"
                />
              )}
              <div className="message-body">
                <div className="message-meta">
                  <strong style={isSystemMessage ? { color: '#b8aaff' } : nicknameTextStyle(
                    isFriendMessage ? friendAppearance?.nameStyle ?? 'normal' : currentAppearance.nameStyle,
                    isFriendMessage ? friendAppearance?.nameColor : currentAppearance.nameColor,
                    13,
                    700,
                    isFriendMessage ? friendAppearance?.nameEffect : currentAppearance.nameEffect,
                    isFriendMessage ? friendAppearance?.nameGradientEnd : currentAppearance.nameGradientEnd,
                  )}>
                    {isFriendMessage ? friendName : message.author}
                  </strong>
                  <time>{message.time}</time>
                </div>
                {message.text && (
                  <p className="dm-message-content">
                    {parseDirectMessageContent(message.text).map((part, index) => part.type === 'gif'
                      ? <img key={`gif-${index}`} className="dm-server-gif" src={part.url} alt="GIF de serveur" loading="lazy" referrerPolicy="no-referrer" />
                      : <span key={`text-${index}`}>{renderCommunityInviteText(part.value, inviteLink)}</span>)}
                  </p>
                )}
                {inviteLink && (
                  <CommunityInviteCard
                    key={`invite-${message.id}-${inviteLink.code}`}
                    code={inviteLink.code}
                    onJoin={onJoinCommunity}
                  />
                )}
                {message.attachments.map((attachment) => (
                  <MessageAttachmentView key={attachment.id} attachment={attachment} />
                ))}
              </div>
            </article>
            )
          })}
        </div>
        <div className="dm-compose-wrap">
          {showEmojiPicker && (
            <section className="dm-media-picker dm-emoji-picker" role="dialog" aria-label="Sélecteur d’émojis">
              <div className="dm-media-picker-head">
                <strong>Émojis</strong>
                <button type="button" onClick={() => setShowEmojiPicker(false)} aria-label="Fermer le sélecteur d’émojis"><X size={15} /></button>
              </div>
              <div className="dm-picker-section">
                <strong>Émojis classiques</strong>
                <div className="dm-emoji-grid">
                  {DIRECT_MESSAGE_EMOJIS.map((emoji) => (
                    <button key={emoji} type="button" aria-label={`Insérer ${emoji}`} title={emoji} onClick={() => {
                      insertAtCursor(emoji)
                      setShowEmojiPicker(false)
                    }}>{emoji}</button>
                  ))}
                </div>
              </div>
              <div className="dm-picker-section">
                <strong>Émojis de serveur · Nitro</strong>
                {canUseServerEmojis ? (
                  serverEmojis.length
                    ? <div className="dm-emoji-grid">
                      {serverEmojis.map((emoji) => (
                        <button key={`${emoji.communityId}-${emoji.id}`} type="button" aria-label={`Insérer ${emoji.name} de ${emoji.communityName}`} title={`${emoji.name} · ${emoji.communityName}`} onClick={() => {
                          insertAtCursor(emoji.value)
                          setShowEmojiPicker(false)
                        }}>{emoji.value}</button>
                      ))}
                    </div>
                    : <p className="dm-picker-empty">Aucun émoji n’est configuré dans tes serveurs.</p>
                ) : <p className="dm-picker-lock">Un abonnement Nitro actif est requis pour accéder aux émojis de serveur.</p>}
              </div>
            </section>
          )}
          {showGifPicker && (
            <section className="dm-media-picker dm-gif-picker" role="dialog" aria-label="Sélecteur de GIF">
              <div className="dm-media-picker-head">
                <strong>GIF · disponible pour tous</strong>
                <button type="button" onClick={() => setShowGifPicker(false)} aria-label="Fermer le sélecteur de GIF"><X size={15} /></button>
              </div>
              <button type="button" className="dm-gif-upload" onClick={() => gifInputRef.current?.click()}>
                <Plus size={15} /> Importer un GIF
              </button>
              {serverGifs.length ? (
                <div className="dm-server-gif-grid">
                  {serverGifs.map((gif) => (
                    <button key={`${gif.communityId}-${gif.id}`} type="button" title={`${gif.name} · ${gif.communityName}`} aria-label={`Envoyer le GIF ${gif.name} de ${gif.communityName}`} onClick={() => insertServerGif(gif.url)}>
                      <img src={gif.url} alt={gif.name} loading="lazy" referrerPolicy="no-referrer" />
                      <span>{gif.communityName} · {gif.name}</span>
                    </button>
                  ))}
                </div>
              ) : <p className="dm-picker-empty">Aucun GIF n’est configuré dans tes serveurs. Tu peux en importer un depuis ton appareil.</p>}
            </section>
          )}
          <form className="dm-composer" onSubmit={(event) => { event.preventDefault(); void sendMessage() }}>
            <button type="button" className="dm-attachment-button" aria-label="Joindre une image ou un fichier" title="Joindre un fichier" onClick={() => fileInputRef.current?.click()}><Plus size={17} /></button>
            <input
              ref={fileInputRef}
              className="composer-file-input"
              type="file"
              aria-label="Choisir une image ou un fichier"
              onChange={(event) => {
                selectFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
            <input
              ref={gifInputRef}
              className="composer-file-input"
              type="file"
              accept="image/gif,.gif"
              aria-label="Choisir un fichier GIF"
              onChange={(event) => {
                selectFile(event.target.files?.[0], true)
                event.target.value = ''
              }}
            />
            <button type="button" className="dm-composer-action" aria-label="Insérer un émoji" title="Émojis" aria-expanded={showEmojiPicker} onClick={() => {
              setShowEmojiPicker((visible) => !visible)
              setShowGifPicker(false)
            }}><Smile size={17} /></button>
            <button type="button" className="dm-composer-action" aria-label="Choisir un GIF" title="GIF" aria-expanded={showGifPicker} onClick={() => {
              setShowGifPicker((visible) => !visible)
              setShowEmojiPicker(false)
            }}><ImageIcon size={17} /></button>
            <input
              ref={messageInputRef}
              value={draft}
              maxLength={2000}
              onChange={(event) => {
                onDraftChange(event.target.value)
                setComposerError('')
              }}
              onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage() } }}
              placeholder={`Écrire à ${friendName}`}
              aria-label={`Message à ${friendName}`}
            />
            <button type="submit" disabled={(!draft.trim() && !selectedFile) || isSending || isCoolingDown || isBlocked || !hasFriendship} aria-label="Envoyer le message" title={isBlocked ? 'Débloque ce compte pour envoyer un message' : !hasFriendship ? 'Ajoute ce compte à tes amis pour envoyer un message' : 'Limite d’un message par seconde'}>
              <Send size={16} />
            </button>
          </form>
          {selectedFile && <div className="composer-file-chip">{selectedFile.name} <button type="button" aria-label="Retirer le fichier" onClick={() => setSelectedFile(null)}><X size={12} /></button></div>}
          {fileError && <p className="dm-error" role="alert">{fileError}</p>}
          {composerError && <p className="dm-error" role="alert">{composerError}</p>}
          {isBlocked && <p className="dm-error" role="status">Tu as bloqué ce compte. Débloque-le depuis son profil pour reprendre la conversation.</p>}
          {!isBlocked && !hasFriendship && <p className="dm-error" role="status">Cette personne n’est plus dans tes amis. Envoie-lui une nouvelle demande pour reprendre la conversation.</p>}
          {error && <p className="dm-error" role="alert">{error}</p>}
        </div>
      </div>
      {isProfileOpen && (
        <div className="dm-profile-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) onCloseProfile()
        }}>
          <article
            className="dm-profile-card"
            style={friendAppearance
              ? { ...profileCardStyle(friendAppearance), color: friendAppearance.textColor }
              : { backgroundColor: '#24252c', color: '#f0f1f5' }}
            role="dialog"
            aria-modal="true"
            aria-label={`Profil de ${friendName}`}
          >
            <button type="button" className="dm-profile-close" onClick={onCloseProfile} aria-label="Fermer le profil">
              <X size={16} />
            </button>
            <div className="dm-profile-banner" style={profileBannerStyle(
              profile?.banner ?? '',
              profile?.bannerColor ?? '#34314e',
              friendAppearance?.bannerScale ?? 1,
              friendAppearance?.bannerPositionX ?? 50,
              friendAppearance?.bannerPositionY ?? 50,
            )} />
            <ProfileAvatar
              image={friendAvatar}
              overlay={friendAppearance?.avatarOverlay ?? ''}
              frame={friendAppearance?.avatarFrame ?? 'none'}
              effect={friendAppearance?.avatarEffect ?? 'none'}
              effectColor={friendAppearance?.effectColor ?? '#8e7bff'}
              avatarScale={friendAppearance?.avatarScale ?? 1}
              avatarPositionX={friendAppearance?.avatarPositionX ?? 50}
              avatarPositionY={friendAppearance?.avatarPositionY ?? 50}
              fallback={friendName.slice(0, 2).toUpperCase()}
              className="dm-profile-avatar"
              backgroundColor={friend.color}
              borderColor={friendAppearance?.themeColor ?? '#24252c'}
            />
            <div className="dm-profile-details">
              <h2 style={nicknameTextStyle(friendAppearance?.nameStyle ?? 'normal', friendAppearance?.nameColor, friendAppearance?.nameSize, friendAppearance?.nameWeight, friendAppearance?.nameEffect, friendAppearance?.nameGradientEnd)}>{friendName}</h2>
              <span>@{friendHandle}</span>
              <p style={{ color: friendAppearance?.textColor }}>{profile?.about || 'Cet utilisateur n’a pas encore ajouté de bio.'}</p>
              <div><small>Identifiant public</small><code>{profile?.publicId || 'Indisponible'}</code></div>
              <section className="dm-profile-badges" aria-label="Badges du profil">
                <small>Badges</small>
                <div className={`profile-badge-row profile-badge-style-${friendAppearance?.badgeStyle ?? 'subtle'}`}>
                  {badges.length
                    ? badges.map((badgeId) => {
                      const badge = badgeCatalog.find((item) => item.id === badgeId)
                      return badge ? <ProfileBadgeIcon key={badgeId} badge={badge} /> : null
                    })
                    : <span>Aucun badge pour le moment.</span>}
                </div>
              </section>
              <div className="dm-profile-actions">
                <button type="button" className="remove-friend-action" disabled={profileActionPending || !hasFriendship} onClick={() => void onRemoveFriend()}>
                  <Trash2 size={14} /> Supprimer de mes amis
                </button>
                <button type="button" disabled={profileActionPending} onClick={() => void toggleBlock()}>
                  <Ban size={14} /> {isBlocked ? 'Débloquer' : 'Bloquer'}
                </button>
                <button type="button" disabled={profileActionPending} onClick={() => { setShowReportForm((show) => !show); setProfileActionError('') }}>
                  <Flag size={14} /> Signaler
                </button>
              </div>
              {showReportForm && (
                <form className="dm-profile-report" onSubmit={(event) => void submitReport(event)}>
                  <label>Motif du signalement
                    <select value={reportReason} onChange={(event) => {
                      const value = event.target.value
                      if (value === 'spam' || value === 'harassment' || value === 'inappropriate' || value === 'other') {
                        setReportReason(value)
                      }
                    }}>
                      <option value="spam">Spam ou arnaque</option>
                      <option value="harassment">Harcèlement</option>
                      <option value="inappropriate">Contenu inapproprié</option>
                      <option value="other">Autre</option>
                    </select>
                  </label>
                  <label>Détails (facultatifs)
                    <textarea maxLength={1000} value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} />
                  </label>
                  <button type="submit" disabled={profileActionPending}>Envoyer le signalement</button>
                </form>
              )}
              {profileActionError && <p className="dm-profile-action-error" role="alert">{profileActionError}</p>}
              {profileActionNotice && <p className="dm-profile-action-notice" role="status">{profileActionNotice}</p>}
            </div>
          </article>
        </div>
      )}
    </div>
  )
}

function StaffPanel({
  members,
  onClose,
}: {
  members: Friend[]
  onClose: () => void
}) {
  const [selectedMemberId, setSelectedMemberId] = useState(members[0]?.id ?? '')
  const [firebaseReason, setFirebaseReason] = useState('')
  const [firebaseNotice, setFirebaseNotice] = useState('')
  const [accountResult, setAccountResult] = useState<{
    uid: string
    status: FirebaseAccountStatus
    details: Awaited<ReturnType<typeof fetchFirebaseStaffAccountDetails>>
  } | null>(null)
  const [accountError, setAccountError] = useState<{ uid: string; message: string } | null>(null)
  const [isApplyingFirebaseAction, setIsApplyingFirebaseAction] = useState(false)
  const selectedMember = members.find((member) => member.id === selectedMemberId)
    ?? members[0]
  const selectedMemberUid = selectedMember?.id ?? ''
  const currentAccount = accountResult?.uid === selectedMemberUid ? accountResult : null
  const currentAccountError = accountError?.uid === selectedMemberUid ? accountError.message : ''
  const firebaseLoading = Boolean(selectedMemberUid && !currentAccount && !currentAccountError)
    || isApplyingFirebaseAction
  const firebaseStatus = currentAccount?.status ?? null
  const accountDetails = currentAccount?.details ?? null

  useEffect(() => {
    if (!selectedMemberUid) return
    let active = true
    void Promise.all([
      fetchFirebaseAccountStatus(selectedMemberUid),
      fetchFirebaseStaffAccountDetails(selectedMemberUid),
    ]).then(([status, details]) => {
      if (!active) return
      setAccountResult({ uid: selectedMemberUid, status, details })
    }).catch((error: unknown) => {
      if (!active) return
      console.error('Impossible de charger les informations staff du membre sélectionné.', error)
      setAccountError({
        uid: selectedMemberUid,
        message: error instanceof Error ? error.message : 'Impossible de charger ce compte.',
      })
    })
    return () => { active = false }
  }, [selectedMemberUid])

  const submitFirebaseAction = async (action: 'warning' | 'suspend' | 'expire-warning', infractionId?: string) => {
    if (!selectedMember) {
      setFirebaseNotice('Sélectionne un membre dans la liste.')
      return
    }
    if (!currentAccount) {
      setFirebaseNotice('Les informations réelles du compte n’ont pas pu être chargées.')
      return
    }
    const trimmedReason = firebaseReason.trim()
    if (action !== 'expire-warning' && !trimmedReason) {
      setFirebaseNotice('Indique le motif de cette sanction.')
      return
    }
    setIsApplyingFirebaseAction(true)
    setFirebaseNotice('')
    try {
      const result = await submitFirebaseModerationAction({
        targetUid: selectedMemberUid,
        action,
        reason: trimmedReason,
        infractionId,
      })
      const status = await fetchFirebaseAccountStatus(selectedMemberUid)
      setAccountResult((current) => current?.uid === selectedMemberUid
        ? { ...current, status }
        : current)
      setFirebaseNotice(result.permanentlySuspended
        ? 'Compte suspendu définitivement et désactivé dans Firebase Auth.'
        : 'Sanction enregistrée côté serveur.')
      if (action !== 'expire-warning') setFirebaseReason('')
    } catch (error) {
      console.error('La sanction Firebase a échoué.', error)
      setFirebaseNotice(error instanceof Error ? error.message : 'La fonction de modération Firebase a échoué.')
    } finally {
      setIsApplyingFirebaseAction(false)
    }
  }

  return (
    <div className="staff-panel-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="staff-panel" role="dialog" aria-modal="true" aria-labelledby="staff-panel-title">
        <header className="staff-panel-header">
          <div><small>MODÉRATION</small><h2 id="staff-panel-title">Panel Staff</h2></div>
          <button aria-label="Fermer le panel Staff" onClick={onClose}><X size={18} /></button>
        </header>
        <div className="staff-panel-content">
          <div className="staff-privacy-notice">
            Les e-mails viennent de Firebase Auth. La dernière IP de connexion est conservée 30 jours, puis supprimée automatiquement. Ces données et les sanctions ne sont accessibles qu’au staff autorisé.
          </div>
          <div className="staff-panel-grid">
            <section className="staff-moderation-section">
              <h3>Membres <span>{members.length}</span></h3>
              <p className="staff-section-note">Sélectionne un contact réel pour consulter ses informations et son statut de compte.</p>
              {members.length ? (
                <div className="staff-member-list">
                  {members.map((member) => (
                    <button key={member.id} className={selectedMemberUid === member.id ? 'selected' : ''} aria-pressed={selectedMemberUid === member.id} onClick={() => {
                      setSelectedMemberId(member.id)
                      setFirebaseReason('')
                      setFirebaseNotice('')
                    }}>
                      <span className="staff-member-avatar" style={{ backgroundColor: member.color }}>{member.name.slice(0, 2).toUpperCase()}</span>
                      <span><strong>{member.name}</strong><small>@{member.handle}</small></span>
                    </button>
                  ))}
                </div>
              ) : <p className="staff-empty-state">Aucun ami disponible.</p>}
              {selectedMember && (
                <div className="staff-member-details">
                  <p>UID Firebase <code>{selectedMember.id}</code></p>
                  <dl className="staff-private-details">
                    <div><dt>Adresse e-mail</dt><dd>{accountDetails?.email || 'Indisponible'}</dd></div>
                    <div><dt>Dernière adresse IP</dt><dd>{accountDetails?.lastIp ?? 'Aucune IP enregistrée'}</dd></div>
                    <div><dt>IP enregistrée</dt><dd>{accountDetails?.ipUpdatedAt
                      ? new Date(accountDetails.ipUpdatedAt).toLocaleString('fr-FR')
                      : '—'}</dd></div>
                  </dl>
                  {firebaseLoading && <p className="staff-section-note">Chargement des données du compte…</p>}
                  {currentAccountError && <p className="staff-notice" role="alert">{currentAccountError}</p>}
                </div>
              )}
            </section>

            <section className="staff-history-section staff-cloud-moderation">
              <h3>Sanctions Firebase</h3>
              <p className="staff-section-note">Quatre avertissements actifs ou une suspension entraînent un blocage définitif.</p>
              {firebaseStatus && (
                <div className="staff-cloud-status">
                  <strong>Statut : {firebaseStatus.level} · {firebaseStatus.activeWarnings} avertissement(s) actif(s)</strong>
                  {firebaseStatus.infractions.filter((infraction) => infraction.active && infraction.type === 'warning').map((infraction) => (
                    <div className="staff-cloud-infraction" key={infraction.id}>
                      <span><b>Avertissement</b><small>{infraction.reason}</small></span>
                      <button disabled={firebaseLoading || !currentAccount || firebaseStatus.permanentlySuspended} onClick={() => void submitFirebaseAction('expire-warning', infraction.id)}>Expirer</button>
                    </div>
                  ))}
                  {firebaseStatus.permanentlySuspended && <p className="staff-permanent-ban-note">Ce compte est suspendu définitivement.</p>}
                </div>
              )}
              {selectedMember && (
                <>
                  <label>Motif de sanction<textarea value={firebaseReason} onChange={(event) => setFirebaseReason(event.target.value)} maxLength={500} placeholder="Décris la règle concernée…" /></label>
                  <div className="staff-action-buttons">
                    <button disabled={firebaseLoading || !currentAccount || !firebaseReason.trim()} onClick={() => void submitFirebaseAction('warning')}>Avertir le compte</button>
                    <button className="staff-ban-button" disabled={firebaseLoading || !currentAccount || !firebaseReason.trim()} onClick={() => void submitFirebaseAction('suspend')}>Suspendre définitivement</button>
                  </div>
                </>
              )}
              {firebaseNotice && <p className="staff-notice" role="alert">{firebaseNotice}</p>}
            </section>
          </div>
        </div>
      </section>
    </div>
  )
}

function EmptyWorkspace({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="empty-workspace">
      <div className="empty-workspace-icon"><Users size={27} /></div>
      <small>VOTRE ESPACE COMMUNAUTAIRE</small>
      <h1>Commencez par créer un serveur</h1>
      <p>Créez un espace à vous, ajoutez des salons et invitez votre communauté.</p>
      <button onClick={onCreate}><Plus size={16} /> Créer mon serveur</button>
    </div>
  )
}

type ServerSettingsSection =
  | 'overview' | 'profile' | 'boosts' | 'emojis' | 'stickers' | 'soundboard'
  | 'roles' | 'members' | 'invites' | 'access' | 'audit' | 'bans'

const serverSettingsGroups: { label: string; sections: { id: ServerSettingsSection; label: string }[] }[] = [
  { label: 'Serveur', sections: [{ id: 'overview', label: 'Vue d’ensemble' }, { id: 'profile', label: 'Profil et tag' }, { id: 'boosts', label: 'Boosts' }] },
  { label: 'Expressions', sections: [{ id: 'emojis', label: 'Émojis' }, { id: 'stickers', label: 'Autocollants' }, { id: 'soundboard', label: 'Soundboard' }] },
  { label: 'Membres', sections: [{ id: 'roles', label: 'Rôles' }, { id: 'members', label: 'Membres' }, { id: 'invites', label: 'Invitations' }, { id: 'access', label: 'Accès' }] },
  { label: 'Modération', sections: [{ id: 'audit', label: 'Journal du serveur' }, { id: 'bans', label: 'Bannissements' }] },
]

const builtInCommunitySounds = COMMUNITY_SOUND_CATALOG

function ServerSettingsView({
  community,
  currentUid,
  currentRoleIds: viewerRoleIds,
  currentPermissions: viewerPermissionIds,
  memberProfiles,
  currentAvatar,
  syncError,
  nitroPlan,
  onBoostStatusChange,
  showStaffButton,
  onMembersChange,
  onOpenStaff,
  onUpdate,
  onDelete,
  onCreateChannel,
}: {
  community: Community
  currentUid: string
  currentRoleIds: string[]
  currentPermissions: readonly Permission[]
  memberProfiles: Record<string, FirebasePublicProfile>
  currentAvatar: string
  syncError: string
  nitroPlan: NitroPlan | null
  onBoostStatusChange: (status: CommunityBoostStatus) => void
  showStaffButton: boolean
  onMembersChange: (update: (members: CommunityMember[]) => CommunityMember[]) => void
  onOpenStaff: () => void
  onUpdate: (community: Community) => void
  onDelete: () => void
  onCreateChannel: (type: 'text' | 'voice') => void
}) {
  const [selectedSection, setSelectedSection] = useState<ServerSettingsSection>('overview')
  const [selectedRoleId, setSelectedRoleId] = useState(community.roles[0]?.id ?? '')
  const [roleName, setRoleName] = useState('')
  const [roleColor, setRoleColor] = useState('#9b86ff')
  const [roleIcon, setRoleIcon] = useState('')
  const [roleSearch, setRoleSearch] = useState('')
  const [roleMemberSearch, setRoleMemberSearch] = useState('')
  const [permissionSearch, setPermissionSearch] = useState('')
  const [collapsedPermissionGroups, setCollapsedPermissionGroups] = useState<string[]>([])
  const [roleEditorTab, setRoleEditorTab] = useState<'permissions' | 'members'>('permissions')
  const [draggedRoleId, setDraggedRoleId] = useState('')
  const [members, setMembers] = useState<CommunityMember[]>([])
  const [invites, setInvites] = useState<CommunityInvite[]>([])
  const [bans, setBans] = useState<CommunityBan[]>([])
  const [auditLogs, setAuditLogs] = useState<CommunityAuditLog[]>([])
  const [boostStatus, setBoostStatus] = useState<CommunityBoostStatus>({
    boosted: false,
    boostCount: 0,
    count: 0,
    available: 0,
    spent: 0,
    total: 0,
  })
  const [dataLoading, setDataLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [settingsError, setSettingsError] = useState(syncError)
  const [emojiName, setEmojiName] = useState('')
  const [emojiValue, setEmojiValue] = useState('')
  const [stickerName, setStickerName] = useState('')
  const [stickerUrl, setStickerUrl] = useState('')
  const selectedRole = community.roles.find((role) => role.id === selectedRoleId)
  const hasPremiumRoles = hasNitroFeature(nitroPlan, 'premiumRoles')
  const isOwner = community.ownerUid === currentUid
  const currentRoleIds = new Set(viewerRoleIds)
  const currentPermissions = new Set(viewerPermissionIds)
  const canViewMembers = isOwner || memberListPermissionIds.some((permission) => currentPermissions.has(permission))
  const canManageServerSettings = isOwner || currentPermissions.has('settings.manage')
  const canCustomizeServer = isOwner || currentPermissions.has('customization.manage')
  const canManageRoles = isOwner || currentPermissions.has('roles.manage')
  const canManagePermissions = isOwner || currentPermissions.has('permissions.manage')
  const canManageMembers = isOwner || currentPermissions.has('members.manage')
  const canManageInvites = isOwner || currentPermissions.has('invites.manage')
  const canKickMembers = isOwner || currentPermissions.has('moderation.kick')
  const canBanMembers = isOwner || currentPermissions.has('moderation.ban')
  const canViewBans = isOwner || currentPermissions.has('moderation.bans.view')
  const canUnbanMembers = isOwner || currentPermissions.has('moderation.unban')
  const canViewAuditLogs = isOwner || currentPermissions.has('logs.activity.view')
  const canManageChannels = isOwner || currentPermissions.has('channels.manage')
  const canViewBoostStatus = isOwner || currentPermissions.has('channels.view')
  const highestCurrentRoleIndex = community.roles.findIndex((role) => currentRoleIds.has(role.id))
  const canManageRoleAt = (role: Role) => {
    const roleIndex = community.roles.findIndex((item) => item.id === role.id)
    return isOwner || (role.name !== '@everyone' && canManageRoles && roleIndex > highestCurrentRoleIndex)
  }
  const canManageRolePermissionsAt = (role: Role) => {
    const roleIndex = community.roles.findIndex((item) => item.id === role.id)
    return isOwner || (role.name !== '@everyone' && canManagePermissions && roleIndex > highestCurrentRoleIndex)
  }
  const canCreateRoles = isOwner || canManageRoles
  const canCreateChannels = canManageChannels
  const selectedRoleIndex = community.roles.findIndex((role) => role.id === selectedRoleId)
  const canManageSelectedRole = selectedRole ? canManageRoleAt(selectedRole) : false
  const canManageSelectedRolePermissions = selectedRole ? canManageRolePermissionsAt(selectedRole) : false
  const canAssignSelectedRole = Boolean(selectedRole && selectedRole.name !== '@everyone'
    && (isOwner || (canManageMembers && selectedRoleIndex > highestCurrentRoleIndex)))
  const canGrantRoleToMember = (role: Role) => (
    isOwner || normalizeCommunityPermissions(role.permissions).every((permission) => currentPermissions.has(permission))
  )
  const canAssignRoleToMember = (member: CommunityMember, role: Role) => {
    if (role.name === '@everyone' || (member.uid === community.ownerUid && !isOwner)) return false
    const roleIndex = community.roles.findIndex((item) => item.id === role.id)
    const isAssigned = member.roleIds.includes(role.id)
    return isOwner || (
      canManageMembers
      && roleIndex > highestCurrentRoleIndex
      && (isAssigned || canGrantRoleToMember(role))
    )
  }
  const canAccessSection = (section: ServerSettingsSection) => {
    if (isOwner) return true
    switch (section) {
      case 'overview': return currentPermissions.has('channels.view') || canManageServerSettings
      case 'profile':
      case 'emojis':
      case 'stickers':
      case 'soundboard': return canCustomizeServer
      case 'boosts': return canViewBoostStatus
      case 'roles': return canManageRoles || canManagePermissions
      case 'members': return canViewMembers
      case 'invites': return canManageInvites
      case 'access': return canManageServerSettings
      case 'audit': return canViewAuditLogs
      case 'bans': return canViewBans || canUnbanMembers
    }
  }
  const visibleSettingsGroups = serverSettingsGroups
    .map((group) => ({ ...group, sections: group.sections.filter((section) => canAccessSection(section.id)) }))
    .filter((group) => group.sections.length > 0)
  const visibleRoles = community.roles.filter((role) => (
    `${role.name} ${role.id}`.toLocaleLowerCase().includes(roleSearch.trim().toLocaleLowerCase())
  ))
  const normalizedSelectedRolePermissions = selectedRole
    ? normalizeCommunityPermissions(selectedRole.permissions)
    : []
  const filteredPermissionOptions = permissionOptions.filter((permission) => (
    `${permission.label} ${permission.key} ${permission.description}`
      .toLocaleLowerCase()
      .includes(permissionSearch.trim().toLocaleLowerCase())
  ))
  const visibleRoleMembers = members.filter((member) => (
    `${member.displayName} ${member.username}`.toLocaleLowerCase().includes(roleMemberSearch.trim().toLocaleLowerCase())
  ))
  const selectedRoleMemberCount = selectedRole
    ? members.filter((member) => member.roleIds.includes(selectedRole.id)).length
    : 0
  const earnedBoostLevel = getCommunityBoostLevel(boostStatus.count)
  const activeBoostLevel = Math.min(community.activeBoostLevel ?? 0, earnedBoostLevel)
  const communityBoostLimits = getCommunityBoostLimits(activeBoostLevel)
  const configuredCommunitySounds = community.soundboard
    ?? builtInCommunitySounds.slice(0, 4).map((sound) => sound.id)

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const [loadedMembers, boostStatus] = await Promise.all([
          canViewMembers ? fetchFirebaseCommunityMembers(community.id) : Promise.resolve([]),
          canViewBoostStatus ? fetchFirebaseCommunityBoostStatus(community.id) : Promise.resolve({
            boosted: false,
            boostCount: 0,
            count: 0,
            available: 0,
            spent: 0,
            total: 0,
          }),
        ])
        if (!active) return
        setMembers(loadedMembers)
        setBoostStatus(boostStatus)
        const [loadedInvites, loadedBans, loadedLogs] = await Promise.all([
          canManageInvites ? fetchFirebaseCommunityInvites(community.id) : Promise.resolve([]),
          canViewBans || canUnbanMembers ? fetchFirebaseCommunityBans(community.id) : Promise.resolve([]),
          canViewAuditLogs ? fetchFirebaseCommunityAuditLogs(community.id) : Promise.resolve([]),
        ])
        if (!active) return
        setInvites(loadedInvites)
        setBans(loadedBans)
        setAuditLogs(loadedLogs)
        setSettingsError('')
      } catch (error) {
        console.error('Impossible de charger les paramètres partagés du serveur.', error)
        if (active) setSettingsError(error instanceof Error ? error.message : 'Impossible de charger les paramètres du serveur.')
      } finally {
        if (active) setDataLoading(false)
      }
    })()
    return () => { active = false }
  }, [
    canManageInvites,
    canUnbanMembers,
    canViewAuditLogs,
    canViewBans,
    canViewBoostStatus,
    canViewMembers,
    community.id,
    community.ownerUid,
  ])

  const update = (changes: Partial<Community>) => onUpdate({ ...community, ...changes })
  const updateMemberList = (change: (current: CommunityMember[]) => CommunityMember[]) => {
    setMembers(change)
    onMembersChange(change)
  }
  const runAction = async (action: () => Promise<void>) => {
    setActionLoading(true)
    setSettingsError('')
    try {
      await action()
    } catch (error) {
      console.error('Impossible d’effectuer cette action sur le serveur.', error)
      setSettingsError(error instanceof Error ? error.message : 'L’action sur le serveur a échoué.')
    } finally {
      setActionLoading(false)
    }
  }

  const addRole = () => {
    const name = roleName.trim()
    if (!name || name === '@everyone' || !canCreateRoles) return
    const everyoneIndex = community.roles.findIndex((role) => role.name === '@everyone')
    const insertionIndex = isOwner
      ? (everyoneIndex === -1 ? community.roles.length : everyoneIndex)
      : Math.max(0, highestCurrentRoleIndex + 1)
    const permissions: Permission[] = isOwner || currentPermissions.has('channels.view') ? ['channels.view'] : []
    const role: Role = {
      id: crypto.randomUUID(),
      name,
      color: hasPremiumRoles ? roleColor : '#9b86ff',
      ...(hasPremiumRoles && roleIcon.trim() ? { icon: roleIcon.trim() } : {}),
      permissions: canManagePermissions ? permissions : [],
    }
    const roles = [...community.roles]
    roles.splice(insertionIndex, 0, role)
    update({ roles })
    setSelectedRoleId(role.id)
    setRoleName('')
  }

  const updateSelectedRole = (updated: Role) => {
    if (canManageRoleAt(updated)) update({ roles: community.roles.map((role) => role.id === updated.id ? updated : role) })
  }

  const updateCommunityRolePermissions = (updated: Role) => {
    if (canManageRolePermissionsAt(updated)) {
      update({ roles: community.roles.map((role) => role.id === updated.id ? updated : role) })
    }
  }

  const removeRole = (roleId: string) => {
    const role = community.roles.find((item) => item.id === roleId)
    if (!role || role.name === '@everyone' || !canManageRoleAt(role)) return
    if (!window.confirm(`Supprimer le rôle « ${role.name} » ?`)) return
    const remaining = community.roles.filter((role) => role.id !== roleId)
    update({ roles: remaining })
    setSelectedRoleId(remaining[0]?.id ?? '')
    setRoleEditorTab('permissions')
  }

  const moveRole = (roleId: string, targetRoleId: string) => {
    const from = community.roles.findIndex((role) => role.id === roleId)
    const target = community.roles.findIndex((role) => role.id === targetRoleId)
    const movingRole = community.roles[from]
    const targetRole = community.roles[target]
    if (from < 0 || target < 0 || !movingRole || !targetRole
      || movingRole.name === '@everyone'
      || targetRole.name === '@everyone'
      || !canManageRoleAt(movingRole)
      || (!isOwner && target <= highestCurrentRoleIndex)) return
    const roles = [...community.roles]
    roles.splice(from, 1)
    roles.splice(target, 0, movingRole)
    update({ roles })
  }

  const toggleMemberRole = (member: CommunityMember, assigned: boolean) => {
    if (!selectedRole || !canAssignSelectedRole || (!assigned && !canGrantRoleToMember(selectedRole))
      || (member.uid === community.ownerUid && !isOwner)) return
    const roleIds = assigned
      ? [...member.roleIds, selectedRole.id]
      : member.roleIds.filter((id) => id !== selectedRole.id)
    void runAction(async () => {
      await updateFirebaseCommunityMemberRoles(community.id, member.uid, roleIds)
      updateMemberList((current) => current.map((item) => item.uid === member.uid ? { ...item, roleIds } : item))
    })
  }

  const canGrantPermission = (permission: Permission) => isOwner || currentPermissions.has(permission)
  const updateRolePermissions = (keys: readonly Permission[], enabled: boolean) => {
    if (!selectedRole || !canManageSelectedRolePermissions) return
    const permissions = new Set(normalizedSelectedRolePermissions)
    if (enabled) {
      keys.filter(canGrantPermission).forEach((permission) => permissions.add(permission))
    } else {
      keys.forEach((permission) => permissions.delete(permission))
    }
    updateCommunityRolePermissions({ ...selectedRole, permissions: [...permissions] })
  }
  const resetSelectedRolePermissions = () => {
    if (!selectedRole || !canManageSelectedRolePermissions) return
    const everyone = community.roles.find((role) => role.name === '@everyone')
    const permissions = normalizeCommunityPermissions(everyone?.permissions ?? []).filter(canGrantPermission)
    updateCommunityRolePermissions({ ...selectedRole, permissions })
  }

  const createInvite = () => runAction(async () => {
    const invite = await createFirebaseCommunityInvite(community.id)
    setInvites((current) => [invite, ...current])
  })

  const changeBoostAllocation = (boosted: boolean) => runAction(async () => {
    const status = await setFirebaseCommunityBoost(community.id, boosted)
    setBoostStatus(status)
    onBoostStatusChange(status)
  })

  const changeCommunityImage = (kind: 'icon' | 'serverBanner', file: File | undefined) => {
    if (!file) return
    void runAction(async () => {
      const source = await readImageFile(file)
      const isBanner = kind === 'serverBanner'
      const image = await optimizeImage(
        source,
        isBanner ? 1600 : 256,
        isBanner ? 60_000 : 25_000,
        isBanner
          ? 'Cette bannière reste trop volumineuse après optimisation.'
          : 'Cette icône reste trop volumineuse après optimisation.',
      )
      update(isBanner ? { serverBanner: image } : { icon: image })
    })
  }

  const pageTitle = serverSettingsGroups.flatMap((group) => group.sections)
    .find((section) => section.id === selectedSection)?.label ?? community.name

  return (
    <div className="server-settings-layout">
      <aside className="server-settings-sidebar">
        <div className="server-settings-sidebar-heading"><Settings size={15} /><span>Paramètres du serveur</span></div>
        <p className="server-settings-nav-label">{community.name}</p>
        <nav aria-label="Paramètres du serveur">
          {visibleSettingsGroups.map((group) => (
            <section className="server-settings-nav-group" key={group.label}>
              <p>{group.label}</p>
              {group.sections.map((section) => (
                <button key={section.id} className={selectedSection === section.id ? 'selected' : ''} onClick={() => setSelectedSection(section.id)}>
                  {section.id === 'overview' ? <Settings size={14} />
                    : section.id === 'boosts' ? <Zap size={14} />
                      : section.id === 'roles' || section.id === 'members' ? <Users size={14} />
                        : section.id === 'bans' ? <Ban size={14} />
                          : section.id === 'soundboard' ? <Volume2 size={14} />
                            : section.id === 'invites' ? <Copy size={14} />
                              : section.id === 'access' || section.id === 'audit' ? <Shield size={14} />
                                : <Sparkles size={14} />}
                  {section.label}
                </button>
              ))}
            </section>
          ))}
        </nav>
      </aside>
      <main className="server-settings-main">
        <header className="server-settings-topbar"><span>{community.name}</span>{showStaffButton && <button className="staff-open-button" onClick={onOpenStaff}><Shield size={15} /> Panel Staff</button>}</header>
        <div className="server-settings-page">
          <header className="server-settings-heading">
            <div><small>PARAMÈTRES DU SERVEUR</small><h1>{pageTitle}</h1></div>
            {isOwner && <button className="danger-button" onClick={onDelete}>Supprimer le serveur</button>}
          </header>
          {(syncError || settingsError) && <p className="server-settings-error" role="alert">{syncError || settingsError}</p>}
          {dataLoading && <p className="server-settings-note" role="status">Chargement des données partagées…</p>}
          {!dataLoading && !canAccessSection(selectedSection)
            && <p className="server-settings-note" role="alert">Ton rôle ne permet pas d’accéder à cette rubrique.</p>}

          {selectedSection === 'overview' && canAccessSection('overview') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading"><div><h2>Général</h2><p>Informations partagées et salons de ce serveur.</p></div><b>{community.channels.length} salons{canViewMembers ? ` · ${members.length} membres` : ''}</b></div>
              <label className="server-name-field"><span>Nom du serveur</span><input disabled={!canManageServerSettings} value={community.name} maxLength={50} onChange={(event) => update({ name: event.target.value })} /></label>
              <div className="server-channel-actions">
                <button disabled={!canCreateChannels} onClick={() => onCreateChannel('text')}><Hash size={15} /> Ajouter un salon textuel</button>
                <button disabled={!canCreateChannels} onClick={() => onCreateChannel('voice')}><Volume2 size={15} /> Ajouter un salon vocal</button>
              </div>
            </section>
          )}

          {selectedSection === 'profile' && canAccessSection('profile') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading"><div><h2>Profil de la communauté</h2><p>Définis le texte et le tag qui identifient le serveur dans NovaCord.</p></div></div>
              <div className="community-profile-images">
                <article>
                  <div className="community-image-preview community-icon-preview" style={{ backgroundColor: community.color }}>
                    {community.icon ? <img src={community.icon} alt="" /> : community.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div><strong>Icône du serveur</strong><small>Disponible pour tous les serveurs, sans boost.</small></div>
                  <label className="server-settings-action">Choisir une image
                    <input type="file" accept="image/*" disabled={!canCustomizeServer || actionLoading} onChange={(event) => {
                      const file = event.target.files?.[0]
                      event.target.value = ''
                      changeCommunityImage('icon', file)
                    }} />
                  </label>
                  {community.icon && <button className="server-image-remove" disabled={!canCustomizeServer || actionLoading} onClick={() => update({ icon: undefined })}>Supprimer</button>}
                </article>
                <article>
                  {community.serverBanner
                    ? <div className="community-image-preview community-banner-preview"><img src={community.serverBanner} alt="" /></div>
                    : <div className="community-image-preview community-banner-preview community-banner-placeholder"><span>Bannière</span></div>}
                  <div>
                    <strong>Bannière du serveur</strong>
                    <small>{activeBoostLevel >= 3 ? 'Débloquée au niveau 3.' : 'Débloquée au niveau 3, à partir de 14 boosts.'}</small>
                  </div>
                  <label className="server-settings-action">Choisir une image
                    <input type="file" accept="image/*" disabled={!canCustomizeServer || actionLoading || activeBoostLevel < 3} onChange={(event) => {
                      const file = event.target.files?.[0]
                      event.target.value = ''
                      changeCommunityImage('serverBanner', file)
                    }} />
                  </label>
                  {community.serverBanner && <button className="server-image-remove" disabled={!canCustomizeServer || actionLoading} onClick={() => update({ serverBanner: undefined })}>Supprimer</button>}
                </article>
              </div>
              <label className="server-settings-field"><span>Description</span><textarea disabled={!canCustomizeServer} maxLength={300} value={community.description ?? ''} onChange={(event) => update({ description: event.target.value })} /></label>
              <label className="server-settings-field"><span>Tag (4 caractères maximum)</span><input disabled={!canCustomizeServer} maxLength={4} value={community.tag ?? ''} onChange={(event) => update({ tag: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} /></label>
              <p className="server-settings-note">Le tag est enregistré avec le serveur; chaque membre choisit séparément de l’afficher sur son profil.</p>
            </section>
          )}

          {selectedSection === 'boosts' && canAccessSection('boosts') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading">
                <div>
                  <h2>Boosts du serveur</h2>
                  <p>Répartis tes boosts Nitro entre tes serveurs pour débloquer des avantages.</p>
                </div>
                <b>{boostStatus.count} boost{boostStatus.count === 1 ? '' : 's'} sur ce serveur</b>
              </div>
              <div className="server-boost-objective">
                <div><strong>Progression vers l’objectif</strong><span>{boostStatus.count} / {COMMUNITY_BOOST_GOAL} boosts</span></div>
                <div className="server-boost-progress" role="progressbar" aria-label="Progression des boosts du serveur" aria-valuemin={0} aria-valuemax={COMMUNITY_BOOST_GOAL} aria-valuenow={Math.min(boostStatus.count, COMMUNITY_BOOST_GOAL)}>
                  <span style={{ width: `${Math.min(100, boostStatus.count / COMMUNITY_BOOST_GOAL * 100)}%` }} />
                </div>
              </div>
              <div className="server-boost-inventory" aria-label="Solde des boosts Nitro">
                <div><strong>{boostStatus.available}</strong><span>Boosts disponibles</span></div>
                <div><strong>{boostStatus.spent}</strong><span>Boosts attribués</span></div>
                <div><strong>{boostStatus.total}</strong><span>Quota Nitro</span></div>
              </div>
              <div className="server-boost-levels">
                {COMMUNITY_BOOST_TIERS.map((tier) => {
                  const unlocked = boostStatus.count >= tier.requiredBoosts
                  const activated = unlocked && activeBoostLevel >= tier.level
                  const missingBoosts = tier.requiredBoosts - boostStatus.count
                  return (
                    <article key={tier.level} className={activated ? 'active' : ''}>
                      <div className="server-boost-tier-heading">
                        <strong>Niveau {tier.level}</strong>
                        <span>{tier.requiredBoosts} boosts requis</span>
                      </div>
                      <ul>{tier.perks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
                      {canManageServerSettings
                        ? <button disabled={actionLoading || !unlocked || activated} onClick={() => update({ activeBoostLevel: tier.level })}>
                          {activated ? 'Niveau activé' : unlocked ? 'Activer ce niveau' : `Encore ${missingBoosts} boost${missingBoosts === 1 ? '' : 's'} nécessaire${missingBoosts === 1 ? '' : 's'}`}
                        </button>
                        : <span className="server-boost-tier-state">{activated ? 'Niveau activé' : unlocked ? 'À activer par un administrateur' : `Encore ${missingBoosts} boost${missingBoosts === 1 ? '' : 's'} nécessaire${missingBoosts === 1 ? '' : 's'}`}</span>}
                    </article>
                  )
                })}
              </div>
              <div className="server-boost-actions">
                <button className="server-settings-action" disabled={actionLoading || boostStatus.available === 0} onClick={() => void changeBoostAllocation(true)}>Attribuer un boost</button>
                <button className="server-settings-action" disabled={actionLoading || boostStatus.boostCount === 0} onClick={() => void changeBoostAllocation(false)}>Retirer un boost</button>
              </div>
              <p className="server-settings-note">Ton quota dépend de ton offre Nitro : Kaitoune inclut 1 boost, Deluxe 2 et Perqui 3. Tu peux les répartir entre plusieurs serveurs.</p>
            </section>
          )}

          {selectedSection === 'emojis' && canAccessSection('emojis') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading"><div><h2>Émojis personnalisés</h2><p>Les émojis texte sont partagés avec les membres. Les fichiers d’image ne sont pas activés.</p></div><b>{community.emojis?.length ?? 0} / {communityBoostLimits.emojiLimit}</b></div>
              {canCustomizeServer && <form className="server-settings-inline-form" onSubmit={(event) => {
                event.preventDefault()
                const name = emojiName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_')
                if (!name || !emojiValue.trim() || (community.emojis?.length ?? 0) >= communityBoostLimits.emojiLimit) return
                update({ emojis: [...(community.emojis ?? []), { id: crypto.randomUUID(), name, value: emojiValue.trim().slice(0, 8) }] })
                setEmojiName('')
                setEmojiValue('')
              }}>
                <input aria-label="Nom de l’émoji" placeholder="nom_emoji" maxLength={32} value={emojiName} onChange={(event) => setEmojiName(event.target.value)} />
                <input aria-label="Caractère émoji" placeholder="🙂" maxLength={8} value={emojiValue} onChange={(event) => setEmojiValue(event.target.value)} />
                <button disabled={!emojiName.trim() || !emojiValue.trim()}><Plus size={15} /> Ajouter</button>
              </form>}
              <div className="server-settings-list">
                {(community.emojis ?? []).map((emoji) => <article key={emoji.id}><strong>{emoji.value}</strong><span>:{emoji.name}:</span>{canCustomizeServer && <button onClick={() => update({ emojis: community.emojis?.filter((item) => item.id !== emoji.id) })}>Supprimer</button>}</article>)}
              </div>
            </section>
          )}

          {selectedSection === 'stickers' && canAccessSection('stickers') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading"><div><h2>Autocollants</h2><p>Ajoute des images publiques sécurisées en HTTPS; les fichiers importés ne sont pas stockés.</p></div><b>{community.stickers?.length ?? 0} / {communityBoostLimits.stickerLimit}</b></div>
              {canCustomizeServer && <form className="server-settings-inline-form" onSubmit={(event) => {
                event.preventDefault()
                const name = stickerName.trim()
                let urlIsSecure = false
                try { urlIsSecure = new URL(stickerUrl).protocol === 'https:' } catch { urlIsSecure = false }
                if (!name || !urlIsSecure || (community.stickers?.length ?? 0) >= communityBoostLimits.stickerLimit) return
                update({ stickers: [...(community.stickers ?? []), { id: crypto.randomUUID(), name: name.slice(0, 32), url: stickerUrl }] })
                setStickerName('')
                setStickerUrl('')
              }}>
                <input aria-label="Nom de l’autocollant" placeholder="Nom" maxLength={32} value={stickerName} onChange={(event) => setStickerName(event.target.value)} />
                <input aria-label="URL HTTPS de l’image" placeholder="https://…" type="url" value={stickerUrl} onChange={(event) => setStickerUrl(event.target.value)} />
                <button disabled={!stickerName.trim() || !stickerUrl.trim()}><Plus size={15} /> Ajouter</button>
              </form>}
              <div className="server-settings-list">
                {(community.stickers ?? []).map((sticker) => <article key={sticker.id}><img className="server-sticker-preview" src={sticker.url} alt="" /><span>{sticker.name}</span>{canCustomizeServer && <button onClick={() => update({ stickers: community.stickers?.filter((item) => item.id !== sticker.id) })}>Supprimer</button>}</article>)}
              </div>
            </section>
          )}

          {selectedSection === 'soundboard' && canAccessSection('soundboard') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading"><div><h2>Soundboard du serveur</h2><p>Choisis les sons intégrés que les membres peuvent diffuser dans un salon vocal.</p></div><b>{configuredCommunitySounds.length} / {communityBoostLimits.soundboardSlots}</b></div>
              {builtInCommunitySounds.map((sound) => {
                const enabled = configuredCommunitySounds.includes(sound.id)
                return <label className="permission-option" key={sound.id}><span><b>{sound.label}</b><small>Son intégré NovaCord</small></span><input type="checkbox" disabled={!canCustomizeServer || (!enabled && configuredCommunitySounds.length >= communityBoostLimits.soundboardSlots)} checked={enabled} onChange={() => update({ soundboard: enabled
                  ? configuredCommunitySounds.filter((id) => id !== sound.id)
                  : [...configuredCommunitySounds, sound.id] })} /></label>
              })}
              <p className="server-settings-note">Les clips ajoutés localement dans un appel ne sont pas partagés entre les membres.</p>
            </section>
          )}

          {selectedSection === 'roles' && canAccessSection('roles') && (
            <section className="server-settings-card roles-card">
              <div className="roles-page-heading">
                <div><h2>Rôles</h2><p>Organisez les rôles, leurs permissions et leurs membres.</p></div>
                <span>{community.roles.length} rôle{community.roles.length === 1 ? '' : 's'} · {members.length} membres</span>
              </div>
              <div className="roles-editor">
                <aside className="roles-list">
                  <div className="roles-list-heading"><h3>Liste des rôles</h3><span>{community.roles.length}</span></div>
                  <p className="role-order-hint">Le haut de la liste est prioritaire. @everyone reste au bas de la hiérarchie.</p>
                  <label className="roles-search"><Search size={15} /><input value={roleSearch} onChange={(event) => setRoleSearch(event.target.value)} placeholder="Rechercher un rôle…" aria-label="Rechercher un rôle" /></label>
                  <div className="roles-list-items">
                    {visibleRoles.map((role) => {
                      const index = community.roles.findIndex((item) => item.id === role.id)
                      const previousRole = community.roles[index - 1]
                      const nextRole = community.roles[index + 1]
                      const memberCount = members.filter((member) => member.roleIds.includes(role.id)).length
                      const canMove = canManageRoleAt(role) && role.name !== '@everyone'
                      return (
                        <div
                          key={role.id}
                          className={`role-list-item${selectedRoleId === role.id ? ' selected' : ''}${draggedRoleId === role.id ? ' dragging' : ''}`}
                          draggable={canMove}
                          onDragStart={() => setDraggedRoleId(role.id)}
                          onDragOver={(event) => event.preventDefault()}
                          onDrop={(event) => {
                            event.preventDefault()
                            if (draggedRoleId) moveRole(draggedRoleId, role.id)
                            setDraggedRoleId('')
                          }}
                          onDragEnd={() => setDraggedRoleId('')}
                        >
                          <button
                            type="button"
                            className="role-list-select"
                            aria-pressed={selectedRoleId === role.id}
                            onClick={() => { setSelectedRoleId(role.id); setRoleEditorTab('permissions') }}
                          >
                            {canMove && <GripVertical size={15} aria-hidden="true" />}
                            <span className="role-list-icon" style={{ backgroundColor: hasPremiumRoles ? role.color : '#806cff' }}>{hasPremiumRoles && role.icon ? role.icon : <Shield size={14} />}</span>
                            <span className="role-list-copy"><b>{role.name}</b><small>{dataLoading ? '…' : `${memberCount} membre${memberCount === 1 ? '' : 's'}`}</small></span>
                          </button>
                          {canMove && (
                            <div className="role-order-actions">
                              <button type="button" aria-label={`Monter ${role.name}`} title="Monter dans la hiérarchie" disabled={!previousRole || previousRole.name === '@everyone' || (!isOwner && community.roles.findIndex((item) => item.id === previousRole?.id) <= highestCurrentRoleIndex)} onClick={() => previousRole && moveRole(role.id, previousRole.id)}><ChevronUp size={14} /></button>
                              <button type="button" aria-label={`Descendre ${role.name}`} title="Descendre dans la hiérarchie" disabled={!nextRole || nextRole.name === '@everyone' || (!isOwner && community.roles.findIndex((item) => item.id === nextRole?.id) <= highestCurrentRoleIndex)} onClick={() => nextRole && moveRole(role.id, nextRole.id)}><ChevronDown size={14} /></button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                    {visibleRoles.length === 0 && <p className="roles-empty">Aucun rôle ne correspond à cette recherche.</p>}
                  </div>
                  {canCreateRoles && <form className="role-create-form" onSubmit={(event) => { event.preventDefault(); addRole() }}>
                    <input value={roleName} maxLength={32} onChange={(event) => setRoleName(event.target.value)} placeholder="Nom du nouveau rôle" aria-label="Nom du nouveau rôle" />
                    {hasPremiumRoles && <>
                      <input className="role-color-input" type="color" value={roleColor} aria-label="Couleur premium du rôle" onChange={(event) => setRoleColor(event.target.value)} />
                      <input className="role-icon-input" value={roleIcon} maxLength={4} onChange={(event) => setRoleIcon(event.target.value)} placeholder="★" aria-label="Icône du rôle" />
                    </>}
                    <button type="submit" disabled={!roleName.trim() || roleName.trim() === '@everyone' || community.roles.length >= 100}><Plus size={15} /> Créer</button>
                  </form>}
                </aside>
                {selectedRole ? (
                  <div className="roles-detail">
                    <header className="role-detail-heading">
                      <span className="role-detail-icon" style={{ color: hasPremiumRoles ? selectedRole.color : '#aa99ff', backgroundColor: `${hasPremiumRoles ? selectedRole.color : '#806cff'}22` }}>{hasPremiumRoles && selectedRole.icon ? selectedRole.icon : <Shield size={21} />}</span>
                      <span><small>HIÉRARCHIE · {selectedRoleIndex + 1}</small><h3>{selectedRole.name}</h3><small>{selectedRoleMemberCount} membre{selectedRoleMemberCount === 1 ? '' : 's'}</small></span>
                      {selectedRole.name !== '@everyone' && <button type="button" className="role-delete" disabled={!canManageSelectedRole} onClick={() => removeRole(selectedRole.id)} title="Supprimer le rôle"><Trash2 size={15} /> Supprimer</button>}
                    </header>
                    <nav className="role-editor-tabs" aria-label="Édition du rôle">
                      <button type="button" className={roleEditorTab === 'permissions' ? 'selected' : ''} onClick={() => setRoleEditorTab('permissions')}><Shield size={14} /> Permissions</button>
                      {canViewMembers && <button type="button" className={roleEditorTab === 'members' ? 'selected' : ''} onClick={() => setRoleEditorTab('members')}><Users size={14} /> Membres <span>{selectedRoleMemberCount}</span></button>}
                    </nav>
                    {roleEditorTab === 'permissions' || !canViewMembers ? (
                      <>
                        <div className="role-edit-fields">
                          <label>Nom du rôle<input value={selectedRole.name} maxLength={32} disabled={!canManageSelectedRole || selectedRole.name === '@everyone'} onChange={(event) => {
                            if (event.target.value.trim()) updateSelectedRole({ ...selectedRole, name: event.target.value })
                          }} /></label>
                          <label className="role-color-field">Couleur{hasPremiumRoles
                            ? <input type="color" value={selectedRole.color} disabled={!canManageSelectedRole} onChange={(event) => updateSelectedRole({ ...selectedRole, color: event.target.value })} />
                            : <span className="premium-role-note">Nécessite Nitro</span>}</label>
                          <label>Icône{hasPremiumRoles
                            ? <input value={selectedRole.icon ?? ''} maxLength={4} disabled={!canManageSelectedRole} placeholder="Choisir un emoji…" onChange={(event) => updateSelectedRole({ ...selectedRole, icon: event.target.value || undefined })} />
                            : <span className="premium-role-note">Nécessite Nitro</span>}</label>
                        </div>
                        <div className="role-permission-toolbar">
                          <div>
                            <h4>Permissions <small>{normalizedSelectedRolePermissions.length} / {permissionOptions.length} activées</small></h4>
                            <p>Enregistrement automatique. Le Worker vérifie chaque modification.</p>
                          </div>
                          <span>
                            <button type="button" disabled={!canManageSelectedRolePermissions} onClick={() => updateRolePermissions(permissionOptions.map((item) => item.key), true)}><Check size={14} /> Tout activer</button>
                            <button type="button" disabled={!canManageSelectedRolePermissions} onClick={() => updateRolePermissions(permissionOptions.map((item) => item.key), false)}>Tout désactiver</button>
                            <button type="button" disabled={!canManageSelectedRolePermissions} title="Reprendre les permissions de @everyone" onClick={resetSelectedRolePermissions}><RotateCcw size={13} /> Réinitialiser</button>
                          </span>
                        </div>
                        {!isOwner && canManageSelectedRolePermissions && <p className="role-hierarchy-note">Vous pouvez uniquement accorder les permissions que vous possédez déjà. Celles de vos autres rôles se cumulent.</p>}
                        <label className="roles-search permission-search"><Search size={15} /><input value={permissionSearch} onChange={(event) => setPermissionSearch(event.target.value)} placeholder="Rechercher une permission…" aria-label="Rechercher une permission" /></label>
                        <div className="permission-category-grid">
                          {permissionGroups.map((group) => {
                            const Icon = group.icon
                            const options = filteredPermissionOptions.filter((permission) => permission.group === group.id)
                            if (!options.length) return null
                            const allEnabled = options.every((permission) => normalizedSelectedRolePermissions.includes(permission.key))
                            const collapsed = collapsedPermissionGroups.includes(group.id)
                            return (
                              <section className="permission-category" key={group.id}>
                                <header>
                                  <button type="button" className="permission-category-collapse" aria-expanded={!collapsed} onClick={() => setCollapsedPermissionGroups((current) => (
                                    collapsed ? current.filter((id) => id !== group.id) : [...current, group.id]
                                  ))}>
                                    <Icon size={15} /><span><b>{group.label}</b><small>{group.description}</small></span>
                                    <ChevronDown size={14} />
                                  </button>
                                  {!collapsed && <button type="button" className="permission-category-bulk" disabled={!canManageSelectedRolePermissions} onClick={() => updateRolePermissions(options.map((permission) => permission.key), !allEnabled)}>{allEnabled ? 'Tout désactiver' : 'Tout activer'}</button>}
                                </header>
                                {!collapsed && options.map((permission) => {
                                  const checked = normalizedSelectedRolePermissions.includes(permission.key)
                                  const inheritedFrom = isOwner
                                    ? ['OWNER']
                                    : community.roles.filter((role) => (
                                      currentRoleIds.has(role.id) && hasCommunityPermission(role.permissions, permission.key)
                                    )).map((role) => role.name)
                                  return <label className="role-permission-option" key={permission.key}>
                                    <span>
                                      <b>{permission.label}</b>
                                      <small>{permission.description}</small>
                                      {inheritedFrom.length > 0 && <small className="role-permission-inherited">Vous la possédez via : {inheritedFrom.join(', ')}</small>}
                                    </span>
                                    <input type="checkbox" disabled={!canManageSelectedRolePermissions || (!checked && !canGrantPermission(permission.key))} checked={checked} onChange={() => updateRolePermissions([permission.key], !checked)} />
                                  </label>
                                })}
                              </section>
                            )
                          })}
                          {!filteredPermissionOptions.length && <p className="roles-empty">Aucune permission ne correspond à cette recherche.</p>}
                        </div>
                      </>
                    ) : (
                      <section className="role-members-panel">
                        <div className="role-members-heading"><div><h4>Membres avec ce rôle</h4><p>Attribuez ou retirez ce rôle via les autorisations du serveur.</p></div><b>{selectedRoleMemberCount} / {members.length}</b></div>
                        <label className="roles-search role-member-search"><Search size={15} /><input value={roleMemberSearch} onChange={(event) => setRoleMemberSearch(event.target.value)} placeholder="Rechercher un membre…" aria-label="Rechercher un membre" /></label>
                        <div className="role-members-list">
                          {visibleRoleMembers.map((member) => {
                            const assigned = member.roleIds.includes(selectedRole.id)
                            return <label className="role-member-row" key={member.uid}>
                              <span className="role-member-avatar">{member.displayName.slice(0, 1).toUpperCase()}</span>
                              <span><b>{member.displayName}</b><small>@{member.username}</small></span>
                              {member.uid === community.ownerUid && <ServerOwnerBadge />}
                              <input type="checkbox" checked={assigned} disabled={!canAssignRoleToMember(member, selectedRole) || actionLoading} onChange={(event) => toggleMemberRole(member, event.target.checked)} aria-label={`${assigned ? 'Retirer' : 'Attribuer'} ${selectedRole.name} à ${member.displayName}`} />
                            </label>
                          })}
                          {!visibleRoleMembers.length && <p className="roles-empty">{dataLoading ? 'Chargement des membres…' : 'Aucun membre ne correspond à cette recherche.'}</p>}
                        </div>
                        {!canAssignSelectedRole && selectedRole.name !== '@everyone' && <p className="role-hierarchy-note">Vous devez posséder « Gérer les rôles des membres » et avoir un rang supérieur pour attribuer ce rôle.</p>}
                      </section>
                    )}
                  </div>
                ) : <div className="permissions-empty">Aucun rôle à afficher.</div>}
              </div>
            </section>
          )}

          {selectedSection === 'members' && canAccessSection('members') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading"><div><h2>Membres du serveur</h2><p>Les rôles et actions sont appliqués par le Worker.</p></div><b>{members.length} membres</b></div>
              <div className="server-settings-list">
                {members.map((member) => <article className="server-member-row" key={member.uid}>
                  <ProfileAvatar
                    image={memberProfiles[member.uid]?.avatar ?? (member.uid === currentUid ? currentAvatar : '')}
                    overlay={memberProfiles[member.uid]?.avatarOverlay ?? ''}
                    frame={memberProfiles[member.uid]?.avatarFrame ?? 'none'}
                    effect={memberProfiles[member.uid]?.avatarEffect ?? 'none'}
                    effectColor={memberProfiles[member.uid]?.effectColor ?? '#8e7bff'}
                    avatarScale={memberProfiles[member.uid]?.avatarScale ?? 1}
                    avatarPositionX={memberProfiles[member.uid]?.avatarPositionX ?? 50}
                    avatarPositionY={memberProfiles[member.uid]?.avatarPositionY ?? 50}
                    fallback={(memberProfiles[member.uid]?.name ?? member.displayName).slice(0, 2).toUpperCase()}
                    className="server-member-row-avatar"
                    backgroundColor={community.color}
                  />
                  <div>
                    <span className="server-member-name-line">
                      <strong style={nicknameTextStyle(
                        memberProfiles[member.uid]?.nameStyle ?? 'normal',
                        memberProfiles[member.uid]?.nameColor,
                        memberProfiles[member.uid]?.nameSize,
                        memberProfiles[member.uid]?.nameWeight,
                        memberProfiles[member.uid]?.nameEffect,
                        memberProfiles[member.uid]?.nameGradientEnd,
                      )}>{memberProfiles[member.uid]?.name ?? member.displayName}</strong>
                      {member.uid === community.ownerUid && <ServerOwnerBadge />}
                    </span>
                    <small>@{memberProfiles[member.uid]?.handle ?? member.username} · {member.uid.slice(0, 12)}</small>
                    <span className="server-member-assigned-roles">
                      {community.roles.filter((role) => role.name !== '@everyone' && member.roleIds.includes(role.id)).map((role) => (
                        <span className="server-member-role-chip" key={role.id} style={{ color: role.color, '--role-color': role.color } as CSSProperties}>
                          {role.icon && <i>{role.icon}</i>}{role.name}
                        </span>
                      ))}
                    </span>
                  </div>
                  {canManageMembers && (member.uid !== community.ownerUid || isOwner) && <div className="server-member-role-list">
                    <small>Rôles du membre · coche pour attribuer</small>
                    {community.roles.map((role) => <label key={role.id}><input type="checkbox" disabled={actionLoading || !canAssignRoleToMember(member, role)} checked={member.roleIds.includes(role.id)} onChange={(event) => {
                      const roleIds = event.target.checked ? [...member.roleIds, role.id] : member.roleIds.filter((id) => id !== role.id)
                      void runAction(async () => {
                        await updateFirebaseCommunityMemberRoles(community.id, member.uid, roleIds)
                        updateMemberList((current) => current.map((item) => item.uid === member.uid ? { ...item, roleIds } : item))
                      })
                    }} />{role.name}</label>)}
                  </div>}
                  {(canKickMembers || canBanMembers) && member.uid !== community.ownerUid && <div className="server-member-actions">
                    {canKickMembers && <button disabled={actionLoading} onClick={() => void runAction(async () => {
                      await kickFirebaseCommunityMember(community.id, member.uid)
                      updateMemberList((current) => current.filter((item) => item.uid !== member.uid))
                    })}>Expulser</button>}
                    {canBanMembers && <button disabled={actionLoading} onClick={() => void runAction(async () => {
                      await banFirebaseCommunityMember(community.id, member.uid, 'Banni depuis les paramètres du serveur.')
                      updateMemberList((current) => current.filter((item) => item.uid !== member.uid))
                      if (canViewBans || canUnbanMembers) setBans(await fetchFirebaseCommunityBans(community.id))
                    })}>Bannir</button>}
                  </div>}
                </article>)}
              </div>
            </section>
          )}

          {selectedSection === 'invites' && canAccessSection('invites') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading"><div><h2>Invitations</h2><p>Les liens expirent après 7 jours et peuvent être révoqués ici.</p></div></div>
              {canManageInvites && <button className="server-settings-action" disabled={actionLoading} onClick={() => void createInvite()}><Plus size={15} /> Créer une invitation</button>}
              <div className="server-settings-list">
                {invites.map((invite) => <article key={invite.code}>
                  <strong>{invite.code}</strong><span>Expire le {new Date(invite.expires_at).toLocaleDateString('fr-FR')}</span><span>{invite.uses} utilisation(s) · {invite.max_uses >= 2_147_483_647 ? 'illimitée' : `max. ${invite.max_uses}`}</span>
                  <button disabled={actionLoading || invite.revoked === 1} onClick={() => void runAction(async () => {
                    await navigator.clipboard.writeText(invite.code)
                  })}><Copy size={13} /> Copier</button>
                  {canManageInvites && invite.revoked !== 1 && <button disabled={actionLoading} onClick={() => void runAction(async () => {
                    await revokeFirebaseCommunityInvite(community.id, invite.code)
                    setInvites((current) => current.map((item) => item.code === invite.code ? { ...item, revoked: 1 } : item))
                  })}>Révoquer</button>}
                </article>)}
              </div>
            </section>
          )}

          {selectedSection === 'access' && canAccessSection('access') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading"><div><h2>Règles d’accès</h2><p>Les restrictions sont appliquées lors de l’utilisation d’une invitation.</p></div></div>
              <label className="permission-option"><span><b>Exiger une adresse e-mail vérifiée</b><small>Les nouveaux membres doivent avoir confirmé leur adresse e-mail Firebase.</small></span><input type="checkbox" disabled={!canManageServerSettings} checked={community.access?.requireVerifiedEmail ?? false} onChange={(event) => update({ access: { requireVerifiedEmail: event.target.checked } })} /></label>
              <p className="server-settings-note">Les invitations restent obligatoires pour rejoindre un serveur NovaCord.</p>
            </section>
          )}

          {selectedSection === 'audit' && canAccessSection('audit') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading"><div><h2>Journal du serveur</h2><p>Historique partagé des créations, changements de paramètres et actions de modération.</p></div></div>
              <div className="server-settings-list">
                {auditLogs.map((entry) => <article key={entry.id}><strong>{entry.action}</strong><span>{entry.details}</span><small>{entry.actorUid.slice(0, 12)} · {new Date(entry.createdAt).toLocaleString('fr-FR')}</small></article>)}
                {!auditLogs.length && !dataLoading && <p className="server-settings-note">Aucune action enregistrée.</p>}
              </div>
            </section>
          )}

          {selectedSection === 'bans' && canAccessSection('bans') && (
            <section className="server-settings-card">
              <div className="server-settings-card-heading"><div><h2>Membres bannis</h2><p>Les membres bannis ne peuvent plus rejoindre ce serveur.</p></div><b>{bans.length} bannissement(s)</b></div>
              <div className="server-settings-list">
                {bans.map((ban) => <article key={ban.uid}><strong>{ban.uid.slice(0, 12)}…</strong><span>{ban.reason}</span><small>{new Date(ban.createdAt).toLocaleString('fr-FR')}</small>{canUnbanMembers && <button disabled={actionLoading} onClick={() => void runAction(async () => {
                  await unbanFirebaseCommunityMember(community.id, ban.uid)
                  setBans((current) => current.filter((item) => item.uid !== ban.uid))
                })}>Débannir</button>}</article>)}
                {!bans.length && !dataLoading && <p className="server-settings-note">Aucun membre banni.</p>}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

type Profile = { name: string; handle: string; about: string; status: string; serverTag: string; level: number }
type ProfileDraftSnapshot = Pick<Profile, 'name' | 'about' | 'status' | 'level'> & { appearance: ProfileAppearance }

function createProfileDraftSnapshot(profile: Profile, appearance: ProfileAppearance): ProfileDraftSnapshot {
  return {
    name: profile.name,
    about: profile.about,
    status: profile.status,
    level: profile.level,
    appearance,
  }
}

function SettingsView({
  profile,
  onProfileChange,
  onUpdateUsername,
  authUser,
  appearance,
  onAppearanceChange,
  profileSyncReady,
  profileAutoSave,
  profileSaveState,
  profileSaveError,
  profileHasUnsavedChanges,
  onProfileAutoSaveChange,
  onSaveProfile,
  onRestoreProfileDraft,
  textZoom,
  onTextZoomChange,
  communities,
  friends,
  friendsCount,
  nitroPlan,
  hideFromSearch,
  onUpdateProfileSearchVisibility,
  nitroIsFree,
  nitroHasStripeCustomer,
  nitroSubscriptionLoading,
  nitroBillingError,
  nitroBillingNotice,
  nitroBillingAction,
  onStartNitroCheckout,
  onManageNitroSubscription,
  onRefreshNitroSubscription,
  profileId,
  publicId,
  isOwner,
  canManageBadges,
  canManageStaffBadges,
  canDeleteAnyServer,
  onDeleteAnyCommunity,
  earnedBadges,
  onAssignBadge,
  boostedServerIds,
  communityBoostStatuses,
  communitySyncError,
  onBoostedServerChange,
  blockedUserIds,
  onBlockUser,
  onUnblockUser,
  presenceStatus,
  onClose,
}: {
  profile: Profile
  onProfileChange: (profile: Profile) => void
  onUpdateUsername: (username: string) => Promise<string>
  authUser: LocalAccount
  appearance: ProfileAppearance
  onAppearanceChange: Dispatch<SetStateAction<ProfileAppearance>>
  profileSyncReady: boolean
  profileAutoSave: boolean
  profileSaveState: 'loading' | 'saved' | 'saving' | 'unsaved' | 'error'
  profileSaveError: string
  profileHasUnsavedChanges: boolean
  onProfileAutoSaveChange: (enabled: boolean) => void
  onSaveProfile: () => Promise<boolean>
  onRestoreProfileDraft: () => void
  textZoom: number
  onTextZoomChange: (zoom: number) => void
  communities: Community[]
  friends: Friend[]
  friendsCount: number
  nitroPlan: NitroPlan | null
  hideFromSearch: boolean
  onUpdateProfileSearchVisibility: (hide: boolean) => Promise<void>
  nitroIsFree: boolean
  nitroHasStripeCustomer: boolean
  nitroSubscriptionLoading: boolean
  nitroBillingError: string
  nitroBillingNotice: string
  nitroBillingAction: NitroPlan | 'portal' | null
  onStartNitroCheckout: (plan: NitroPlan) => void
  onManageNitroSubscription: () => void
  onRefreshNitroSubscription: () => void
  profileId: string
  publicId: string
  isOwner: boolean
  canManageBadges: boolean
  canManageStaffBadges: boolean
  canDeleteAnyServer: boolean
  onDeleteAnyCommunity: (communityId: string) => Promise<void>
  earnedBadges: Set<BadgeId>
  onAssignBadge: (targetPublicId: string, badgeId: BadgeId) => Promise<void>
  boostedServerIds: string[]
  communityBoostStatuses: Record<string, CommunityBoostStatus>
  communitySyncError: string
  onBoostedServerChange: (communityId: string, boosted: boolean) => void
  blockedUserIds: string[]
  onBlockUser: (targetUid: string) => Promise<void>
  onUnblockUser: (targetUid: string) => Promise<void>
  presenceStatus: PresenceStatus
  onClose: () => void
}) {
  const [profileSaveToast, setProfileSaveToast] = useState('')
  const profileSaveToastTimer = useRef<number | null>(null)
  const bannerDragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    positionX: number
    positionY: number
    currentX: number
    currentY: number
    overflowX: number
    overflowY: number
  } | null>(null)
  const [bannerImageInfo, setBannerImageInfo] = useState<{ source: string; width: number; height: number } | null>(null)
  const [bannerDragPreview, setBannerDragPreview] = useState<{ x: number; y: number } | null>(null)
  const [isBannerDragging, setIsBannerDragging] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [profileFrames, setProfileFrames] = useState<FirebaseProfileFrame[]>([])
  const [profileFrameError, setProfileFrameError] = useState('')
  const [profileFrameSaving, setProfileFrameSaving] = useState(false)
  const [deletingFrameId, setDeletingFrameId] = useState('')
  const [usernameDraftState, setUsernameDraftState] = useState(() => ({
    source: profile.handle,
    value: profile.handle,
  }))
  const usernameDraft = usernameDraftState.source === profile.handle ? usernameDraftState.value : profile.handle
  const [usernameSaving, setUsernameSaving] = useState(false)
  const [usernameNotice, setUsernameNotice] = useState('')
  const [usernameError, setUsernameError] = useState('')
  const [showProfileEditor, setShowProfileEditor] = useState(false)
  const [profileNavCollapsed, setProfileNavCollapsed] = useState(false)
  const [activeProfileSection, setActiveProfileSection] = useState('profile-section-main')
  const [activeAccountSection, setActiveAccountSection] = useState('account-info')
  const [settingsCategory, setSettingsCategory] = useState<'account' | 'display' | 'privacy' | 'messaging' | 'notifications'>('account')
  const [adminTargetId, setAdminTargetId] = useState(() => isOwner ? publicId : '')
  const [adminBadgeId, setAdminBadgeId] = useState<BadgeId>('admin')
  const [staffBadgeId, setStaffBadgeId] = useState<BadgeId>('admin')
  const [adminNotice, setAdminNotice] = useState('')
  const [officialInviteCode, setOfficialInviteCode] = useState('')
  const [officialInviteError, setOfficialInviteError] = useState('')
  const [officialInviteNotice, setOfficialInviteNotice] = useState('')
  const [communitySearch, setCommunitySearch] = useState('')
  const [communitySearchResults, setCommunitySearchResults] = useState<Community[]>([])
  const [communitySearchError, setCommunitySearchError] = useState('')
  const [communitySearchLoading, setCommunitySearchLoading] = useState(false)
  const [deletingCommunityId, setDeletingCommunityId] = useState('')
  const [hideFromSearchSaving, setHideFromSearchSaving] = useState(false)
  const [hideFromSearchError, setHideFromSearchError] = useState('')

  useEffect(() => {
    if (!canManageBadges) return
    let active = true
    void fetchFirebaseOfficialCommunityInvite()
      .then((code) => {
        if (active) {
          setOfficialInviteCode(code)
          setOfficialInviteError('')
        }
      })
      .catch((error) => {
        if (active) setOfficialInviteError(error instanceof Error ? error.message : 'Impossible de charger le lien officiel.')
      })
    return () => { active = false }
  }, [canManageBadges])

  useEffect(() => {
    const search = communitySearch.trim()
    if (!canDeleteAnyServer || search.length < 2) return
    let active = true
    const timeout = window.setTimeout(() => {
      void searchFirebaseCommunities(search)
        .then((results) => {
          if (active) {
            setCommunitySearchResults(results)
            setCommunitySearchError('')
          }
        })
        .catch((error) => {
          if (active) setCommunitySearchError(error instanceof Error ? error.message : 'Impossible de rechercher les serveurs.')
        })
        .finally(() => {
          if (active) setCommunitySearchLoading(false)
        })
    }, 250)
    return () => {
      active = false
      window.clearTimeout(timeout)
    }
  }, [canDeleteAnyServer, communitySearch])

  useEffect(() => () => {
    if (profileSaveToastTimer.current !== null) window.clearTimeout(profileSaveToastTimer.current)
  }, [])

  useEffect(() => subscribeFirebaseProfileFrames(setProfileFrames, (error) => {
    console.error('Impossible de synchroniser les cadres du profil.', error)
    setProfileFrameError(error.message)
  }), [])

  useEffect(() => {
    if (!appearance.bannerImage) return
    let active = true
    const image = new Image()
    image.onload = () => {
      if (active) setBannerImageInfo({
        source: appearance.bannerImage,
        width: image.naturalWidth,
        height: image.naturalHeight,
      })
    }
    image.onerror = () => {
      if (active) setBannerImageInfo(null)
    }
    image.src = appearance.bannerImage
    return () => {
      active = false
    }
  }, [appearance.bannerImage])

  const activateProfileFrame = (image: string) => {
    if (appearance.avatar.length + appearance.bannerImage.length + image.length > 850_000) {
      setProfileFrameError('Les images du profil dépassent la limite partagée. Réduis ton avatar ou ta bannière.')
      return
    }
    onAppearanceChange((current) => ({ ...current, avatarOverlay: image }))
    setProfileFrameError('')
  }

  const loadImage = (file: File | undefined, key: 'avatar' | 'bannerImage') => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setUploadError('Choisis une image PNG, JPG, WEBP ou GIF.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Choisis une image de moins de 10 Mo.')
      return
    }

    const saveProfileImage = (imageKey: typeof key, image: string) => {
      const next = { ...appearance, [imageKey]: image }
      if (next.avatar.length + next.bannerImage.length + next.avatarOverlay.length > 850_000) {
        setUploadError('Les images du profil dépassent la limite partagée. Réduis une image ou retire l’overlay.')
        return
      }
      onAppearanceChange((current) => ({ ...current, [imageKey]: image }))
      setUploadError('')
    }

    const reader = new FileReader()
    reader.onload = () => {
      const image = reader.result
      if (typeof image !== 'string') {
        setUploadError("L'image n'a pas pu être lue.")
        return
      }

      if (key === 'avatar' && file.type === 'image/gif') {
        if (image.length > 300_000) {
          setUploadError('Le GIF d’avatar doit rester sous 210 Ko pour conserver son animation.')
          return
        }
        saveProfileImage('avatar', image)
        return
      }

      if (key === 'bannerImage' && file.type === 'image/gif') {
        if (image.length > 500_000) {
          setUploadError('Le GIF de bannière doit rester sous 350 Ko pour être partagé et conserver son animation.')
          return
        }
        saveProfileImage('bannerImage', image)
        return
      }

      void optimizeProfileImage(image, key).then((optimizedImage) => {
        saveProfileImage(key, optimizedImage)
      }).catch((error: unknown) => {
        setUploadError(error instanceof Error ? error.message : "L'image n'a pas pu être optimisée.")
      })
    }
    reader.onerror = () => setUploadError("L'image n'a pas pu être chargée.")
    reader.readAsDataURL(file)
  }

  const loadProfileFrame = (file: File | undefined) => {
    if (!file) return
    if (file.type !== 'image/png' && file.type !== 'image/gif') {
      setProfileFrameError('Choisis un cadre au format PNG ou GIF.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setProfileFrameError('Choisis un fichier de moins de 10 Mo.')
      return
    }
    setProfileFrameError('')
    setProfileFrameSaving(true)
    const reader = new FileReader()
    reader.onload = () => {
      const image = reader.result
      if (typeof image !== 'string') {
        setProfileFrameError("L'image n'a pas pu être lue.")
        setProfileFrameSaving(false)
        return
      }
      if (image.length > 100_000) {
        setProfileFrameError('Le cadre PNG/GIF doit rester sous 70 Ko.')
        setProfileFrameSaving(false)
        return
      }
      const frameName = file.name.replace(/\.[^.]+$/, '').trim().slice(0, 40) || 'Cadre personnalisé'
      void addFirebaseProfileFrame(frameName, image).then((frame) => {
        setProfileFrames((current) => current.some((saved) => saved.id === frame.id) ? current : [frame, ...current])
        activateProfileFrame(frame.image)
      }).catch((error: unknown) => {
        setProfileFrameError(error instanceof Error ? error.message : 'Impossible d’ajouter ce cadre.')
      }).finally(() => setProfileFrameSaving(false))
    }
    reader.onerror = () => {
      setProfileFrameError("L'image n'a pas pu être lue.")
      setProfileFrameSaving(false)
    }
    reader.readAsDataURL(file)
  }

  const removeProfileFrame = async (frame: FirebaseProfileFrame) => {
    if (!window.confirm(`Supprimer définitivement le cadre « ${frame.name} » ?`)) return
    setDeletingFrameId(frame.id)
    setProfileFrameError('')
    try {
      await deleteFirebaseProfileFrame(frame.id)
      setProfileFrames((current) => current.filter((saved) => saved.id !== frame.id))
      onAppearanceChange((current) => current.avatarOverlay === frame.image
        ? { ...current, avatarOverlay: '' }
        : current)
    } catch (error) {
      setProfileFrameError(error instanceof Error ? error.message : 'Impossible de supprimer ce cadre.')
    } finally {
      setDeletingFrameId('')
    }
  }

  const saveUsername = async () => {
    setUsernameSaving(true)
    setUsernameNotice('')
    setUsernameError('')
    try {
      const savedUsername = await onUpdateUsername(usernameDraft)
      setUsernameDraftState({ source: profile.handle, value: savedUsername })
      setUsernameNotice(`Ton nom d’utilisateur est maintenant @${savedUsername}.`)
    } catch (error) {
      setUsernameError(error instanceof Error ? error.message : 'Impossible de modifier le nom d’utilisateur.')
    } finally {
      setUsernameSaving(false)
    }
  }

  const bannerStyle = profileBannerStyle(
    appearance.bannerImage,
    appearance.bannerColor,
    appearance.bannerScale,
    bannerDragPreview?.x ?? appearance.bannerPositionX,
    bannerDragPreview?.y ?? appearance.bannerPositionY,
  )
  const beginBannerDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const imageInfo = bannerImageInfo?.source === appearance.bannerImage ? bannerImageInfo : null
    if (!imageInfo || event.button !== 0) return
    const { width, height } = event.currentTarget.getBoundingClientRect()
    if (width <= 0 || height <= 0) return
    const backgroundWidth = width * appearance.bannerScale
    bannerDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      positionX: appearance.bannerPositionX,
      positionY: appearance.bannerPositionY,
      currentX: appearance.bannerPositionX,
      currentY: appearance.bannerPositionY,
      overflowX: Math.max(0, backgroundWidth - width),
      overflowY: Math.max(0, backgroundWidth * imageInfo.height / imageInfo.width - height),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    setIsBannerDragging(true)
  }
  const moveBanner = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = bannerDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const deltaX = event.clientX - drag.startX
    const deltaY = event.clientY - drag.startY
    drag.currentX = drag.overflowX > 0
      ? Math.min(100, Math.max(0, Math.round((drag.positionX - deltaX / drag.overflowX * 100) * 10) / 10))
      : drag.positionX
    drag.currentY = drag.overflowY > 0
      ? Math.min(100, Math.max(0, Math.round((drag.positionY - deltaY / drag.overflowY * 100) * 10) / 10))
      : drag.positionY
    setBannerDragPreview({ x: drag.currentX, y: drag.currentY })
  }
  const endBannerDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = bannerDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    bannerDragRef.current = null
    setBannerDragPreview(null)
    setIsBannerDragging(false)
    if (drag.currentX !== drag.positionX || drag.currentY !== drag.positionY) {
      onAppearanceChange((current) => ({
        ...current,
        bannerPositionX: drag.currentX,
        bannerPositionY: drag.currentY,
      }))
    }
  }
  const saveSearchVisibility = async (hide: boolean) => {
    setHideFromSearchSaving(true)
    setHideFromSearchError('')
    try {
      await onUpdateProfileSearchVisibility(hide)
    } catch (error) {
      setHideFromSearchError(error instanceof Error ? error.message : 'Impossible de modifier la visibilité publique.')
    } finally {
      setHideFromSearchSaving(false)
    }
  }

  const assignBadge = async (badgeToAssign: BadgeId = adminBadgeId) => {
    const targetId = adminTargetId.trim()
    if (!/^\d{18}$/.test(targetId)) {
      setAdminNotice('Saisis un identifiant public NovaCord à 18 chiffres.')
      return
    }
    setAdminNotice('')
    try {
      await onAssignBadge(targetId, badgeToAssign)
      setAdminNotice(`Badge « ${badgeCatalog.find((badge) => badge.id === badgeToAssign)?.name ?? badgeToAssign} » attribué à ${targetId}.`)
    } catch (error) {
      setAdminNotice(error instanceof Error ? error.message : 'Impossible d’attribuer ce badge.')
    }
  }

  const copyOfficialInvite = async () => {
    if (!officialInviteCode) return
    const url = new URL(window.location.href)
    url.search = ''
    url.hash = ''
    url.searchParams.set('invite', officialInviteCode)
    try {
      await navigator.clipboard.writeText(url.toString())
      setOfficialInviteNotice('Lien du serveur officiel copié.')
    } catch (error) {
      console.error('Impossible de copier le lien du serveur officiel.', error)
      setOfficialInviteNotice('Impossible de copier le lien. Vérifie les autorisations du navigateur.')
    }
  }

  const deleteSearchedCommunity = async (community: Community) => {
    if (!window.confirm(`Supprimer définitivement le serveur « ${community.name} » ? Cette action est irréversible.`)) return
    setDeletingCommunityId(community.id)
    setCommunitySearchError('')
    try {
      await onDeleteAnyCommunity(community.id)
      setCommunitySearchResults((current) => current.filter((entry) => entry.id !== community.id))
    } catch (error) {
      setCommunitySearchError(error instanceof Error ? error.message : 'Impossible de supprimer ce serveur.')
    } finally {
      setDeletingCommunityId('')
    }
  }

  const scrollToAccountSection = (sectionId: string) => {
    setActiveAccountSection(sectionId)
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const profileEditorSections = [
    { id: 'profile-section-main', label: 'Profil principal', icon: <UserRound size={15} /> },
    { id: 'profile-section-avatar', label: 'Avatar et décoration', icon: <ImageIcon size={15} /> },
    { id: 'profile-section-banner', label: 'Bannière', icon: <Upload size={15} /> },
    { id: 'profile-section-name', label: 'Apparence du pseudo', icon: <Palette size={15} /> },
    { id: 'profile-section-card', label: 'Carte de profil', icon: <SlidersHorizontal size={15} /> },
    { id: 'profile-section-bio', label: 'Biographie', icon: <MessageCircle size={15} /> },
    { id: 'profile-section-badges', label: 'Badges', icon: <BadgeCheck size={15} /> },
    { id: 'profile-section-connections', label: 'Connexions', icon: <Link2 size={15} /> },
    { id: 'profile-section-advanced', label: 'Paramètres avancés', icon: <Settings size={15} /> },
  ]

  const scrollToProfileSection = (sectionId: string) => {
    setActiveProfileSection(sectionId)
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const closeProfileEditor = () => {
    if (profileHasUnsavedChanges && !window.confirm('Tu as des modifications non enregistrées. Les abandonner ?')) return
    setProfileNavCollapsed(false)
    setShowProfileEditor(false)
  }

  const saveProfileWithToast = useCallback(async () => {
    if (!await onSaveProfile()) return
    setProfileSaveToast('Profil enregistré.')
    if (profileSaveToastTimer.current !== null) window.clearTimeout(profileSaveToastTimer.current)
    profileSaveToastTimer.current = window.setTimeout(() => {
      setProfileSaveToast('')
      profileSaveToastTimer.current = null
    }, 2400)
  }, [onSaveProfile])

  const removeProfileImage = (key: 'avatar' | 'bannerImage') => {
    const imageName = key === 'avatar' ? 'ton avatar' : 'ta bannière'
    if (!window.confirm(`Supprimer ${imageName} de ton profil ?`)) return
    onAppearanceChange((current) => ({ ...current, [key]: '' }))
  }

  useEffect(() => {
    if (!showProfileEditor || profileNavCollapsed) return
    const nav = document.querySelector('.profile-settings-nav')
    if (!nav) return
    const sections = nav.querySelectorAll<HTMLElement>('[id^="profile-section-"]')
    const observer = new IntersectionObserver((entries) => {
      const visibleSections = entries.filter((entry) => entry.isIntersecting)
      const activeSection = visibleSections.sort((first, second) => (
        first.boundingClientRect.top - second.boundingClientRect.top
      ))[0]
      if (activeSection) setActiveProfileSection(activeSection.target.id)
    }, { root: nav, rootMargin: '-15% 0px -65% 0px', threshold: 0 })
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [showProfileEditor, profileNavCollapsed])

  useEffect(() => {
    if (!showProfileEditor) return
    const handleSaveShortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return
      event.preventDefault()
      if (profileSyncReady && profileHasUnsavedChanges && profileSaveState !== 'saving') {
        void saveProfileWithToast()
      }
    }
    window.addEventListener('keydown', handleSaveShortcut)
    return () => window.removeEventListener('keydown', handleSaveShortcut)
  }, [showProfileEditor, profileSyncReady, profileHasUnsavedChanges, profileSaveState, saveProfileWithToast])

  if (!showProfileEditor) {
    return (
      <div className="account-settings-layout">
        <aside className="account-settings-nav">
          <div className="account-settings-user">
            <div className="account-settings-avatar" style={appearance.avatar ? { backgroundImage: `url("${appearance.avatar}")` } : undefined}>
              {!appearance.avatar && profile.name.slice(0, 2).toUpperCase()}
            </div>
            <div><strong>{profile.name || 'Votre profil'}</strong><button onClick={() => setShowProfileEditor(true)}>Modifier les profils <UserRound size={12} /></button></div>
          </div>
          <label className="account-settings-search"><Search size={15} /><input aria-label="Rechercher dans les paramètres" placeholder="Rechercher" /></label>
          <nav aria-label="Paramètres du compte">
            <p>Préférences</p>
            <button className={settingsCategory === 'account' ? 'selected' : ''} onClick={() => setSettingsCategory('account')}><Users size={15} />Compte</button>
            {settingsCategory === 'account' && <>
              <button className={`account-settings-subitem ${activeAccountSection === 'account-info' ? 'active' : ''}`} onClick={() => scrollToAccountSection('account-info')}>Infos du compte</button>
              <button className={`account-settings-subitem ${activeAccountSection === 'account-security' ? 'active' : ''}`} onClick={() => scrollToAccountSection('account-security')}>Mot de passe et sécurité</button>
              <button className={`account-settings-subitem ${activeAccountSection === 'account-status' ? 'active' : ''}`} onClick={() => scrollToAccountSection('account-status')}>Statut du compte</button>
              <button className={`account-settings-subitem ${activeAccountSection === 'account-family' ? 'active' : ''}`} onClick={() => scrollToAccountSection('account-family')}>Centre familial</button>
            </>}
            <button className={settingsCategory === 'display' ? 'selected' : ''} onClick={() => setSettingsCategory('display')}><ZoomIn size={15} />Affichage</button>
            <button className={settingsCategory === 'privacy' ? 'selected' : ''} onClick={() => setSettingsCategory('privacy')}><Shield size={15} />Données et confidentialité</button>
            <button className={settingsCategory === 'messaging' ? 'selected' : ''} onClick={() => setSettingsCategory('messaging')}><MessageCircle size={15} />Permissions de messagerie</button>
            <button className={settingsCategory === 'notifications' ? 'selected' : ''} onClick={() => setSettingsCategory('notifications')}><Bell size={15} />Notifications</button>
            <hr />
            <p>Profil</p>
            <button className={`account-settings-subitem ${activeAccountSection === 'account-badges' ? 'active' : ''}`} onClick={() => scrollToAccountSection('account-badges')}>Badges</button>
            <button onClick={() => setShowProfileEditor(true)}><UserRound size={15} />Personnaliser mon profil</button>
          </nav>
        </aside>
        <main className="account-settings-main">
          <header className="account-settings-topbar"><span>{settingsCategory === 'account' ? 'Compte' : settingsCategory === 'display' ? 'Affichage' : settingsCategory === 'privacy' ? 'Données et confidentialité' : settingsCategory === 'messaging' ? 'Permissions de messagerie' : 'Notifications'}</span><button aria-label="Fermer les paramètres" onClick={onClose}><X size={17} /></button></header>
          <div className="account-settings-scroll">
            {settingsCategory === 'display' ? (
              <section className="account-settings-content">
                <section className="account-settings-section">
                  <h1>Affichage</h1>
                  <div className="account-settings-group text-zoom-setting">
                    <div className="text-zoom-heading">
                      <span><strong>Zoom de l’interface et du texte</strong><small>Agrandis les textes et les commandes de NovaCord. Ce réglage est enregistré pour ce compte sur cet appareil.</small></span>
                      <output htmlFor="text-zoom-slider">{textZoom} %</output>
                    </div>
                    <input
                      id="text-zoom-slider"
                      aria-label="Zoom de l’interface et du texte"
                      type="range"
                      min="100"
                      max="150"
                      step="10"
                      value={textZoom}
                      onChange={(event) => onTextZoomChange(Number(event.target.value))}
                    />
                    <div className="text-zoom-range-labels"><span>100 %</span><span>150 %</span></div>
                    <p className="text-zoom-sample">Aperçu du texte agrandi</p>
                  </div>
                </section>
              </section>
            ) : settingsCategory === 'account' ? (
            <section className="account-settings-content">
              <section className="account-settings-section" id="account-info">
                <h1>Infos du compte</h1>
                <div className="account-settings-group">
                  <div className="account-settings-row"><strong>Nom d’utilisateur</strong><span>{profile.handle || 'Non défini'}</span><button onClick={() => setShowProfileEditor(true)}>Modifier</button></div>
                  <div className="account-settings-row"><strong>Nom affiché</strong><span>{profile.name || 'Non défini'}</span><button onClick={() => setShowProfileEditor(true)}>Modifier</button></div>
                  <div className="account-settings-row"><strong>E-mail</strong><span>{authUser.email} · vérifié</span></div>
                  <div className="account-settings-row"><strong>Numéro de téléphone</strong><span>Aucun numéro associé</span><button disabled>Ajouter</button></div>
                </div>
              </section>
              <section className="account-settings-section" id="account-security">
                <h2>Mot de passe et sécurité</h2>
                <div className="account-settings-group">
                  <div className="account-settings-row"><strong>Mot de passe</strong><span>Empreinte protégée localement, sans serveur</span><button disabled>Modifier</button></div>
                  <div className="account-settings-row"><strong>Authentification multi-facteurs</strong><span>Non configurée</span><button disabled>Configurer</button></div>
                  <div className="account-settings-row"><strong>Appareils connectés</strong><span>Ce profil est enregistré dans ce navigateur</span></div>
                </div>
              </section>
              <AccountStatusSection userId={profileId} />
              <section className="account-settings-section" id="account-family">
                <h2>Centre familial</h2>
                <div className="account-settings-row account-settings-family">
                  <div><strong>Configurer le centre familial</strong><p>Les fonctions de supervision nécessitent un service en ligne.</p></div>
                  <button disabled>Indisponible</button>
                </div>
              </section>
              <section className="account-settings-section account-close-section" id="account-close">
                <div className="account-settings-row account-settings-family">
                  <div><strong>Désactive ton compte</strong><p>La désactivation n’est pas disponible pour un profil local.</p></div>
                  <button disabled>Désactiver le compte</button>
                </div>
                <div className="account-settings-row account-settings-family">
                  <div><strong>Ferme ton compte</strong><p>La suppression d’un compte nécessite une authentification en ligne.</p></div>
                  <button className="delete-account-button" disabled>Supprimer le compte</button>
                </div>
              </section>
              <section className="account-settings-section account-badges-section" id="account-badges">
                <h2>Offres et gestion du profil</h2>
                <p className="account-settings-note">Les badges attribués restent visibles sur ton profil. Nitro est confirmé par le serveur après validation Stripe ou par le badge Owner.</p>
                <section className="nitro-offers-section">
                  <h3>Offres Nitro</h3>
                  <p className="account-settings-note">
                    {nitroIsFree
                      ? 'Le plan Le Perqui est offert gratuitement aux détenteurs du badge Owner. Aucun paiement Stripe ne sera demandé.'
                      : 'Abonnement mensuel, géré de façon sécurisée par Stripe. Les avantages restent verrouillés tant que Stripe n’a pas confirmé le paiement.'}
                  </p>
                  {nitroIsFree && nitroHasStripeCustomer && (
                    <p className="account-settings-note" role="status">
                      Un abonnement Stripe existe déjà pour ce compte et peut encore être facturé. Gère ou résilie-le ci-dessous.
                    </p>
                  )}
                  {nitroSubscriptionLoading && <p className="account-settings-note" role="status">Vérification de l’abonnement…</p>}
                  {nitroBillingNotice && <p className="account-settings-note" role="status">{nitroBillingNotice}</p>}
                  {nitroBillingError && (
                    <div className="settings-load-error" role="alert">
                      <p>{nitroBillingError}</p>
                      <button onClick={onRefreshNitroSubscription}>Réessayer</button>
                    </div>
                  )}
                  <div className="nitro-offers-grid">
                    {nitroPlans.map((plan) => (
                      <article className={`nitro-offer-card ${nitroPlan === plan.id ? 'selected' : ''}`} key={plan.id}>
                        <h4><span className="nitro-offer-title"><BadgeMark key={plan.image} image={plan.image} fallback={plan.icon} className="nitro-offer-logo" />{plan.name}</span><span>{nitroIsFree && plan.id === 'perqui' ? 'Offert' : plan.price}{!(nitroIsFree && plan.id === 'perqui') && <small>/mois</small>}</span></h4>
                        <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
                        <button
                          aria-pressed={nitroPlan === plan.id}
                          disabled={nitroSubscriptionLoading || nitroBillingAction !== null || nitroPlan !== null}
                          onClick={() => onStartNitroCheckout(plan.id)}
                        >
                          {nitroBillingAction === plan.id
                            ? 'Ouverture de Stripe…'
                            : nitroIsFree && plan.id === 'perqui'
                              ? 'Offert avec Owner'
                              : nitroPlan
                                ? nitroIsFree ? 'Avantage Owner actif' : 'Abonnement actif'
                                : 'S’abonner avec Stripe'}
                        </button>
                      </article>
                    ))}
                  </div>
                  {(nitroHasStripeCustomer || (nitroPlan !== null && !nitroIsFree)) && (
                    <button className="nitro-manage-button" disabled={nitroBillingAction !== null} onClick={onManageNitroSubscription}>
                      {nitroBillingAction === 'portal'
                        ? 'Ouverture de Stripe…'
                        : nitroIsFree ? 'Gérer ou résilier un abonnement payant existant' : 'Gérer ou résilier mon abonnement'}
                    </button>
                  )}
                </section>
                <section className="public-search-setting">
                  <label>
                    <span><strong>Ne pas apparaître dans les résultats publics</strong><small>Disponible avec Nitro. Les amis pourront toujours voir ton profil.</small></span>
                    <input
                      type="checkbox"
                      checked={hideFromSearch}
                      disabled={!hasNitroFeature(nitroPlan, 'hideFromSearch') || hideFromSearchSaving}
                      onChange={(event) => void saveSearchVisibility(event.target.checked)}
                    />
                  </label>
                  {hideFromSearchError && <p className="settings-load-error" role="alert">{hideFromSearchError}</p>}
                </section>
                <section className="server-boost-section">
                  <h3>Booster un serveur</h3>
                  {!communities.length && <p className="account-settings-note">Crée un serveur pour pouvoir le booster.</p>}
                  {communitySyncError && <p className="settings-load-error" role="alert">{communitySyncError}</p>}
                  {communities.map((community) => {
                    const status = communityBoostStatuses[community.id]
                    const assigned = status?.boostCount ?? (boostedServerIds.includes(community.id) ? 1 : 0)
                    return (
                      <div className="account-settings-row account-settings-family" key={community.id}>
                        <div>
                          <strong>{community.name}</strong>
                          <p>{status
                            ? `${assigned} boost${assigned === 1 ? '' : 's'} attribué${assigned === 1 ? '' : 's'} · ${status.available} disponible${status.available === 1 ? '' : 's'}`
                            : assigned ? 'Boost actif sur ce serveur.' : 'Aucun boost attribué.'}</p>
                        </div>
                        <div className="account-server-boost-actions">
                          <button disabled={!status || status.available === 0} onClick={() => onBoostedServerChange(community.id, true)}>Ajouter</button>
                          <button disabled={!status || assigned === 0} onClick={() => onBoostedServerChange(community.id, false)}>Retirer</button>
                        </div>
                      </div>
                    )
                  })}
                </section>
                {canManageBadges && (
                  <section className="badge-admin-panel">
                    <h3>Panneau Owner</h3>
                    <p className="account-settings-note">
                      Ton ID public : <code>{publicId}</code>
                      {' — Tu peux attribuer tous les badges, y compris Owner.'}
                    </p>
                    <div className="official-community-invite">
                      <strong>Serveur officiel · NovaCord Officiel</strong>
                      <button type="button" disabled={!officialInviteCode} onClick={() => void copyOfficialInvite()}>
                        {officialInviteCode ? 'Copier le lien d’invitation' : 'Chargement du lien…'}
                      </button>
                      {officialInviteError && <p className="settings-load-error" role="alert">{officialInviteError}</p>}
                      {officialInviteNotice && <p className="admin-notice" role="status">{officialInviteNotice}</p>}
                      <small>Seuls les comptes portant le badge Owner peuvent rejoindre; le rôle Owner leur est attribué à l’arrivée.</small>
                    </div>
                    <label>ID public NovaCord<input value={adminTargetId} onChange={(event) => setAdminTargetId(event.target.value)} placeholder="Identifiant public à 18 chiffres" inputMode="numeric" maxLength={18} /></label>
                    <label>Badge à attribuer
                      <select value={adminBadgeId} onChange={(event) => {
                        if (isBadgeId(event.target.value)) setAdminBadgeId(event.target.value)
                      }}>
                        {badgeCatalog.map((badge) => <option key={badge.id} value={badge.id}>{badge.name}</option>)}
                      </select>
                    </label>
                    <button className="badge-admin-submit" onClick={() => void assignBadge()}>Attribuer le badge</button>
                    {adminNotice && <p className="admin-notice" role="status">{adminNotice}</p>}
                  </section>
                )}
                {canManageStaffBadges && (
                  <section className="badge-admin-panel manager-staff-admin-panel">
                    <h3>Panneau Manager Staff</h3>
                    <p className="account-settings-note">Tu peux attribuer les badges Admin, Modérateur et Support. Les badges Owner et Manager Staff restent réservés au panneau Owner.</p>
                    <label>ID public NovaCord<input value={adminTargetId} onChange={(event) => setAdminTargetId(event.target.value)} placeholder="Identifiant public à 18 chiffres" inputMode="numeric" maxLength={18} /></label>
                    <label>Badge à attribuer
                      <select value={staffBadgeId} onChange={(event) => {
                        if (isBadgeId(event.target.value) && ['admin', 'moderator', 'support'].includes(event.target.value)) setStaffBadgeId(event.target.value)
                      }}>
                        {badgeCatalog.filter((badge) => ['admin', 'moderator', 'support'].includes(badge.id)).map((badge) => <option key={badge.id} value={badge.id}>{badge.name}</option>)}
                      </select>
                    </label>
                    <button className="badge-admin-submit" onClick={() => void assignBadge(staffBadgeId)}>Attribuer le badge</button>
                    {adminNotice && <p className="admin-notice" role="status">{adminNotice}</p>}
                  </section>
                )}
                {canDeleteAnyServer && (
                  <section className="badge-admin-panel global-community-admin-panel">
                    <h3>Suppression globale des serveurs</h3>
                    <p className="account-settings-note">Recherche un serveur par son nom ou son identifiant. La suppression est définitive et sera journalisée.</p>
                    <label>Rechercher un serveur
                      <input value={communitySearch} onChange={(event) => {
                        const value = event.target.value
                        setCommunitySearch(value)
                        if (value.trim().length < 2) {
                          setCommunitySearchResults([])
                          setCommunitySearchError('')
                          setCommunitySearchLoading(false)
                        } else {
                          setCommunitySearchLoading(true)
                        }
                      }} placeholder="Nom ou identifiant (2 caractères minimum)" />
                    </label>
                    {communitySearch.trim().length >= 2 && communitySearchLoading && <p className="account-settings-note" role="status">Recherche…</p>}
                    {communitySearch.trim().length >= 2 && communitySearchError && <p className="settings-load-error" role="alert">{communitySearchError}</p>}
                    {communitySearch.trim().length >= 2 && !communitySearchLoading && !communitySearchError && communitySearchResults.length === 0 && (
                      <p className="account-settings-note">Aucun serveur correspondant.</p>
                    )}
                    <div className="global-community-search-results">
                      {communitySearchResults.map((community) => (
                        <article key={community.id}>
                          <span><strong>{community.name}</strong><small>{community.id}</small></span>
                          <button type="button" className="delete-account-button" disabled={deletingCommunityId !== ''} onClick={() => void deleteSearchedCommunity(community)}>
                            {deletingCommunityId === community.id ? 'Suppression…' : 'Supprimer'}
                          </button>
                        </article>
                      ))}
                    </div>
                  </section>
                )}
              </section>
            </section>
            ) : (
              <AccountSettingsExtras
                page={settingsCategory}
                userId={profileId}
                friends={friends}
                blockedUserIds={blockedUserIds}
                onBlockUser={onBlockUser}
                onUnblockUser={onUnblockUser}
              />
            )}
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className={`profile-settings${profileNavCollapsed ? ' profile-settings-nav-collapsed' : ''}`} aria-busy={!profileSyncReady}>
      {!profileNavCollapsed && <aside className="profile-settings-nav" id="profile-settings-nav">
        <button className="profile-settings-back" onClick={closeProfileEditor}>‹ Retour aux paramètres du compte</button>
        <div className="profile-settings-title">
          <button type="button" className="profile-settings-title-main" onClick={() => scrollToProfileSection('profile-section-main')}>
            <span>Profil principal</span>
          </button>
          <button
            type="button"
            className="profile-settings-nav-toggle"
            aria-label="Masquer le panneau du profil"
            aria-expanded="true"
            aria-controls="profile-settings-nav"
            title="Masquer le panneau"
            onClick={() => setProfileNavCollapsed(true)}
          ><ChevronDown size={15} aria-hidden="true" /></button>
        </div>
        <nav className="profile-editor-section-nav" aria-label="Sections de l’éditeur de profil">
          {profileEditorSections.map((section) => (
            <button
              type="button"
              key={section.id}
              className={activeProfileSection === section.id ? 'active' : ''}
              aria-current={activeProfileSection === section.id ? 'location' : undefined}
              onClick={() => scrollToProfileSection(section.id)}
            >
              {section.icon}<span>{section.label}</span>
            </button>
          ))}
        </nav>
        <section id="profile-section-main">
          <h3>Plaque nominative</h3>
          <label className="nameplate-input"><UserRound size={22} /><input aria-label="Nom affiché" value={profile.name} maxLength={32} onChange={(event) => onProfileChange({ ...profile, name: event.target.value })} /><span>＋</span></label>
          <label className="profile-sidebar-field">Statut personnalisé
            <input value={profile.status} maxLength={60} onChange={(event) => onProfileChange({ ...profile, status: event.target.value })} placeholder="Disponible pour discuter" />
          </label>
          <label className="profile-sidebar-field">Niveau de compte personnalisé {hasNitroFeature(nitroPlan, 'accountLevel') ? '' : '(Nitro requis)'}
            <input type="number" min={1} max={100} disabled={!hasNitroFeature(nitroPlan, 'accountLevel')} value={profile.level} onChange={(event) => {
              const level = Number(event.target.value)
              if (Number.isInteger(level) && level >= 1 && level <= 100) onProfileChange({ ...profile, level })
            }} />
          </label>
        </section>
        <section id="profile-section-avatar">
          <h3>Avatar et décoration</h3>
          <div className="avatar-edit-options">
            <label className="avatar-edit-tile" title="Importer un avatar">
              <ProfileAvatar
                image={appearance.avatar}
                overlay={appearance.avatarOverlay}
                frame={appearance.avatarFrame}
                effect={appearance.avatarEffect}
                effectColor={appearance.effectColor}
                fallback={<UserRound size={24} />}
                className="avatar-edit-image"
                backgroundColor="#55545e"
              />
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => {
                loadImage(event.currentTarget.files?.[0], 'avatar')
                event.currentTarget.value = ''
              }} />
            </label>
            <button className={`avatar-frame-tile ${appearance.avatarFrame !== 'none' ? 'selected' : ''}`} onClick={() => onAppearanceChange((current) => ({ ...current, avatarFrame: current.avatarFrame === 'none' ? 'violet' : current.avatarFrame === 'violet' ? 'gold' : 'none' }))}>
              <span className={`avatar-frame-sample ${appearance.avatarFrame}`}><Plus size={19} /></span>
              <small>Cadre</small>
            </button>
          </div>
          {appearance.avatar && (
            <button type="button" className="remove-banner" onClick={() => removeProfileImage('avatar')}>
              Supprimer l’avatar
            </button>
          )}
          <div className="profile-slider-grid">
            <label>Zoom de l’avatar <output>{appearance.avatarScale.toFixed(2)}×</output>
              <input aria-label="Zoom de l’avatar" type="range" min="1" max="2.5" step="0.05" value={appearance.avatarScale}
                onChange={(event) => onAppearanceChange((current) => ({ ...current, avatarScale: Number(event.target.value) }))} />
            </label>
            <label>Position horizontale <output>{appearance.avatarPositionX}%</output>
              <input aria-label="Position horizontale de l’avatar" type="range" min="0" max="100" value={appearance.avatarPositionX}
                onChange={(event) => onAppearanceChange((current) => ({ ...current, avatarPositionX: Number(event.target.value) }))} />
            </label>
            <label>Position verticale <output>{appearance.avatarPositionY}%</output>
              <input aria-label="Position verticale de l’avatar" type="range" min="0" max="100" value={appearance.avatarPositionY}
                onChange={(event) => onAppearanceChange((current) => ({ ...current, avatarPositionY: Number(event.target.value) }))} />
            </label>
          </div>
          <small className="banner-gif-note">Les GIF d’avatar jusqu’à 210 Ko et les cadres GIF animés sont pris en charge.</small>
          <div className="profile-frame-library" aria-label="Galerie des cadres NovaCord">
            {profileFrames.map((frame) => (
              <div className="profile-frame-library-item" key={frame.id}>
                <button
                  type="button"
                  className={`profile-frame-choice ${appearance.avatarOverlay === frame.image ? 'selected' : ''}`}
                  aria-pressed={appearance.avatarOverlay === frame.image}
                  title={`Utiliser le cadre ${frame.name}`}
                  onClick={() => activateProfileFrame(frame.image)}
                >
                  <img src={frame.image} alt="" aria-hidden="true" />
                  <span>{frame.name}</span>
                </button>
                {isOwner && (
                  <button
                    type="button"
                    className="profile-frame-delete"
                    aria-label={`Supprimer le cadre ${frame.name}`}
                    title={`Supprimer ${frame.name}`}
                    disabled={deletingFrameId === frame.id}
                    onClick={() => void removeProfileFrame(frame)}
                  ><Trash2 size={12} /></button>
                )}
              </div>
            ))}
            {isOwner && (
              <label className="profile-frame-upload" title="Ajouter un cadre PNG ou GIF pour toute la communauté">
                <Upload size={17} /><small>{profileFrameSaving ? 'Importation…' : 'Ajouter pour tous'}</small>
                <input
                  type="file"
                  accept="image/png,image/gif"
                  disabled={profileFrameSaving}
                  onChange={(event) => {
                    void loadProfileFrame(event.currentTarget.files?.[0])
                    event.currentTarget.value = ''
                  }}
                />
              </label>
            )}
          </div>
          {profileFrames.length === 0 && (
            <small className="banner-gif-note">
              {isOwner ? 'Ajoute ici tes cadres pour les proposer à tous les membres.' : 'Aucun cadre personnalisé n’a encore été ajouté.'}
            </small>
          )}
          {profileFrameError && <p className="upload-error" role="alert">{profileFrameError}</p>}
          {appearance.avatarOverlay && (
            <button type="button" className="remove-banner" onClick={() => onAppearanceChange((current) => ({ ...current, avatarOverlay: '' }))}>
              Retirer le cadre actif
            </button>
          )}
        </section>
        <section id="profile-section-name">
          <h3>Style du pseudonyme <b className="new-pill">NOUVEAU</b></h3>
          <div className="nickname-preview" style={nicknameTextStyle(appearance.nameStyle, appearance.nameColor, appearance.nameSize, appearance.nameWeight, appearance.nameEffect, appearance.nameGradientEnd)}>{profile.name || 'Votre pseudo'}</div>
          <label className="nickname-style-control">Style typographique
            <select
              aria-label="Style typographique du pseudonyme"
              value={appearance.nameStyle}
              onChange={(event) => {
                const style = event.target.value
                if (style === 'normal' || style === 'bold' || style === 'italic' || style === 'bold-italic') {
                  onAppearanceChange((current) => ({ ...current, nameStyle: style }))
                }
              }}
            >
              <option value="normal">Classique</option>
              <option value="bold">Gras</option>
              <option value="italic">Italique</option>
              <option value="bold-italic">Gras italique</option>
            </select>
          </label>
          <div className="nickname-colors">
            {['#202127', '#8e7bff', '#ff8cb4', '#f5bc57'].map((color) => (
              <button key={color} aria-label={`Couleur du pseudo ${color}`} aria-pressed={appearance.nameColor === color} style={{ backgroundColor: color }} onClick={() => onAppearanceChange((current) => ({ ...current, nameColor: color }))} />
            ))}
          </div>
          <label className="profile-color-control">Couleur du pseudo
            <span className="profile-hex-color">
              <output>{appearance.nameColor.toUpperCase()}</output>
              <input aria-label="Couleur du pseudo" type="color" value={appearance.nameColor} onChange={(event) => onAppearanceChange((current) => ({ ...current, nameColor: event.target.value }))} />
            </span>
          </label>
          {appearance.nameEffect === 'gradient' && (
            <label className="profile-color-control">Fin du dégradé
              <span className="profile-hex-color">
                <output>{appearance.nameGradientEnd.toUpperCase()}</output>
                <input aria-label="Couleur finale du dégradé du pseudo" type="color" value={appearance.nameGradientEnd} onChange={(event) => onAppearanceChange((current) => ({ ...current, nameGradientEnd: event.target.value }))} />
              </span>
            </label>
          )}
          <label className="profile-slider-control">Taille du pseudo <output>{appearance.nameSize}px</output>
            <input aria-label="Taille du pseudo" type="range" min="18" max="40" value={appearance.nameSize} onChange={(event) => onAppearanceChange((current) => ({ ...current, nameSize: Number(event.target.value) }))} />
          </label>
          <label className="nickname-style-control">Graisse du texte
            <select aria-label="Graisse du pseudo" value={appearance.nameWeight} onChange={(event) => onAppearanceChange((current) => ({ ...current, nameWeight: Number(event.target.value) }))}>
              {[400, 500, 600, 700, 800, 900].map((weight) => <option key={weight} value={weight}>{weight}</option>)}
            </select>
          </label>
          <label className="nickname-style-control">Effet du pseudo
            <select aria-label="Effet du pseudo" value={appearance.nameEffect} onChange={(event) => {
              const effect = event.target.value
              if (effect === 'none' || effect === 'gradient' || effect === 'glow') onAppearanceChange((current) => ({ ...current, nameEffect: effect }))
            }}>
              <option value="none">Aucun</option><option value="gradient">Dégradé subtil</option><option value="glow">Lueur discrète</option>
            </select>
          </label>
        </section>
        <section id="profile-section-banner">
          <h3>Thème et bannière</h3>
          <div className="theme-tiles">
            <label className="banner-theme-tile" style={{ backgroundColor: appearance.bannerColor }}>
              <span>Couleur</span><input aria-label="Choisir la couleur de bannière" type="color" value={appearance.bannerColor} onChange={(event) => onAppearanceChange((current) => ({ ...current, bannerColor: event.target.value }))} />
            </label>
            <label className="profile-theme-color-tile" style={{ backgroundColor: appearance.themeColor }}>
              <span>Fond du profil</span><input aria-label="Couleur du thème de profil" type="color" value={appearance.themeColor} onChange={(event) => onAppearanceChange((current) => ({ ...current, themeColor: event.target.value }))} />
            </label>
            <label className="banner-upload-tile">
              <Upload size={18} /><small>{appearance.bannerImage ? 'Changer la bannière' : 'Importer la bannière'}</small>
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => {
                loadImage(event.currentTarget.files?.[0], 'bannerImage')
                event.currentTarget.value = ''
              }} />
            </label>
          </div>
          {appearance.bannerImage && (
            <div className="profile-slider-grid">
              <label>Zoom de la bannière <output>{appearance.bannerScale.toFixed(2)}×</output>
                <input aria-label="Zoom de la bannière" type="range" min="1" max="2.5" step="0.05" value={appearance.bannerScale}
                  onChange={(event) => onAppearanceChange((current) => ({ ...current, bannerScale: Number(event.target.value) }))} />
              </label>
              <label>Position horizontale <output>{appearance.bannerPositionX}%</output>
                <input aria-label="Position horizontale de la bannière" type="range" min="0" max="100" step="0.1" value={appearance.bannerPositionX}
                  onChange={(event) => onAppearanceChange((current) => ({ ...current, bannerPositionX: Number(event.target.value) }))} />
              </label>
              <label>Position verticale <output>{appearance.bannerPositionY}%</output>
                <input aria-label="Position verticale de la bannière" type="range" min="0" max="100" step="0.1" value={appearance.bannerPositionY}
                  onChange={(event) => onAppearanceChange((current) => ({ ...current, bannerPositionY: Number(event.target.value) }))} />
              </label>
            </div>
          )}
          {appearance.bannerImage && (
            <>
              <small className="banner-crop-note">Fais glisser la bannière dans l’aperçu pour la positionner. Ajuste le zoom et la position avec les curseurs.</small>
              <button
                type="button"
                className="banner-crop-reset"
                onClick={() => onAppearanceChange((current) => ({
                  ...current,
                  bannerScale: 1,
                  bannerPositionX: 50,
                  bannerPositionY: 50,
                }))}
              >
                Réinitialiser le cadrage
              </button>
            </>
          )}
          <small className="banner-gif-note">Les GIF animés jusqu’à 350 Ko sont conservés et partagés avec le profil.</small>
          {appearance.bannerImage && <button type="button" className="remove-banner" onClick={() => removeProfileImage('bannerImage')}>Retirer l’image de bannière</button>}
          <label className="profile-color-control profile-text-color-control">Couleur du texte du profil
            <input aria-label="Couleur du texte du profil" type="color" value={appearance.textColor} onChange={(event) => onAppearanceChange((current) => ({ ...current, textColor: event.target.value }))} />
          </label>
          {uploadError && <p className="upload-error" role="alert">{uploadError}</p>}
        </section>
        <section id="profile-section-card">
          <h3>Carte de profil</h3>
          <div className="profile-card-controls">
            <label>Dégradé de fond
              <span className="profile-color-pair">
                <input aria-label="Première couleur du dégradé de carte" type="color" value={appearance.cardGradientStart} onChange={(event) => onAppearanceChange((current) => ({ ...current, cardGradientStart: event.target.value }))} />
                <input aria-label="Seconde couleur du dégradé de carte" type="color" value={appearance.cardGradientEnd} onChange={(event) => onAppearanceChange((current) => ({ ...current, cardGradientEnd: event.target.value }))} />
              </span>
            </label>
            <label>Bordure
              <input aria-label="Couleur de la bordure de carte" type="color" value={appearance.cardBorderColor} onChange={(event) => onAppearanceChange((current) => ({ ...current, cardBorderColor: event.target.value }))} />
            </label>
            <label>Épaisseur de bordure <output>{appearance.cardBorderWidth}px</output>
              <input aria-label="Épaisseur de bordure de carte" type="range" min="0" max="3" value={appearance.cardBorderWidth} onChange={(event) => onAppearanceChange((current) => ({ ...current, cardBorderWidth: Number(event.target.value) }))} />
            </label>
            <label>Arrondi <output>{appearance.cardRadius}px</output>
              <input aria-label="Arrondi de carte" type="range" min="8" max="28" value={appearance.cardRadius} onChange={(event) => onAppearanceChange((current) => ({ ...current, cardRadius: Number(event.target.value) }))} />
            </label>
            <label>Transparence <output>{appearance.cardOpacity}%</output>
              <input aria-label="Opacité de carte" type="range" min="40" max="100" value={appearance.cardOpacity} onChange={(event) => onAppearanceChange((current) => ({ ...current, cardOpacity: Number(event.target.value) }))} />
            </label>
            <label className="nickname-style-control">Ombre
              <select aria-label="Ombre de carte" value={appearance.cardShadow} onChange={(event) => {
                const shadow = event.target.value
                if (shadow === 'none' || shadow === 'soft' || shadow === 'glow') onAppearanceChange((current) => ({ ...current, cardShadow: shadow }))
              }}>
                <option value="none">Aucune</option><option value="soft">Douce</option><option value="glow">Lueur légère</option>
              </select>
            </label>
            <label className="nickname-style-control">Style des badges
              <select aria-label="Style des badges du profil" value={appearance.badgeStyle} onChange={(event) => {
                const badgeStyle = event.target.value
                if (badgeStyle === 'subtle' || badgeStyle === 'solid' || badgeStyle === 'outline') {
                  onAppearanceChange((current) => ({ ...current, badgeStyle }))
                }
              }}>
                <option value="subtle">Verre discret</option>
                <option value="solid">Plein</option>
                <option value="outline">Contour</option>
              </select>
            </label>
            <label className="nickname-style-control">Style des statistiques
              <select aria-label="Style des statistiques du profil" value={appearance.statsStyle} onChange={(event) => {
                const statsStyle = event.target.value
                if (statsStyle === 'pills' || statsStyle === 'cards' || statsStyle === 'minimal') {
                  onAppearanceChange((current) => ({ ...current, statsStyle }))
                }
              }}>
                <option value="pills">Pastilles</option>
                <option value="cards">Cartes</option>
                <option value="minimal">Minimal</option>
              </select>
            </label>
          </div>
          <h3 className="profile-presets-heading">Thèmes prédéfinis</h3>
          <div className="nitro-theme-options">
            {([
              { name: 'Aurore', bannerColor: '#7466cf', nameColor: '#fff2b0', gradientEnd: '#ff9fc4', cardStart: '#231d32', cardEnd: '#332449', border: '#9a83ff', badgeStyle: 'solid', statsStyle: 'cards' },
              { name: 'Océan', bannerColor: '#378ca5', nameColor: '#b8f5ff', gradientEnd: '#72d8d0', cardStart: '#152632', cardEnd: '#1d3948', border: '#58bad4', badgeStyle: 'outline', statsStyle: 'minimal' },
              { name: 'Coucher de soleil', bannerColor: '#d46b8f', nameColor: '#ffe1a8', gradientEnd: '#ff86b3', cardStart: '#301b2a', cardEnd: '#472438', border: '#e585a4', badgeStyle: 'subtle', statsStyle: 'pills' },
            ] as const).map((theme) => (
              <button
                key={theme.name}
                disabled={!hasNitroFeature(nitroPlan, 'themes')}
                style={{ background: `linear-gradient(135deg,${theme.bannerColor},#252631)` }}
                onClick={() => onAppearanceChange((current) => ({
                  ...current,
                  bannerColor: theme.bannerColor,
                  nameColor: theme.nameColor,
                  nameGradientEnd: theme.gradientEnd,
                  nameEffect: 'gradient',
                  cardGradientStart: theme.cardStart,
                  cardGradientEnd: theme.cardEnd,
                  cardBorderColor: theme.border,
                  badgeStyle: theme.badgeStyle,
                  statsStyle: theme.statsStyle,
                }))}
              >{theme.name}</button>
            ))}
          </div>
          {!hasNitroFeature(nitroPlan, 'themes') && <small className="premium-lock-note">Un abonnement Nitro actif est requis.</small>}
          {nitroPlan === 'deluxe' && (
            <label className="gaming-card-color-control">Couleur de la Gaming Card
              <input type="color" value={appearance.gamingCardColor} onChange={(event) => onAppearanceChange((current) => ({ ...current, gamingCardColor: event.target.value }))} />
            </label>
          )}
        </section>
        <section id="profile-section-effects">
          <h3>Effets de profil</h3>
          <div className="profile-effect-options">
            {(['violet', 'gold'] as const).map((frame) => (
              <button key={frame} className={appearance.avatarFrame === frame ? 'selected' : ''} onClick={() => onAppearanceChange((current) => ({ ...current, avatarFrame: current.avatarFrame === frame ? 'none' : frame }))}>
                <span className={`effect-avatar ${frame}`}><Plus size={17} /></span>
                <small>{frame === 'violet' ? 'Halo' : 'Solaire'}</small>
              </button>
            ))}
          </div>
          <label className="profile-color-control">Couleur de l’effet
            <input aria-label="Couleur de l’effet de profil" type="color" value={appearance.effectColor} onChange={(event) => onAppearanceChange((current) => ({ ...current, effectColor: event.target.value }))} />
          </label>
          <div className="profile-effect-options profile-motion-options">
            {([
              ['none', 'Aucun'],
              ['glow', 'Néon'],
              ['pulse', 'Pulsation'],
              ['orbit', 'Orbite'],
            ] as const).map(([effect, label]) => (
              <button
                type="button"
                key={effect}
                className={appearance.avatarEffect === effect ? 'selected' : ''}
                aria-pressed={appearance.avatarEffect === effect}
                onClick={() => onAppearanceChange((current) => ({ ...current, avatarEffect: effect }))}
              >
                <span className={`effect-avatar profile-avatar profile-effect-${effect}`} style={{ '--profile-effect-color': appearance.effectColor } as CSSProperties}>
                  {effect === 'none' ? <UserRound size={17} /> : <Sparkles size={17} />}
                </span>
                <small>{label}</small>
              </button>
            ))}
          </div>
        </section>
        <section id="profile-section-badges">
          <h3>Badges du compte</h3>
          <div className="profile-badge-editor">
            {badgeCatalog.map((badge) => (
              <article key={badge.id}>
                <BadgeMark image={badge.image} fallback={badge.icon} className="profile-badge-editor-icon" />
                <span><strong>{badge.name}</strong><small>{earnedBadges.has(badge.id) ? 'Attribué · visible sur le profil' : 'Non attribué'}</small></span>
              </article>
            ))}
          </div>
          <small className="banner-gif-note">Les badges sont gérés par le système et ne peuvent pas être activés manuellement depuis cet éditeur.</small>
        </section>
        <section id="profile-section-connections">
          <h3>Connexions externes</h3>
          <div className="profile-connection-list">
            {['Spotify', 'GitHub', 'YouTube', 'Twitch'].map((provider) => (
              <div key={provider}><Link2 size={14} /><strong>{provider}</strong><span>Non connecté</span></div>
            ))}
          </div>
          <small className="banner-gif-note">Aucune intégration OAuth n’est configurée : aucune connexion n’est présentée comme authentifiée.</small>
        </section>
        <section id="profile-section-advanced">
          <h3>Paramètres avancés</h3>
          <label className="profile-autosave-setting">
            <span><strong>Sauvegarde automatique</strong><small>Enregistre les changements dans votre profil Firestore.</small></span>
            <input type="checkbox" checked={profileAutoSave} onChange={(event) => onProfileAutoSaveChange(event.target.checked)} />
          </label>
          <div className="profile-storage-note"><Shield size={14} /><span>Les images sont limitées en taille et optimisées avant leur partage.</span></div>
        </section>
      </aside>}

      {!profileSyncReady && (
        <div className="profile-sync-loading" role="status"><LoaderCircle size={18} /> Synchronisation du profil avec Firestore…</div>
      )}
      <main className="profile-settings-main">
        <header className="profile-editor-toolbar">
          <div className={`profile-editor-toolbar-title${profileNavCollapsed ? ' nav-collapsed' : ''}`}>
            {profileNavCollapsed && (
              <button
                type="button"
                className="profile-editor-nav-toggle"
                aria-label="Réafficher le panneau du profil"
                aria-expanded="false"
                title="Afficher le panneau"
                onClick={() => setProfileNavCollapsed(false)}
              ><ChevronRight size={16} aria-hidden="true" /></button>
            )}
            <div className="profile-editor-toolbar-copy">
              <span>PERSONNALISATION DU PROFIL</span>
              <small>Aperçu en direct · Enregistre tes changements à tout moment.</small>
            </div>
          </div>
          <div className="profile-save-actions">
            <span className={`profile-save-status ${profileSaveState}`} role="status">
              {profileSaveState === 'loading' ? 'Chargement…'
                : profileSaveState === 'saving' ? <><LoaderCircle size={13} /> Enregistrement…</>
                  : profileSaveState === 'error' ? 'Échec de sauvegarde'
                    : profileHasUnsavedChanges ? (profileAutoSave ? 'Modifications en attente' : 'Non enregistré')
                      : <><Check size={13} /> Enregistré</>}
            </span>
            <label className="profile-autosave-toggle" title="Enregistrer automatiquement les changements">
              <input type="checkbox" checked={profileAutoSave} onChange={(event) => onProfileAutoSaveChange(event.target.checked)} />
              Auto
            </label>
            <button type="button" className="profile-save-button" aria-keyshortcuts="Control+S Meta+S" title="Enregistrer (Ctrl+S)" disabled={!profileSyncReady || !profileHasUnsavedChanges || profileSaveState === 'saving'} onClick={() => void saveProfileWithToast()}>
              <Save size={14} /> Enregistrer
            </button>
            <button type="button" className="profile-restore-button" disabled={!profileHasUnsavedChanges || profileSaveState === 'saving'} onClick={onRestoreProfileDraft} title="Annuler les changements non enregistrés">
              <RotateCcw size={14} /> Annuler
            </button>
          </div>
          {profileSaveState === 'error' && profileSaveError && <p className="profile-save-error" role="alert">{profileSaveError}</p>}
        </header>
        <article className="full-profile-preview" id="profile-preview" style={{ ...profileCardStyle(appearance), color: appearance.textColor }}>
          <div
            className={`full-profile-banner${appearance.bannerImage ? ` profile-banner-draggable${isBannerDragging ? ' is-dragging' : ''}` : ''}`}
            style={bannerStyle}
            title={appearance.bannerImage ? 'Glisse pour ajuster le cadrage de la bannière' : undefined}
            onPointerDown={beginBannerDrag}
            onPointerMove={moveBanner}
            onPointerUp={endBannerDrag}
            onPointerCancel={endBannerDrag}
            onLostPointerCapture={endBannerDrag}
          />
          <div className="full-profile-content">
            <ProfileAvatar
              image={appearance.avatar}
              overlay={appearance.avatarOverlay}
              frame={appearance.avatarFrame}
              effect={appearance.avatarEffect}
              effectColor={appearance.effectColor}
              fallback={<UserRound size={39} />}
              className="full-profile-avatar"
              backgroundColor="#4d4650"
              borderColor={appearance.themeColor}
              presence={presenceStatus}
              avatarScale={appearance.avatarScale}
              avatarPositionX={appearance.avatarPositionX}
              avatarPositionY={appearance.avatarPositionY}
            />
            <div className="full-profile-status">{presenceStatus === 'online' ? profile.status || 'Disponible pour discuter' : presenceOptions.find((option) => option.id === presenceStatus)?.label}</div>
            <div className="full-profile-name" style={nicknameTextStyle(appearance.nameStyle, appearance.nameColor, appearance.nameSize, appearance.nameWeight, appearance.nameEffect, appearance.nameGradientEnd)}>{profile.name || 'Votre pseudo'}</div>
            <div className="full-profile-meta" style={{ color: appearance.textColor }}><span>@{profile.handle || 'utilisateur'}</span><i>·</i>
              <label className="server-tag-select"><select aria-label="Tag du serveur" value={profile.serverTag} onChange={(event) => onProfileChange({ ...profile, serverTag: event.target.value })}><option value="">Ajouter un tag…</option>{communities.map((community) => <option key={community.id} value={community.id}>{community.tag ? `[${community.tag}] ${community.name}` : community.name}</option>)}</select></label>
            </div>
            <div className={`profile-badge-row profile-badge-style-${appearance.badgeStyle}`}>
              {badgeCatalog.filter((badge) => earnedBadges.has(badge.id)).map((badge) => <ProfileBadgeIcon key={badge.id} badge={badge} nitroPlan={nitroPlan} />)}
              {earnedBadges.size === 0 && <span className="profile-empty-badges">Aucun badge attribué</span>}
            </div>
            <section className={`gaming-card gaming-card-${nitroPlan ?? 'locked'}`} style={nitroPlan === 'deluxe' ? { background: `linear-gradient(110deg,${appearance.gamingCardColor},#222331)` } : undefined}>
              <div><small>GAMING CARD</small><strong>{profile.name || 'Votre pseudo'}</strong></div>
              <span>NIVEAU {hasNitroFeature(nitroPlan, 'accountLevel') ? profile.level : '—'}</span>
              <p>{nitroPlan === 'perqui' ? 'Carte animée' : nitroPlan === 'deluxe' ? 'Personnalisation avancée' : nitroPlan === 'kaitoune' ? 'Carte standard' : 'Débloque une Gaming Card avec Nitro'}</p>
            </section>
            <div className={`profile-actions-row profile-stats-style-${appearance.statsStyle}`}><span>{friendsCount} ami{friendsCount === 1 ? '' : 's'}</span><span>{communities.length} serveur{communities.length === 1 ? '' : 's'}</span></div>
            <section className="full-profile-bio" id="profile-section-bio"><h3>Bio</h3><textarea aria-label="Bio du profil" value={profile.about} maxLength={190} rows={3} onChange={(event) => onProfileChange({ ...profile, about: event.target.value })} placeholder="Présentez-vous à votre communauté…" style={{ color: appearance.textColor }} /><small>{profile.about.length}/190 caractères</small></section>
            <section className="profile-connections"><h3>Connexions</h3><p>Aucune connexion OAuth n’est configurée ou authentifiée.</p></section>
          </div>
        </article>
        <div className="profile-edit-fields">
          <label>
            <span>Nom d’utilisateur unique</span>
            <div className="username-edit-control">
              <b>@</b>
              <input
                value={usernameDraft}
                maxLength={24}
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="username-account-note"
                onChange={(event) => {
                  setUsernameDraftState({ source: profile.handle, value: event.target.value })
                  setUsernameNotice('')
                  setUsernameError('')
                }}
              />
              <button type="button" disabled={usernameSaving || usernameDraft.trim() === profile.handle} onClick={() => void saveUsername()}>
                {usernameSaving ? '…' : 'Enregistrer'}
              </button>
            </div>
            <small id="username-account-note">3 à 24 lettres, chiffres, points ou tirets bas. Le nom doit être unique.</small>
            {usernameNotice && <small className="username-save-notice" role="status">{usernameNotice}</small>}
            {usernameError && <small className="username-save-error" role="alert">{usernameError}</small>}
          </label>
        </div>
      </main>
      {profileSaveToast && <div className="profile-save-toast" role="status"><Check size={15} />{profileSaveToast}</div>}
    </div>
  )
}

export default App

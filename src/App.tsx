import { Component, Fragment, lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type Dispatch, type ErrorInfo, type FormEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import { FirebaseError } from 'firebase/app'
import JSZip from 'jszip'
import {
  Bell, ChevronDown, ChevronRight, Headphones, Hash, Inbox, Users,
  Mic, Plus, Search, Settings, Sparkles, Video, Volume2, X, Zap, Send,
  CalendarDays, Pin, MessageCircle, Upload, UserRound, LogOut, Shield, Ban,
  Copy, Trash2, Flag, PhoneCall, UserPlus, Gamepad2,
  BadgeCheck, Check, Image as ImageIcon, Link2, LoaderCircle, Palette, RotateCcw,
  Save, SlidersHorizontal, GripVertical, ChevronUp, Smile, Bot, History, Music,
  Play, Square, Pause, Activity, Cpu, HardDrive, Gauge, Terminal, Download, FolderOpen, LayoutDashboard,
  Code2, Languages, Monitor,
} from 'lucide-react'
import AuthView from './AuthView'
import EmailVerificationView from './EmailVerificationView'
import UpdateAnnouncement from './UpdateAnnouncement'
import { bannerDragOverflow } from './bannerCrop'
import { liveKitIdentityForUid } from './voiceIdentity'
import type { CommunityBlueprint } from '../shared/communityBlueprint'
import { externalOAuthResultMessage, readExternalOAuthResult, type ExternalOAuthResult } from './externalOAuth'
import { AccountSettingsExtras, AccountStatusSection, NOVACORD_GAME_CATALOG } from './AccountSettingsExtras'
import LanguageOnboarding from './LanguageOnboarding'
import CommunityRail from './CommunityRail'
import PartnershipSpotlight from './PartnershipSpotlight'
import { completeNovaCordLanguageSetup, hasCompletedNovaCordLanguageSetup } from './languagePreferences'
import { useNovaCordLanguage } from './i18n'
import {
  fetchFirebaseAccountStatus,
  fetchFirebaseOfficialCommunityInvite,
  banFirebaseCommunityMember,
  createFirebaseCommunity,
  createFirebaseCommunityInvite,
  deleteFirebaseCommunity,
  leaveFirebaseCommunity,
  warnFirebaseCommunity,
  fetchFirebaseCommunities,
  fetchFirebaseCommunityChannelStructure,
  fetchPublicCommunityDirectory,
  generateFirebaseCommunityBlueprint,
  joinPublicFirebaseCommunity,
  updateCommunityDirectorySettings,
  fetchFirebaseCommunityAuditLogs,
  fetchFirebaseCommunityBans,
  fetchFirebaseCommunityBoostStatus,
  fetchFirebaseCommunityInvites,
  fetchFirebaseCommunityMessages,
  fetchFirebaseCommunityMembers,
  fetchFirebaseOnlineCommunityMembers,
  fetchFirebaseCommunityPermissionContext,
  searchFirebaseCommunities,
  downloadFirebaseMessageAttachment,
  joinFirebaseCommunity,
  forceJoinFirebaseCommunity,
  fetchFirebaseStaffCommunityMembers,
  fetchFirebaseStaffAccountDetails,
  kickFirebaseCommunityMember,
  observeFirebaseAuth,
  revokeFirebaseCommunityInvite,
  setFirebaseCommunityBoost,
  signOutFirebase,
  sendFirebaseCommunityMessage,
  sendFirebasePresenceHeartbeat,
  deleteFirebaseCommunityMessage,
  sendFirebaseCommunityInviteMessage,
  sendOwnerAnnouncement,
  submitFirebaseModerationAction,
  acceptFirebaseTerms,
  fetchFirebaseCustomInvite,
  saveFirebaseCustomInvite,
  setFirebaseCustomInviteActive,
  deleteFirebaseCustomInvite,
  fetchFirebaseOwnerCustomInviteServers,
  setFirebaseOwnerCustomInviteAccess,
  previewFirebaseCustomInvite,
  joinFirebaseCustomInvite,
  listFirebaseExternalConnections,
  fetchFirebasePublicExternalActivity,
  fetchFirebaseNativeBot,
  saveFirebaseNativeBot,
  deleteFirebaseNativeBot,
  saveFirebaseNativeBotModule,
  saveFirebaseNativeBotCommand,
  deleteFirebaseNativeBotCommand,
  saveFirebaseNativeBotAutomation,
  deleteFirebaseNativeBotAutomation,
  saveFirebaseNativeBotCode,
  testFirebaseNativeBotCode,
  executeFirebaseNativeBotCode,
  importFirebaseNativeBotPackage,
  fetchFirebaseNativeBotHosting,
  hostFirebaseNativeBotAction,
  updateFirebaseNativeBotHostingResources,
  clearFirebaseNativeBotHostLogs,
  fetchFirebaseNativeBotHostFiles,
  fetchFirebaseNativeBotHostFile,
  writeFirebaseNativeBotHostFile,
  fetchFirebaseNativeBotHostVariables,
  setFirebaseNativeBotHostVariable,
  deleteFirebaseNativeBotHostVariable,
  fetchFirebaseNativeBotHostSchedules,
  saveFirebaseNativeBotHostSchedule,
  deleteFirebaseNativeBotHostSchedule,
  createFirebaseNativeBotHostBackup,
  fetchFirebaseNativeBotHostBackups,
  listFirebaseUserBots,
  createFirebaseUserBot,
  getFirebaseUserBot,
  saveFirebaseUserBot,
  deleteFirebaseUserBot,
  diagnoseFirebaseUserBot,
  hostFirebaseUserBotAction,
  provisionFirebaseUserBotRuntimeToken,
  listFirebaseUserBotSecrets,
  setFirebaseUserBotSecret,
  deleteFirebaseUserBotSecret,
  uploadFirebaseInterfaceBackground,
  fetchFirebaseInterfaceBackground,
  saveFirebaseInterfaceBackgroundPreferences,
  deleteFirebaseInterfaceBackground,
  fetchFriendsDashboardPreferences,
  saveFriendsDashboardPreferences,
  type FirebaseInterfaceBackground,
  type PublicCommunitySummary,
  type NativeBot,
  type NativeBotModule,
  type NativeBotCommand,
  type NativeBotAutomation,
  type NativeBotHistory,
  type NativeBotPackage,
  type NativeBotHosting,
  type NativeBotHostLog,
  type NativeBotHostQuota,
  type UserOwnedBot,
  type UserOwnedBotSecret,
  type UserOwnedBotHostingSnapshot,
  startFirebaseExternalOAuth,
  disconnectFirebaseExternalConnection,
  type ExternalProfileConnection,
  unbanFirebaseCommunityMember,
  uploadFirebaseMessageAttachment,
  uploadFirebaseProfileAvatar,
  uploadFirebaseProfileBanner,
  updateFirebaseCommunity,
  updateFirebaseCommunityMemberRoles,
  createFirebaseSupportTicket,
  saveFirebaseChannelPermission,
  listFirebaseSupportTickets,
  getFirebaseSupportTicket,
  listFirebaseSupportTicketMessages,
  sendFirebaseSupportTicketMessage,
  ticketFirebaseSupportAction,
  fetchFirebaseSupportTicketDashboard,
  type CommunitySuggestion,
  fetchFirebaseServerSettings,
  saveFirebaseServerSettings,
  fetchFirebaseCommunitySuggestions,
  createFirebaseCommunitySuggestion,
  voteFirebaseCommunitySuggestion,
  updateFirebaseCommunitySuggestionStatus,
  type FirebaseAccountStatus,
  type FirebaseAuthSnapshot,
  type FirebasePresenceStatus,
} from './firebaseAuth'
import { grantFirebaseBadge, grantFirebaseNitroPlan, removeFirebaseBadgeAssignment, revokeAllFirebaseNitroPlans, revokeFirebaseNitroPlan, subscribeFirebaseBadgeAssignments, type BadgeId } from './firebaseBadges'
import { hasGlobalCommunityDeleteAccess } from '../shared/staffBadgePolicy'
import { friendWidgetIds, isExtraFriendWidgetId, type FriendWidget, type FriendWidgetId } from '../shared/friendsDashboard'
import {
  createDiscordBotProject,
  createNovaCordBotProject,
  type BotTemplateId,
} from '../shared/botBuilder'
import { FriendsDashboardExtraWidget } from './FriendsDashboardWidgets'
import { startSpotifyActivityPolling } from './spotifyActivityPolling'
import {
  acceptFirebaseFriendRequest,
  addFirebaseProfileFrame,
  blockFirebaseUser,
  declineFirebaseFriendRequest,
  deleteFirebaseProfileFrame,
  removeFirebaseFriend,
  reportFirebaseUser,
  searchFirebaseUsers,
  addFirebaseGroupMembers,
  createFirebaseGroupConversation,
  sendFirebaseDirectMessage,
  sendFirebaseGroupMessage,
  sendFirebaseFriendRequest,
  subscribeFirebaseDirectMessages,
  subscribeFirebaseGroupConversations,
  subscribeFirebaseGroupMessages,
  editFirebaseDirectMessage,
  deleteFirebaseDirectMessage,
  createFirebaseDirectCall,
  subscribeFirebaseDirectCall,
  subscribeFirebaseIncomingCalls,
  updateFirebaseDirectCallStatus,
  subscribeFirebaseBlockedUsers,
  subscribeFirebaseFriendRequests,
  subscribeFirebaseFriends,
  subscribeFirebaseRecentUsers,
  subscribeFirebasePublicProfile,
  subscribeFirebaseProfileFrames,
  NOVACORD_SYSTEM_UID,
  unblockFirebaseUser,
  updateFirebasePublicProfile,
  updateFirebasePublicProfileSearchVisibility,
  updateFirebaseUsername,
  type DirectMessage,
  type GroupConversation,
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
  type NicknameDecoration,
} from './socialMessaging'
import { createServerFolder, deleteServerFolder, moveCommunityToFolder, readServerFolders, type ServerFolder } from './serverFolders'
import { fetchNitroSubscription, hasNitroFeature, openNitroCustomerPortal, startNitroCheckout, type NitroPlan } from './nitroBilling'
import {
  createDirectMessageGifToken,
  DIRECT_MESSAGE_EMOJIS,
  isCommunityGifUrl,
  parseDirectMessageContent,
  parseMessageTextLinks,
} from './directMessageMedia'
import type { LocalAccount } from './localAuth'
import {
  COMMUNITY_BOOST_PERKS,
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
  createCommunityBlueprintStructure,
  filterOnlineCommunityMembers,
  groupCommunityMembersByRole,
  removeCommunityCategory,
  type Community as SharedCommunity,
  type CommunityAuditLog,
  type CommunityBan,
  type CommunityBoostStatus,
  type CommunityChatMessage,
  type CommunityChannel,
  type CommunityChannelOverwrite,
  type CommunityInvite,
  type CommunityMember,
  type MessageAttachment,
  type CommunityRole,
  getCommunityInviteLink,
  getCommunityInviteCode,
} from './serverCommunities'
import CommunityInviteCard from './CommunityInviteCard'
import { PrivacyPage, TermsPage } from './LegalPages'
import './App.css'

type View = 'friends' | 'dm' | 'home' | 'settings' | 'serverSettings' | 'voice'
type CommunityTemplate = 'custom' | 'gaming' | 'friends' | 'study' | 'school'
type ProfileAppearance = FirebaseProfileAppearance & { avatar: string; bannerImage: string; bannerColor: string }

const textZoomLevels = [100, 110, 120, 130, 140, 150]

function renderCommunityInviteText(
  text: string,
): ReactNode {
  return (
    <>
      {parseMessageTextLinks(text).map((part, index) => part.type === 'link'
        ? (
          <a
            key={`link-${index}-${part.href}`}
            className="community-invite-message-link novacord-message-link"
            href={part.href}
            target={part.href.startsWith('https://') || part.href.startsWith('http://') ? '_blank' : undefined}
            rel="noopener noreferrer"
          >
            {part.value}
          </a>
        )
        : <Fragment key={`text-${index}`}>{part.value}</Fragment>)}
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
    ...(style === 'underline' ? { textDecoration: 'underline', textUnderlineOffset: '3px' } : {}),
    ...(style === 'strike' ? { textDecoration: 'line-through', textDecorationThickness: '1.5px' } : {}),
    ...(style === 'small-caps' ? { fontVariant: 'small-caps' } : {}),
    ...(style === 'monospace' ? { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' } : {}),
    ...(style === 'serif' ? { fontFamily: 'Georgia, Times New Roman, serif' } : {}),
    ...(style === 'spaced' ? { letterSpacing: '0.14em' } : {}),
    ...(effect === 'gradient' ? {
      backgroundImage: `linear-gradient(90deg,${color},${gradientEnd})`,
      backgroundClip: 'text',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
    } : {}),
    ...(effect === 'glow' ? { textShadow: `0 0 16px ${color}66` } : {}),
  }
}

function decorateNickname(name: string, decoration: NicknameDecoration = 'none'): string {
  switch (decoration) {
    case 'sparkles': return `✦ ${name} ✦`
    case 'crown': return `♛ ${name} ♛`
    case 'stars': return `★ ${name} ★`
    case 'brackets': return `「${name}」`
    case 'hearts': return `♡ ${name} ♡`
    case 'glitch': return `⌁${name}⌁`
    case 'code': return `<${name}>`
    default: return name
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

export function DirectMessageBanner({ image, color, scale, positionX, positionY }: {
  image: string
  color: string
  scale: number
  positionX: number
  positionY: number
}) {
  const position = `${positionX}% ${positionY}%`
  return (
    <div className="dm-topbar-banner" style={image ? { backgroundColor: color } : profileBannerStyle('', color)} aria-hidden="true">
      {image && (
        <img
          src={image}
          alt=""
          draggable={false}
          style={{ objectPosition: position, transformOrigin: position, transform: `scale(${scale})` }}
        />
      )}
    </div>
  )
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
  const [retriedImage, setRetriedImage] = useState('')
  const imageIsAvailable = Boolean(image) && failedImage !== image
  const renderedImage = retriedImage === image && /^https?:\/\//i.test(image)
    ? `${image}${image.includes('?') ? '&' : '?'}retry=1`
    : image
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
            src={renderedImage}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `${avatarPositionX}% ${avatarPositionY}%`,
              transformOrigin: 'center',
              transform: `scale(${avatarScale})`,
            }}
            onError={() => {
              if (retriedImage !== image) {
                setRetriedImage(image)
              } else {
                setFailedImage(image)
              }
            }}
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
type PresenceStatus = FirebasePresenceStatus
const emptyChatMessages: ChatMessage[] = []
const emptyCommunityMembers: CommunityMember[] = []
const OWNER_FIREBASE_UID = '60Px00unZucT52b2DDAONEsqNj32'
const OWNER_PUBLIC_ID = '125561944236878744'

function messageTime(isoTime: string): string {
  const date = new Date(isoTime)
  return Number.isNaN(date.getTime()) ? '…' : date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

function ServerOwnerBadge() {
  return <span className="server-owner-badge" title="Owner de ce serveur">OWNER</span>
}

function formatOfficialDmMessage(text: string): { title: string; reason: string; sections: string[] } {
  const normalized = text.trim()
  const paragraphs = normalized.split(/\n\s*\n/)
  if (paragraphs.length > 1) {
    const title = paragraphs.shift()?.replace(/[.!?]+$/, '') || 'Annonce officielle NovaCord'
    return {
      title,
      reason: '',
      sections: paragraphs,
    }
  }
  const sentences = normalized.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [normalized]
  const title = sentences[0]?.replace(/[.!?]+$/, '') || 'Annonce officielle NovaCord'
  const remaining = sentences.slice(1)
  const reasonIndex = remaining.findIndex((sentence) => /^Motif\s*:/i.test(sentence))
  const reason = reasonIndex >= 0
    ? remaining[reasonIndex].replace(/^Motif\s*:\s*/i, '').replace(/[.!?]+$/, '')
    : ''
  const body = remaining.filter((_, index) => index !== reasonIndex)
  return { title, reason, sections: body.length ? body : remaining.filter(Boolean) }
}

function readDmNotificationPreferences(uid: string): { desktopNotifications: boolean; soundNotifications: boolean; unreadBadges: boolean } {
  const defaults = { desktopNotifications: true, soundNotifications: true, unreadBadges: true }
  try {
    const saved = JSON.parse(localStorage.getItem(`novacord:${uid}:account-preferences`) ?? 'null') as Record<string, unknown> | null
    if (!saved) return defaults
    return {
      desktopNotifications: saved.desktopNotifications !== false,
      soundNotifications: saved.soundNotifications !== false,
      unreadBadges: saved.unreadBadges !== false,
    }
  } catch {
    return defaults
  }
}

function playDmNotificationChime() {
  try {
    const AudioContextClass = window.AudioContext
    if (!AudioContextClass) return
    const context = new AudioContextClass()
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.55)
    gain.connect(context.destination)

    const notes = [
      { frequency: 659.25, start: 0 },
      { frequency: 783.99, start: 0.12 },
      { frequency: 987.77, start: 0.24 },
    ]
    notes.forEach(({ frequency, start }) => {
      const oscillator = context.createOscillator()
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(frequency, context.currentTime + start)
      oscillator.connect(gain)
      oscillator.start(context.currentTime + start)
      oscillator.stop(context.currentTime + start + 0.22)
    })
    window.setTimeout(() => void context.close(), 700)
  } catch {
    // Les sons restent facultatifs lorsque le navigateur bloque l'audio.
  }
}

function playIncomingCallChime() {
  try {
    const AudioContextClass = window.AudioContext
    if (!AudioContextClass) return
    const context = new AudioContextClass()
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.11, context.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 1)
    gain.connect(context.destination)
    ;[440, 554.37, 659.25].forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      oscillator.type = 'triangle'
      oscillator.frequency.setValueAtTime(frequency, context.currentTime + index * 0.16)
      oscillator.connect(gain)
      oscillator.start(context.currentTime + index * 0.16)
      oscillator.stop(context.currentTime + index * 0.16 + 0.28)
    })
    window.setTimeout(() => void context.close(), 1100)
  } catch {
    // The browser may block audio until the user interacts with the page.
  }
}

function CommunityMemberGroups({
  members,
  roles,
  profiles,
  badgeAssignments,
  spotifyActivities,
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
  badgeAssignments: Record<string, BadgeId[]>
  spotifyActivities: Record<string, ExternalProfileConnection['activity']>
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
                  {(badgeAssignments[member.uid] ?? []).filter((badgeId) => badgeId !== 'nitro').length > 0 && (
                    <span className="server-member-account-badges" aria-label="Badges du membre">
                      {(badgeAssignments[member.uid] ?? []).filter((badgeId) => badgeId !== 'nitro').map((badgeId) => {
                        const badge = badgeCatalog.find((item) => item.id === badgeId)
                        return badge ? <ProfileBadgeIcon key={badgeId} badge={badge} /> : null
                      })}
                    </span>
                  )}
                  {spotifyActivities[member.uid] && (
                    <span className="server-member-listening" title={`${spotifyActivities[member.uid]?.title} — ${spotifyActivities[member.uid]?.artist}`}>
                      <Music size={10} />
                      <b>{spotifyActivities[member.uid]?.title}</b>
                    </span>
                  )}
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

export function ServerMemberFriendButton({ isSelf, isFriend, isBlocked, hasIncoming, hasOutgoing, busy, onClick }: {
  isSelf: boolean
  isFriend: boolean
  isBlocked: boolean
  hasIncoming: boolean
  hasOutgoing: boolean
  busy: boolean
  onClick: () => void
}) {
  if (isSelf) return null
  const label = isBlocked ? 'Compte bloqué'
    : isFriend ? 'Déjà ami'
      : hasIncoming ? 'Accepter la demande'
        : hasOutgoing ? 'Demande envoyée'
          : 'Ajouter en ami'
  return <button type="button" className="server-member-add-role" disabled={busy || isBlocked || isFriend || (!hasIncoming && hasOutgoing)} onClick={onClick}>
    <UserPlus size={15} /> {busy ? 'En cours…' : label}
  </button>
}

function ServerMemberProfileDialog({
  member,
  memberProfile,
  memberBadges,
  spotifyActivity,
  ownGameName,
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
  canKickMember,
  canBanMember,
  onKickMember,
  onBanMember,
  onCallMember,
  canCallMember,
  isFriend,
  isBlocked,
  hasIncomingFriendRequest,
  hasOutgoingFriendRequest,
  onFriendAction,
}: {
  member: CommunityMember
  memberProfile?: FirebasePublicProfile
  memberBadges: BadgeId[]
  spotifyActivity: ExternalProfileConnection['activity']
  ownGameName: string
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
  canKickMember: boolean
  canBanMember: boolean
  onKickMember: (memberUid: string) => Promise<void>
  onBanMember: (memberUid: string, reason: string) => Promise<void>
  onCallMember: () => void
  canCallMember: boolean
  isFriend: boolean
  isBlocked: boolean
  hasIncomingFriendRequest: boolean
  hasOutgoingFriendRequest: boolean
  onFriendAction: () => Promise<void>
}) {
  const [rolePickerOpen, setRolePickerOpen] = useState(false)
  const [savingRoleId, setSavingRoleId] = useState('')
  const [roleError, setRoleError] = useState('')
  const [moderationReason, setModerationReason] = useState('')
  const [moderationError, setModerationError] = useState('')
  const [moderationBusy, setModerationBusy] = useState('')
  const [friendActionBusy, setFriendActionBusy] = useState(false)
  const [friendActionError, setFriendActionError] = useState('')
  const [friendActionNotice, setFriendActionNotice] = useState('')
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

  const handleFriendAction = async () => {
    setFriendActionBusy(true)
    setFriendActionError('')
    setFriendActionNotice('')
    try {
      await onFriendAction()
      setFriendActionNotice(hasIncomingFriendRequest ? 'Demande acceptée.' : 'Demande envoyée.')
    } catch (error) {
      console.error('Impossible de mettre à jour la demande d’ami.', error)
      setFriendActionError(error instanceof FirebaseError && error.code === 'permission-denied'
        ? 'Demande refusée. Vérifie les paramètres de blocage ou réessaie.'
        : error instanceof Error ? error.message : 'Impossible de traiter cette demande d’ami.')
    } finally {
      setFriendActionBusy(false)
    }
  }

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

  const kickMember = async () => {
    setModerationBusy('kick')
    setModerationError('')
    try {
      await onKickMember(member.uid)
      onClose()
    } catch (error) {
      setModerationError(error instanceof Error ? error.message : 'Impossible d’expulser ce membre.')
    } finally {
      setModerationBusy('')
    }
  }

  const banMember = async () => {
    setModerationBusy('ban')
    setModerationError('')
    try {
      await onBanMember(member.uid, moderationReason.trim() || 'Banni depuis la fiche membre.')
      onClose()
    } catch (error) {
      setModerationError(error instanceof Error ? error.message : 'Impossible de bannir ce membre.')
    } finally {
      setModerationBusy('')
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
            )}>{decorateNickname(name, memberProfile?.nameDecoration ?? (isSelf ? currentAppearance.nameDecoration : 'none'))}</h2>
            {member.uid === communityOwnerUid && <ServerOwnerBadge />}
          </div>
          <span className="server-member-profile-handle">@{handle}</span>
          {memberBadges.length > 0 && (
            <div className="server-member-profile-badges" aria-label="Badges du membre">
              {memberBadges.filter((badgeId) => badgeId !== 'nitro').map((badgeId) => {
                const badge = badgeCatalog.find((item) => item.id === badgeId)
                return badge ? <ProfileBadgeIcon key={badgeId} badge={badge} /> : null
              })}
            </div>
          )}
          <GameActivityBadge
            name={isSelf ? ownGameName : memberProfile?.gameName ?? ''}
            desktopName={isSelf ? undefined : memberProfile?.desktopActivityName}
            desktopKind={isSelf ? undefined : memberProfile?.desktopActivityKind}
          />
          {spotifyActivity && (
            <a
              className="server-member-listening-card"
              href={spotifyActivity.url ?? undefined}
              target={spotifyActivity.url ? '_blank' : undefined}
              rel="noopener noreferrer"
            >
              {spotifyActivity.coverUrl
                ? <img src={spotifyActivity.coverUrl} alt="" />
                : <span><Music size={18} /></span>}
              <div><small>Écoute sur Spotify</small><strong>{spotifyActivity.title}</strong><b>{spotifyActivity.artist}</b></div>
            </a>
          )}
          <p className="server-member-profile-server">{communityName}</p>
          {about && <p className="server-member-profile-about">{about}</p>}
          {!isSelf && (
            <div className="server-member-profile-actions">
              <button type="button" className="server-member-add-role" disabled={!canCallMember} onClick={onCallMember}><PhoneCall size={15} /> Appeler</button>
              <ServerMemberFriendButton
                isSelf={isSelf}
                isFriend={isFriend}
                isBlocked={isBlocked}
                hasIncoming={hasIncomingFriendRequest}
                hasOutgoing={hasOutgoingFriendRequest}
                busy={friendActionBusy}
                onClick={() => void handleFriendAction()}
              />
            </div>
          )}
          {friendActionError && <p className="server-member-role-error" role="alert">{friendActionError}</p>}
          {friendActionNotice && <p className="server-member-friend-notice" role="status">{friendActionNotice}</p>}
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
          {(canKickMember || canBanMember) && member.uid !== communityOwnerUid && member.uid !== currentUid && (
            <div className="server-member-moderation-actions">
              <strong>Modération du serveur</strong>
              {canKickMember && (
                <button type="button" className="server-member-kick" disabled={Boolean(moderationBusy)} onClick={() => void kickMember()}>
                  Expulser
                </button>
              )}
              {canBanMember && (
                <div className="server-member-ban">
                  <input
                    type="text"
                    value={moderationReason}
                    onChange={(event) => setModerationReason(event.target.value)}
                    placeholder="Motif du bannissement"
                    aria-label="Motif du bannissement"
                  />
                  <button type="button" className="server-member-ban-button" disabled={Boolean(moderationBusy)} onClick={() => void banMember()}>
                    Bannir
                  </button>
                </div>
              )}
              {moderationError && <p className="server-member-role-error" role="alert">{moderationError}</p>}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

export function GameActivityBadge({ name, desktopName, desktopKind }: { name: string; desktopName?: string; desktopKind?: 'game' | 'app' }) {
  const detectedName = desktopName?.trim() ? desktopName : ''
  if (detectedName) {
    return <div className="profile-game-activity"><Gamepad2 size={17} aria-hidden="true" /><span>{desktopKind === 'game' ? 'Joue à ' : 'Utilise '}<strong>{detectedName}</strong></span></div>
  }
  if (!name) return null
  return <div className="profile-game-activity"><Gamepad2 size={17} aria-hidden="true" /><span>Joue à <strong>{name}</strong></span></div>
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
const DirectCallRingingView = lazy(() => import('./DirectCallView').then(({ DirectCallRingingView }) => ({ default: DirectCallRingingView })))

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
  { id: 'nitro-perqui', icon: '🏆', image: '/badges/nitro-perqui.png', name: 'Nova Low', description: 'Abonnement Nova Low attribué à ce compte.' },
  { id: 'nitro-deluxe', icon: '💎', image: '/badges/nitro-deluxe.png', name: 'Nova Mid', description: 'Abonnement Nova Mid attribué à ce compte.' },
  { id: 'nitro-kaitoune', icon: '🔷', image: '/badges/nitro-kaitoune.png', name: 'Nova High', description: 'Abonnement Nova High attribué à ce compte.' },
  { id: 'exclusive', icon: '✨', image: '/badges/exclusive.png', name: 'Badge exclusif', description: 'Inclus avec les abonnements Nova Low et Nova Mid.' },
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
  { id: 'beta-tester', icon: '🧪', image: '/badges/Beta%20Testeur.png', name: 'Beta Testeur', description: 'Attribué aux membres participant aux tests bêta de NovaCord.' },
  { id: 'streamer', icon: '📡', image: '/badges/Streamer.png', name: 'Streamer', description: 'Attribué aux créateurs diffusant du contenu NovaCord.' },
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
    name: 'Nova Low',
    icon: '🏆',
    image: '/badges/nitro-perqui.png',
    price: '9,99 €',
    features: ['Thèmes supplémentaires', 'Pseudo animé', 'Émojis de serveur dans les DM', 'Badge Nitro exclusif', 'Curseur personnalisé', 'Messages programmés', 'Rôles premium', 'Partage de fichiers avancé', 'Masquer le profil des résultats publics'],
  },
  {
    id: 'deluxe',
    name: 'Nova Mid',
    icon: '💎',
    image: '/badges/nitro-deluxe.png',
    price: '5,99 €',
    features: ['Thèmes supplémentaires', 'Pseudo animé', 'Émojis de serveur dans les DM', 'Badge Nitro exclusif', 'Messages programmés', 'Rôles premium', 'Partage de fichiers avancé', 'Masquer le profil des résultats publics'],
  },
  {
    id: 'kaitoune',
    name: 'Nova High',
    icon: '🔷',
    image: '/badges/nitro-kaitoune.png',
    price: '2,99 €',
    features: ['Thèmes supplémentaires', 'Pseudo animé', 'Émojis de serveur dans les DM', 'Messages programmés', 'Rôles premium', 'Masquer le profil des résultats publics'],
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
  'channels.create',
  'channels.edit',
  'channels.delete',
  'channels.duplicate',
  'channels.move',
  'channels.manage_categories',
  'channels.manage_settings',
  'channels.permissions.view',
  'channels.permissions.edit',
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
    voiceDisplayMode: 'classic',
    avatarFrame: 'none',
    bannerImage: '',
    bannerColor: '#392c47',
    nameColor: '#f5f2ff',
    nameStyle: 'normal',
    nameSize: 26,
    nameWeight: 800,
    nameEffect: 'none',
    nameGradientEnd: '#ff8cb4',
    nameDecoration: 'none',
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
      voiceDisplayMode: parsed.voiceDisplayMode === 'avatar' ? 'avatar' : 'classic',
      avatarFrame: parsed.avatarFrame === 'violet' || parsed.avatarFrame === 'gold' ? parsed.avatarFrame : 'none',
      bannerImage: typeof parsed.bannerImage === 'string' ? parsed.bannerImage : defaults.bannerImage,
      bannerColor: typeof parsed.bannerColor === 'string' && /^#[\da-f]{6}$/i.test(parsed.bannerColor) ? parsed.bannerColor : defaults.bannerColor,
      nameColor: typeof parsed.nameColor === 'string' && /^#[\da-f]{6}$/i.test(parsed.nameColor) ? parsed.nameColor : defaults.nameColor,
      nameStyle: [
        'normal', 'bold', 'italic', 'bold-italic',
        'underline', 'strike', 'small-caps', 'monospace', 'serif', 'spaced',
      ].includes(String(parsed.nameStyle))
        ? parsed.nameStyle as NicknameStyle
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
      nameDecoration: ['sparkles', 'crown', 'stars', 'brackets', 'hearts', 'glitch', 'code'].includes(String(parsed.nameDecoration))
        ? parsed.nameDecoration as NicknameDecoration
        : defaults.nameDecoration,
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
  squareCrop = false,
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
          if (squareCrop) {
            const outputDimension = Math.max(1, Math.round(maximumDimension * scale))
            const cropSize = Math.min(sourceImage.naturalWidth, sourceImage.naturalHeight)
            const cropX = Math.round((sourceImage.naturalWidth - cropSize) / 2)
            const cropY = Math.round((sourceImage.naturalHeight - cropSize) / 2)
            canvas.width = outputDimension
            canvas.height = outputDimension
            context.imageSmoothingQuality = 'high'
            context.drawImage(
              sourceImage,
              cropX,
              cropY,
              cropSize,
              cropSize,
              0,
              0,
              outputDimension,
              outputDimension,
            )
          } else {
            const dimensionScale = Math.min(1, maximumDimension * scale / Math.max(sourceImage.naturalWidth, sourceImage.naturalHeight))
            canvas.width = Math.max(1, Math.round(sourceImage.naturalWidth * dimensionScale))
            canvas.height = Math.max(1, Math.round(sourceImage.naturalHeight * dimensionScale))
          context.imageSmoothingQuality = 'high'
          context.drawImage(sourceImage, 0, 0, canvas.width, canvas.height)
          }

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

const NOVACORD_TERMS_VERSION = '2026-12-05'

function TermsGate({ account, onLogout, children }: { account: LocalAccount; onLogout: () => void | Promise<void>; children: ReactNode }) {
  const acceptanceKey = `novacord-terms-accepted:${account.authUid ?? account.id}:${NOVACORD_TERMS_VERSION}`
  const [accepted, setAccepted] = useState(() => {
    try {
      return localStorage.getItem(acceptanceKey) === 'accepted'
    } catch {
      return false
    }
  })
  const [acceptedConsent, setAcceptedConsent] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const [acceptError, setAcceptError] = useState('')

  if (accepted) return <>{children}<UpdateAnnouncement accountId={account.authUid ?? account.id} /></>

  const acceptTerms = async () => {
    if (!acceptedConsent || accepting) return
    setAccepting(true)
    setAcceptError('')
    try {
      await acceptFirebaseTerms(account.authUid ?? account.id, NOVACORD_TERMS_VERSION)
      localStorage.setItem(acceptanceKey, 'accepted')
      setAccepted(true)
    } catch (error) {
      setAcceptError(error instanceof Error ? error.message : 'Impossible d’enregistrer ton acceptation.')
    } finally {
      setAccepting(false)
    }
  }

  return (
    <main className="terms-gate">
      <section className="terms-gate-card" role="dialog" aria-modal="true" aria-labelledby="terms-title">
        <header>
          <span className="terms-gate-logo">N</span>
          <div><small>NOVACORD</small><h1 id="terms-title">Conditions Générales d’Utilisation</h1></div>
          <b>v1 · 5 déc. 2026</b>
        </header>

        <div className="terms-gate-scroll" tabIndex={0}>
          <h2>Bienvenue sur NovaCord</h2>
          <p>En créant un compte ou en utilisant NovaCord, vous reconnaissez avoir pris connaissance des présentes conditions et acceptez de les respecter.</p>
          <h3>1. Présentation</h3>
          <p>NovaCord permet de créer des communautés, gérer des serveurs, échanger des messages, créer des salons, gérer les rôles et permissions, utiliser les tickets et suggestions, modérer les communautés et partager des contenus.</p>
          <h3>2. Création d’un compte</h3>
          <p>Vous devez fournir des informations exactes, ne pas usurper l’identité d’autrui, protéger vos identifiants, ne pas partager votre compte avec des personnes non autorisées et signaler toute activité suspecte.</p>
          <h3>3. Règles de comportement</h3>
          <p>Il est interdit de harceler, menacer ou intimider ; tenir des propos discriminatoires ou haineux ; diffuser des contenus illégaux ; publier des informations personnelles sans autorisation ; envoyer des messages abusifs ; diffuser des logiciels malveillants ; perturber la plateforme ; usurper l’identité de l’équipe ; ou exploiter des failles sans autorisation.</p>
          <h3>4. Utilisation des serveurs</h3>
          <p>Les propriétaires et administrateurs sont responsables des rôles, permissions, salons, règles communautaires, outils de modération, tickets et suggestions de leurs communautés.</p>
          <h3>5. Modération et sanctions</h3>
          <p>NovaCord peut appliquer un avertissement, une restriction, une suspension temporaire, une exclusion ou une suspension définitive selon la gravité et la répétition des faits.</p>
          <h3>6. Sécurité</h3>
          <p>Tout accès non autorisé, contournement de permissions, exploitation de vulnérabilité, attaque ou accès à des données sans autorisation est strictement interdit. Les vulnérabilités doivent être signalées de manière responsable.</p>
          <h3>7. Contenus publiés</h3>
          <p>Vous restez responsable des contenus publiés et devez disposer des droits nécessaires. Toute atteinte aux droits d’autrui est interdite. NovaCord reçoit uniquement les autorisations techniques nécessaires à l’hébergement, au stockage et à l’affichage.</p>
          <h3>8. Disponibilité</h3>
          <p>NovaCord peut être temporairement indisponible pour maintenance, mise à jour, problème technique, incident de sécurité ou circonstance indépendante de ses équipes.</p>
          <h3>9. Propriété intellectuelle</h3>
          <p>L’identité visuelle, le logo, l’interface, le nom et les éléments graphiques propres à NovaCord sont protégés. Les utilisateurs conservent leurs droits sur leurs contenus.</p>
          <h3>10. Données personnelles</h3>
          <p>NovaCord traite les données nécessaires à son fonctionnement conformément à une Politique de confidentialité distincte et aux droits applicables, notamment le RGPD.</p>
          <h3>11. Modification des conditions</h3>
          <p>NovaCord peut modifier les CGU selon les évolutions du service ou de la réglementation. Les modifications importantes seront annoncées par un moyen approprié.</p>
          <h3>12. Contact</h3>
          <p>Plateforme : NovaCord. Pour toute question, contactez l’équipe via les canaux officiels affichés sur le site.</p>
          <h3>13. Acceptation</h3>
          <p>En utilisant NovaCord, vous reconnaissez avoir pris connaissance de ces Conditions Générales d’Utilisation et vous engagez à les respecter.</p>
        </div>
        <footer>
          <nav className="terms-gate-links" aria-label="Documents légaux">
            <a href="/terms" target="_blank" rel="noopener noreferrer">Lire les CGU</a>
            <a href="/privacy" target="_blank" rel="noopener noreferrer">Politique de confidentialité</a>
          </nav>
          <label className="terms-gate-consent">
            <input type="checkbox" checked={acceptedConsent} onChange={(event) => setAcceptedConsent(event.target.checked)} />
            <span>J’ai lu et j’accepte les Conditions Générales d’Utilisation de NovaCord.</span>
          </label>
          {acceptError && <p className="terms-gate-error" role="alert">{acceptError}</p>}
          <div>
            <button type="button" className="terms-gate-decline" onClick={() => void onLogout()}>Refuser et se déconnecter</button>
            <button type="button" className="terms-gate-accept" disabled={!acceptedConsent || accepting} onClick={() => void acceptTerms()}>
              {accepting ? 'Enregistrement…' : 'Accepter et continuer'}
            </button>
          </div>
        </footer>
      </section>
    </main>
  )
}

function App() {
  const { t } = useNovaCordLanguage()
  const [authState, setAuthState] = useState<FirebaseAuthSnapshot | { status: 'loading' }>(
    () => typeof window === 'undefined' ? { status: 'signed-out' } : { status: 'loading' },
  )
  const [languageSetupComplete, setLanguageSetupComplete] = useState(hasCompletedNovaCordLanguageSetup)
  const [languageSetupError, setLanguageSetupError] = useState('')
  const isInitialAuthEvent = useRef(true)

  useEffect(() => observeFirebaseAuth((snapshot) => {
    if (snapshot.status === 'verification-required' && !isInitialAuthEvent.current) return
    isInitialAuthEvent.current = false
    setAuthState(snapshot)
  }), [])

  const setAuthenticatedAccount = (account: LocalAccount) => setAuthState({ status: 'authenticated', account })
  const setVerificationRequired = (email: string) => setAuthState({ status: 'verification-required', email })
  const completeLanguageSetup = () => {
    try {
      completeNovaCordLanguageSetup()
      setLanguageSetupError('')
    } catch (error) {
      console.error('Impossible d’enregistrer la configuration de langue.', error)
      setLanguageSetupError(t('languageError'))
    }
    setLanguageSetupComplete(true)
  }

  const logout = async () => {
    try {
      await signOutFirebase()
      setAuthState({ status: 'signed-out' })
    } catch (error) {
      console.error('Impossible de fermer la session Firebase.', error)
      setAuthState({ status: 'error', message: error instanceof Error ? error.message : 'Impossible de fermer la session.' })
    }
  }

  if (typeof window !== 'undefined') {
    const publicPath = window.location.pathname.replace(/\/+$/, '') || '/'
    if (publicPath === '/privacy') return <PrivacyPage />
    if (publicPath === '/terms') return <TermsPage />
  }

  if (authState.status === 'loading') {
    return <main className="auth-screen"><section className="auth-card"><p className="auth-eyebrow">NovaCord</p><p className="auth-description">{t('firebaseConnecting')}</p></section></main>
  }
  if (authState.status === 'verification-required') {
    return <EmailVerificationView email={authState.email} onVerified={setAuthenticatedAccount} onSignOut={logout} />
  }
  if (authState.status === 'authenticated') {
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/bots') {
      return (
        <TermsGate account={authState.account} onLogout={logout}>
          <AppWorkspaceErrorBoundary>
            <MyBotsPage authUser={authState.account} onLogout={logout} />
          </AppWorkspaceErrorBoundary>
        </TermsGate>
      )
    }
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/hosting') {
      return (
        <TermsGate account={authState.account} onLogout={logout}>
          <AppWorkspaceErrorBoundary>
            <HostingPage authUser={authState.account} onLogout={logout} />
          </AppWorkspaceErrorBoundary>
        </TermsGate>
      )
    }
    return (
      <TermsGate account={authState.account} onLogout={logout}>
        <AppWorkspaceErrorBoundary>
          <AppWorkspace key={authState.account.id} authUser={authState.account} onLogout={logout} />
        </AppWorkspaceErrorBoundary>
      </TermsGate>
    )
  }

  if (!languageSetupComplete) {
    return <LanguageOnboarding onContinue={completeLanguageSetup} error={languageSetupError} />
  }

  return (
    <AuthView
      initialError={authState.status === 'error' ? authState.message : languageSetupError}
      onAuthenticated={setAuthenticatedAccount}
      onVerificationRequired={setVerificationRequired}
    />
  )
}

function MyBotsPage({ authUser, onLogout }: { authUser: LocalAccount; onLogout: () => void }) {
  const [bots, setBots] = useState<UserOwnedBot[]>([])
  const [communities, setCommunities] = useState<Community[]>([])
  const [communityId, setCommunityId] = useState('')
  const [selectedBotId, setSelectedBotId] = useState('')
  const [selectedBot, setSelectedBot] = useState<UserOwnedBot | null>(null)
  const [projectFiles, setProjectFiles] = useState<Array<{ path: string; isDirectory: boolean; contentType: string; size: number; updatedAt: string }>>([])
  const [secrets, setSecrets] = useState<UserOwnedBotSecret[]>([])
  const [secretKey, setSecretKey] = useState('BOT_SETTING')
  const [secretValue, setSecretValue] = useState('')
  const [externalRuntimeToken, setExternalRuntimeToken] = useState('')
  const [hosting, setHosting] = useState<UserOwnedBotHostingSnapshot | null>(null)
  const [hostingError, setHostingError] = useState('')
  const [diagnosis, setDiagnosis] = useState<Awaited<ReturnType<typeof diagnoseFirebaseUserBot>> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [prefix, setPrefix] = useState('!')
  const [language, setLanguage] = useState<'javascript' | 'python'>('javascript')
  const [hostingProvider, setHostingProvider] = useState<UserOwnedBot['hostingProvider']>('manual')

  const selectBot = useCallback((botId: string) => {
    if (botId === selectedBotId) return
    setSelectedBot(null)
    setProjectFiles([])
    setSecrets([])
    setExternalRuntimeToken('')
    setHosting(null)
    setHostingError('')
    setDiagnosis(null)
    setSelectedBotId(botId)
  }, [selectedBotId])

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const current = await listFirebaseUserBots()
      setBots(current)
      if (!selectedBotId && current[0]) selectBot(current[0].id)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible de charger les bots.')
    } finally {
      setLoading(false)
    }
  }, [selectedBotId, selectBot])

  useEffect(() => { void refresh() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let active = true
    void fetchFirebaseCommunities().then((loaded) => {
      if (!active) return
      setCommunities(loaded)
      setCommunityId((current) => current || loaded.find((community) => community.ownerUid === authUser.id)?.id || '')
    }).catch((caught) => {
      if (active) setError(caught instanceof Error ? caught.message : 'Impossible de charger les communautés NovaCord.')
    })
    return () => { active = false }
  }, [authUser.id])

  useEffect(() => {
    if (!selectedBotId) {
      setSelectedBot(null)
      setProjectFiles([])
      setSecrets([])
      setHosting(null)
      setHostingError('')
      setDiagnosis(null)
      return
    }
    let active = true
    void (async () => {
      setLoading(true)
      setError('')
      try {
        const dashboard = await getFirebaseUserBot(selectedBotId)
        if (!active) return
        setSelectedBot(dashboard.bot)
        setProjectFiles(dashboard.files)
        setSecrets(await listFirebaseUserBotSecrets(selectedBotId))
        setDiagnosis(await diagnoseFirebaseUserBot(selectedBotId))
        setHosting(null)
        setHostingError('')
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : 'Impossible de charger le bot.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [selectedBotId])

  const selectedBotPlatform = selectedBot?.platform
  const selectedBotHostingProvider = selectedBot?.hostingProvider

  useEffect(() => {
    if (!selectedBotId || selectedBotPlatform !== 'novacord' || selectedBotHostingProvider !== 'pterodactyl') return
    let active = true
    void hostFirebaseUserBotAction(selectedBotId, 'status').then((snapshot) => {
      if (active) {
        setHosting(snapshot)
        setHostingError('')
      }
    }).catch((caught) => {
      if (active) {
        setHosting(null)
        setHostingError(caught instanceof Error ? caught.message : 'Impossible de vérifier Pterodactyl.')
      }
    })
    return () => { active = false }
  }, [selectedBotId, selectedBotPlatform, selectedBotHostingProvider])

  const createBot = async () => {
    if (!name.trim() || !communityId) return
    setLoading(true)
    setError('')
    try {
      const created = await createFirebaseUserBot({
        platform: 'novacord',
        communityId,
        hostingProvider,
        name: name.trim(),
        description: description.trim(),
        avatarUrl: avatarUrl.trim(),
        prefix,
        applicationId: '',
        guildId: '',
        language,
        templateId: 'custom',
      })
      setCreateOpen(false)
      setName('')
      setDescription('')
      setAvatarUrl('')
      setPrefix('!')
      setHostingProvider('manual')
      selectBot(created.bot.id)
      await refresh()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible de créer le bot.')
    } finally {
      setLoading(false)
    }
  }

  const saveBot = async () => {
    if (!selectedBot) return
    setLoading(true)
    setError('')
    try {
      const version = await saveFirebaseUserBot(selectedBot)
      setSelectedBot((current) => current ? { ...current, projectVersion: version, updatedAt: new Date().toISOString() } : current)
      setDiagnosis(await diagnoseFirebaseUserBot(selectedBot.id))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible d’enregistrer le bot.')
    } finally {
      setLoading(false)
    }
  }

  const exportProject = async () => {
    if (!selectedBot) return
    const zip = new JSZip()
    if (selectedBot.platform === 'novacord') {
      const files = createNovaCordBotProject({
        name: selectedBot.name,
        language: selectedBot.language,
        prefix: selectedBot.prefix,
      })
      const entrypoint = selectedBot.language === 'python' ? 'novacord.py' : 'novacord.js'
      for (const file of files) zip.file(file.path, file.path === entrypoint && selectedBot.codeSource ? selectedBot.codeSource : file.content)
      zip.file('EXPORT-NOVACORD.txt', 'Projet de bot natif NovaCord. Le jeton d’accès interne et tout secret sont exclus de cette archive.')
    } else {
      const files = createDiscordBotProject({
        name: selectedBot.name,
        templateId: selectedBot.templateId as BotTemplateId,
        prefix: selectedBot.prefix,
        applicationId: selectedBot.applicationId,
        guildId: selectedBot.guildId,
      })
      for (const file of files) zip.file(file.path, file.path === 'src/index.js' && selectedBot.codeSource ? selectedBot.codeSource : file.content)
      zip.file('EXPORT-NOVACORD.txt', 'Projet Discord indépendant exporté depuis NovaCord. Aucun token n’est inclus dans cette archive.')
    }
    const blob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${selectedBot.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'novacord-bot'}-v${selectedBot.projectVersion}.zip`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const runHostingAction = async (action: 'start' | 'stop' | 'restart') => {
    if (!selectedBot || selectedBot.hostingProvider !== 'pterodactyl') return
    setLoading(true)
    setError('')
    try {
      const snapshot = await hostFirebaseUserBotAction(selectedBot.id, action)
      setHosting(snapshot)
      setHostingError('')
      setSelectedBot((current) => current ? { ...current, enabled: snapshot.status !== 'stopped' } : current)
      setSecrets(await listFirebaseUserBotSecrets(selectedBot.id))
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Impossible d’exécuter cette action Pterodactyl.'
      setHostingError(message)
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const generateExternalRuntimeToken = async () => {
    if (!selectedBot) return
    const rotate = secrets.some((secret) => secret.key === 'NOVACORD_BOT_TOKEN')
    if (rotate && !window.confirm('Renouveler ce jeton invalidera immédiatement sa version précédente. Confirme seulement si tu peux aussi le remplacer sur ton hébergeur.')) return
    setLoading(true)
    setError('')
    try {
      setExternalRuntimeToken(await provisionFirebaseUserBotRuntimeToken(selectedBot.id, rotate))
      setSecrets(await listFirebaseUserBotSecrets(selectedBot.id))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible de générer le jeton du runtime.')
    } finally {
      setLoading(false)
    }
  }

  const hostingProviderLabels: Partial<Record<UserOwnedBot['hostingProvider'], string>> = {
    manual: 'Installation manuelle / ZIP',
    docker: 'Docker',
    pterodactyl: 'Pterodactyl',
    railway: 'Railway',
    render: 'Render',
    fly: 'Fly.io',
    vps: 'VPS Linux',
    local: 'Développement local',
    novacord: 'NovaCord (ancien)',
    other: 'Autre fournisseur',
  }

  const entrypoint = selectedBot?.language === 'python' ? 'novacord.py' : 'novacord.js'

  return (
    <main className="hosting-page botbuilder-page">
      <aside className="hosting-page-sidebar">
        <button type="button" className="hosting-page-brand" onClick={() => window.location.assign('/')}>
          <img src="/novacord-logo.webp?v=20261204" alt="" />
          <span><b>NovaCord</b><small>Mes bots</small></span>
        </button>
        <nav className="hosting-page-bots" aria-label="Mes bots NovaCord">
          <small>BOTS NOVACORD</small>
          {bots.map((bot) => (
            <button type="button" key={bot.id} className={selectedBotId === bot.id ? 'active' : ''} onClick={() => selectBot(bot.id)}>
              <span className="hosting-page-bot-avatar">{bot.avatarUrl ? <img src={bot.avatarUrl} alt="" /> : <Bot size={17} />}</span>
              <span><b>{bot.name}</b><small>{bot.hostingProvider === 'pterodactyl' ? 'Pterodactyl' : 'Projet exportable'}</small></span>
            </button>
          ))}
          {bots.length === 0 && <p className="hosting-page-empty">Aucun bot créé.</p>}
          <button type="button" onClick={() => setCreateOpen(true)}><Plus size={14} /> Nouveau bot</button>
        </nav>
        <button type="button" className="hosting-page-back" onClick={() => window.location.assign('/')}><LogOut size={14} /> Retour à NovaCord</button>
      </aside>

      <section className="hosting-page-workspace">
        <header className="hosting-page-header">
          <div>          <small>NOVACORD BOT BUILDER</small><h1>Mes bots</h1></div>
          <div className="hosting-page-header-actions">
            <button type="button" onClick={() => setCreateOpen(true)}><Plus size={14} /> Nouveau bot</button>
            <button type="button" onClick={onLogout}><LogOut size={14} /> Quitter</button>
          </div>
        </header>

        {error && <p className="hosting-page-error" role="alert">{error}</p>}

        {createOpen && (
          <section className="botbuilder-create" aria-labelledby="botbuilder-create-title">
            <div className="botbuilder-create-heading">
              <div>
                <span className="botbuilder-eyebrow"><Sparkles size={13} /> CONFIGURATION DU PROJET</span>
                <h2 id="botbuilder-create-title">Crée ton prochain bot</h2>
                <p>Crée un bot natif NovaCord et personnalise son code dans son fichier d’entrée.</p>
              </div>
              <div className="botbuilder-progress" aria-label="Étapes de création">
                <span className="active"><i>1</i> Identité</span><b />
                <span className={communityId ? 'active' : ''}><i>2</i> Communauté</span><b />
                <span><i>3</i> Code</span>
              </div>
            </div>

            <div className="botbuilder-create-layout">
              <div className="botbuilder-create-main">
                <section className="botbuilder-card">
                  <header className="botbuilder-card-heading">
                    <span className="botbuilder-card-icon"><Bot size={17} /></span>
                    <div><h3>Informations générales</h3><p>Choisis l’identité et le langage de ton bot NovaCord.</p></div>
                    <span className="botbuilder-card-step">01</span>
                  </header>
                  <div className="botbuilder-fields">
                    <label className="botbuilder-field">
                      <span>Nom du bot <b>*</b></span>
                      <input autoFocus value={name} maxLength={48} onChange={(event) => setName(event.target.value)} placeholder="Ex. Gardien Nova" required />
                    </label>
                    <label className="botbuilder-field">
                      <span>Préfixe des commandes</span>
                      <input value={prefix} maxLength={12} onChange={(event) => setPrefix(event.target.value)} placeholder="!" />
                    </label>
                    <label className="botbuilder-field">
                      <span>Communauté NovaCord <b>*</b></span>
                      <select value={communityId} onChange={(event) => setCommunityId(event.target.value)} required>
                        <option value="">Choisir une communauté…</option>
                        {communities.map((community) => <option value={community.id} key={community.id}>{community.name}</option>)}
                      </select>
                      <small>Tu dois disposer des droits de gestion de cette communauté.</small>
                    </label>
                    <label className="botbuilder-field botbuilder-field-wide">
                      <span>Description</span>
                      <textarea value={description} maxLength={500} onChange={(event) => setDescription(event.target.value)} placeholder="Décris ce que ton bot fera pour ta communauté…" rows={3} />
                      <small>{description.length}/500 caractères</small>
                    </label>
                    <label className="botbuilder-field botbuilder-field-wide">
                      <span>URL de l’avatar <em>HTTPS</em></span>
                      <input type="url" value={avatarUrl} maxLength={500} onChange={(event) => setAvatarUrl(event.target.value)} placeholder="https://exemple.com/avatar.png" />
                    </label>
                    <label className="botbuilder-field">
                      <span>Langage</span>
                      <select value={language} onChange={(event) => setLanguage(event.target.value as 'javascript' | 'python')}>
                        <option value="javascript">JavaScript (novacord.js)</option>
                        <option value="python">Python (novacord.py)</option>
                      </select>
                    </label>
                    <label className="botbuilder-field">
                      <span>Hébergeur prévu</span>
                      <select value={hostingProvider} onChange={(event) => setHostingProvider(event.target.value as UserOwnedBot['hostingProvider'])}>
                        <option value="manual">Manuel / ZIP (gratuit)</option>
                        <option value="docker">Docker / Compose</option>
                        <option value="railway">Railway (crédits gratuits limités)</option>
                        <option value="render">Render (gratuit avec mise en veille)</option>
                        <option value="fly">Fly.io (crédits, paiement requis)</option>
                        <option value="pterodactyl">Pterodactyl (connexion API)</option>
                      </select>
                    </label>
                  </div>
                </section>

                <section className="botbuilder-card">
                  <header className="botbuilder-card-heading">
                    <span className="botbuilder-card-icon"><Terminal size={17} /></span>
                    <div><h3>Fichier du bot</h3><p>Le processus hébergé exécutera ce fichier d’entrée.</p></div>
                    <span className="botbuilder-card-step">02</span>
                  </header>
                  <p className="botbuilder-template-note"><Code2 size={14} /> Le projet contient <code>{language === 'python' ? 'novacord.py' : 'novacord.js'}</code>, un Dockerfile et un fichier Compose. Pterodactyl est facultatif; les fournisseurs sans API se déploient à partir du ZIP exporté.</p>
                </section>
              </div>

              <aside className="botbuilder-create-aside">
                <section className="botbuilder-preview-card">
                  <div className="botbuilder-preview-cover"><span>APERÇU DU BOT</span><span className="botbuilder-online-dot" /></div>
                  <div className="botbuilder-preview-body">
                    <div className="botbuilder-preview-avatar">
                      {avatarUrl ? <img src={avatarUrl} alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} /> : <Bot size={25} />}
                    </div>
                    <span className="botbuilder-preview-badge"><Bot size={11} /> NOVACORD</span>
                    <h3>{name.trim() || 'Ton nouveau bot'}</h3>
                    <p>{description.trim() || 'Ton bot natif apparaîtra ici.'}</p>
                    <div className="botbuilder-preview-prefix"><span>PRÉFIXE</span><code>{prefix || '!'}</code></div>
                    <div className="botbuilder-preview-model"><span>HÉBERGEUR</span><b>{hostingProviderLabels[hostingProvider] || 'Manuel / ZIP'}</b></div>
                  </div>
                </section>
                <section className="botbuilder-tip-card">
                  <Sparkles size={16} />
                  <div><b>Aucun compte Discord ni VPS requis</b><p>Le jeton interne est généré séparément, puis configuré comme secret sur l’hébergeur choisi. Il n’est jamais inclus dans le ZIP.</p></div>
                </section>
              </aside>
            </div>

            <footer className="botbuilder-create-footer">
              <button type="button" className="botbuilder-cancel" onClick={() => setCreateOpen(false)}>Annuler</button>
              <button type="button" className="botbuilder-submit" disabled={!name.trim() || !communityId || loading} onClick={() => void createBot()}>
                {loading ? <LoaderCircle size={16} className="botbuilder-spin" /> : <Plus size={16} />}
                {loading ? 'Création en cours…' : 'Créer mon bot'}
              </button>
            </footer>
          </section>
        )}

        {!selectedBot && !createOpen && (
          <section className="botbuilder-empty-state">
            <span className="botbuilder-empty-icon"><Bot size={30} /></span>
            <span className="botbuilder-eyebrow">TON ESPACE DE CRÉATION</span>
            <h2>Tout commence par une idée.</h2>
            <p>Crée un bot NovaCord pour une communauté, puis personnalise son code et son comportement.</p>
            <button type="button" className="botbuilder-submit" onClick={() => setCreateOpen(true)}><Plus size={16} /> Créer mon premier bot</button>
          </section>
        )}

        {selectedBot && (
          <div className="hosting-page-content">
            <section className="botbuilder-project-card">
              <div className="botbuilder-project-heading">
                <span className="botbuilder-project-icon"><Bot size={21} /></span>
                <div className="botbuilder-project-title">
                  <small>{selectedBot.platform === 'novacord' ? 'BOT NOVACORD NATIF' : 'ANCIEN PROJET DISCORD'} · V{selectedBot.projectVersion}</small>
                  <h2>{selectedBot.name}</h2>
                </div>
                <div className="botbuilder-project-status">
                  <span className={`botbuilder-deployment-status${hosting?.status === 'running' ? ' running' : ''}`}><i />
                    {selectedBot.platform !== 'novacord' ? 'Projet exportable' : selectedBot.hostingProvider !== 'pterodactyl' ? 'Déploiement externe' : hosting?.status === 'running' ? 'En cours d’exécution' : hosting?.status === 'stopped' ? 'Arrêté' : hosting?.status === 'error' ? 'Erreur hébergeur' : 'État non vérifié'}
                  </span>
                  <small>Fournisseur choisi : {hostingProviderLabels[selectedBot.hostingProvider] || 'Autre fournisseur'}</small>
                </div>
              </div>
              <div className="botbuilder-project-footer">
                <p><span>ID interne</span><code>{selectedBot.id}</code></p>
                <div className="botbuilder-project-actions">
                  <button type="button" onClick={() => void saveBot()}><Save size={14} /> Enregistrer</button>
                  <button type="button" onClick={() => void exportProject()}><Download size={14} /> Exporter en ZIP</button>
                  {selectedBot.platform === 'novacord' && selectedBot.hostingProvider === 'pterodactyl' && <>
                    <button type="button" disabled={loading} onClick={() => void runHostingAction('start')}><Play size={14} /> Démarrer</button>
                    <button type="button" disabled={loading} onClick={() => void runHostingAction('stop')}><Square size={14} /> Arrêter</button>
                    <button type="button" disabled={loading} onClick={() => void runHostingAction('restart')}><RotateCcw size={14} /> Redémarrer</button>
                  </>}
                </div>
              </div>
            </section>

            {selectedBot.platform === 'novacord' && (
              <section className="hosting-page-panel">
                <header><div><small>DÉPLOIEMENT</small><h2>{selectedBot.hostingProvider === 'pterodactyl' ? 'Connexion Pterodactyl' : 'Héberge ton bot'}</h2></div></header>
                {selectedBot.hostingProvider === 'pterodactyl' ? (
                  <p>Les commandes et la console ne sont actives que si l’adaptateur Pterodactyl est réellement connecté. {hostingError || 'Vérification de la connexion en cours…'}</p>
                ) : (
                  <>
                    <p>Le projet n’est pas déployé automatiquement sur {hostingProviderLabels[selectedBot.hostingProvider] || 'ce fournisseur'}. Exporte le ZIP, crée un service compatible Node.js ou Python (ou utilise Docker), puis configure les variables d’environnement ci-dessous dans le panneau de cet hébergeur. La disponibilité dépend de son offre.</p>
                    <ol>
                      <li>Exporte le projet ZIP et déploie-le comme service persistant ou conteneur.</li>
                      <li>Configure <code>NOVACORD_API_URL</code> (URL incluse dans <code>.env.example</code>), <code>NOVACORD_BOT_TOKEN</code> et <code>PREFIX</code> dans les secrets de l’hébergeur.</li>
                      <li>Lance <code>{selectedBot.language === 'python' ? 'python novacord.py' : 'npm start'}</code>. Le bot recevra les événements NovaCord; ce bot natif ne se connecte pas à Discord.</li>
                    </ol>
                    <div className="hosting-page-variable-form botbuilder-runtime-token-actions">
                      <button type="button" disabled={loading} onClick={() => void generateExternalRuntimeToken()}>
                        <Copy size={14} /> {secrets.some((secret) => secret.key === 'NOVACORD_BOT_TOKEN') ? 'Générer un nouveau jeton' : 'Générer le jeton du bot'}
                      </button>
                      {externalRuntimeToken && <button type="button" onClick={() => void navigator.clipboard.writeText(externalRuntimeToken).then(() => setExternalRuntimeToken('')).catch(() => setError('Copie impossible. Sélectionne et copie le jeton affiché.'))}>Copier le jeton</button>}
                    </div>
                    {externalRuntimeToken && <p role="status"><b>Copie ce jeton maintenant :</b> il ne sera plus affiché après avoir quitté cette page. <code>{externalRuntimeToken}</code></p>}
                    {!externalRuntimeToken && secrets.some((secret) => secret.key === 'NOVACORD_BOT_TOKEN') && <p>Un jeton est déjà configuré; sa valeur n’est pas récupérable. Pour le déplacer sur un autre hébergeur, génère un nouveau jeton et remplace immédiatement l’ancien dans les secrets du service.</p>}
                    <p>Le jeton est révélé une seule fois, stocké chiffré côté NovaCord et exclu de l’export ZIP. Un renouvellement invalide l’ancien jeton.</p>
                  </>
                )}
              </section>
            )}

            <section className="botbuilder-config-card" aria-labelledby="botbuilder-settings-title">
              <header className="botbuilder-config-heading">
                <span className="botbuilder-config-icon"><Settings size={17} /></span>
                <div><small>IDENTITÉ &amp; ENVIRONNEMENT</small><h2 id="botbuilder-settings-title">Paramètres du bot NovaCord</h2></div>
              </header>
              <div className="botbuilder-config-grid">
                <label className="botbuilder-config-field">
                  <span>Nom du bot</span>
                  <input value={selectedBot.name} maxLength={48} onChange={(event) => setSelectedBot({ ...selectedBot, name: event.target.value })} />
                </label>
                <label className="botbuilder-config-field">
                  <span>Préfixe</span>
                  <input value={selectedBot.prefix} maxLength={12} onChange={(event) => setSelectedBot({ ...selectedBot, prefix: event.target.value })} />
                </label>
                <label className="botbuilder-config-field">
                  <span>Communauté NovaCord</span>
                  <select value={selectedBot.communityId} disabled>
                    {communities.filter((community) => community.id === selectedBot.communityId).map((community) => <option value={community.id} key={community.id}>{community.name}</option>)}
                    {!communities.some((community) => community.id === selectedBot.communityId) && <option value={selectedBot.communityId}>{selectedBot.communityId || 'Non associée'}</option>}
                  </select>
                </label>
                <label className="botbuilder-config-field">
                  <span>Hébergeur</span>
                  <select value={selectedBot.hostingProvider} onChange={(event) => {
                    setSelectedBot({ ...selectedBot, hostingProvider: event.target.value as UserOwnedBot['hostingProvider'] })
                    setHosting(null)
                    setHostingError('')
                  }}>
                    <option value="manual">Manuel / ZIP</option>
                    <option value="docker">Docker / Compose</option>
                    <option value="railway">Railway</option>
                    <option value="render">Render</option>
                    <option value="fly">Fly.io</option>
                    <option value="pterodactyl">Pterodactyl (API)</option>
                  </select>
                </label>
                <label className="botbuilder-config-field">
                  <span>Fichier d’entrée</span>
                  <input value={selectedBot.language === 'python' ? 'novacord.py' : 'novacord.js'} readOnly />
                </label>
                <label className="botbuilder-config-field botbuilder-config-field-wide">
                  <span>Description</span>
                  <textarea rows={1} value={selectedBot.description} maxLength={500} onChange={(event) => setSelectedBot({ ...selectedBot, description: event.target.value })} />
                </label>
              </div>
            </section>
            {hostingError && <p className="hosting-page-error" role="alert">{hostingError}</p>}
            <section className="hosting-page-console-card">
              <header><div><small>FICHIER PERSONNALISABLE</small><h2>{entrypoint}</h2></div><span>{projectFiles.length} fichier(s) persistés</span></header>
              <textarea className="native-bot-code-editor" value={selectedBot.codeSource} maxLength={100000} spellCheck={false} onChange={(event) => setSelectedBot({ ...selectedBot, codeSource: event.target.value })} />
            </section>

            <section className="hosting-page-panel">
              <header><div><small>SECRETS</small><h2>Variables d’environnement</h2></div></header>
              <p>Les variables personnalisées sont chiffrées et exclues des exports. Pour Pterodactyl, elles sont transmises au démarrage si les clés sont déclarées dans l’egg. Pour un hébergeur externe, ajoute-les séparément dans son panneau de configuration.</p>
              <div className="hosting-page-variable-form">
                <input value={secretKey} maxLength={64} onChange={(event) => setSecretKey(event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))} />
                <input value={secretValue} type="password" onChange={(event) => setSecretValue(event.target.value)} placeholder="Valeur secrète" />
                <button type="button" disabled={!secretKey.trim()} onClick={async () => {
                  try {
                    await setFirebaseUserBotSecret(selectedBot.id, secretKey, secretValue)
                    setSecretValue('')
                    setSecrets(await listFirebaseUserBotSecrets(selectedBot.id))
                    setDiagnosis(await diagnoseFirebaseUserBot(selectedBot.id))
                  } catch (caught) { setError(caught instanceof Error ? caught.message : 'Impossible d’enregistrer la variable.') }
                }}>Enregistrer</button>
              </div>
              {secrets.filter((secret) => secret.key !== 'NOVACORD_BOT_TOKEN' && secret.key !== 'DISCORD_TOKEN').map((secret) => (
                <div key={secret.key} style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                  <b>{secret.key}</b>
                  <button type="button" onClick={async () => {
                    await deleteFirebaseUserBotSecret(selectedBot.id, secret.key)
                    setSecrets(await listFirebaseUserBotSecrets(selectedBot.id))
                  }}>Supprimer</button>
                </div>
              ))}
            </section>

            <section className="hosting-page-log-card">
              <header><div><small>DIAGNOSTIC</small><h2>Vérification du projet</h2></div></header>
              {diagnosis?.issues.map((issue) => (
                <article key={issue.code} className={`level-${issue.severity === 'error' ? 'error' : 'warning'}`}>
                  <b>{issue.code}</b><p>{issue.message} <small>{issue.solution}</small></p>
                </article>
              ))}
              {diagnosis?.ok && <p>Le projet ne présente aucun problème bloquant détecté.</p>}
            </section>

            {hosting && (
              <section className="hosting-page-stats">
                <article><Cpu size={16} /><small>CPU</small><strong>{hosting.cpuUsagePct === undefined ? 'Non mesuré' : `${hosting.cpuUsagePct.toFixed(1)} %`}</strong></article>
                <article><Gauge size={16} /><small>RAM</small><strong>{hosting.memoryUsageMb === undefined ? 'Non mesurée' : `${hosting.memoryUsageMb.toFixed(1)} Mo`}</strong></article>
                <article><HardDrive size={16} /><small>Stockage</small><strong>{hosting.diskUsageMb === undefined ? 'Non mesuré' : `${hosting.diskUsageMb.toFixed(1)} Mo`}</strong></article>
                <article><Activity size={16} /><small>Uptime</small><strong>{hosting.uptimeSeconds === undefined ? 'Non mesuré' : `${Math.floor(hosting.uptimeSeconds / 3600)} h ${Math.floor((hosting.uptimeSeconds % 3600) / 60)} min`}</strong></article>
              </section>
            )}
            {selectedBot.platform === 'novacord' && selectedBot.hostingProvider === 'pterodactyl' && (
              <section className="hosting-page-log-card">
                <header>
                  <div><small>PTERODACTYL</small><h2>Console du processus</h2></div>
                  <button type="button" disabled={loading} onClick={() => void (async () => {
                    setLoading(true)
                    setHostingError('')
                    try {
                      setHosting(await hostFirebaseUserBotAction(selectedBot.id, 'status'))
                    } catch (caught) {
                      const message = caught instanceof Error ? caught.message : 'Impossible de récupérer la console Pterodactyl.'
                      setHostingError(message)
                    } finally {
                      setLoading(false)
                    }
                  })()}><RotateCcw size={13} /> Actualiser</button>
                </header>
                <div className="hosting-page-log-output" role="log" aria-live="polite">
                  {(hosting?.consoleLines ?? []).map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}
                  {(!hosting?.consoleLines || hosting.consoleLines.length === 0) && <p>Aucune sortie de console disponible. Vérifie que le serveur Pterodactyl est démarré.</p>}
                </div>
              </section>
            )}

            <button type="button" className="danger" onClick={async () => {
              if (!window.confirm(`Supprimer définitivement « ${selectedBot.name} » ?`)) return
              await deleteFirebaseUserBot(selectedBot.id)
              selectBot('')
              setSelectedBot(null)
              await refresh()
            }}>Supprimer le bot</button>
          </div>
        )}
      </section>
    </main>
  )
}

function HostingPage({ authUser, onLogout }: { authUser: LocalAccount; onLogout: () => void }) {
  const [communities, setCommunities] = useState<Community[]>([])
  const [communityId, setCommunityId] = useState('')
  const [nativeBot, setNativeBot] = useState<NativeBot | null>(null)
  const [nativeBotPackage, setNativeBotPackage] = useState<NativeBotPackage | null>(null)
  const [hosting, setHosting] = useState<NativeBotHosting | null>(null)
  const [logs, setLogs] = useState<NativeBotHostLog[]>([])
  const [quota, setQuota] = useState<NativeBotHostQuota | null>(null)
  const [tab, setTab] = useState<'console' | 'files' | 'settings'>('console')
  const [files, setFiles] = useState<Array<{ path: string; isDirectory: boolean; contentType: string; size: number; source: 'package' | 'host'; updatedAt: string | null }>>([])
  const [selectedFile, setSelectedFile] = useState('')
  const [selectedFileSource, setSelectedFileSource] = useState<'package' | 'host' | ''>('')
  const [fileContent, setFileContent] = useState('')
  const [variables, setVariables] = useState<{ key: string; secret: boolean; updatedAt: string }[]>([])
  const [variableKey, setVariableKey] = useState('')
  const [variableValue, setVariableValue] = useState('')
  const [variableSecret, setVariableSecret] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [logFilter, setLogFilter] = useState('')

  const refreshHosting = useCallback(async (id: string) => {
    try {
      const dashboard = await fetchFirebaseNativeBotHosting(id)
      setHosting(dashboard.hosting)
      setLogs(dashboard.logs)
      setQuota(dashboard.quota)
      setError('')
    } catch (error) {
      setHosting(null)
      setError(error instanceof Error ? error.message : 'Impossible de charger l’hébergement.')
    }
  }, [])

  useEffect(() => {
    let active = true
    void fetchFirebaseCommunities().then((loaded) => {
      if (!active) return
      const owned = loaded.filter((community) => community.ownerUid === authUser.id)
      setCommunities(owned.length > 0 ? owned : loaded)
      const initial = (owned.length > 0 ? owned[0] : loaded[0])?.id ?? ''
      setCommunityId(initial)
    }).catch((error) => {
      if (active) setError(error instanceof Error ? error.message : 'Impossible de charger les serveurs.')
    })
    return () => { active = false }
  }, [authUser.id])

  useEffect(() => {
    if (!communityId) return
    const timer = window.setInterval(() => void refreshHosting(communityId), 5000)
    return () => window.clearInterval(timer)
  }, [communityId, refreshHosting])

  useEffect(() => {
    if (!communityId) return
    let active = true
    setLoading(true)
    void Promise.all([
      fetchFirebaseNativeBot(communityId),
      fetchFirebaseNativeBotHosting(communityId),
    ]).then(([botDashboard, hostingDashboard]) => {
      if (!active) return
      setNativeBot(botDashboard.bot)
      setNativeBotPackage(botDashboard.package)
      setHosting(hostingDashboard.hosting)
      setLogs(hostingDashboard.logs)
      setQuota(hostingDashboard.quota)
      setError('')
    }).catch((error) => {
      if (active) setError(error instanceof Error ? error.message : 'Impossible de charger le bot.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [communityId])

  useEffect(() => {
    if (!communityId || tab === 'console') return
    let active = true
    const load = async () => {
      try {
        if (tab === 'files') setFiles(await fetchFirebaseNativeBotHostFiles(communityId))
        if (tab === 'settings') setVariables(await fetchFirebaseNativeBotHostVariables(communityId))
      } catch (error) {
        if (active) setError(error instanceof Error ? error.message : 'Impossible de charger cet onglet.')
      }
    }
    void load()
    return () => { active = false }
  }, [communityId, tab])

  const runHostAction = async (action: 'start' | 'stop' | 'restart' | 'redeploy' | 'pause' | 'resume') => {
    if (!communityId) return
    setLoading(true)
    setError('')
    try {
      await hostFirebaseNativeBotAction(communityId, action)
      await refreshHosting(communityId)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Impossible d’exécuter cette action.')
    } finally {
      setLoading(false)
    }
  }

  const currentCommunity = communities.find((community) => community.id === communityId)
  const tabs: Array<[typeof tab, string]> = [
    ['console', 'État & journaux'],
    ['files', 'Fichiers'],
    ['settings', 'Paramètres'],
  ]

  return (
    <main className="hosting-page">
      <aside className="hosting-page-sidebar">
        <button type="button" className="hosting-page-brand" onClick={() => window.location.assign('/')}>
          <img src="/novacord-logo.webp?v=20261204" alt="" />
          <span><b>NovaCord</b><small>Bot Hosting</small></span>
        </button>
        <div className="hosting-page-server-picker">
          <small>Serveur</small>
          <select value={communityId} onChange={(event) => setCommunityId(event.target.value)}>
            {communities.map((community) => <option value={community.id} key={community.id}>{community.name}</option>)}
          </select>
        </div>
        <nav className="hosting-page-bots" aria-label="Bots hébergés">
          <small>INSTANCE</small>
          <button type="button" className="active">
            <span className="hosting-page-bot-avatar">{nativeBot?.avatarUrl ? <img src={nativeBot.avatarUrl} alt="" /> : <Bot size={17} />}</span>
            <span><b>{nativeBot?.name || 'Mon bot NovaCord'}</b><small>{hosting?.status === 'running' ? 'En ligne' : hosting?.status === 'stopped' ? 'Arrêté' : 'État non vérifié'}</small></span>
          </button>
        </nav>
        <nav className="hosting-page-tabs" aria-label="Modules d’hébergement">
          {tabs.map(([value, label]) => (
            <button type="button" key={value} className={tab === value ? 'active' : ''} onClick={() => setTab(value)}>
              {value === 'console' ? <Terminal size={15} />
                : value === 'files' ? <FolderOpen size={15} />
                  : <SlidersHorizontal size={15} />}
              {label}
            </button>
          ))}
        </nav>
        <button type="button" className="hosting-page-back" onClick={() => window.location.assign('/')}><LogOut size={14} /> Retour à NovaCord</button>
      </aside>

      <section className="hosting-page-workspace">
        <header className="hosting-page-header">
          <div>
            <small>{currentCommunity?.name || 'NovaCord Hosting'}</small>
            <h1>{tabs.find(([value]) => value === tab)?.[1] || 'Hébergement'}</h1>
          </div>
          <div className="hosting-page-header-actions">
            <span className={`hosting-page-status ${hosting?.status || 'unknown'}`}><i />{hosting?.status === 'running' ? 'En ligne' : hosting?.status === 'stopped' ? 'Arrêté' : hosting?.status === 'unknown' || !hosting ? 'État non vérifié' : hosting.status}</span>
            <button type="button" onClick={onLogout}><LogOut size={14} /> Quitter</button>
          </div>
        </header>

        {error && <p className="hosting-page-error" role="alert">{error}</p>}

        {tab === 'console' && (
          <div className="hosting-page-content">
            <section className="hosting-page-console-card">
              <header><div><small>PROCESSUS</small><h2>{nativeBot?.name || 'Mon bot NovaCord'}</h2></div><span>{hosting?.processId ? 'Processus confirmé par le fournisseur' : hosting?.status === 'unknown' || !hosting ? 'État non vérifié' : 'Aucun identifiant fourni'}</span></header>
              <div className="hosting-page-controls">
                <button type="button" disabled={!nativeBot || loading} onClick={() => void runHostAction('start')}><Play size={14} /> Démarrer</button>
                <button type="button" disabled={!nativeBot || loading} onClick={() => void runHostAction('stop')}><Square size={14} /> Arrêter</button>
                <button type="button" disabled={!nativeBot || loading} onClick={() => void runHostAction('restart')}><RotateCcw size={14} /> Redémarrer</button>
                <button type="button" disabled={!nativeBot || loading} onClick={() => void runHostAction('redeploy')}><Download size={14} /> Redéployer</button>
              </div>
              <dl>
                <div><dt>Dernier démarrage</dt><dd>{!hosting || hosting.status === 'unknown' ? 'Non vérifié' : hosting.startedAt ? new Date(hosting.startedAt).toLocaleString('fr-FR') : 'Aucun démarrage signalé'}</dd></div>
                <div><dt>État</dt><dd>{hosting?.status ?? 'unknown'}</dd></div>
                <div><dt>Redémarrages</dt><dd>{hosting?.status === 'unknown' || !hosting ? 'Non mesuré' : hosting.restartCount}</dd></div>
                <div><dt>Package</dt><dd>{nativeBotPackage?.fileName || 'Aucun ZIP'}</dd></div>
              </dl>
            </section>
            <section className="hosting-page-stats">
              <article><Cpu size={16} /><small>CPU</small><strong>{hosting?.status === 'unknown' || !hosting ? 'Non mesuré' : `${hosting.cpuUsagePct.toFixed(1)} %`}</strong></article>
              <article><Gauge size={16} /><small>RAM</small><strong>{hosting?.status === 'unknown' || !hosting ? 'Non mesurée' : `${hosting.memoryUsageMb.toFixed(1)} Mo`}</strong></article>
              <article><HardDrive size={16} /><small>Disque</small><strong>{hosting?.status === 'unknown' || !hosting ? 'Non mesuré' : `${hosting.diskUsageMb.toFixed(1)} Mo`}</strong></article>
              <article><Activity size={16} /><small>Événements</small><strong>Non mesuré</strong></article>
            </section>
            <section className="hosting-page-log-card">
              <header>
                <div><small>ÉVÉNEMENTS DE CONTRÔLE</small><h2>Journaux</h2></div>
                <label><Search size={13} /><input value={logFilter} onChange={(event) => setLogFilter(event.target.value)} placeholder="Rechercher…" /></label>
              </header>
              <div className="hosting-page-log-output" role="log">
                {logs.filter((log) => !logFilter || `${log.level} ${log.category} ${log.message}`.toLocaleLowerCase().includes(logFilter.toLocaleLowerCase())).map((log) => (
                  <article key={log.id} className={`level-${log.level}`}>
                    <time>{new Date(log.createdAt).toLocaleString('fr-FR')}</time><b>{log.level}</b><span>{log.category}</span><p>{log.message}</p>
                  </article>
                ))}
                {(hosting?.consoleLines ?? []).filter((line) => !logFilter || line.toLocaleLowerCase().includes(logFilter.toLocaleLowerCase())).map((line, index) => (
                  <article key={`console-${index}`} className="level-info">
                    <time>{hosting?.measuredAt ? new Date(hosting.measuredAt).toLocaleString('fr-FR') : ''}</time><b>console</b><span>pterodactyl</span><p>{line}</p>
                  </article>
                ))}
                {logs.length === 0 && <p>Aucun journal disponible.</p>}
              </div>
            </section>
            {quota && <section className="hosting-page-quota"><Terminal size={16} /><div><b>Quota</b><small>{quota.botCount} / {quota.botCountLimit} bots</small></div></section>}
          </div>
        )}

        {tab === 'files' && (
          <div className="hosting-page-panel">
            <p className="hosting-page-empty">Stockage NovaCord (R2) synchronisé avec Pterodactyl lorsqu’un adaptateur d’hébergement est configuré.</p>
            <aside className="hosting-page-file-list">
              {files.map((file) => (
                <button type="button" className={selectedFile === file.path ? 'active' : ''} key={file.path} onClick={async () => {
                  setSelectedFile(file.path)
                  setSelectedFileSource(file.source)
                  if (file.source === 'host') {
                    try { setFileContent(await fetchFirebaseNativeBotHostFile(communityId, file.path)) } catch (error) { setFileContent(error instanceof Error ? error.message : 'Lecture impossible.') }
                  } else setFileContent('')
                }}>
                  <b>{file.path}</b><small>{file.size < 1024 ? `${file.size} o` : `${(file.size / 1024).toFixed(1)} Ko`}</small>
                </button>
              ))}
              {files.length === 0 && <p>Aucun fichier importé.</p>}
            </aside>
            <div className="hosting-page-editor">
              <header>
                <strong>{selectedFile || 'Sélectionne un fichier'}</strong>
                {selectedFileSource === 'package' && <small>Archive ZIP : contenu non extrait dans l’éditeur</small>}
                {selectedFileSource === 'host' && <button type="button" onClick={() => void writeFirebaseNativeBotHostFile(communityId, selectedFile, fileContent)}><Save size={13} /> Enregistrer</button>}
              </header>
              <textarea value={fileContent} onChange={(event) => setFileContent(event.target.value)} readOnly={selectedFileSource !== 'host'} spellCheck={false} />
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div className="hosting-page-panel hosting-page-variables">
            <header><div><small>ENVIRONNEMENT</small><h2>Variables</h2></div></header>
            <p className="hosting-page-empty">Les valeurs sont chiffrées dans NovaCord. Elles ne sont transmises à un processus que lorsqu’un adaptateur d’hébergement est configuré.</p>
            <div className="hosting-page-variable-form">
              <input value={variableKey} onChange={(event) => setVariableKey(event.target.value)} placeholder="NOM_VARIABLE" />
              <input value={variableValue} type={variableSecret ? 'password' : 'text'} onChange={(event) => setVariableValue(event.target.value)} placeholder="Valeur" />
              <label><input type="checkbox" checked={variableSecret} onChange={(event) => setVariableSecret(event.target.checked)} /> Secret</label>
              <button type="button" disabled={!variableKey.trim()} onClick={() => void (async () => {
                await setFirebaseNativeBotHostVariable(communityId, variableKey.trim(), variableValue, variableSecret)
                setVariables(await fetchFirebaseNativeBotHostVariables(communityId))
                setVariableKey('')
                setVariableValue('')
              })()}><Plus size={13} /> Ajouter</button>
            </div>
            {variables.map((variable) => (
              <article className="hosting-page-variable" key={variable.key}><div><b>{variable.key}</b><small>{variable.secret ? 'Secret masqué' : 'Valeur visible'}</small></div><button type="button" onClick={() => void (async () => {
                await deleteFirebaseNativeBotHostVariable(communityId, variable.key)
                setVariables(await fetchFirebaseNativeBotHostVariables(communityId))
              })()}><Trash2 size={13} /> Supprimer</button></article>
            ))}
            {variables.length === 0 && <p className="hosting-page-empty">Aucune variable configurée.</p>}
          </div>
        )}

      </section>
    </main>
  )
}

class AppWorkspaceErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean; error: string }
> {
  state = { failed: false, error: '' }

  static getDerivedStateFromError(error: Error) {
    return { failed: true, error: error?.message || 'Une exception React a interrompu NovaCord.' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NovaCord workspace rendering failed.', error, info)
    const message = error.message || ''
    if (/before initialization|before it was initialized|Cannot access/i.test(message)) {
      const recoveryKey = 'novacord-tdz-recovery'
      try {
        const recoveredAt = Number(sessionStorage.getItem(recoveryKey) || '0')
        if (!recoveredAt || Date.now() - recoveredAt > 30_000) {
          sessionStorage.setItem(recoveryKey, String(Date.now()))
          const url = new URL(window.location.href)
          url.searchParams.set('nova_recovery', String(Date.now()))
          window.location.replace(url.toString())
          return
        }
      } catch {
        // Use the normal React fallback if session storage is unavailable.
      }
    }
    this.setState({ failed: true, error: error.message || 'Erreur inconnue NovaCord.' })
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="app workspace-error-fallback">
          <section role="alert">
            <strong>Nouvelle tentative d’initialisation</strong>
            <p>{this.state.error || 'Connexion à NovaCord…'}</p>
            <button type="button" onClick={() => window.location.reload()}>Recharger NovaCord</button>
          </section>
        </main>
      )
    }
    return this.props.children
  }
}

function AppWorkspace({ authUser, onLogout }: { authUser: LocalAccount; onLogout: () => void }) {
  const { t } = useNovaCordLanguage()
  const initialInviteCode = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('invite') ?? ''
  const isHostingRoute = typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/hosting'
  const [oauthReturn, setOauthReturn] = useState(() => typeof window === 'undefined' ? null : readExternalOAuthResult(window.location.search))
  useEffect(() => {
    try {
      sessionStorage.removeItem('novacord-tdz-recovery')
      const url = new URL(window.location.href)
      if (url.searchParams.has('nova_recovery')) {
        url.searchParams.delete('nova_recovery')
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
      }
    } catch {
      // Navigation state remains usable if session storage is unavailable.
    }
  }, [])
  useEffect(() => {
    if (!oauthReturn) return
    const url = new URL(window.location.href)
    url.searchParams.delete('external_connection')
    url.searchParams.delete('status')
    url.searchParams.delete('reason')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }, [oauthReturn])
  const workspaceSessionKey = `novacord-workspace:${authUser.id}`
  let initialWorkspace: { communityId: string; channelId: string; view: View } = {
    communityId: '',
    channelId: '',
    view: 'friends',
  }
  try {
    const savedWorkspace = JSON.parse(sessionStorage.getItem(workspaceSessionKey) ?? 'null') as {
      communityId?: unknown
      channelId?: unknown
      view?: unknown
    } | null
    if (savedWorkspace) {
      const savedView = savedWorkspace.view
      initialWorkspace = {
        communityId: typeof savedWorkspace.communityId === 'string' ? savedWorkspace.communityId : '',
        channelId: typeof savedWorkspace.channelId === 'string' ? savedWorkspace.channelId : '',
        view: savedView === 'home' || savedView === 'voice' || savedView === 'serverSettings'
          ? savedView
          : 'friends',
      }
    }
  } catch {
    initialWorkspace = { communityId: '', channelId: '', view: 'friends' }
  }
  const [view, setView] = useState<View>(oauthReturn ? 'settings' : isHostingRoute ? 'serverSettings' : initialWorkspace.view)
  const [showCommunityMenu, setShowCommunityMenu] = useState(false)
  const [communityContextMenu, setCommunityContextMenu] = useState<{ communityId: string; left: number; top: number } | null>(null)
  const communityTitleRef = useRef<HTMLDivElement>(null)
  const [communities, setCommunities] = useState<Community[]>(() => readCommunities(userStorageKey(authUser.id, 'communities')))
  const [communitiesLoaded, setCommunitiesLoaded] = useState(false)
  const [communitySyncError, setCommunitySyncError] = useState('')
  const communitySaveTimers = useRef(new Map<string, number>())
  const communitySaveQueues = useRef(new Map<string, Promise<void>>())
  const communityEditVersions = useRef(new Map<string, number>())
  const unsavedCommunities = useRef(new Set<string>())
  const [channelSyncError, setChannelSyncError] = useState('')
  const [serverMembersResult, setServerMembersResult] = useState<{
    communityId: string
    members: CommunityMember[]
    error: string
  } | null>(null)
  const [serverPresenceResult, setServerPresenceResult] = useState<{
    communityId: string
    uids: string[]
    error: string
    loading: boolean
  } | null>(null)
  const [presenceHeartbeatError, setPresenceHeartbeatError] = useState('')
  const [serverPermissionContextResult, setServerPermissionContextResult] = useState<{
    communityId: string
    roleIds: string[]
    permissions: Permission[]
    error: string
  } | null>(null)
  const [selectedServerMemberUid, setSelectedServerMemberUid] = useState('')
  const [serverMemberProfiles, setServerMemberProfiles] = useState<Record<string, FirebasePublicProfile>>({})
  const [spotifyActivities, setSpotifyActivities] = useState<Record<string, ExternalProfileConnection['activity']>>({})
  const [ownGameId, setOwnGameId] = useState('')
  const [serverMessageError, setServerMessageError] = useState('')
  const [isSendingServerMessage, setIsSendingServerMessage] = useState(false)
  const [voiceProfiles, setVoiceProfiles] = useState<Record<string, FirebasePublicProfile>>({})
  const [friends, setFriends] = useState<Friend[]>([])
  const [friendProfiles, setFriendProfiles] = useState<Record<string, FirebasePublicProfile>>({})
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([])
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([])
  const [sentFriendRequests, setSentFriendRequests] = useState<FriendRequest[]>([])
  const [socialError, setSocialError] = useState('')
  const [serverFolders, setServerFolders] = useState<ServerFolder[]>(() => readServerFolders(userStorageKey(authUser.id, 'server-folders')))
  const [groupConversations, setGroupConversations] = useState<GroupConversation[]>([])
  const [activeGroupId, setActiveGroupId] = useState('')
  const [groupDialog, setGroupDialog] = useState<{ mode: 'create' } | { mode: 'add'; groupId: string } | null>(null)
  const [groupNameDraft, setGroupNameDraft] = useState('')
  const [groupMemberSelection, setGroupMemberSelection] = useState<string[]>([])
  const [groupDialogError, setGroupDialogError] = useState('')
  const [folderDialogOpen, setFolderDialogOpen] = useState(false)
  const [folderNameDraft, setFolderNameDraft] = useState('')
  const [folderDialogError, setFolderDialogError] = useState('')
  const [dmUnreadCounts, setDmUnreadCounts] = useState<Record<string, number>>({})
  const [dmNotificationPermission, setDmNotificationPermission] = useState<NotificationPermission>(
    typeof Notification === 'undefined' ? 'denied' : Notification.permission,
  )
  const [activeDmFriend, setActiveDmFriend] = useState<Friend | null>(null)
  const [callPeer, setCallPeer] = useState<Friend | null>(null)
  const [friendProfileOpenUid, setFriendProfileOpenUid] = useState('')
  const [directMessages, setDirectMessages] = useState<DirectMessage[]>([])
  const [dmDraft, setDmDraft] = useState('')
  const [dmError, setDmError] = useState('')
  const [isStaffPanelOpen, setIsStaffPanelOpen] = useState(false)
  const [directCall, setDirectCall] = useState<FirebaseDirectCall | null>(null)
  const [topMessageCounts, setTopMessageCounts] = useState<Record<string, number>>({})
  const [topVoiceCallCounts, setTopVoiceCallCounts] = useState<Record<string, number>>({})
  const [incomingCalls, setIncomingCalls] = useState<FirebaseDirectCall[]>([])
  const [directCallError, setDirectCallError] = useState('')
  const [isStartingDirectCall, setIsStartingDirectCall] = useState(false)
  const [activeCommunityId, setActiveCommunityId] = useState(initialWorkspace.communityId)
  const [activeChannelId, setActiveChannelId] = useState(initialWorkspace.channelId)
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({})
  const [draft, setDraft] = useState('')
  const [nitroPlan, setNitroPlan] = useState<NitroPlan | null>(null)
  const [nitroIsFree, setNitroIsFree] = useState(false)
  const [nitroHasStripeCustomer, setNitroHasStripeCustomer] = useState(false)
  const [nitroSubscriptionLoading, setNitroSubscriptionLoading] = useState(true)
  const [nitroBillingAction, setNitroBillingAction] = useState<NitroPlan | 'portal' | null>(null)
  const [nitroBillingError, setNitroBillingError] = useState('')
  const [interfaceBackground, setInterfaceBackground] = useState<FirebaseInterfaceBackground | null>(null)
  const profileId = authUser.id
  const firebaseUid = authUser.authUid ?? authUser.id
  const publicProfileId = authUser.publicId ?? ''

  useEffect(() => subscribeFirebaseGroupConversations(firebaseUid, setGroupConversations, (error) => {
    console.error('Impossible de synchroniser les groupes privés.', error)
    setSocialError(error.message)
  }), [firebaseUid])

  useEffect(() => {
    let active = true
    try {
      const cached = localStorage.getItem(`novacord:${firebaseUid}:interface-background`)
      if (cached) {
        const parsed = JSON.parse(cached) as FirebaseInterfaceBackground
        if (typeof parsed.dataUrl === 'string' && parsed.dataUrl) setInterfaceBackground(parsed)
      }
    } catch {}
    void fetchFirebaseInterfaceBackground()
      .then((background) => {
        if (!active) return
        setInterfaceBackground(background)
        try {
          if (background) localStorage.setItem(`novacord:${firebaseUid}:interface-background`, JSON.stringify(background))
          else localStorage.removeItem(`novacord:${firebaseUid}:interface-background`)
        } catch {}
      })
      .catch((error) => {
        console.warn('Impossible de charger l’arrière-plan personnalisé.', error)
      })
    return () => { active = false }
  }, [firebaseUid])
  useEffect(() => {
    const unread = Object.values(dmUnreadCounts).reduce((total, count) => total + count, 0)
    const preferences = readDmNotificationPreferences(firebaseUid)
    document.title = unread > 0 && preferences.unreadBadges
      ? `(${unread}) NovaCord`
      : 'NovaCord'
  }, [dmUnreadCounts, firebaseUid])
  useEffect(() => {
    if (typeof Notification === 'undefined') {
      setDmNotificationPermission('denied')
      return
    }
    if (Notification.permission === 'default') {
      Notification.requestPermission()
        .then((permission) => setDmNotificationPermission(permission))
        .catch(() => setDmNotificationPermission(Notification.permission))
    } else {
      setDmNotificationPermission(Notification.permission)
    }
  }, [])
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
  const [joinedVoice, setJoinedVoice] = useState<{ community: Community; channel: Channel } | null>(null)
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<'community' | 'channel' | 'friend' | 'invite' | null>(initialInviteCode ? 'community' : null)
  const [communityStep, setCommunityStep] = useState<'choose' | 'name' | 'ai' | 'join' | 'directory'>(initialInviteCode ? 'join' : 'choose')
  const [communityTemplate, setCommunityTemplate] = useState<CommunityTemplate>('custom')
  const [communityName, setCommunityName] = useState('')
  const [communityIconDraft, setCommunityIconDraft] = useState('')
  const [communityAiPrompt, setCommunityAiPrompt] = useState('')
  const [communityBlueprint, setCommunityBlueprint] = useState<CommunityBlueprint | null>(null)
  const [communityAiLoading, setCommunityAiLoading] = useState(false)
  const communityAiRequest = useRef(0)
  const [communityCreating, setCommunityCreating] = useState(false)
  const [directoryQuery, setDirectoryQuery] = useState('')
  const [directoryLoadedQuery, setDirectoryLoadedQuery] = useState('')
  const [directoryServers, setDirectoryServers] = useState<PublicCommunitySummary[]>([])
  const [directoryHasMore, setDirectoryHasMore] = useState(false)
  const [directoryLoading, setDirectoryLoading] = useState(false)
  const [directoryNotice, setDirectoryNotice] = useState('')
  useEffect(() => {
    if (dialog !== 'community' || communityStep !== 'ai') return
    return () => { communityAiRequest.current += 1 }
  }, [dialog, communityStep])
  const [channelName, setChannelName] = useState('')
  const [newChannelType, setNewChannelType] = useState<'text' | 'voice'>('text')
  const [ticketTitle, setTicketTitle] = useState('')
  const [ticketDescription, setTicketDescription] = useState('')
  const [ticketCategory, setTicketCategory] = useState('Assistance générale')
  const [ticketCreateLoading, setTicketCreateLoading] = useState(false)
  const [ticketNotice, setTicketNotice] = useState('')
  const [inviteCode, setInviteCode] = useState(initialInviteCode)
  const [inviteNotice, setInviteNotice] = useState('')
  const [customInvitePreview, setCustomInvitePreview] = useState<Awaited<ReturnType<typeof previewFirebaseCustomInvite>> | null>(null)
  useEffect(() => {
    const slug = initialInviteCode.trim().toLowerCase()
    if (!slug || /^[A-F0-9]{16}$/i.test(slug)) return
    let active = true
    void previewFirebaseCustomInvite(slug)
      .then((preview) => {
        if (active) setCustomInvitePreview(preview)
      })
      .catch(() => undefined)
    return () => { active = false }
  }, [initialInviteCode])
  const [storageError, setStorageError] = useState('')
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [mobileMembersOpen, setMobileMembersOpen] = useState(false)
  const [friendName, setFriendName] = useState('')
  const [friendSearchResults, setFriendSearchResults] = useState<FirebaseUserSearchResult[]>([])
  const [friendSearchNotice, setFriendSearchNotice] = useState('')
  const [friendSearchLoading, setFriendSearchLoading] = useState(false)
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
  const lastPublicProfileWithoutGameRef = useRef<string | null>(null)
  const profileSaveTimerRef = useRef<number | null>(null)
  const profileSaveInFlightRef = useRef<Promise<void> | null>(null)
  const profileDraftRef = useRef({ profile, appearance: profileAppearance })
  useEffect(() => {
    profileDraftRef.current = { profile, appearance: profileAppearance }
  }, [profile, profileAppearance])
  const [textZoom, setTextZoom] = useState(() => readTextZoom(userStorageKey(authUser.id, 'text-zoom')))
  const [hideFromSearch, setHideFromSearch] = useState(false)
  const displayFriends = useMemo(() => friends
    .filter((friend) => friend.id !== NOVACORD_SYSTEM_UID)
    .map((friend) => ({
      ...friend,
      name: friendProfiles[friend.id]?.name ?? friend.name,
      handle: friendProfiles[friend.id]?.handle ?? friend.handle,
    })), [friends, friendProfiles])
  const officialBotFriend = useMemo(() => {
    const friend = friends.find((candidate) => candidate.id === NOVACORD_SYSTEM_UID)
    return friend
      ? {
          ...friend,
          name: friendProfiles[friend.id]?.name ?? friend.name,
          handle: friendProfiles[friend.id]?.handle ?? friend.handle,
        }
      : null
  }, [friends, friendProfiles])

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
    const refresh = async () => {
      await refreshNitroSubscription()
    }
    if (active) void refresh()
    return () => {
      active = false
    }
  }, [authUser.id, refreshNitroSubscription])

  const beginNitroCheckout = async (plan: NitroPlan) => {
    setNitroBillingAction(plan)
    setNitroBillingError('')
    try {
      const checkoutUrl = await startNitroCheckout(plan)
      window.location.assign(checkoutUrl)
    } catch (error) {
      setNitroBillingError(error instanceof Error ? error.message : 'Impossible de démarrer le paiement.')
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
      setNitroBillingError(error instanceof Error ? error.message : 'Impossible d’ouvrir le portail Stripe.')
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
  const serverPermissionContext = serverPermissionContextResult?.communityId === activeCommunityId
    ? serverPermissionContextResult
    : null
  const currentServerRoleIds = new Set(serverPermissionContext?.roleIds ?? [])
  const currentHighestServerRoleIndex = activeCommunity?.roles.findIndex((role) => currentServerRoleIds.has(role.id)) ?? -1
  const currentServerPermissions = new Set<Permission>(serverPermissionContext?.permissions ?? [])
  const isActiveCommunityOwner = activeCommunity?.ownerUid === firebaseUid
  const canViewCommunityChannel = (channel: CommunityChannel) => {
    if (!activeCommunity || activeCommunity.ownerUid === firebaseUid) return true
    if (!channel.categoryId && !channel.overwrites?.length) return true
    const category = activeCommunity.categories?.find((item) => item.id === channel.categoryId)
    const overwrites = [
      ...(channel.syncPermissions !== false && category?.overwrites ? category.overwrites : []),
      ...(channel.overwrites ?? []),
    ]
    let allowed = false
    let denied = false
    const viewerTargets = new Set(currentServerRoleIds)
    const everyone = activeCommunity.roles.find((role) => role.name === '@everyone')
    if (everyone) viewerTargets.add(everyone.id)
    for (const overwrite of overwrites) {
      if (overwrite.type === 'role' && !viewerTargets.has(overwrite.id)) continue
      if (overwrite.type === 'member' && overwrite.id !== firebaseUid) continue
      if (overwrite.deny.includes('view') || overwrite.deny.includes('*')) denied = true
      if (overwrite.allow.includes('view') || overwrite.allow.includes('*')) allowed = true
    }
    return !denied && (allowed || overwrites.length === 0)
  }
  const textChannels = activeCommunity?.channels.filter((channel) =>
    ['text', 'announcement', 'discussion', 'suggestion', 'commands', 'forum', 'media'].includes(channel.type)
    && canViewCommunityChannel(channel),
  ) ?? []
  const voiceChannels = activeCommunity?.channels.filter((channel) => channel.type === 'voice' && canViewCommunityChannel(channel)) ?? []
  const serverMembers = serverMembersResult?.communityId === activeCommunityId
    ? serverMembersResult.members
    : emptyCommunityMembers
  const serverOnlineUids = serverPresenceResult?.communityId === activeCommunityId && !serverPresenceResult.error
    ? serverPresenceResult.uids
    : []
  const onlineServerMembers = filterOnlineCommunityMembers(serverMembers, serverOnlineUids)
  const spotifyUserIdsKey = JSON.stringify([...new Set([
    firebaseUid,
    ...friends.map((friend) => friend.id),
    ...serverMembers.map((member) => member.uid),
  ])].sort())
  const ownSpotifyActivity = spotifyActivities[firebaseUid] ?? null
  const friendSpotifyActivities = spotifyActivities
  const serverMemberSpotifyActivities = spotifyActivities
  const serverMembersError = serverMembersResult?.communityId === activeCommunityId ? serverMembersResult.error : ''
  const serverPresenceError = serverPresenceResult?.communityId === activeCommunityId ? serverPresenceResult.error : ''
  const serverPresenceLoading = serverPresenceResult?.communityId !== activeCommunityId || serverPresenceResult.loading
  const selectedServerMember = serverMembers.find((member) => member.uid === selectedServerMemberUid)
  const canViewCommunityMembers = Boolean(isActiveCommunityOwner
    || memberListPermissionIds.some((permission) => currentServerPermissions.has(permission)))
  const canViewCommunityChannels = Boolean(isActiveCommunityOwner || currentServerPermissions.has('channels.view'))
  const canKickActiveCommunityMembers = Boolean(isActiveCommunityOwner || currentServerPermissions.has('moderation.kick'))
  const canBanActiveCommunityMembers = Boolean(isActiveCommunityOwner || currentServerPermissions.has('moderation.ban'))
  const canSendCommunityMessages = Boolean(isActiveCommunityOwner || currentServerPermissions.has('messages.send'))
  const canDeleteOwnCommunityMessages = Boolean(isActiveCommunityOwner || currentServerPermissions.has('messages.delete_own'))
  const canDeleteAllCommunityMessages = Boolean(isActiveCommunityOwner
    || currentServerPermissions.has('messages.delete_all')
    || [...currentServerRoleIds].some((roleId) => [
      'support-founder',
      'support-admin',
      'support-responsible',
      'support-moderator',
      'support-support',
    ].includes(roleId)))
  const canSendInActiveChannel = Boolean(isActiveCommunityOwner || (() => {
    if (!activeChannel || !activeCommunity) return false
    const category = activeCommunity.categories?.find((item) => item.id === activeChannel.categoryId)
    const overwrites = [
      ...(activeChannel.syncPermissions !== false && category?.overwrites ? category.overwrites : []),
      ...(activeChannel.overwrites ?? []),
    ]
    let allowed = false
    let denied = false
    const viewerTargets = new Set(currentServerRoleIds)
    const everyone = activeCommunity.roles.find((role) => role.name === '@everyone')
    if (everyone) viewerTargets.add(everyone.id)
    for (const overwrite of overwrites) {
      if (overwrite.type === 'role' && !viewerTargets.has(overwrite.id)) continue
      if (overwrite.type === 'member' && overwrite.id !== firebaseUid) continue
      if (overwrite.deny.includes('send_messages') || overwrite.deny.includes('*')) denied = true
      if (overwrite.allow.includes('send_messages') || overwrite.allow.includes('*')) allowed = true
    }
    return canSendCommunityMessages && !denied && (allowed || overwrites.length === 0)
  })())
  const canJoinCommunityVoice = Boolean(isActiveCommunityOwner || currentServerPermissions.has('voice.join'))
  const canAccessCommunitySettings = Boolean(isActiveCommunityOwner
    || serverSettingsPermissionIds.some((permission) => currentServerPermissions.has(permission)))
  const canCreateCommunityChannels = Boolean(isActiveCommunityOwner
    || currentServerPermissions.has('channels.manage')
    || currentServerPermissions.has('channels.create'))
  const canManageCommunityChannels = Boolean(isActiveCommunityOwner
    || currentServerPermissions.has('channels.manage')
    || currentServerPermissions.has('channels.edit')
    || currentServerPermissions.has('channels.delete')
    || currentServerPermissions.has('channels.move')
    || currentServerPermissions.has('channels.manage_categories')
    || currentServerPermissions.has('channels.permissions.edit'))
  const canManageCommunityCategories = Boolean(isActiveCommunityOwner
    || currentServerPermissions.has('channels.manage')
    || currentServerPermissions.has('channels.manage_categories'))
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
  if (activeDmFriend?.id === NOVACORD_SYSTEM_UID) dmFriendBadges.add('bot')
  if (activeDmFriend?.id === OWNER_FIREBASE_UID) dmFriendBadges.add('owner')
  const hasStaffAccess = isOwner
    || currentBadges.has('owner')
    || currentBadges.has('manager-staff')
    || currentBadges.has('admin')
    || currentBadges.has('moderator')
    || currentBadges.has('support')
  const canManageBadges = isOwner || currentBadges.has('owner')
  const canManageStaffBadges = currentBadges.has('manager-staff')
  const canDeleteAnyServer = hasGlobalCommunityDeleteAccess([...currentBadges]) || isOwner
  const incomingCall = incomingCalls.find((call) => call.callerUid !== callPeer?.id || directCall?.status !== 'ringing')
  const incomingCallerUid = incomingCall?.callerUid
  const callNavigationKey = JSON.stringify(view === 'dm'
    ? [view, activeDmFriend?.id]
    : view === 'home' || view === 'voice'
      ? [view, activeCommunityId, activeChannelId]
      : [view])
  const ownCallProfile = {
    name: profile.name,
    handle: profile.handle,
    avatar: profileAppearance.avatar,
    banner: profileAppearance.bannerImage,
    bannerColor: profileAppearance.bannerColor,
    bannerPositionX: profileAppearance.bannerPositionX,
    bannerPositionY: profileAppearance.bannerPositionY,
    voiceDisplayMode: profileAppearance.voiceDisplayMode,
  }
  const selectedVoice = view === 'voice' && activeCommunity && activeChannel?.type === 'voice' && canJoinCommunityVoice
    ? { community: activeCommunity, channel: activeChannel }
    : null
  const voiceTarget = selectedVoice ?? joinedVoice
  const voiceVisible = Boolean(voiceTarget && view === 'voice'
    && activeCommunityId === voiceTarget.community.id && activeChannelId === voiceTarget.channel.id)
  const getServerMemberProfile = (uid: string) => serverMemberProfiles[uid]
  const earnedBadges = new Set<BadgeId>(
    [...currentBadges].filter((badgeId) => ![
      'nitro',
    ].includes(badgeId)),
  )
  if (isOwner) earnedBadges.add('owner')
  if (Date.parse(profileCreatedAt) + 365 * 24 * 60 * 60 * 1000 <= currentTime) earnedBadges.add('tenure')
  if (displayFriends.length > 0) earnedBadges.add('mutual')
  if (sentMessagesCount >= 50) earnedBadges.add('reactive')
  earnedBadges.add('eco')
  if (nitroPlan) earnedBadges.add(`nitro-${nitroPlan}` as BadgeId)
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
    const unsubscribeSentRequests = subscribeFirebaseFriendRequests(firebaseUid, (requests) => {
      if (!active) return
      setSentFriendRequests(requests)
    }, handleError, 'outgoing')
    return () => {
      active = false
      unsubscribeFriends()
      unsubscribeRequests()
      unsubscribeSentRequests()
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
      ...(activeDmFriend && !activeGroupId ? [activeDmFriend.id] : []),
      ...(callPeer ? [callPeer.id] : []),
      ...(incomingCallerUid ? [incomingCallerUid] : []),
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
  }, [friends, friendRequests, activeDmFriend, activeGroupId, callPeer, incomingCallerUid])

  useEffect(() => subscribeFirebasePublicProfile(firebaseUid, (publicProfile) => {
    setHideFromSearch(publicProfile.hideFromSearch)
    setOwnGameId(publicProfile.gameId ?? '')
    const { gameId: _gameId, gameName: _gameName, ...profileWithoutGame } = publicProfile
    const profileSnapshot = JSON.stringify(profileWithoutGame)
    if (profileHydratedRef.current && profileSnapshot === lastPublicProfileWithoutGameRef.current) return
    lastPublicProfileWithoutGameRef.current = profileSnapshot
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
        bannerImage: publicProfile.banner === publicProfile.avatar ? '' : publicProfile.banner,
        bannerColor: publicProfile.bannerColor,
        bannerScale: publicProfile.bannerScale,
        bannerPositionX: publicProfile.bannerPositionX,
        bannerPositionY: publicProfile.bannerPositionY,
        voiceDisplayMode: publicProfile.voiceDisplayMode,
        nameColor: publicProfile.nameColor,
        nameStyle: publicProfile.nameStyle,
        nameSize: publicProfile.nameSize,
        nameWeight: publicProfile.nameWeight,
        nameEffect: publicProfile.nameEffect,
        nameGradientEnd: publicProfile.nameGradientEnd,
        nameDecoration: publicProfile.nameDecoration,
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
      }
      setProfile(hydratedProfile)
      setProfileAppearance(hydratedAppearance)
      setProfileSavedSnapshot(createProfileDraftSnapshot(hydratedProfile, hydratedAppearance))
      setProfileSaveState('saved')
      setProfileSaveError('')
      setProfileSyncReady(true)
    } else {
      setProfile((current) => ({
        ...current,
        name: publicProfile.name,
        handle: publicProfile.handle,
        about: publicProfile.about,
        status: publicProfile.status,
        level: publicProfile.accountLevel,
      }))
      setProfileAppearance((current) => ({
        ...current,
        avatar: publicProfile.avatar,
        avatarOverlay: publicProfile.avatarOverlay,
        avatarFrame: publicProfile.avatarFrame,
        avatarEffect: publicProfile.avatarEffect,
        effectColor: publicProfile.effectColor,
        avatarScale: publicProfile.avatarScale,
        avatarPositionX: publicProfile.avatarPositionX,
        avatarPositionY: publicProfile.avatarPositionY,
        bannerImage: publicProfile.banner === publicProfile.avatar ? '' : publicProfile.banner,
        bannerColor: publicProfile.bannerColor,
        bannerScale: publicProfile.bannerScale,
        bannerPositionX: publicProfile.bannerPositionX,
        bannerPositionY: publicProfile.bannerPositionY,
        voiceDisplayMode: publicProfile.voiceDisplayMode,
        nameColor: publicProfile.nameColor,
        nameStyle: publicProfile.nameStyle,
        nameSize: publicProfile.nameSize,
        nameWeight: publicProfile.nameWeight,
        nameEffect: publicProfile.nameEffect,
        nameGradientEnd: publicProfile.nameGradientEnd,
        nameDecoration: publicProfile.nameDecoration,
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
      }))
    }
  }, (error) => {
    console.error('Impossible de synchroniser ton nom d’utilisateur.', error)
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

  useEffect(() => {
    if (!firebaseUid) return
    try {
      const saved = JSON.parse(localStorage.getItem(`novacord:${firebaseUid}:top-voice-calls`) ?? '{}') as Record<string, number>
      setTopVoiceCallCounts(saved)
    } catch {
      setTopVoiceCallCounts({})
    }
  }, [firebaseUid])

  useEffect(() => {
    if (!firebaseUid || friends.length === 0) {
      setTopMessageCounts({})
      return
    }
    const unsubscribers = friends.map((friend) => subscribeFirebaseDirectMessages(
      firebaseUid,
      friend.id,
      (messages) => {
        setTopMessageCounts((current) => ({ ...current, [friend.id]: messages.length }))
      },
      (error) => console.error(`Impossible de mesurer les messages avec ${friend.name}.`, error),
    ))
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe())
  }, [firebaseUid, friends])

  useEffect(() => {
    let active = true
    const userIds: string[] = JSON.parse(spotifyUserIdsKey)
    const refreshActivities = async () => {
      const results = await Promise.all(userIds.map(async (uid) => {
        try {
          return { uid, activity: await fetchFirebasePublicExternalActivity(uid), success: true as const }
        } catch (error) {
          console.error('Impossible de synchroniser une activité Spotify.', error)
          return { uid, success: false as const }
        }
      }))
      if (!active) return
      setSpotifyActivities((current) => {
        const next: Record<string, ExternalProfileConnection['activity']> = {}
        for (const result of results) {
          const activity = result.success ? result.activity : current[result.uid]
          if (activity) next[result.uid] = activity
        }
        return next
      })
    }
    const stop = startSpotifyActivityPolling(refreshActivities)
    return () => {
      active = false
      stop()
    }
  }, [spotifyUserIdsKey])

  useEffect(() => subscribeFirebaseBlockedUsers(firebaseUid, setBlockedUserIds, (error) => {
    console.error('Impossible de synchroniser les comptes bloqués.', error)
    setSocialError(error.message)
  }), [firebaseUid])

  useEffect(() => {
    const notificationContacts = [
      ...friends,
      ...(!friends.some((friend) => friend.id === NOVACORD_SYSTEM_UID)
        ? [{ id: NOVACORD_SYSTEM_UID, name: 'NovaCord', handle: 'novacord', color: '#806cff' }]
        : []),
    ]
    if (!notificationContacts.length) return
    const unsubscribes = notificationContacts.map((friend) => subscribeFirebaseDirectMessages(
      firebaseUid,
      friend.id,
      (messages) => {
        const latest = [...messages].reverse().find((message) => message.senderUid !== firebaseUid)
        if (!latest) return

        const seenKey = `novacord-dm-seen:${firebaseUid}:${friend.id}`
        let seenId = ''
        try { seenId = localStorage.getItem(seenKey) ?? '' } catch {}

        if (!seenId) {
          try { localStorage.setItem(seenKey, latest.id) } catch {}
          return
        }
        if (seenId === latest.id) return

        try { localStorage.setItem(seenKey, latest.id) } catch {}

        const conversationIsOpen = view === 'dm' && activeDmFriend?.id === friend.id
        if (!conversationIsOpen) {
          setDmUnreadCounts((current) => ({
            ...current,
            [friend.id]: (current[friend.id] ?? 0) + 1,
          }))
        }

        const preferences = readDmNotificationPreferences(firebaseUid)
        if (preferences.soundNotifications) playDmNotificationChime()

        if (
          preferences.desktopNotifications
          && dmNotificationPermission === 'granted'
          && typeof Notification !== 'undefined'
          && document.visibilityState !== 'visible'
        ) {
          try {
            const notification = new Notification(`Message de ${friend.name}`, {
              body: latest.text || 'Nouvelle pièce jointe reçue.',
              icon: '/novacord-logo.webp?v=20261204',
              tag: `novacord-dm-${friend.id}`,
            })
            notification.onclick = () => {
              window.focus()
              openDirectMessage(friend)
              notification.close()
            }
          } catch {
            // La notification bureau reste facultative.
          }
        }
      },
      (error) => console.error(`Impossible de surveiller les MP avec ${friend.name}.`, error),
    ))
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
  }, [activeDmFriend?.id, dmNotificationPermission, firebaseUid, friends, view])

  useEffect(() => {
    if (view !== 'dm' || !activeDmFriend) return
    setDmUnreadCounts((current) => ({ ...current, [activeDmFriend.id]: 0 }))
    if (activeGroupId) {
      return subscribeFirebaseGroupMessages(firebaseUid, activeGroupId, (messages) => {
        setDirectMessages(messages)
      }, (error) => {
        console.error('Impossible de synchroniser les messages du groupe.', error)
        setDmError(error.message)
      })
    }
    if (activeDmFriend.id !== NOVACORD_SYSTEM_UID && !friends.some((friend) => friend.id === activeDmFriend.id)) {
      setDirectMessages([])
      return
    }
    return subscribeFirebaseDirectMessages(firebaseUid, activeDmFriend.id, (messages) => {
      setDirectMessages(messages)
      const latest = [...messages].reverse().find((message) => message.senderUid !== firebaseUid)
      if (latest) {
        try {
          localStorage.setItem(`novacord-dm-seen:${firebaseUid}:${activeDmFriend.id}`, latest.id)
        } catch {
          // Les compteurs restent disponibles en mémoire.
        }
      }
    }, (error) => {
      console.error('Impossible de synchroniser les messages privés.', error)
      setDmError(error.message)
    })
  }, [activeDmFriend, activeGroupId, firebaseUid, friends, view])

  useEffect(() => {
    if (!callPeer) return
    return subscribeFirebaseDirectCall(firebaseUid, callPeer.id, setDirectCall, (error) => {
      console.error('Impossible de synchroniser cet appel privé.', error)
      setDirectCallError(error.message)
    })
  }, [callPeer, firebaseUid])

  useEffect(() => {
    if (!directCall || directCall.status !== 'ringing') return
    const expiresIn = Math.max(0, directCall.createdAtMillis + 60_000 - Date.now())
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
    }, Math.max(0, call.createdAtMillis + 60_000 - Date.now())))
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [incomingCalls])

  useEffect(() => {
    if (!incomingCall) return
    const preferences = readDmNotificationPreferences(firebaseUid)
    if (!preferences.soundNotifications) return
    playIncomingCallChime()
    const interval = window.setInterval(playIncomingCallChime, 4000)
    const stopTimer = window.setTimeout(() => window.clearInterval(interval), 60_000)
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(stopTimer)
    }
  }, [firebaseUid, incomingCall?.id])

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

  useEffect(() => {
    if (!communityContextMenu) return
    const closeMenu = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.community-context-menu')) {
        setCommunityContextMenu(null)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCommunityContextMenu(null)
    }
    document.addEventListener('pointerdown', closeMenu)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeMenu)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [communityContextMenu])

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
    let active = true
    const heartbeat = async () => {
      try {
        await sendFirebasePresenceHeartbeat(presenceStatus)
        if (active) setPresenceHeartbeatError('')
      } catch (error) {
        console.error('Impossible de publier le statut de présence.', error)
        if (active) setPresenceHeartbeatError(error instanceof Error ? error.message : 'Impossible de publier votre présence.')
      }
    }
    void heartbeat()
    const intervalId = window.setInterval(() => { void heartbeat() }, 30_000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [presenceStatus])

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
    try {
      sessionStorage.setItem(workspaceSessionKey, JSON.stringify({
        communityId: activeCommunityId,
        channelId: activeChannelId,
        view,
      }))
    } catch {
      // Workspace navigation remains functional even if session storage is unavailable.
    }
  }, [workspaceSessionKey, activeCommunityId, activeChannelId, view])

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
    setChannelSyncError('')
    if (!communitiesLoaded || !activeCommunityId || !canViewCommunityChannels) return
    let active = true
    let loading = false
    const refresh = async () => {
      if (loading || document.visibilityState === 'hidden'
        || communitySaveTimers.current.has(activeCommunityId) || communitySaveQueues.current.has(activeCommunityId)
        || unsavedCommunities.current.has(activeCommunityId)) return
      loading = true
      const version = communityEditVersions.current.get(activeCommunityId) ?? 0
      try {
        const structure = await fetchFirebaseCommunityChannelStructure(activeCommunityId)
        if (!active || version !== (communityEditVersions.current.get(activeCommunityId) ?? 0)
          || communitySaveTimers.current.has(activeCommunityId) || communitySaveQueues.current.has(activeCommunityId)
          || unsavedCommunities.current.has(activeCommunityId)) return
        setCommunities((current) => current.map((community) => {
          if (!active || community.id !== activeCommunityId
            || version !== (communityEditVersions.current.get(activeCommunityId) ?? 0)
            || communitySaveTimers.current.has(activeCommunityId) || communitySaveQueues.current.has(activeCommunityId)
            || unsavedCommunities.current.has(activeCommunityId)) return community
          if (JSON.stringify(community.channels) === JSON.stringify(structure.channels)
            && JSON.stringify(community.categories ?? []) === JSON.stringify(structure.categories ?? [])) return community
          return { ...community, channels: structure.channels, categories: structure.categories }
        }))
        setChannelSyncError('')
      } catch (error) {
        console.error('Impossible de synchroniser les salons du serveur.', error)
        if (active) setChannelSyncError(error instanceof Error ? error.message : 'Impossible de synchroniser les salons.')
      } finally {
        loading = false
      }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 3000)
    const onVisibilityChange = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [activeCommunityId, communitiesLoaded, canViewCommunityChannels, authUser.id])

  useEffect(() => {
    if (!communitiesLoaded) return
    if (isHostingRoute && !activeCommunityId) {
      const ownedCommunity = communities.find((community) => community.ownerUid === authUser.id)
      const targetCommunity = ownedCommunity ?? communities[0]
      if (targetCommunity) {
        setActiveCommunityId(targetCommunity.id)
        setActiveChannelId(targetCommunity.channels[0]?.id ?? '')
        setView('serverSettings')
        return
      }
    }
    if (activeCommunityId) return
    setView((current) => current === 'settings' ? current : 'friends')
    setActiveChannelId('')
  }, [communitiesLoaded, communities, activeCommunityId, authUser.id, isHostingRoute])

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
    if (!activeCommunityId) return
    if (!canViewCommunityMembers) {
      setServerPresenceResult({ communityId: activeCommunityId, uids: [], error: '', loading: false })
      return
    }

    let active = true
    let inFlight = false
    const refreshPresence = async () => {
      if (inFlight) return
      inFlight = true
      setServerPresenceResult({ communityId: activeCommunityId, uids: [], error: '', loading: true })
      try {
        const uids = await fetchFirebaseOnlineCommunityMembers(activeCommunityId)
        if (active) setServerPresenceResult({ communityId: activeCommunityId, uids, error: '', loading: false })
      } catch (error) {
        console.error('Impossible de charger les membres connectés.', error)
        if (active) setServerPresenceResult({
          communityId: activeCommunityId,
          uids: [],
          error: error instanceof Error ? error.message : 'Impossible de charger les membres connectés.',
          loading: false,
        })
      } finally {
        inFlight = false
      }
    }
    void refreshPresence()
    const intervalId = window.setInterval(() => { void refreshPresence() }, 30_000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [activeCommunityId, canViewCommunityMembers])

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
    void Promise.all(serverMembers.filter((member) => member.uid !== firebaseUid && serverMemberProfiles[member.uid]).map(async (member) => {
      const identity = await liveKitIdentityForUid(member.uid)
      return [identity, serverMemberProfiles[member.uid]] as const
    })).then((entries) => {
      if (active) setVoiceProfiles((current) => ({ ...current, ...Object.fromEntries(entries) }))
    }).catch((error: unknown) => {
      console.error('Impossible de préparer les profils des participants vocaux.', error)
    })
    return () => { active = false }
  }, [firebaseUid, serverMemberProfiles, serverMembers])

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
      (!/^https:\/\/[^ ]+$/i.test(avatar) && avatar.length <= 10 * 1024 * 1024)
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

  const persistPublicProfile = useCallback(() => {
    const savePayload = {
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
      voiceDisplayMode: profileAppearance.voiceDisplayMode,
      nameColor: profileAppearance.nameColor,
      nameStyle: profileAppearance.nameStyle,
      nameSize: profileAppearance.nameSize,
      nameWeight: profileAppearance.nameWeight,
      nameEffect: profileAppearance.nameEffect,
      nameGradientEnd: profileAppearance.nameGradientEnd,
      nameDecoration: profileAppearance.nameDecoration,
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
    }
    const savePromise = profileSaveInFlightRef.current
      ? profileSaveInFlightRef.current.catch(() => undefined).then(() => updateFirebasePublicProfile(savePayload))
      : updateFirebasePublicProfile(savePayload)
    profileSaveInFlightRef.current = savePromise
    void savePromise.then(() => {
      if (profileSaveInFlightRef.current === savePromise) profileSaveInFlightRef.current = null
    }, () => {
      if (profileSaveInFlightRef.current === savePromise) profileSaveInFlightRef.current = null
    })
    return savePromise
  }, [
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
    profileAppearance.voiceDisplayMode,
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
    if (!/^https:\/\/[^ ]+$/i.test(profileAppearance.avatar) && profileAppearance.avatar.length > 10 * 1024 * 1024) {
      if (!profileAppearance.avatar.startsWith('data:image/') || /^data:image\/gif/i.test(profileAppearance.avatar)) {
        setProfileSaveState('error')
        setProfileSaveError(/^data:image\/gif/i.test(profileAppearance.avatar)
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
      }, (error: unknown) => {
        console.error('Impossible de synchroniser le profil public.', error)
        setProfileSaveState('error')
        const message = error instanceof Error ? error.message : 'Impossible de synchroniser le profil public.'
        setProfileSaveError(message)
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

  const createCommunity = async (blueprint: CommunityBlueprint | null = null) => {
    const name = communityName.trim()
    if (!name || communityCreating) return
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
    const generated = blueprint ? createCommunityBlueprintStructure(blueprint) : null
    const community: Community = {
      id: crypto.randomUUID(),
      name,
      color: ['#806cff', '#e65f9c', '#33a88a', '#db9a32'][communities.length % 4],
      channels: generated
        ? generated.channels
        : channelPresets[communityTemplate].map((channel) => ({ ...channel, id: crypto.randomUUID() })),
      ...(generated ? { categories: generated.categories } : {}),
      icon: communityIconDraft || undefined,
      roles: [
        { id: crypto.randomUUID(), name: 'Administrateur', color: '#f0b232', permissions: permissionOptions.map((permission) => permission.key) },
        ...(generated?.roles ?? []),
        { id: crypto.randomUUID(), name: '@everyone', color: '#aeb2bf', permissions: ['channels.view', 'members.view', 'messages.send', 'messages.delete_own', 'voice.join'] },
      ],
      soundboard: COMMUNITY_SOUND_CATALOG.slice(0, 4).map((sound) => sound.id),
    }
    setCommunityCreating(true)
    try {
      const savedCommunity = await createFirebaseCommunity(community, {
        displayName: profile.name,
        username: profile.handle,
      })
      setCommunities((current) => [...current, savedCommunity])
      setActiveCommunityId(savedCommunity.id)
      setActiveChannelId(savedCommunity.channels[0]?.id ?? '')
      setCommunityName('')
      setCommunityIconDraft('')
      setCommunityAiPrompt('')
      setCommunityBlueprint(null)
      setCommunityAiLoading(false)
      setDialog(null)
      setCommunityStep('choose')
      setView(savedCommunity.channels[0]?.type === 'voice' ? 'voice' : 'home')
      setCommunitySyncError('')
    } catch (error) {
      console.error('Impossible de créer le serveur partagé.', error)
      setCommunitySyncError(error instanceof Error ? error.message : 'Impossible de créer le serveur.')
    } finally {
      setCommunityCreating(false)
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
    communityEditVersions.current.set(updated.id, (communityEditVersions.current.get(updated.id) ?? 0) + 1)
    setCommunities((current) => current.map((community) => community.id === updated.id ? updated : community))
    if (!communitiesLoaded) return
    const previousTimer = communitySaveTimers.current.get(updated.id)
    if (previousTimer !== undefined) window.clearTimeout(previousTimer)
    const timer = window.setTimeout(() => {
      const previousSave = communitySaveQueues.current.get(updated.id) ?? Promise.resolve()
      const save = previousSave.catch(() => undefined).then(async () => {
        await updateFirebaseCommunity(updated)
        unsavedCommunities.current.delete(updated.id)
        setCommunitySyncError('')
      }).catch((error: unknown) => {
        unsavedCommunities.current.add(updated.id)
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

  const removeCategory = (categoryId: string) => {
    if (!activeCommunity || !canManageCommunityCategories) return
    const category = activeCommunity.categories?.find((item) => item.id === categoryId)
    if (!category || !window.confirm(`Supprimer la catégorie « ${category.name} » ? Les salons seront conservés hors catégorie avec leurs permissions.`)) return
    try {
      updateCommunity(removeCommunityCategory(activeCommunity, categoryId))
    } catch (error) {
      console.error('Impossible de supprimer la catégorie.', error)
      setCommunitySyncError(error instanceof Error ? error.message : 'Impossible de supprimer la catégorie.')
    }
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
    setCommunityAiPrompt('')
    setCommunityBlueprint(null)
    setCommunityAiLoading(false)
    setDirectoryNotice('')
    setDialog('community')
  }

  const openCommunityDirectory = () => {
    setCommunityStep('directory')
    setDirectoryQuery('')
    setDirectoryServers([])
    setDirectoryHasMore(false)
    setDialog('community')
    void loadPublicDirectory('', 0)
  }

  const loadPublicDirectory = async (query: string, offset: number) => {
    setDirectoryLoading(true)
    setDirectoryNotice('')
    try {
      const result = await fetchPublicCommunityDirectory(query, offset)
      setDirectoryServers((current) => offset ? [...current, ...result.communities] : result.communities)
      setDirectoryHasMore(result.hasMore)
      setDirectoryLoadedQuery(query)
    } catch (error) {
      console.error('Impossible de charger l’annuaire.', error)
      setDirectoryNotice(error instanceof Error ? error.message : 'Impossible de charger les serveurs.')
    } finally {
      setDirectoryLoading(false)
    }
  }

  const joinPublicCommunity = async (communityId: string) => {
    setDirectoryLoading(true)
    setDirectoryNotice('')
    try {
      const community = await joinPublicFirebaseCommunity(communityId, { displayName: profile.name, username: profile.handle })
      setCommunities((current) => current.some((item) => item.id === community.id)
        ? current.map((item) => item.id === community.id ? community : item)
        : [...current, community])
      setCommunitySyncError('')
      selectCommunity(community)
      setDialog(null)
    } catch (error) {
      console.error('Impossible de rejoindre le serveur public.', error)
      setDirectoryNotice(error instanceof Error ? error.message : 'Impossible de rejoindre ce serveur.')
    } finally {
      setDirectoryLoading(false)
    }
  }

  const generateCommunityBlueprint = async () => {
    const requestId = ++communityAiRequest.current
    setCommunityAiLoading(true)
    setCommunitySyncError('')
    setCommunityBlueprint(null)
    try {
      const blueprint = await generateFirebaseCommunityBlueprint(communityAiPrompt)
      if (requestId === communityAiRequest.current) setCommunityBlueprint(blueprint)
    } catch (error) {
      console.error('Impossible de générer le plan du serveur.', error)
      if (requestId === communityAiRequest.current) setCommunitySyncError(error instanceof Error ? error.message : 'Impossible de générer le plan du serveur.')
    } finally {
      if (requestId === communityAiRequest.current) setCommunityAiLoading(false)
    }
  }

  const createCommunityInviteLink = async (communityId: string) => {
    setCommunityInviteLoading(true)
    setCommunityInviteNotice('')
    try {
      const configuredOrigin = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? window.location.origin
        : 'https://www.novacord.fr'
      const inviteUrl = new URL(configuredOrigin)
      inviteUrl.search = ''
      inviteUrl.hash = ''

      try {
        const customInvite = await fetchFirebaseCustomInvite(communityId)
        if (customInvite.allowed && customInvite.invite?.active && customInvite.invite.slug) {
          inviteUrl.searchParams.set('invite', customInvite.invite.slug)
          setCommunityInviteLink(inviteUrl.toString())
          setCommunityInviteLoading(false)
          return
        }
      } catch {
        // Si le lien personnalisé est indisponible, un lien standard reste proposé.
      }

      const invite = await createFirebaseCommunityInvite(communityId)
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
    await blockUserAndEndCall(targetUid)
  }

  const blockUserAndEndCall = async (targetUid: string) => {
    await blockFirebaseUser(firebaseUid, targetUid)
    if (!directCall || callPeer?.id !== targetUid
      || (directCall.status !== 'ringing' && directCall.status !== 'accepted')) return
    const status = directCall.status === 'accepted' ? 'ended'
      : directCall.callerUid === firebaseUid ? 'cancelled' : 'declined'
    setDirectCall((current) => current?.id === directCall.id ? { ...current, status } : current)
    try {
      await updateFirebaseDirectCallStatus(directCall.callerUid, directCall.calleeUid, status, directCall.roomName)
    } catch (error) {
      console.error('Compte bloqué, mais impossible de terminer l’appel.', error)
      throw new Error('Compte bloqué, mais l’appel n’a pas pu être terminé sur l’autre appareil.')
    }
  }

  const submitUserReport = (targetUid: string, reason: UserReportReason, details: string) =>
    reportFirebaseUser(firebaseUid, targetUid, reason, details)

  const requestDmNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setDmNotificationPermission('denied')
      setSocialError('Les notifications navigateur ne sont pas disponibles dans ce navigateur.')
      return
    }
    try {
      const permission = await Notification.requestPermission()
      setDmNotificationPermission(permission)
      if (permission === 'denied') setSocialError('Les notifications MP ont été refusées dans le navigateur.')
      else if (permission === 'granted') playDmNotificationChime()
    } catch (error) {
      setSocialError(error instanceof Error ? error.message : 'Impossible d’activer les notifications MP.')
    }
  }

  const openDirectMessage = (friend: Friend, showProfile = false) => {
    setActiveGroupId('')
    setActiveDmFriend(friend)
    setDmUnreadCounts((current) => ({ ...current, [friend.id]: 0 }))
    setDirectMessages([])
    setDmDraft('')
    setDmError('')
    if (!directCall || (directCall.status !== 'ringing' && directCall.status !== 'accepted')) {
      setDirectCall(null)
      setCallPeer(friend)
    }
    setDirectCallError('')
    setFriendProfileOpenUid(showProfile ? friend.id : '')
    setView('dm')
    setMobileSidebarOpen(false)
  }

  const openGroupConversation = (group: GroupConversation) => {
    setActiveGroupId(group.id)
    setActiveDmFriend({ id: group.id, name: group.name, handle: `${group.memberUids.length} membres`, color: '#806cff' })
    setDirectMessages([])
    setDmDraft('')
    setDmError('')
    setCallPeer(null)
    setDirectCall(null)
    setFriendProfileOpenUid('')
    setView('dm')
    setMobileSidebarOpen(false)
  }

  const openGroupDialog = (mode: 'create' | 'add', groupId = '') => {
    setGroupNameDraft('')
    setGroupMemberSelection([])
    setGroupDialogError('')
    setGroupDialog(mode === 'create' ? { mode } : { mode, groupId })
  }

  const toggleGroupMember = (uid: string) => {
    setGroupMemberSelection((current) => current.includes(uid)
      ? current.filter((memberUid) => memberUid !== uid)
      : current.length < (groupDialog?.mode === 'add'
        ? Math.max(0, 20 - (groupConversations.find((group) => group.id === groupDialog.groupId)?.memberUids.length ?? 20))
        : 19)
        ? [...current, uid]
        : current)
  }

  const submitGroupDialog = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!groupDialog) return
    setGroupDialogError('')
    try {
      if (groupDialog.mode === 'create') {
        const group = await createFirebaseGroupConversation(firebaseUid, groupNameDraft, groupMemberSelection)
        setGroupConversations((current) => [...current.filter((item) => item.id !== group.id), group])
        setGroupDialog(null)
        openGroupConversation(group)
      } else {
        const group = groupConversations.find((item) => item.id === groupDialog.groupId)
        if (!group) throw new Error('Ce groupe n’existe plus.')
        await addFirebaseGroupMembers(firebaseUid, group.id, groupMemberSelection)
        const updatedGroup = { ...group, memberUids: [...new Set([...group.memberUids, ...groupMemberSelection])] }
        setGroupConversations((current) => current.map((item) => item.id === group.id ? updatedGroup : item))
        setActiveDmFriend((current) => current?.id === group.id
          ? { ...current, handle: `${updatedGroup.memberUids.length} membres` }
          : current)
        setGroupDialog(null)
      }
    } catch (error) {
      console.error('Impossible de mettre à jour le groupe privé.', error)
      setGroupDialogError(error instanceof Error ? error.message : 'Impossible de mettre à jour ce groupe.')
    }
  }

  const startDirectCall = async (target: Friend) => {
    if (blockedUserIds.includes(target.id) || isStartingDirectCall
      || directCall?.status === 'ringing' || directCall?.status === 'accepted') return
    setDirectCallError('')
    setIsStartingDirectCall(true)
    if (callPeer?.id !== target.id) {
      setDirectCall(null)
      setCallPeer(target)
    }
    try {
      await createFirebaseDirectCall(firebaseUid, target.id, profile.name)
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
      await updateFirebaseDirectCallStatus(call.callerUid, call.calleeUid, status, call.roomName)
      setDirectCall((current) => current?.id === call.id ? { ...current, status } : current)
      if (status === 'accepted') {
        const friendId = call.callerUid === firebaseUid ? call.calleeUid : call.callerUid
        setTopVoiceCallCounts((current) => {
          const next = { ...current, [friendId]: (current[friendId] ?? 0) + 1 }
          try {
            localStorage.setItem(`novacord:${firebaseUid}:top-voice-calls`, JSON.stringify(next))
          } catch {}
          return next
        })
      }
    } catch (error) {
      console.error('Impossible de mettre à jour l’appel privé.', error)
      const message = error instanceof Error ? error.message : 'Impossible de mettre à jour cet appel.'
      setDirectCallError(message)
      if (view !== 'dm' || activeDmFriend?.id !== (call.callerUid === firebaseUid ? call.calleeUid : call.callerUid)) setSocialError(message)
    }
  }

  const acceptIncomingCall = (call: FirebaseDirectCall) => {
    const caller = friends.find((friend) => friend.id === call.callerUid)
      ?? { id: call.callerUid, name: call.callerName, handle: 'membre', color: '#806cff' }
    setCallPeer(caller)
    setDirectCall(call)
    void updateDirectCall(call, 'accepted')
  }

  const openFriendProfile = (friend: Friend) => openDirectMessage(friend, true)

  const sendDirectMessage = async (file: File | null): Promise<boolean> => {
    if (!activeDmFriend) return false
    const text = dmDraft.trim()
    if (!text && !file) return false
    if (!activeGroupId && blockedUserIds.includes(activeDmFriend.id)) {
      setDmError('Tu as bloqué ce compte. Débloque-le depuis son profil pour envoyer un message.')
      return false
    }
    if (!activeGroupId && !friends.some((friend) => friend.id === activeDmFriend.id)) {
      setDmError('Cette personne n’est plus dans tes amis. Envoie-lui une nouvelle demande pour reprendre la conversation.')
      return false
    }
    setDmError('')
    try {
      const attachments = file
        ? [await uploadFirebaseMessageAttachment(file, { type: 'dm', peerUid: activeDmFriend.id })]
        : []
      if (activeGroupId) {
        await sendFirebaseGroupMessage(firebaseUid, activeGroupId, profile.name, text, attachments)
      } else {
        await sendFirebaseDirectMessage(firebaseUid, activeDmFriend.id, profile.name, text, attachments)
      }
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

    const roleIds = [...new Set([...member.roleIds, roleId])]
    await updateFirebaseCommunityMemberRoles(activeCommunity.id, targetUid, roleIds)
    setServerMembersResult((current) => current?.communityId === activeCommunity.id
      ? {
        ...current,
        members: current.members.map((item) => item.uid === targetUid ? { ...item, roleIds } : item),
      }
      : current)
  }

  const createSupportTicket = async () => {
    if (!activeCommunity || activeCommunity.id !== 'novacord-support') return
    if (!ticketTitle.trim() || !ticketDescription.trim()) {
      setTicketNotice('Titre et description sont requis.')
      return
    }
    setTicketCreateLoading(true)
    setTicketNotice('')
    try {
      await createFirebaseSupportTicket(
        activeCommunity.id,
        ticketTitle.trim(),
        ticketDescription.trim(),
        ticketCategory,
      )
      setTicketTitle('')
      setTicketDescription('')
      setTicketNotice('Ticket créé. L’équipe Support a été notifiée.')
    } catch (error) {
      setTicketNotice(error instanceof Error ? error.message : 'Impossible de créer le ticket.')
    } finally {
      setTicketCreateLoading(false)
    }
  }

  const sendMessage = async () => {
    const text = draft.trim()
    if (!canSendInActiveChannel) {
      setServerMessageError('Tu n’as pas la permission d’envoyer des messages dans ce serveur.')
      return
    }
    if ((!text && !selectedFile)
      || !activeCommunity
      || !activeChannel
      || !['text', 'announcement', 'discussion', 'suggestion', 'commands', 'forum', 'media'].includes(activeChannel.type)
      || isSendingServerMessage) return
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

  const deleteCommunityMessage = async (message: ChatMessage) => {
    if (!activeCommunity || !activeChannel) return
    const isOwnMessage = message.senderUid === firebaseUid
    if (!isOwnMessage && !canDeleteAllCommunityMessages) {
      setServerMessageError('Tu n’as pas la permission de supprimer les messages des autres membres.')
      return
    }
    if (isOwnMessage && !canDeleteOwnCommunityMessages) {
      setServerMessageError('Tu n’as pas la permission de supprimer tes messages.')
      return
    }
    if (!window.confirm('Supprimer définitivement ce message ?')) return
    try {
      await deleteFirebaseCommunityMessage(activeCommunity.id, activeChannel.id, message.id)
      setMessages((current) => ({
        ...current,
        [activeChannel.id]: (current[activeChannel.id] ?? []).filter((item) => item.id !== message.id),
      }))
      setServerMessageError('')
    } catch (error) {
      setServerMessageError(error instanceof Error ? error.message : 'Impossible de supprimer ce message.')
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
    setMobileMembersOpen(false)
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

  const leaveCommunity = async (community: Community) => {
    if (community.ownerUid === firebaseUid) {
      setCommunitySyncError('Le propriétaire ne peut pas quitter son serveur. Supprime-le depuis ses paramètres.')
      return
    }
    if (!window.confirm(`Quitter le serveur « ${community.name} » ?`)) return
    try {
      await leaveFirebaseCommunity(community.id)
      setCommunities((current) => current.filter((item) => item.id !== community.id))
      if (activeCommunityId === community.id) {
        setActiveCommunityId('')
        setActiveChannelId('')
        setView('friends')
      }
      setCommunityContextMenu(null)
      setCommunitySyncError('')
    } catch (error) {
      setCommunitySyncError(error instanceof Error ? error.message : 'Impossible de quitter ce serveur.')
    }
  }

  useEffect(() => {
    const candidate = inviteCode.trim()
    if (!candidate) {
      setCustomInvitePreview(null)
      return
    }
    let slug = ''
    try {
      const url = new URL(candidate)
      const queryInvite = url.searchParams.get('invite')?.trim().toLowerCase() || ''
      if (/^[A-F0-9]{16}$/i.test(queryInvite)) {
        setCustomInvitePreview(null)
        return
      }
      slug = queryInvite
    } catch {
      if (/^[A-F0-9]{16}$/i.test(candidate)) {
        setCustomInvitePreview(null)
        return
      }
      slug = candidate.toLowerCase()
    }
    if (!slug || !/^[a-z0-9_-]{3,32}$/i.test(slug)) {
      setCustomInvitePreview(null)
      return
    }
    let active = true
    const timer = window.setTimeout(() => {
      void previewFirebaseCustomInvite(slug)
        .then((preview) => {
          if (active) setCustomInvitePreview(preview)
        })
        .catch(() => {
          if (active) setCustomInvitePreview(null)
        })
    }, 250)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [inviteCode])

  const joinCommunityFromCode = async (input: string) => {
    let code = ''
    let customCandidate = ''
    const trimmedInput = input.trim()
    try {
      const url = new URL(trimmedInput)
      const queryInvite = url.searchParams.get('invite')?.trim().toLowerCase() || ''
      if (queryInvite) {
        if (/^[A-F0-9]{16}$/i.test(queryInvite)) code = queryInvite.toUpperCase()
        else customCandidate = queryInvite
      } else {
        code = getCommunityInviteCode(trimmedInput)
      }
    } catch {
      if (/^[A-F0-9]{16}$/i.test(trimmedInput)) {
        code = trimmedInput.toUpperCase()
      } else if (/^[a-z0-9_-]{3,32}$/i.test(trimmedInput)) {
        customCandidate = trimmedInput.toLowerCase()
      }
    }
    const community = customCandidate
      ? await joinFirebaseCustomInvite(customCandidate, {
          displayName: profile.name,
          username: profile.handle,
        })
      : await joinFirebaseCommunity(code, {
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

  const saveServerFolders = (nextFolders: ServerFolder[]) => {
    try {
      localStorage.setItem(userStorageKey(authUser.id, 'server-folders'), JSON.stringify(nextFolders))
      setServerFolders(nextFolders)
      setSocialError('')
    } catch (error) {
      console.error('Impossible d’enregistrer les dossiers de serveurs.', error)
      setSocialError('Impossible d’enregistrer les dossiers de serveurs sur cet appareil.')
    }
  }

  const createCommunityFolder = () => {
    setFolderNameDraft('')
    setFolderDialogError('')
    setFolderDialogOpen(true)
  }

  const submitCommunityFolder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFolderDialogError('')
    try {
      saveServerFolders(createServerFolder(serverFolders, folderNameDraft))
      setFolderDialogOpen(false)
    } catch (error) {
      setFolderDialogError(error instanceof Error ? error.message : 'Impossible de créer ce dossier.')
    }
  }

  return (
    <main
      className={`app text-zoom-${textZoom}${interfaceBackground ? ' interface-customized' : ''}${hasNitroFeature(nitroPlan, 'customCursor') ? ' perqui-custom-cursor' : ''}`}
      data-update-busy={view === 'voice' || view === 'settings' || view === 'serverSettings'
        || Boolean(dialog || groupDialog || folderDialogOpen || isStaffPanelOpen || aiOpen || joinedVoice || isStartingDirectCall
          || incomingCalls.length || directCall?.status === 'ringing' || directCall?.status === 'accepted'
          || draft || dmDraft || selectedFile || isSendingServerMessage
          || profileHasUnsavedChanges || profileSaveState === 'saving')}
      style={interfaceBackground ? {
        backgroundImage: `linear-gradient(rgba(8,9,17,${interfaceBackground.overlayOpacity / 100}),rgba(8,9,17,${interfaceBackground.overlayOpacity / 100})), url(${JSON.stringify(interfaceBackground.dataUrl)})`,
        backgroundSize: interfaceBackground.fitMode === 'fill' ? '100% 100%' : interfaceBackground.fitMode,
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      } as CSSProperties : undefined}
    >
      <CommunityRail
        communities={communities}
        serverFolders={serverFolders}
        activeCommunityId={view === 'friends' || view === 'dm' ? '' : activeCommunityId}
        homeActive={view === 'friends' || view === 'dm'}
        onHome={() => { setView('friends'); setMobileSidebarOpen(false) }}
        onSelectCommunity={selectCommunity}
        onCreateOrJoin={openCommunityDialog}
        onDiscover={openCommunityDirectory}
        onToggleSidebar={() => setMobileSidebarOpen((open) => !open)}
        onCreateFolder={createCommunityFolder}
        onDeleteFolder={(folderId) => saveServerFolders(deleteServerFolder(serverFolders, folderId))}
        onCommunityContextMenu={(communityId, event) => {
          event.preventDefault()
          setCommunityContextMenu({
            communityId,
            left: Math.min(event.clientX, window.innerWidth - 190),
            top: Math.min(event.clientY, window.innerHeight - 90),
          })
        }}
      />
      <nav className="mobile-bottom-nav" aria-label={t('communities')}>
        <button type="button" className={view === 'friends' ? 'active' : ''} onClick={() => { setView('friends'); setActiveCommunityId(''); setActiveChannelId(''); setMobileSidebarOpen(false) }}>
          <Users size={20} /><span>{t('home')}</span>
        </button>
        <button type="button" className={view === 'dm' ? 'active' : ''} onClick={() => { setView('dm'); setMobileSidebarOpen(false) }}>
          <MessageCircle size={20} /><span>{t('messages')}</span>
        </button>
        <button type="button" className={activeCommunityId ? 'active' : ''} onClick={() => {
          if (activeCommunityId) {
            setView('home')
          } else if (communities.length > 0) {
            selectCommunity(communities[0])
          } else {
            openCommunityDialog()
          }
          setMobileSidebarOpen(true)
        }}>
          <Hash size={20} /><span>{t('servers')}</span>
        </button>
        <button type="button" className={view === 'settings' ? 'active' : ''} onClick={() => { setView('settings'); setMobileSidebarOpen(false) }}>
          <Settings size={20} /><span>{t('settings')}</span>
        </button>
      </nav>

      {communityContextMenu && (() => {
        const community = communities.find((item) => item.id === communityContextMenu.communityId)
        if (!community) return null
        const isOwner = community.ownerUid === firebaseUid
        return (
          <div
            className="community-context-menu"
            role="menu"
            style={{ left: communityContextMenu.left, top: communityContextMenu.top }}
          >
            <button type="button" role="menuitem" onClick={() => {
              selectCommunity(community)
              setCommunityContextMenu(null)
            }}>Ouvrir le serveur</button>
            <div className="community-context-divider">Ranger dans un dossier</div>
            {serverFolders.map((folder) => (
              <button type="button" role="menuitem" key={folder.id} onClick={() => {
                saveServerFolders(moveCommunityToFolder(serverFolders, community.id, folder.id))
                setCommunityContextMenu(null)
              }}>{folder.name}</button>
            ))}
            {serverFolders.some((folder) => folder.communityIds.includes(community.id)) && (
              <button type="button" role="menuitem" onClick={() => {
                saveServerFolders(moveCommunityToFolder(serverFolders, community.id, null))
                setCommunityContextMenu(null)
              }}>Retirer du dossier</button>
            )}
            {!isOwner && (
              <button type="button" role="menuitem" className="danger" onClick={() => void leaveCommunity(community)}>
                Quitter le serveur
              </button>
            )}
            {isOwner && (
              <button type="button" role="menuitem" className="danger" onClick={() => {
                setCommunityContextMenu(null)
                setActiveCommunityId(community.id)
                setView('serverSettings')
              }}>
                Paramètres du serveur
              </button>
            )}
          </div>
        )
      })()}

      {groupDialog && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setGroupDialog(null)
        }}>
          <section className="create-dialog group-dialog" role="dialog" aria-modal="true" aria-labelledby="group-dialog-title">
            <button type="button" className="dialog-close" aria-label="Fermer" onClick={() => setGroupDialog(null)}><X size={16} /></button>
            <small>NOVACORD · MESSAGES PRIVÉS</small>
            <h2 id="group-dialog-title">{groupDialog.mode === 'create' ? 'Créer un groupe' : 'Ajouter des membres'}</h2>
            <p>{groupDialog.mode === 'create'
              ? 'Choisis des amis à inviter. Le groupe peut réunir jusqu’à 20 personnes, toi compris.'
              : 'Invite des amis à rejoindre ce groupe, dans la limite de 20 personnes.'}</p>
            <form onSubmit={(event) => void submitGroupDialog(event)}>
              {groupDialog.mode === 'create' && (
                <label>Nom du groupe
                  <input value={groupNameDraft} maxLength={64} required autoFocus onChange={(event) => setGroupNameDraft(event.target.value)} placeholder="Ex. Les amis" />
                </label>
              )}
              {(() => {
                const group = groupDialog.mode === 'add'
                  ? groupConversations.find((item) => item.id === groupDialog.groupId)
                  : undefined
                const existingMembers = new Set(group?.memberUids ?? [])
                const candidates = friends.filter((friend) => friend.id !== NOVACORD_SYSTEM_UID && !existingMembers.has(friend.id))
                const selectedCount = group?.memberUids.length ?? 1
                const selectionLimit = Math.max(0, 20 - selectedCount)
                return (
                  <>
                    <p className="group-member-count">{selectedCount + groupMemberSelection.length}/20 membres sélectionnés</p>
                    <div className="group-member-picker">
                      {candidates.map((friend) => (
                        <label key={friend.id} className="group-member-option">
                          <span
                            className="group-member-banner"
                            style={profileBannerStyle(
                              friendProfiles[friend.id]?.banner ?? '',
                              friendProfiles[friend.id]?.bannerColor ?? '#34314e',
                              friendProfiles[friend.id]?.bannerScale ?? 1,
                              friendProfiles[friend.id]?.bannerPositionX ?? 50,
                              friendProfiles[friend.id]?.bannerPositionY ?? 50,
                            )}
                            aria-hidden="true"
                          />
                          <input
                            type="checkbox"
                            checked={groupMemberSelection.includes(friend.id)}
                            disabled={!groupMemberSelection.includes(friend.id) && groupMemberSelection.length >= selectionLimit}
                            onChange={() => toggleGroupMember(friend.id)}
                          />
                          <ProfileAvatar
                            image={friendProfiles[friend.id]?.avatar ?? ''}
                            overlay={friendProfiles[friend.id]?.avatarOverlay ?? ''}
                            frame={friendProfiles[friend.id]?.avatarFrame ?? 'none'}
                            effect={friendProfiles[friend.id]?.avatarEffect ?? 'none'}
                            effectColor={friendProfiles[friend.id]?.effectColor ?? '#8e7bff'}
                            avatarScale={friendProfiles[friend.id]?.avatarScale ?? 1}
                            avatarPositionX={friendProfiles[friend.id]?.avatarPositionX ?? 50}
                            avatarPositionY={friendProfiles[friend.id]?.avatarPositionY ?? 50}
                            fallback={(friendProfiles[friend.id]?.name ?? friend.name).slice(0, 2).toUpperCase()}
                            className="group-member-avatar"
                            backgroundColor="#6259a9"
                          />
                          <span className="group-member-name">{friendProfiles[friend.id]?.name ?? friend.name}</span>
                          <small>@{friendProfiles[friend.id]?.handle ?? friend.handle}</small>
                        </label>
                      ))}
                      {candidates.length === 0 && <p className="friend-sidebar-empty">Aucun ami disponible à ajouter.</p>}
                    </div>
                  </>
                )
              })()}
              {groupDialogError && <p className="group-dialog-error" role="alert">{groupDialogError}</p>}
              <button
                type="submit"
                className="dialog-submit"
                disabled={!groupMemberSelection.length || (groupDialog.mode === 'create' && !groupNameDraft.trim())}
              >{groupDialog.mode === 'create' ? 'Créer le groupe' : 'Ajouter au groupe'}</button>
            </form>
          </section>
        </div>
      )}

      {folderDialogOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setFolderDialogOpen(false)
        }}>
          <section className="create-dialog" role="dialog" aria-modal="true" aria-labelledby="folder-dialog-title">
            <button type="button" className="dialog-close" aria-label="Fermer" onClick={() => setFolderDialogOpen(false)}><X size={16} /></button>
            <small>NOVACORD · ORGANISATION</small>
            <h2 id="folder-dialog-title">Créer un dossier de serveurs</h2>
            <p>Regroupe tes serveurs dans un dossier pour mieux les retrouver.</p>
            <form onSubmit={submitCommunityFolder}>
              <label>Nom du dossier
                <input value={folderNameDraft} maxLength={32} required autoFocus onChange={(event) => setFolderNameDraft(event.target.value)} placeholder="Ex. Jeux" />
              </label>
              {folderDialogError && <p className="group-dialog-error" role="alert">{folderDialogError}</p>}
              <button type="submit" className="dialog-submit">Créer le dossier</button>
            </form>
          </section>
        </div>
      )}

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
              <div className="community-menu-header">
                {activeCommunity.icon
                  ? <img src={activeCommunity.icon} alt="" />
                  : <span style={{ backgroundColor: activeCommunity.color }}>{activeCommunity.name.slice(0, 2).toUpperCase()}</span>}
                <strong>{activeCommunity.name}</strong>
              </div>
              {currentServerPermissions.has('invites.manage') && <button role="menuitem" onClick={() => { setShowCommunityMenu(false); openCommunityInviteDialog() }}>
                <Send size={15} /> Inviter des amis
              </button>}
              {canAccessCommunitySettings && <button role="menuitem" onClick={() => { setView('serverSettings'); setShowCommunityMenu(false) }}>
                <Settings size={15} /> Configurer le serveur
              </button>}
              {canManageCommunityChannels && <button role="menuitem" onClick={() => { setView('serverSettings'); setShowCommunityMenu(false) }}>
                <SlidersHorizontal size={15} /> Gérer les salons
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
              <button className="home-sidebar-link" type="button" onClick={() => window.location.assign('/bots')}><Bot size={16} /> {t('myBots')}</button>
              <div className="friend-sidebar-heading">AMIS <button aria-label="Ajouter un ami" onClick={() => { setFriendName(''); setDialog('friend') }}><Plus size={14} /></button></div>
              {displayFriends.length === 0 ? <p className="friend-sidebar-empty">Votre liste d’amis est vide.</p> : displayFriends.map((friend) => (
                <div className={`friend-sidebar-row ${activeDmFriend?.id === friend.id && view === 'dm' ? 'active' : ''}`} key={friend.id}>
                  <div
                    className="friend-sidebar-banner"
                    style={profileBannerStyle(
                      friendProfiles[friend.id]?.banner ?? '',
                      friendProfiles[friend.id]?.bannerColor ?? '#34314e',
                      friendProfiles[friend.id]?.bannerScale ?? 1,
                      friendProfiles[friend.id]?.bannerPositionX ?? 50,
                      friendProfiles[friend.id]?.bannerPositionY ?? 50,
                    )}
                  />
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
                    {(dmUnreadCounts[friend.id] ?? 0) > 0 && <span className="dm-unread-count">{dmUnreadCounts[friend.id]}</span>}
                  </button>
                </div>
              ))}
              {officialBotFriend && (
                <>
                  <div className="friend-sidebar-heading">MESSAGES OFFICIELS</div>
                  <div className={`friend-sidebar-row ${activeDmFriend?.id === NOVACORD_SYSTEM_UID && view === 'dm' ? 'active' : ''}`}>
                    <div className="friend-sidebar-banner" style={{ backgroundImage: 'linear-gradient(135deg,#806cff,#34314e 55%,#20212a)' }} />
                    <ProfileAvatar
                      image="/novacord-bot.png?v=20261204"
                      overlay=""
                      frame="none"
                      effect="none"
                      effectColor="#7967c8"
                      fallback="NC"
                      className="friend-sidebar-avatar"
                      backgroundColor="#7967c8"
                      onClick={() => openFriendProfile(officialBotFriend)}
                      label="Voir le profil de NovaCord"
                    />
                    <button className="friend-sidebar-user" type="button" onClick={() => openDirectMessage(officialBotFriend)}>
                      <b>NovaCord <img className="dm-system-bot-badge" src="/badges/bot.png" alt="Bot" /></b>
                      <small>Alertes et informations</small>
                    </button>
                    <button className="friend-sidebar-message" type="button" aria-label="Ouvrir les messages officiels de NovaCord" onClick={() => openDirectMessage(officialBotFriend)}>
                      <MessageCircle size={13} />
                    </button>
                  </div>
                </>
              )}
              <div className="friend-sidebar-heading">GROUPES
                <button type="button" aria-label="Créer un groupe" title="Créer un groupe" onClick={() => openGroupDialog('create')}><Plus size={14} /></button>
              </div>
              {groupConversations.map((group) => (
                <button
                  type="button"
                  className={`group-sidebar-row ${activeGroupId === group.id && view === 'dm' ? 'active' : ''}`}
                  key={group.id}
                  onClick={() => openGroupConversation(group)}
                >
                  <span className="group-sidebar-avatar"><Users size={15} /></span>
                  <span><b>{group.name}</b><small>{group.memberUids.length} membres</small></span>
                </button>
              ))}
              {groupConversations.length === 0 && <p className="friend-sidebar-empty">Aucun groupe pour le moment.</p>}
            </div>
          ) : activeCommunity ? (
            <>
              {canViewCommunityChannels ? <>
                {channelSyncError && <p className="server-member-error" role="alert">{channelSyncError}</p>}
                {communitySyncError && <p className="server-member-error" role="alert">{communitySyncError}</p>}
                <div className="channel-group">
                  <div className="group-label"><ChevronDown size={13} /> SALONS
                    {canManageCommunityChannels && <button aria-label="Gérer les salons" title="Gérer les salons" onClick={() => setView('serverSettings')}><SlidersHorizontal size={14} /></button>}
                    {canCreateCommunityChannels && <button aria-label="Créer un salon textuel" onClick={() => { setNewChannelType('text'); setDialog('channel') }}><Plus size={14} /></button>}
                  </div>
                  {[
                    ...(activeCommunity.categories ?? []),
                    { id: '', name: 'AUTRES', position: 999, private: false, syncPermissions: false, overwrites: [] },
                  ].sort((a, b) => (a.position ?? 999) - (b.position ?? 999)).map((category) => {
                    const channelsInCategory = textChannels
                      .filter((channel) => (channel.categoryId ?? '') === category.id)
                      .sort((a, b) => (a.position ?? 999) - (b.position ?? 999))
                    const isEmptyCategory = Boolean(category.id) && !activeCommunity.channels.some((channel) => channel.categoryId === category.id)
                    const canSeeEmptyCategory = isEmptyCategory && (isActiveCommunityOwner
                      || ((!category.private || Boolean(category.overwrites?.length))
                        && canViewCommunityChannel({ id: '', name: '', type: 'text', categoryId: category.id })))
                    if (channelsInCategory.length === 0 && !canSeeEmptyCategory) return null
                    return (
                      <div className="sidebar-category" key={category.id || 'uncategorized'}>
                        <div className="sidebar-category-heading">
                          <ChevronDown size={11} />
                          <span>{category.name}</span>
                          {category.id && canManageCommunityCategories && <button type="button" aria-label={`Supprimer la catégorie ${category.name}`} title="Supprimer la catégorie" onClick={() => removeCategory(category.id)}><Trash2 size={12} /></button>}
                        </div>
                        {channelsInCategory.map((channel) => (
                          <button
                            key={channel.id}
                            className={`channel ${activeChannelId === channel.id && view === 'home' ? 'active' : ''}`}
                            onClick={() => { setActiveChannelId(channel.id); setView('home'); setMobileSidebarOpen(false) }}
                          >
                            {channel.type === 'announcement' ? <Volume2 size={16} /> : <Hash size={16} />}
                            <span>{channel.name}</span>
                            {channel.private && <Shield size={12} />}
                          </button>
                        ))}
                      </div>
                    )
                  })}
                </div>

                <div className="channel-group voices">
                  <div className="group-label"><ChevronDown size={13} /> SALONS VOCAUX {canCreateCommunityChannels && <button aria-label="Créer un salon vocal" onClick={() => { setNewChannelType('voice'); setDialog('channel') }}><Plus size={14} /></button>}</div>
                  {[
                    ...(activeCommunity.categories ?? []),
                    { id: '', name: 'AUTRES', position: 999 },
                  ].sort((a, b) => (a.position ?? 999) - (b.position ?? 999)).map((category) => {
                    const channelsInCategory = voiceChannels
                      .filter((channel) => (channel.categoryId ?? '') === category.id)
                      .sort((a, b) => (a.position ?? 999) - (b.position ?? 999))
                    if (channelsInCategory.length === 0) return null
                    return (
                      <div className="sidebar-category" key={category.id || 'uncategorized'}>
                        <div className="sidebar-category-heading"><ChevronDown size={11} /><span>{category.name}</span>{category.id && canManageCommunityCategories && <button type="button" aria-label={`Supprimer la catégorie ${category.name}`} title="Supprimer la catégorie" onClick={() => removeCategory(category.id)}><Trash2 size={12} /></button>}</div>
                        {channelsInCategory.map((channel) => (
                          <div className="voice-room" key={channel.id}>
                            <button disabled={!canJoinCommunityVoice} className={activeChannelId === channel.id && view === 'voice' ? 'active' : ''} onClick={() => { setActiveChannelId(channel.id); setView('voice'); setMobileSidebarOpen(false) }}>
                              <Volume2 size={16} /> {channel.name}
                            </button>
                            {joinedVoice?.community.id === activeCommunity.id && joinedVoice.channel.id === channel.id && (
                              <div className="voice-user"><span>{profile.name.slice(0, 2).toUpperCase()}</span><Mic size={12} /></div>
                            )}
                          </div>
                        ))}
                      </div>
                    )
                  })}
                  {!canJoinCommunityVoice && <p className="server-member-error">Ton rôle ne permet pas de rejoindre les salons vocaux.</p>}
                </div>
              </> : <p className="server-member-error">Ton rôle ne permet pas de consulter les salons.</p>}

              {canViewCommunityMembers && <div className={`channel-group server-member-sidebar ${view === 'voice' ? 'voice-member-sidebar' : ''}`}>
                <div className="group-label"><Users size={13} /> CONNECTÉS <span>{onlineServerMembers.length}</span></div>
                {serverMembersError && <p className="server-member-error" role="alert">{serverMembersError}</p>}
                {serverPresenceError && <p className="server-member-error" role="alert">{serverPresenceError}</p>}
                {presenceHeartbeatError && <p className="server-member-error" role="alert">{presenceHeartbeatError}</p>}
                {serverPresenceLoading && <p className="server-member-error" role="status">Chargement des membres connectés…</p>}
                {!serverPresenceLoading && !serverPresenceError && onlineServerMembers.length === 0 && <p className="server-member-error" role="status">Aucun membre connecté.</p>}
                <CommunityMemberGroups
                  members={onlineServerMembers}
                  roles={activeCommunity.roles}
                  profiles={serverMemberProfiles}
                  badgeAssignments={badgeAssignments}
                  spotifyActivities={serverMemberSpotifyActivities}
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
            <div className="user-meta"><strong style={nicknameTextStyle(profileAppearance.nameStyle, profileAppearance.nameColor, 12, 700, profileAppearance.nameEffect, profileAppearance.nameGradientEnd)}>{decorateNickname(profile.name || profile.handle || 'Utilisateur', profileAppearance.nameDecoration)}</strong><small>{activePresence.label}</small></div>
          </button>
          <button title="Micro" className={isMuted ? 'toggled' : ''} onClick={() => setIsMuted(!isMuted)}><Mic size={15} /></button>
          <button title="Casque" className={isDeafened ? 'toggled' : ''} onClick={() => setIsDeafened(!isDeafened)}><Headphones size={15} /></button>
          <button title={t('settings')} aria-label={t('settings')} onClick={() => { setShowProfile(false); setView('settings') }}><Settings size={15} /></button>
          <button title="Se déconnecter" aria-label="Se déconnecter" onClick={onLogout}><LogOut size={15} /></button>
        </div>
      </aside>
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
              <div className="profile-popover-identity">
                <h2
                  className="profile-popover-name"
                  style={nicknameTextStyle(profileAppearance.nameStyle, profileAppearance.nameColor, 20, 700, profileAppearance.nameEffect, profileAppearance.nameGradientEnd)}
                >
                  {decorateNickname(profile.name || profile.handle || 'Utilisateur', profileAppearance.nameDecoration)}
                </h2>
                <span className="profile-handle">@{profile.handle || 'utilisateur'}</span>
              </div>
              <div className="profile-status-bubble">{presenceDescription}</div>
              <GameActivityBadge name={NOVACORD_GAME_CATALOG.find((game) => game.id === ownGameId)?.name ?? ''} />
              {ownSpotifyActivity && (
                <a className="profile-listing-card profile-listening-card" href={ownSpotifyActivity.url ?? undefined} target={ownSpotifyActivity.url ? '_blank' : undefined} rel="noopener noreferrer">
                  {ownSpotifyActivity.coverUrl
                    ? <img src={ownSpotifyActivity.coverUrl} alt="" />
                    : <span><Music size={15} /></span>}
                  <div><small>Écoute sur Spotify</small><strong>{ownSpotifyActivity.title}</strong><b>{ownSpotifyActivity.artist}</b></div>
                </a>
              )}
              <div className="profile-public-id">
                <span>ID utilisateur</span>
                <code>{publicProfileId || 'Indisponible'}</code>
              </div>
              <p className="profile-about">{profile.about || 'Ajoutez une courte présentation dans votre profil.'}</p>
              <div className="profile-stats">
                <span><b>{displayFriends.length}</b> amis</span><span><b>{communities.length}</b> serveurs</span>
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
                    ? [...earnedBadges].filter((badgeId) => badgeId !== 'nitro').map((badgeId) => {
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
      {mobileSidebarOpen && <button className="mobile-sidebar-scrim" aria-label="Fermer les salons" onClick={() => { setMobileSidebarOpen(false); setShowProfile(false); setShowPresenceMenu(false) }} />}

      <section className="workspace">
        {socialError && <p className="social-error" role="alert">{socialError}</p>}
        {directCall?.status === 'accepted' && callPeer && (
            <Suspense fallback={<div className="direct-call-screen-loading" role="status">Connexion à l’appel…</div>}>
              <DirectCallView
                key={`${directCall.id}:${directCall.roomName}`}
                callId={directCall.id}
                friendName={callPeer.name}
                friendHandle={callPeer.handle}
                friendProfile={friendProfiles[callPeer.id] ?? null}
                ownProfile={ownCallProfile}
                navigationKey={callNavigationKey}
                callError={directCallError}
                onLeave={() => void updateDirectCall(directCall, 'ended')}
              />
            </Suspense>
        )}
        {directCall?.status === 'ringing' && callPeer && (
            <Suspense fallback={<div className="direct-call-screen-loading" role="status">Appel en cours…</div>}>
              <DirectCallRingingView
                key={`${directCall.id}:${directCall.roomName}`}
                mode={directCall.calleeUid === firebaseUid ? 'incoming' : 'outgoing'}
                friendName={callPeer.name}
                friendHandle={callPeer.handle}
                friendProfile={friendProfiles[callPeer.id] ?? null}
                ownProfile={ownCallProfile}
                navigationKey={callNavigationKey}
                callError={directCallError}
                onAccept={directCall.calleeUid === firebaseUid
                  ? () => void updateDirectCall(directCall, 'accepted')
                  : undefined}
                onDecline={() => void updateDirectCall(
                  directCall,
                  directCall.calleeUid === firebaseUid ? 'declined' : 'cancelled',
                )}
              />
            </Suspense>
        )}
        {incomingCall && directCall?.status !== 'accepted' && directCall?.status !== 'ringing' && (
            <Suspense fallback={<div className="direct-call-screen-loading" role="status">Appel entrant…</div>}>
              <DirectCallRingingView
                key={`${incomingCall.id}:${incomingCall.roomName}`}
                mode="incoming"
                friendName={incomingCall.callerName}
                friendHandle={friendProfiles[incomingCall.callerUid]?.handle ?? 'membre'}
                friendProfile={friendProfiles[incomingCall.callerUid] ?? null}
                ownProfile={ownCallProfile}
                navigationKey={callNavigationKey}
                callError={directCallError}
                onAccept={() => acceptIncomingCall(incomingCall)}
                onDecline={() => void updateDirectCall(incomingCall, 'declined')}
              />
            </Suspense>
        )}
        {view === 'friends' ? (
          <FriendsView
            currentUserId={firebaseUid}
            friends={visibleFriends}
            ownActivity={ownSpotifyActivity}
            ownGameId={ownGameId}
            ownStatus={presenceDescription}
            ownPresence={presenceStatus}
            topMessageCounts={topMessageCounts}
            topVoiceCallCounts={topVoiceCallCounts}
            incomingRequests={friendRequests}
            totalFriends={displayFriends.length}
            filter={friendFilter}
            onFilterChange={setFriendFilter}
            onAdd={() => { setFriendName(''); setFriendSearchResults([]); setFriendSearchNotice(''); setDialog('friend') }}
            onMessage={openDirectMessage}
            friendProfiles={friendProfiles}
            spotifyActivities={friendSpotifyActivities}
            onAccept={(request) => void acceptFriendship(request)}
            onDecline={(request) => void declineFriendship(request)}
            pendingActionId={friendActionPendingId}
            showStaffButton={hasStaffAccess}
            onOpenStaff={() => setIsStaffPanelOpen(true)}
            nitroPlan={nitroPlan}
            nitroSubscriptionLoading={nitroSubscriptionLoading}
            onOpenNitro={() => setView('settings')}
          />
        ) : view === 'dm' && activeDmFriend ? (
          <DirectMessageView
            friend={activeDmFriend}
            isGroup={Boolean(activeGroupId)}
            groupMemberCount={groupConversations.find((group) => group.id === activeGroupId)?.memberUids.length ?? 0}
            communities={communities}
            canUseServerEmojis={nitroIsFree || hasNitroFeature(nitroPlan, 'serverEmojis')}
            profile={friendProfiles[activeDmFriend.id] ?? null}
            spotifyActivity={friendSpotifyActivities[activeDmFriend.id] ?? null}
            badges={[...dmFriendBadges]}
            isBlocked={!activeGroupId && blockedUserIds.includes(activeDmFriend.id)}
            hasFriendship={Boolean(activeGroupId) || friends.some((friend) => friend.id === activeDmFriend.id)}
            currentUserId={firebaseUid}
            currentAppearance={profileAppearance}
            messages={directMessages}
            draft={dmDraft}
            error={dmError}
            isProfileOpen={!activeGroupId && friendProfileOpenUid === activeDmFriend.id}
            directCall={callPeer?.id === activeDmFriend.id ? directCall : null}
            hasOtherCall={Boolean(callPeer?.id !== activeDmFriend.id && (directCall?.status === 'ringing' || directCall?.status === 'accepted'))}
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
            onStartCall={() => void startDirectCall(activeDmFriend)}
            onCallStatus={(status) => {
              if (directCall) void updateDirectCall(directCall, status)
            }}
            onAddGroupMembers={() => openGroupDialog('add', activeGroupId)}
          />
        ) : view === 'settings' ? (
          <SettingsView
            oauthReturn={oauthReturn}
            onClearOAuthReturn={() => setOauthReturn(null)}
            profile={profile}
            spotifyActivity={ownSpotifyActivity}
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
            friendsCount={displayFriends.length}
            nitroPlan={nitroPlan}
            hideFromSearch={hideFromSearch}
            onUpdateProfileSearchVisibility={updateProfileSearchVisibility}
            nitroIsFree={nitroIsFree}
            nitroHasStripeCustomer={nitroHasStripeCustomer}
            nitroSubscriptionLoading={nitroSubscriptionLoading}
            nitroBillingAction={nitroBillingAction}
            nitroBillingError={nitroBillingError}
            onStartNitroCheckout={beginNitroCheckout}
            onManageNitroSubscription={manageNitroSubscription}
            interfaceBackground={interfaceBackground}
            onUploadInterfaceBackground={async (file) => {
              await uploadFirebaseInterfaceBackground(file)
              const background = await fetchFirebaseInterfaceBackground()
              if (background) {
                setInterfaceBackground(background)
                try { localStorage.setItem(`novacord:${firebaseUid}:interface-background`, JSON.stringify(background)) } catch {}
              }
            }}
            onSaveInterfaceBackgroundPreferences={async (preferences) => {
              await saveFirebaseInterfaceBackgroundPreferences(preferences)
              setInterfaceBackground((current) => {
                if (!current) return current
                const next = { ...current, ...preferences }
                try { localStorage.setItem(`novacord:${firebaseUid}:interface-background`, JSON.stringify(next)) } catch {}
                return next
              })
            }}
            onPreviewInterfaceBackground={(background) => setInterfaceBackground((current) => ({
              ...background,
              dataUrl: background.dataUrl || current?.dataUrl || '',
            }))}
            onDeleteInterfaceBackground={async () => {
              await deleteFirebaseInterfaceBackground()
              setInterfaceBackground(null)
              try { localStorage.removeItem(`novacord:${firebaseUid}:interface-background`) } catch {}
            }}
            onRefreshNitroSubscription={() => void refreshNitroSubscription()}
            profileId={profileId}
            gameUserId={firebaseUid}
            publicId={publicProfileId}
            isOwner={isOwner}
            canManageBadges={canManageBadges}
            canManageStaffBadges={canManageStaffBadges}
            canDeleteAnyServer={canDeleteAnyServer}
            onDeleteAnyCommunity={deleteAnyCommunity}
            earnedBadges={earnedBadges}
            onAssignBadge={grantFirebaseBadge}
            onRemoveBadge={removeFirebaseBadgeAssignment}
            onAssignNitro={grantFirebaseNitroPlan}
            boostedServerIds={boostedServerIds}
            communityBoostStatuses={communityBoostStatuses}
            communitySyncError={communitySyncError}
            onBoostedServerChange={(communityId, boosted) => void updateCommunityBoost(communityId, boosted)}
            blockedUserIds={blockedUserIds}
            onBlockUser={blockUserAndEndCall}
            onUnblockUser={(targetUid) => unblockFirebaseUser(firebaseUid, targetUid)}
            presenceStatus={presenceStatus}
            onClose={() => setView(activeCommunityId ? 'home' : 'friends')}
          />
        ) : view === 'serverSettings' && activeCommunity && canAccessCommunitySettings ? (
          <ServerSettingsView
            key={activeCommunity.id}
            community={activeCommunity}
            currentUid={firebaseUid}
            initialSection={typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/hosting' ? 'hosting' : undefined}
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
            onRemoveCategory={removeCategory}
            onDelete={deleteActiveCommunity}
            onCreateChannel={(type) => { setNewChannelType(type); setDialog('channel') }}
          />
        ) : view === 'serverSettings' && activeCommunity ? (
          <div className="settings-access-denied" role="alert">Tu n’as aucune permission donnant accès aux paramètres de ce serveur.</div>
        ) : view === 'voice' && activeCommunity && activeChannel?.type === 'voice' ? (
          canJoinCommunityVoice
            ? null
            : <div className="settings-access-denied" role="alert">Tu n’as pas la permission de rejoindre les salons vocaux de ce serveur.</div>
        ) : view === 'home' && activeCommunity && activeChannel?.type === 'text' ? (
          canViewCommunityChannels ? (
          <>
            <header className="topbar">
              <div className="channel-heading">
                {activeCommunity.icon
                  ? <img className="channel-heading-server-icon" src={activeCommunity.icon} alt="" />
                  : <span className="channel-heading-server-fallback" style={{ backgroundColor: activeCommunity.color }}>{activeCommunity.name.slice(0, 2).toUpperCase()}</span>}
                <Hash size={19} />
                <strong>{activeChannel.name}</strong>
                <span className="heading-divider" />
                <small>{activeCommunity.name}</small>
              </div>
              <div className="top-actions">
                {hasStaffAccess && <button className="staff-open-button" title="Panel Staff" aria-label="Ouvrir le panel Staff" onClick={() => setIsStaffPanelOpen(true)}><Shield size={17} /><span>Staff</span></button>}
                {canViewCommunityMembers && <button
                  type="button"
                  className={`mobile-members-button${mobileMembersOpen ? ' active' : ''}`}
                  title={mobileMembersOpen ? 'Masquer les membres' : 'Afficher les membres'}
                  aria-label={mobileMembersOpen ? 'Masquer la liste des membres' : 'Afficher la liste des membres'}
                  aria-expanded={mobileMembersOpen}
                  onClick={() => setMobileMembersOpen((open) => !open)}
                ><Users size={17} /><span>Membres</span></button>}
                <button title="Fil vidéo"><Video size={17} /></button>
                <button title="Épingles"><Pin size={17} /></button>
                <label className="search-box">
                  <Search size={15} />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher" />
                  {search && <X size={13} onClick={() => setSearch('')} />}
                </label>
                <button
                  className={Object.values(dmUnreadCounts).some((count) => count > 0) ? 'notification-button has-unread' : 'notification-button'}
                  title={dmNotificationPermission === 'granted' ? 'Notifications MP actives' : 'Activer les notifications MP'}
                  onClick={() => void requestDmNotifications()}
                >
                  <Bell size={17} />
                  {Object.values(dmUnreadCounts).reduce((total, count) => total + count, 0) > 0 && (
                    <span className="notification-count">{Object.values(dmUnreadCounts).reduce((total, count) => total + count, 0)}</span>
                  )}
                </button>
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

                  {activeCommunity.id === 'novacord-support' && activeChannel.id === 'support-open-ticket' && (
                    <section className="support-ticket-panel">
                      <header>
                        <div>
                          <small>ASSISTANCE NOVACORD</small>
                          <h2>Créer un ticket</h2>
                        </div>
                        <Shield size={22} />
                      </header>
                      <label>
                        <span>Titre</span>
                        <input value={ticketTitle} maxLength={120} onChange={(event) => setTicketTitle(event.target.value)} placeholder="Résumez votre demande" />
                      </label>
                      <label>
                        <span>Description</span>
                        <textarea value={ticketDescription} maxLength={5000} onChange={(event) => setTicketDescription(event.target.value)} placeholder="Décrivez votre problème ou votre demande…" />
                      </label>
                      <label>
                        <span>Catégorie</span>
                        <select value={ticketCategory} onChange={(event) => setTicketCategory(event.target.value)}>
                          {['Assistance générale', 'Problème technique', 'Signalement', 'Compte et connexion', 'Paiement et Premium', 'Proposition et partenariat', 'Autre demande'].map((category) => (
                            <option key={category} value={category}>{category}</option>
                          ))}
                        </select>
                      </label>
                      {ticketNotice && <p className="support-ticket-notice" role="status">{ticketNotice}</p>}
                      <button disabled={ticketCreateLoading || !ticketTitle.trim() || !ticketDescription.trim()} onClick={() => void createSupportTicket()}>
                        {ticketCreateLoading ? 'Création…' : 'Créer un ticket'}
                      </button>
                    </section>
                  )}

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
                          {message.text && <p>{renderCommunityInviteText(message.text)}</p>}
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
                        {(isSelf && canDeleteOwnCommunityMessages || canDeleteAllCommunityMessages) && (
                          <button
                            type="button"
                            className="message-delete-button"
                            aria-label="Supprimer le message"
                            title="Supprimer le message"
                            onClick={() => void deleteCommunityMessage(message)}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </article>
                    )
                  })}
                </div>

                {canSendInActiveChannel ? <div className="composer-wrap">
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

              {mobileMembersOpen && <button type="button" className="mobile-members-scrim" aria-label="Fermer la liste des membres" onClick={() => setMobileMembersOpen(false)} />}
              <aside className={`right-panel server-member-panel${mobileMembersOpen ? ' mobile-open' : ''}`}>
                <div className="right-tabs">
                  <button className="active">Connectés {canViewCommunityMembers && <b>{onlineServerMembers.length}</b>}</button>
                  <button type="button" className="mobile-members-close" aria-label="Fermer la liste des membres" onClick={() => setMobileMembersOpen(false)}><X size={16} /></button>
                </div>
                {serverMembersError && <p className="server-member-error" role="alert">{serverMembersError}</p>}
                {canViewCommunityMembers && serverPresenceError && <p className="server-member-error" role="alert">{serverPresenceError}</p>}
                {canViewCommunityMembers && presenceHeartbeatError && <p className="server-member-error" role="alert">{presenceHeartbeatError}</p>}
                {canViewCommunityMembers && serverPresenceLoading && <p className="server-member-error" role="status">Chargement des membres connectés…</p>}
                {canViewCommunityMembers && !serverPresenceLoading && !serverPresenceError && onlineServerMembers.length === 0 && <p className="server-member-error" role="status">Aucun membre connecté.</p>}
                {canViewCommunityMembers
                  ? <CommunityMemberGroups
                    members={onlineServerMembers}
                    roles={activeCommunity.roles}
                    profiles={serverMemberProfiles}
                    badgeAssignments={badgeAssignments}
                    spotifyActivities={serverMemberSpotifyActivities}
                    ownerUid={activeCommunity.ownerUid}
                    communityColor={activeCommunity.color}
                    currentUid={firebaseUid}
                    currentAppearance={profileAppearance}
                    currentName={profile.name}
                    onSelect={setSelectedServerMemberUid}
                  />
                  : <p className="server-member-error">Ton rôle ne permet pas de consulter la liste des membres.</p>}
                {canAccessCommunitySettings && <button className="manage-server-button" onClick={() => setView('serverSettings')}><Settings size={14} /> Configurer le serveur</button>}
              </aside>
            </div>
          </>
          ) : <div className="settings-access-denied" role="alert">Tu n’as pas la permission de consulter les messages de ce serveur.</div>
        ) : (
          <EmptyWorkspace onCreate={openCommunityDialog} />
        )}
        {voiceTarget && (
          <Suspense fallback={<div className="voice-loading">Chargement des fonctions vocales…</div>}>
            <VoiceRoomView
              key={`${voiceTarget.community.id}:${voiceTarget.channel.id}`}
              channel={voiceTarget.channel}
              communityId={voiceTarget.community.id}
              profileName={profile.name}
              participantProfiles={voiceProfiles}
              ownProfile={ownCallProfile}
              visible={voiceVisible}
              onExpand={() => {
                setActiveCommunityId(voiceTarget.community.id)
                setActiveChannelId(voiceTarget.channel.id)
                setView('voice')
              }}
              availableSounds={voiceTarget.community.soundboard}
              customSounds={voiceTarget.community.customSounds}
              muted={isMuted}
              onJoin={() => setJoinedVoice(voiceTarget)}
              onLeave={() => setJoinedVoice(null)}
              onToggleMute={() => setIsMuted((current) => !current)}
            />
          </Suspense>
        )}
      </section>
      {selectedServerMember && activeCommunity && (view === 'home' || view === 'voice') && (
        <ServerMemberProfileDialog
          key={selectedServerMember.uid}
          member={selectedServerMember}
          memberProfile={getServerMemberProfile(selectedServerMember.uid)}
          memberBadges={[...(badgeAssignments[selectedServerMember.uid] ?? [])]}
          spotifyActivity={serverMemberSpotifyActivities[selectedServerMember.uid] ?? null}
          ownGameName={NOVACORD_GAME_CATALOG.find((game) => game.id === ownGameId)?.name ?? ''}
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
          canKickMember={canKickActiveCommunityMembers}
          canBanMember={canBanActiveCommunityMembers}
          onKickMember={async (memberUid) => {
            await kickFirebaseCommunityMember(activeCommunity.id, memberUid)
            setServerMembersResult((current) => current?.communityId === activeCommunity.id
              ? { ...current, members: current.members.filter((member) => member.uid !== memberUid) }
              : current)
          }}
          onBanMember={async (memberUid, reason) => {
            await banFirebaseCommunityMember(activeCommunity.id, memberUid, reason)
            setServerMembersResult((current) => current?.communityId === activeCommunity.id
              ? { ...current, members: current.members.filter((member) => member.uid !== memberUid) }
              : current)
          }}
          onCallMember={() => {
            const member = selectedServerMember
            const target = friends.find((friend) => friend.id === member.uid) ?? {
              id: member.uid, name: member.displayName, handle: member.username, color: activeCommunity.color,
            }
            openDirectMessage(target)
            setSelectedServerMemberUid('')
            void startDirectCall(target)
          }}
          canCallMember={!blockedUserIds.includes(selectedServerMember.uid) && !isStartingDirectCall && directCall?.status !== 'ringing' && directCall?.status !== 'accepted'}
          isFriend={friends.some((friend) => friend.id === selectedServerMember.uid)}
          isBlocked={blockedUserIds.includes(selectedServerMember.uid)}
          hasIncomingFriendRequest={friendRequests.some((request) => request.fromUid === selectedServerMember.uid)}
          hasOutgoingFriendRequest={sentFriendRequests.some((request) => request.toUid === selectedServerMember.uid)}
          onFriendAction={async () => {
            const incomingRequest = friendRequests.find((request) => request.fromUid === selectedServerMember.uid)
            if (incomingRequest) await acceptFirebaseFriendRequest(firebaseUid, incomingRequest.id)
            else await sendFirebaseFriendRequest(authUser, { id: selectedServerMember.uid })
          }}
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
                  <p>Crée une communauté à ton image ou rejoins un serveur existant.</p>
                  <button className="create-mine-option create-primary-option" onClick={() => { setCommunityTemplate('custom'); setCommunityStep('name') }}>
                    <span className="template-emoji">＋</span><span><b>Créer mon serveur</b><small>Commencer maintenant</small></span><ChevronRight size={16} />
                  </button>
                  <button className="create-mine-option" onClick={() => { setInviteNotice(''); setCommunityStep('join') }}>
                    <span className="template-emoji">↗</span><span><b>Rejoindre un serveur</b><small>Avec un lien ou un code d’invitation</small></span><ChevronRight size={16} />
                  </button>
                  <button className="create-mine-option" onClick={openCommunityDirectory}>
                    <span className="template-emoji"><Search size={20} /></span><span><b>Découvrir les serveurs</b><small>Parcourir les serveurs publics</small></span><ChevronRight size={16} />
                  </button>
                </>
              ) : communityStep === 'name' ? (
                <form onSubmit={(event) => { event.preventDefault(); setCommunitySyncError(''); setCommunityStep('ai') }}>
                  <button type="button" className="dialog-back" onClick={() => setCommunityStep('choose')}>← Retour</button>
                  <small>CRÉER UN SERVEUR</small>
                  <h2>Personnalise ton serveur</h2>
                  <p>Tu pourras ajouter des salons et configurer les rôles juste après.</p>
                  <label><span>Nom du serveur</span><input autoFocus minLength={2} maxLength={50} value={communityName} onChange={(event) => setCommunityName(event.target.value)} placeholder="Ex. Les créatifs" required /></label>
                  <div className="community-create-icon">
                    <div className="community-create-icon-preview" style={{ backgroundColor: communityTemplate === 'gaming' ? '#33a88a' : '#806cff' }}>
                      {communityIconDraft
                        ? <img src={communityIconDraft} alt="" />
                        : communityName.trim()
                          ? communityName.trim().slice(0, 2).toUpperCase()
                          : 'NC'}
                    </div>
                    <label className="server-settings-action">
                      Importer une icône
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => {
                        const file = event.target.files?.[0]
                        event.target.value = ''
                        if (!file) return
                        void readImageFile(file).then((source) => optimizeImage(source, 256, 25_000, 'Cette icône reste trop volumineuse après optimisation.', true))
                          .then(setCommunityIconDraft)
                          .catch((error: unknown) => setCommunitySyncError(error instanceof Error ? error.message : 'Impossible d’importer cette icône.'))
                      }} />
                    </label>
                    {communityIconDraft && <button type="button" className="server-image-remove" onClick={() => setCommunityIconDraft('')}>Retirer</button>}
                  </div>
                  {communitySyncError && <p className="invite-notice" role="alert">{communitySyncError}</p>}
                  <button className="dialog-submit" type="submit">Continuer</button>
                </form>
              ) : communityStep === 'ai' ? (
                <form onSubmit={(event) => { event.preventDefault(); void generateCommunityBlueprint() }}>
                  <button type="button" className="dialog-back" disabled={communityAiLoading || communityCreating} onClick={() => setCommunityStep('name')}>← Retour</button>
                  <small>CRÉATION FACULTATIVE AVEC L’IA</small>
                  <h2>Imagine ton serveur</h2>
                  <p>Décris les salons, catégories et rôles souhaités. Ta description est envoyée à Cloudflare Workers AI : ne partage pas d’informations sensibles.</p>
                  <label className="community-ai-prompt"><span>Description du serveur</span><textarea disabled={communityAiLoading || communityCreating} value={communityAiPrompt} minLength={10} maxLength={600} onChange={(event) => { setCommunityAiPrompt(event.target.value); setCommunityBlueprint(null) }} placeholder="Ex. Un serveur de jeux pour organiser des parties et discuter entre amis." /></label>
                  {communitySyncError && <p className="invite-notice" role="alert">{communitySyncError}</p>}
                  {communityBlueprint && (
                    <div className="community-blueprint" aria-label="Aperçu du serveur proposé">
                      <strong>Aperçu avant création</strong>
                      <p>Catégories : {communityBlueprint.categories.map((category) => category.name).join(', ') || 'Aucune'}</p>
                      <p>Salons : {communityBlueprint.channels.map((channel) => `${channel.name} (${channel.type === 'voice' ? 'vocal' : 'texte'}${channel.category >= 0 ? ` · ${communityBlueprint.categories[channel.category]?.name}` : ''})`).join(', ')}</p>
                      <p>Rôles : {communityBlueprint.roles.map((role) => role.name).join(', ') || 'Aucun'}</p>
                      <small>Les rôles proposés ne reçoivent aucune permission supplémentaire.</small>
                    </div>
                  )}
                  <button className="dialog-submit" type="submit" disabled={communityAiLoading || communityCreating || communityAiPrompt.trim().length < 10}>{communityAiLoading ? 'Génération…' : communityBlueprint ? 'Générer une autre proposition' : 'Générer avec l’IA'}</button>
                  {communityBlueprint && <button className="dialog-submit" type="button" disabled={communityAiLoading || communityCreating} onClick={() => void createCommunity(communityBlueprint)}>Créer avec cette proposition</button>}
                  <button className="community-skip" type="button" disabled={communityAiLoading || communityCreating} onClick={() => void createCommunity()}>Passer et créer sans IA</button>
                </form>
              ) : communityStep === 'directory' ? (
                <div className="community-directory">
                  <button type="button" className="dialog-back" onClick={() => setCommunityStep('choose')}>← Retour</button>
                  <small>ANNUAIRE</small><h2>Serveurs publics</h2>
                  <p>Seuls les serveurs publiés par leur propriétaire apparaissent ici.</p>
                  <form onSubmit={(event) => { event.preventDefault(); void loadPublicDirectory(directoryQuery, 0) }}>
                    <label><span>Rechercher un serveur</span><input disabled={directoryLoading} value={directoryQuery} maxLength={50} onChange={(event) => setDirectoryQuery(event.target.value)} placeholder="Nom du serveur" /></label>
                    <button className="dialog-submit" type="submit" disabled={directoryLoading}>Rechercher</button>
                  </form>
                  {directoryNotice && <p className="invite-notice" role="alert">{directoryNotice}</p>}
                  <div className="community-directory-list">
                    {directoryServers.map((server) => (
                      <article key={server.id}>
                        {server.icon ? <img src={server.icon} alt="" /> : <span style={{ backgroundColor: server.color }}>{server.name.slice(0, 2).toUpperCase()}</span>}
                        <div><strong>{server.name}</strong><small>{server.memberCount} membre(s){server.description ? ` · ${server.description}` : ''}</small></div>
                        <button type="button" disabled={directoryLoading || !communitiesLoaded} onClick={() => void joinPublicCommunity(server.id)}>Rejoindre</button>
                      </article>
                    ))}
                    {!directoryLoading && !directoryServers.length && !directoryNotice && <p>Aucun serveur public trouvé.</p>}
                  </div>
                  {directoryHasMore && <button className="community-skip" type="button" disabled={directoryLoading || directoryQuery !== directoryLoadedQuery} onClick={() => void loadPublicDirectory(directoryLoadedQuery, directoryServers.length)}>Afficher plus</button>}
                  {directoryLoading && <p role="status">Chargement…</p>}
                </div>
              ) : (
                <form onSubmit={(event) => { event.preventDefault(); void joinCommunity() }}>
                  <button type="button" className="dialog-back" onClick={() => setCommunityStep('choose')}>← Retour</button>
                  <small>REJOINDRE UNE COMMUNAUTÉ</small>
                  <h2>Rejoindre un serveur</h2>
                  <p>Colle un lien ou un code d’invitation pour rejoindre une communauté.</p>
                  <label><span>Lien ou code d’invitation</span><input autoFocus value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} placeholder="https://… ou code" required /></label>
                  {customInvitePreview && (
                    <div className="custom-invite-dialog-preview">
                      {customInvitePreview.communityIcon
                        ? <img src={customInvitePreview.communityIcon} alt="" />
                        : <span style={{ backgroundColor: customInvitePreview.communityColor }}>{customInvitePreview.communityName.slice(0, 2).toUpperCase()}</span>}
                      <div><small>INVITATION PERSONNALISÉE</small><strong>{customInvitePreview.communityName}</strong><span>{customInvitePreview.uniqueUses} membre(s) unique(s)</span></div>
                    </div>
                  )}
                  {inviteNotice && <p className="invite-notice" role="status">{inviteNotice}</p>}
                  {communitySyncError && <p className="invite-notice" role="alert">{communitySyncError}</p>}
                  <button className="dialog-submit" type="submit" disabled={!communitiesLoaded}>
                    {customInvitePreview ? `Rejoindre ${customInvitePreview.communityName}` : 'Rejoindre le serveur'}
                  </button>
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
                <p>{communityInviteLink && /[?&]invite=(?![A-F0-9]{16}(?:$|[&#]))/i.test(communityInviteLink)
                  ? 'Lien personnalisé illimité tant qu’il reste activé.'
                  : 'Ce lien d’invitation expire après 7 jours.'}</p>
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
                const alreadyRequested = sentFriendRequests.some((request) => request.toUid === result.id)
                return (
                  <div className="friend-search-result" key={result.id}>
                    <div
                      className="friend-search-banner"
                      style={profileBannerStyle(result.banner ?? '', result.bannerColor ?? '#34314e', result.bannerScale ?? 1, result.bannerPositionX ?? 50, result.bannerPositionY ?? 50)}
                    />
                    <ProfileAvatar
                      image={result.avatar ?? ''}
                      overlay=""
                      frame="none"
                      effect="none"
                      effectColor="#806cff"
                      fallback={result.name.slice(0, 2).toUpperCase()}
                      className="friend-search-avatar"
                      backgroundColor="#806cff"
                      label={`Profil de ${result.name}`}
                    />
                    <span className="friend-search-copy"><strong>{result.name}</strong><small>@{result.handle} · {result.publicId}</small></span>
                    <button type="button" disabled={blockedUserIds.includes(result.id) || isStartingDirectCall || directCall?.status === 'ringing' || directCall?.status === 'accepted'} onClick={() => {
                      const target = friends.find((friend) => friend.id === result.id) ?? { ...result, color: '#806cff' }
                      openDirectMessage(target)
                      setDialog(null)
                      void startDirectCall(target)
                    }}><PhoneCall size={14} /> Appeler</button>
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
          currentUserId={firebaseUid}
          currentUserName={profile.name}
          currentUserHandle={profile.handle}
          isOwner={isOwner}
          onJoinedCommunity={(community) => {
            setCommunities((current) => current.some((item) => item.id === community.id)
              ? current.map((item) => item.id === community.id ? community : item)
              : [...current, community])
            selectCommunity(community)
            setIsStaffPanelOpen(false)
          }}
          onClose={() => setIsStaffPanelOpen(false)}
        />
      )}
    </main>
  )
}

function FriendsView({
  currentUserId,
  friends,
  ownActivity,
  ownGameId,
  ownStatus,
  ownPresence,
  topMessageCounts,
  topVoiceCallCounts,
  friendProfiles,
  spotifyActivities,
  incomingRequests,
  totalFriends,
  filter,
  onFilterChange,
  onAdd,
  onMessage,
  onAccept,
  onDecline,
  pendingActionId,
  showStaffButton,
  onOpenStaff,
  nitroPlan,
  nitroSubscriptionLoading,
  onOpenNitro,
}: {
  currentUserId: string
  friends: Friend[]
  ownActivity: ExternalProfileConnection['activity']
  ownGameId: string
  ownStatus: string
  ownPresence: PresenceStatus
  topMessageCounts: Record<string, number>
  topVoiceCallCounts: Record<string, number>
  friendProfiles: Record<string, FirebasePublicProfile>
  spotifyActivities: Record<string, ExternalProfileConnection['activity']>
  incomingRequests: FriendRequest[]
  totalFriends: number
  filter: string
  onFilterChange: (value: string) => void
  onAdd: () => void
  onMessage: (friend: Friend) => void
  onAccept: (request: FriendRequest) => void
  onDecline: (request: FriendRequest) => void
  pendingActionId: string
  showStaffButton: boolean
  onOpenStaff: () => void
  nitroPlan: NitroPlan | null
  nitroSubscriptionLoading: boolean
  onOpenNitro: () => void
}) {
  const [dashboardEditing, setDashboardEditing] = useState(false)
  const [widgetCatalogOpen, setWidgetCatalogOpen] = useState(false)
  const [widgetLockedNotice, setWidgetLockedNotice] = useState(false)
  const [appearanceWidgetId, setAppearanceWidgetId] = useState<FriendWidgetId | null>(null)
  const [dashboardError, setDashboardError] = useState('')
  const [dashboardLoaded, setDashboardLoaded] = useState(false)
  const [dashboardSavesPending, setDashboardSavesPending] = useState(0)
  const [dashboardWidgets, setDashboardWidgets] = useState<FriendWidget[]>([
    { id: 'friends', size: 'wide' },
    { id: 'myActivity', size: 'normal' },
    { id: 'activity', size: 'normal' },
  ])
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const canCustomizeAppearance = !nitroSubscriptionLoading && Boolean(nitroPlan)
  const [dashboardDragId, setDashboardDragId] = useState<FriendWidgetId | null>(null)
  const dashboardRef = useRef<HTMLElement | null>(null)

  const toggleDashboardEditing = () => {
    setDashboardEditing((editing) => !editing)
    setWidgetCatalogOpen(false)
    setAppearanceWidgetId(null)
    requestAnimationFrame(() => dashboardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const saveDashboardWidgets = (widgets: FriendWidget[]) => {
    setDashboardWidgets(widgets)
    setDashboardSavesPending((count) => count + 1)
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        await saveFriendsDashboardPreferences(widgets)
        setDashboardError('')
      } catch (error: unknown) {
        console.error('Impossible d’enregistrer les widgets.', error)
        setDashboardError('Impossible d’enregistrer les widgets. Réessaie en modifiant la disposition.')
      } finally {
        setDashboardSavesPending((count) => count - 1)
      }
    })
  }
  const widgetLabels: Record<FriendWidgetId, string> = {
    friends: 'Amis',
    myActivity: 'My activity',
    requests: 'Demandes reçues',
    activity: 'Activité du cercle',
    topVoice: 'Top 3 vocal',
    topMessages: 'Top 3 messages',
    sessionTimer: 'Chronomètre de session',
    dailyGoal: 'Objectif de connexion quotidien',
    dailyQuote: 'Citation du jour',
    friendRoulette: 'Roue aléatoire des amis',
    quickShortcuts: 'Raccourcis rapides',
    personalNotes: 'Bloc-notes personnel',
    countdown: 'Compte à rebours personnalisé',
    worldClock: 'Horloge mondiale',
    dailyChallenge: 'Défi du jour',
    gameRanking: 'Jeux du cercle',
  }
  const listeningFriends = friends.filter((friend) => spotifyActivities[friend.id])
  const ownGame = NOVACORD_GAME_CATALOG.find((game) => game.id === ownGameId) ?? null
  useEffect(() => {
    let active = true
    void fetchFriendsDashboardPreferences()
      .then((widgets) => {
        if (!active) return
        if (widgets) setDashboardWidgets(widgets)
        setDashboardLoaded(true)
      })
      .catch((error: unknown) => {
        console.error('Impossible de charger la disposition des widgets.', error)
        if (active) setDashboardError('Impossible de charger les widgets. Actualise la page pour réessayer.')
      })
    return () => { active = false }
  }, [])
  const moveDashboardWidget = (sourceId: FriendWidgetId, targetId: FriendWidgetId) => {
    if (sourceId === targetId) return
    const next = [...dashboardWidgets]
    const sourceIndex = next.findIndex((widget) => widget.id === sourceId)
    const targetIndex = next.findIndex((widget) => widget.id === targetId)
    if (sourceIndex < 0 || targetIndex < 0) return
    const [moved] = next.splice(sourceIndex, 1)
    next.splice(targetIndex, 0, moved)
    saveDashboardWidgets(next)
  }
  return (
    <div className="friends-page">
      <header className="friends-topbar">
        <div><Users size={18} /><strong>Amis</strong></div>
        <div className="friends-topbar-actions">
          {showStaffButton && <button className="staff-open-button" onClick={onOpenStaff}><Shield size={15} /> Panel Staff</button>}
          <button className={dashboardEditing ? 'friends-dashboard-edit active' : 'friends-topbar-customize'} disabled={!dashboardLoaded} onClick={toggleDashboardEditing}>
            {dashboardEditing ? <Check size={15} /> : <SlidersHorizontal size={15} />}
            {dashboardEditing ? 'Terminer' : 'Personnaliser'}
          </button>
          <button className="friends-add-button" onClick={onAdd}><Plus size={15} /> Ajouter un ami</button>
        </div>
      </header>
      <div className="friends-main">
        <PartnershipSpotlight isAdmin={showStaffButton} />
        <div className="friends-title-row">
          <div><small>VOTRE CERCLE</small><h1>Amis</h1></div>
          <div className="friends-title-actions">
            <button
              className={dashboardEditing ? 'friends-title-customize active' : 'friends-title-customize'}
              disabled={!dashboardLoaded}
              onClick={toggleDashboardEditing}
            >
              {dashboardEditing ? <Check size={15} /> : <SlidersHorizontal size={15} />}
              {dashboardEditing ? 'Terminer' : 'Personnaliser'}
            </button>
            <label className="friends-search"><Search size={15} /><input value={filter} onChange={(event) => onFilterChange(event.target.value)} placeholder="Rechercher un ami" />{filter && <button aria-label="Effacer la recherche" onClick={() => onFilterChange('')}><X size={13} /></button>}</label>
          </div>
        </div>
        <section ref={dashboardRef} className={`friends-dashboard ${dashboardEditing ? 'is-editing' : ''}`}
          data-update-busy={dashboardEditing || dashboardSavesPending > 0 || (dashboardLoaded && Boolean(dashboardError))}>
          {dashboardError && <div role="alert">{dashboardError}</div>}
          {widgetLockedNotice && (
            <div className="friends-widget-nitro-lock" role="alert">
              <span><Zap size={17} /></span>
              <div><strong>Apparence réservée à NovaCord Nitro</strong><small>Change la couleur et le style de tes widgets avec n’importe quelle formule Nitro active.</small></div>
              <button type="button" onClick={onOpenNitro}>Voir Nitro</button>
              <button type="button" aria-label="Fermer" onClick={() => setWidgetLockedNotice(false)}><X size={14} /></button>
            </div>
          )}
          <header className="friends-dashboard-toolbar">
            <div><LayoutDashboard size={15} /><strong>Mon tableau</strong></div>
            <div>
              {dashboardEditing && (
                <button className="friends-dashboard-add" onClick={() => setWidgetCatalogOpen((open) => !open)}>
                  <Plus size={14} /> Ajouter un widget
                </button>
              )}
              <button
                className={dashboardEditing ? 'friends-dashboard-edit active' : 'friends-dashboard-edit'}
                disabled={!dashboardLoaded}
                onClick={toggleDashboardEditing}
              >
                {dashboardEditing ? <Check size={14} /> : <SlidersHorizontal size={14} />}
                {dashboardEditing ? 'Terminer' : 'Personnaliser'}
              </button>
            </div>
            {widgetCatalogOpen && (
              <div className="friends-widget-catalog">
                {friendWidgetIds.map((id) => {
                  const alreadyAdded = dashboardWidgets.some((widget) => widget.id === id)
                  return (
                    <button
                      key={id}
                      disabled={alreadyAdded}
                      onClick={() => {
                        saveDashboardWidgets([...dashboardWidgets, { id, size: id === 'friends' ? 'wide' : 'normal' }])
                        setWidgetCatalogOpen(false)
                      }}
                    >
                      <Plus size={13} /><span>{widgetLabels[id]}</span>
                      {alreadyAdded && <small>Ajouté</small>}
                    </button>
                  )
                })}
              </div>
            )}
          </header>
          <div className="friends-widget-grid">
            {dashboardWidgets.map((widget) => (
              <article
                key={widget.id}
                className={`friends-widget friends-widget-${widget.id} friends-widget-${widget.size}${canCustomizeAppearance && widget.appearance ? ` friends-widget-appearance-${widget.appearance}` : ''}`}
                style={canCustomizeAppearance ? {
                  ...(widget.color ? { backgroundColor: widget.color } : {}),
                  ...(widget.appearance === 'soft' ? {
                    backgroundImage: `linear-gradient(135deg, ${widget.color ?? '#252631'}, ${widget.gradientEndColor ?? '#806cff'})`,
                  } : {}),
                } : undefined}
                draggable={dashboardEditing}
                onDragStart={(event) => {
                  setDashboardDragId(widget.id)
                  event.dataTransfer.effectAllowed = 'move'
                }}
                onDragOver={(event) => {
                  if (dashboardEditing) event.preventDefault()
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  if (dashboardDragId) moveDashboardWidget(dashboardDragId, widget.id)
                  setDashboardDragId(null)
                }}
                onDragEnd={() => setDashboardDragId(null)}
              >
                {dashboardEditing && (
                  <div className="friends-widget-controls">
                    <span title="Déplacer"><GripVertical size={14} /></span>
                    <button
                      type="button"
                      title="Couleur et apparence (Nitro)"
                      aria-label={`Couleur et apparence : ${widgetLabels[widget.id]} (Nitro)`}
                      disabled={nitroSubscriptionLoading}
                      onClick={() => {
                        if (!canCustomizeAppearance) {
                          setWidgetLockedNotice(true)
                          return
                        }
                        setAppearanceWidgetId((id) => id === widget.id ? null : widget.id)
                      }}
                    ><Palette size={13} /></button>
                    <button
                      title={widget.size === 'wide' ? 'Réduire' : 'Élargir'}
                      onClick={() => saveDashboardWidgets(dashboardWidgets.map((item) =>
                        item.id === widget.id
                          ? { ...item, size: item.size === 'wide' ? 'normal' : 'wide' }
                          : item
                      ))}
                    >
                      {widget.size === 'wide' ? <ChevronRight size={13} /> : <ChevronRight size={13} />}
                    </button>
                    <button
                      title="Retirer"
                      onClick={() => saveDashboardWidgets(dashboardWidgets.filter((item) => item.id !== widget.id))}
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}
                {dashboardEditing && appearanceWidgetId === widget.id && canCustomizeAppearance && (
                  <div className="friends-widget-appearance-controls">
                    <label>{widget.appearance === 'soft' ? 'Couleur de départ' : 'Couleur'} <input type="color" value={widget.color ?? '#252631'} onChange={(event) => {
                      saveDashboardWidgets(dashboardWidgets.map((item) => item.id === widget.id ? { ...item, color: event.target.value } : item))
                    }} /></label>
                    {widget.appearance === 'soft' && <label>Couleur de fin <input type="color" value={widget.gradientEndColor ?? '#806cff'} onChange={(event) => {
                      saveDashboardWidgets(dashboardWidgets.map((item) => item.id === widget.id ? { ...item, gradientEndColor: event.target.value } : item))
                    }} /></label>}
                    <label>Style <select value={widget.appearance ?? 'default'} onChange={(event) => {
                      const appearance = event.target.value
                      saveDashboardWidgets(dashboardWidgets.map((item) => item.id === widget.id
                        ? { ...item, appearance: appearance === 'soft' || appearance === 'outlined' ? appearance : undefined }
                        : item))
                    }}><option value="default">Classique</option><option value="soft">Dégradé</option><option value="outlined">Contour</option></select></label>
                    <button type="button" onClick={() => saveDashboardWidgets(dashboardWidgets.map((item) => item.id === widget.id
                      ? { ...item, color: undefined, gradientEndColor: undefined, appearance: undefined }
                      : item))}>Réinitialiser</button>
                  </div>
                )}
                {widget.id === 'friends' && (
                  <>
                    <header><h2>Amis connectés</h2><span>{friends.length}</span></header>
                    <div className="friends-widget-body friends-widget-friend-list">
                      {friends.slice(0, 6).map((friend) => (
                        <button
                          key={friend.id}
                          onClick={() => onMessage(friend)}
                          title={`Ouvrir avec ${friend.name}`}
                          className={`friends-widget-friend-card${spotifyActivities[friend.id] ? ' is-listening' : ''}${friendProfiles[friend.id]?.gameName ? ' is-playing' : ''}`}
                        >
                          <span
                            className="friends-widget-friend-banner"
                            style={profileBannerStyle(
                              friendProfiles[friend.id]?.banner ?? '',
                              friendProfiles[friend.id]?.bannerColor ?? '#34314e',
                              friendProfiles[friend.id]?.bannerScale ?? 1,
                              friendProfiles[friend.id]?.bannerPositionX ?? 50,
                              friendProfiles[friend.id]?.bannerPositionY ?? 50,
                            )}
                          />
                          <ProfileAvatar
                            image={friendProfiles[friend.id]?.avatar ?? ''}
                            overlay={friendProfiles[friend.id]?.avatarOverlay ?? ''}
                            frame={friendProfiles[friend.id]?.avatarFrame ?? 'none'}
                            effect={friendProfiles[friend.id]?.avatarEffect ?? 'none'}
                            effectColor={friendProfiles[friend.id]?.effectColor ?? '#8e7bff'}
                            fallback={friend.name.slice(0, 2).toUpperCase()}
                            className="friends-widget-avatar"
                            backgroundColor={friend.color}
                          />
                          <span className="friends-widget-friend-copy">
                            <strong>{friend.name}</strong>
                            <small>@{friend.handle}</small>
                          </span>
                          {(friendProfiles[friend.id]?.desktopActivityName || friendProfiles[friend.id]?.gameName) && (
                            <b className="friends-widget-friend-playing">
                              <span aria-hidden="true">●</span>
                              {friendProfiles[friend.id]?.desktopActivityKind === 'app'
                                ? `Utilise ${friendProfiles[friend.id]?.desktopActivityName}`
                                : friendProfiles[friend.id]?.desktopActivityName
                                  ? `Joue à ${friendProfiles[friend.id]?.desktopActivityName}`
                                  : `Joue à ${friendProfiles[friend.id]?.gameName}`}
                            </b>
                          )}
                          {spotifyActivities[friend.id] && (
                            <b className="friends-widget-friend-listening">
                              {spotifyActivities[friend.id]?.coverUrl
                                ? <img src={spotifyActivities[friend.id]?.coverUrl ?? ''} alt="" />
                                : <span className="friends-widget-spotify-bars" aria-hidden="true"><i /><i /><i /></span>}
                              <span>
                                <small>Écoute sur Spotify</small>
                                <strong>{spotifyActivities[friend.id]?.title}</strong>
                                <em>{spotifyActivities[friend.id]?.artist}</em>
                              </span>
                            </b>
                          )}
                        </button>
                      ))}
                      {friends.length === 0 && <p>Aucun ami pour le moment.</p>}
                    </div>
                  </>
                )}
                {widget.id === 'myActivity' && (
                  <>
                    <header><h2>My activity</h2><Activity size={14} /></header>
                    <div className="friends-widget-body friends-widget-my-activity">
                      {ownGame ? (
                        <div className="friends-widget-my-activity-card friends-widget-playing">
                          <span className="friends-widget-game-icon" style={{ background: `${ownGame.accent}22`, color: ownGame.accent }}>{ownGame.icon}</span>
                          <span>
                            <small><span className="friends-widget-activity-live" /> Joue actuellement</small>
                            <strong>{ownGame.name}</strong>
                            <b>Activité NovaCord</b>
                          </span>
                        </div>
                      ) : ownActivity ? (
                        <a
                          className="friends-widget-my-activity-card"
                          href={ownActivity.url ?? undefined}
                          target={ownActivity.url ? '_blank' : undefined}
                          rel="noopener noreferrer"
                        >
                          {ownActivity.coverUrl
                            ? <img src={ownActivity.coverUrl} alt="" />
                            : <span className="friends-widget-music-icon"><Music size={16} /></span>}
                          <span>
                            <small><span className="friends-widget-activity-live" /> Écoute sur Spotify</small>
                            <strong>{ownActivity.title}</strong>
                            <b>{ownActivity.artist}</b>
                          </span>
                          <ChevronRight size={14} />
                        </a>
                      ) : (
                        <div className="friends-widget-my-activity-card is-status">
                          <span className={`friends-widget-presence ${ownPresence}`} />
                          <span>
                            <small>Mon activité</small>
                            <strong>{ownStatus}</strong>
                            <b>Statut actuel</b>
                          </span>
                        </div>
                      )}
                    </div>
                  </>
                )}
                {widget.id === 'requests' && (
                  <>
                    <header><h2>Demandes reçues</h2><span>{incomingRequests.length}</span></header>
                    <div className="friends-widget-body">
                      {incomingRequests.length ? incomingRequests.slice(0, 4).map((request) => (
                        <div className="friends-widget-request" key={request.id}>
                          <strong>{friendProfiles[request.fromUid]?.name ?? request.fromName}</strong>
                          <button disabled={pendingActionId === request.id} onClick={() => onAccept(request)}>Accepter</button>
                        </div>
                      )) : <div className="friends-widget-empty"><Users size={21} /><p>Aucune demande reçue.</p></div>}
                    </div>
                  </>
                )}
                {widget.id === 'activity' && (
                  <>
                    <header><h2>Activité du cercle</h2><Activity size={14} /></header>
                    <div className="friends-widget-body friends-widget-stats">
                      <div><strong>{totalFriends}</strong><small>Amis</small></div>
                      <div><strong>{listeningFriends.length}</strong><small>Sur Spotify</small></div>
                      <div><strong>{incomingRequests.length}</strong><small>Demandes</small></div>
                    </div>
                  </>
                )}
                {widget.id === 'topVoice' && (
                  <>
                    <header><h2>Top 3 vocal</h2><PhoneCall size={14} /></header>
                    <div className="friends-widget-body friends-widget-ranking">
                      {friends
                        .map((friend) => ({ friend, count: topVoiceCallCounts[friend.id] ?? 0 }))
                        .filter((item) => item.count > 0)
                        .sort((a, b) => b.count - a.count)
                        .slice(0, 3)
                        .map((item, index) => (
                          <button key={item.friend.id} onClick={() => onMessage(item.friend)}>
                            <span className={`friends-widget-rank rank-${index + 1}`}>{index + 1}</span>
                            <ProfileAvatar
                              image={friendProfiles[item.friend.id]?.avatar ?? ''}
                              overlay=""
                              frame="none"
                              effect="none"
                              effectColor="#806cff"
                              fallback={item.friend.name.slice(0, 2).toUpperCase()}
                              className="friends-widget-ranking-avatar"
                              backgroundColor={item.friend.color}
                            />
                            <span><strong>{item.friend.name}</strong><small>{item.count} appel{item.count > 1 ? 's' : ''}</small></span>
                            <PhoneCall size={13} />
                          </button>
                        ))}
                      {Object.values(topVoiceCallCounts).every((count) => count === 0) && (
                        <div className="friends-widget-empty"><PhoneCall size={21} /><p>Aucun appel vocal enregistré.</p></div>
                      )}
                    </div>
                  </>
                )}
                {widget.id === 'topMessages' && (
                  <>
                    <header><h2>Top 3 messages</h2><MessageCircle size={14} /></header>
                    <div className="friends-widget-body friends-widget-ranking">
                      {friends
                        .map((friend) => ({ friend, count: topMessageCounts[friend.id] ?? 0 }))
                        .filter((item) => item.count > 0)
                        .sort((a, b) => b.count - a.count)
                        .slice(0, 3)
                        .map((item, index) => (
                          <button key={item.friend.id} onClick={() => onMessage(item.friend)}>
                            <span className={`friends-widget-rank rank-${index + 1}`}>{index + 1}</span>
                            <ProfileAvatar
                              image={friendProfiles[item.friend.id]?.avatar ?? ''}
                              overlay=""
                              frame="none"
                              effect="none"
                              effectColor="#806cff"
                              fallback={item.friend.name.slice(0, 2).toUpperCase()}
                              className="friends-widget-ranking-avatar"
                              backgroundColor={item.friend.color}
                            />
                            <span><strong>{item.friend.name}</strong><small>{item.count} message{item.count > 1 ? 's' : ''} récents</small></span>
                            <MessageCircle size={13} />
                          </button>
                        ))}
                      {Object.values(topMessageCounts).every((count) => count === 0) && (
                        <div className="friends-widget-empty"><MessageCircle size={21} /><p>Aucune conversation récente.</p></div>
                      )}
                    </div>
                  </>
                )}
                {isExtraFriendWidgetId(widget.id) && (
                  <FriendsDashboardExtraWidget
                    key={`${widget.id}-${currentUserId}`}
                    id={widget.id}
                    userId={currentUserId}
                    friends={friends}
                    friendProfiles={friendProfiles}
                    onMessage={onMessage}
                    onAddFriend={onAdd}
                  />
                )}
              </article>
            ))}
          </div>
        </section>
        {incomingRequests.length > 0 && (
          <section className="friends-list-card friend-requests-card">
            <header><h2>Demandes reçues</h2><span>{incomingRequests.length}</span></header>
            <div className="friends-rows">
              {incomingRequests.map((request) => (
                <article className="friend-card-row" key={request.id}>
                  <div
                    className="friend-card-banner"
                    style={profileBannerStyle(
                      friendProfiles[request.fromUid]?.banner ?? '',
                      friendProfiles[request.fromUid]?.bannerColor ?? '#34314e',
                      friendProfiles[request.fromUid]?.bannerScale ?? 1,
                      friendProfiles[request.fromUid]?.bannerPositionX ?? 50,
                      friendProfiles[request.fromUid]?.bannerPositionY ?? 50,
                    )}
                  />
                  <ProfileAvatar
                    image={friendProfiles[request.fromUid]?.avatar ?? ''}
                    overlay={friendProfiles[request.fromUid]?.avatarOverlay ?? ''}
                    frame={friendProfiles[request.fromUid]?.avatarFrame ?? 'none'}
                    effect={friendProfiles[request.fromUid]?.avatarEffect ?? 'none'}
                    effectColor={friendProfiles[request.fromUid]?.effectColor ?? '#806cff'}
                    avatarScale={friendProfiles[request.fromUid]?.avatarScale ?? 1}
                    avatarPositionX={friendProfiles[request.fromUid]?.avatarPositionX ?? 50}
                    avatarPositionY={friendProfiles[request.fromUid]?.avatarPositionY ?? 50}
                    fallback={(friendProfiles[request.fromUid]?.name ?? request.fromName).slice(0, 2).toUpperCase()}
                    className="friend-card-avatar"
                    backgroundColor="#806cff"
                  />
                  <div className="friend-card-identity"><strong>{friendProfiles[request.fromUid]?.name ?? request.fromName}</strong><small>@{friendProfiles[request.fromUid]?.handle ?? request.fromHandle}</small></div>
                  <button className="accept-friend-button" disabled={pendingActionId === request.id} onClick={() => onAccept(request)}>{pendingActionId === request.id ? '…' : 'Accepter'}</button>
                  <button className="remove-friend-button" title="Refuser la demande" aria-label={`Refuser la demande de ${request.fromName}`} disabled={pendingActionId === request.id} onClick={() => onDecline(request)}><X size={15} /></button>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

function DirectMessageView({
  friend,
  isGroup,
  groupMemberCount,
  communities,
  canUseServerEmojis,
  profile,
  spotifyActivity,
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
  hasOtherCall,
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
  onAddGroupMembers,
}: {
  friend: Friend
  isGroup: boolean
  groupMemberCount: number
  communities: SharedCommunity[]
  canUseServerEmojis: boolean
  profile: FirebasePublicProfile | null
  spotifyActivity: ExternalProfileConnection['activity']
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
  hasOtherCall: boolean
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
  onAddGroupMembers: () => void
}) {
  const messageListRef = useRef<HTMLDivElement>(null)
  const cooldownTimer = useRef<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const gifInputRef = useRef<HTMLInputElement>(null)
  const messageInputRef = useRef<HTMLTextAreaElement>(null)
  const [isSending, setIsSending] = useState(false)
  const [isCoolingDown, setIsCoolingDown] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [composerError, setComposerError] = useState('')
  const [editingMessageId, setEditingMessageId] = useState('')
  const [editingMessageText, setEditingMessageText] = useState('')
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
    if (nextDraft.length > 10000) {
      setComposerError('Un message ne peut pas dépasser 10 000 caractères.')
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
    <div className="dm-page" data-update-busy={Boolean(isSending || selectedFile || editingMessageId || showReportForm || profileActionPending || showEmojiPicker || showGifPicker)}>
      <header className="topbar">
        {friendAppearance?.banner || friendAppearance?.bannerColor ? (
          <DirectMessageBanner
            image={friendAppearance?.banner ?? ''}
            color={friendAppearance?.bannerColor ?? '#34314e'}
            scale={friendAppearance?.bannerScale ?? 1}
            positionX={friendAppearance?.bannerPositionX ?? 50}
            positionY={friendAppearance?.bannerPositionY ?? 50}
          />
        ) : null}
        <div className="channel-heading">
          <MessageCircle size={18} />
          {isGroup
            ? <strong className="dm-group-title">{friendName}</strong>
            : <button type="button" className="dm-profile-name-trigger" onClick={onOpenProfile}>{friendName}</button>}
          {friend.id === NOVACORD_SYSTEM_UID && <img className="dm-system-bot-badge" src="/novacord-bot.png?v=20261204" alt="Bot officiel" />}
          <span className="heading-divider" />
          <small>{isGroup ? `${groupMemberCount} membres` : `@${friendHandle}`}</small>
        </div>
        <div className="top-actions">
          {isGroup && <button type="button" className="dm-call-button" aria-label="Ajouter des membres au groupe" title="Ajouter des membres" onClick={onAddGroupMembers}><UserPlus size={17} /></button>}
          {!isGroup && friend.id !== NOVACORD_SYSTEM_UID && <button
            type="button"
            className="dm-call-button"
            title={activeCall ? 'Un appel est déjà en cours' : `Appeler ${friendName}`}
            aria-label={`Appeler ${friendName}`}
            disabled={isBlocked || Boolean(activeCall) || hasOtherCall || isStartingDirectCall}
            onClick={onStartCall}
          ><PhoneCall size={17} /></button>}
        </div>
      </header>
      <div className="dm-conversation">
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
            {friendAppearance?.banner || friendAppearance?.bannerColor ? (
              <div
                className="dm-welcome-banner"
                style={profileBannerStyle(
                  friendAppearance?.banner ?? '',
                  friendAppearance?.bannerColor ?? '#34314e',
                  friendAppearance?.bannerScale ?? 1,
                  friendAppearance?.bannerPositionX ?? 50,
                  friendAppearance?.bannerPositionY ?? 50,
                )}
              />
            ) : null}
            {isGroup ? <div className="dm-welcome-avatar">
              <ProfileAvatar
                image=""
                overlay=""
                frame="none"
                effect="none"
                effectColor="#8e7bff"
                fallback="NC"
                className="dm-avatar-content"
                backgroundColor={friend.color}
              />
            </div> : <button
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
            </button>}
            <h1 style={nicknameTextStyle(friendAppearance?.nameStyle ?? 'normal', friendAppearance?.nameColor, 16, 700, friendAppearance?.nameEffect, friendAppearance?.nameGradientEnd)}>{decorateNickname(friendName, friendAppearance?.nameDecoration)}</h1>
            <small>{isGroup ? `${groupMemberCount} membres` : `@${friendHandle}`}</small>
            <p>{isGroup ? 'C’est le début de votre conversation de groupe.' : friend.id === NOVACORD_SYSTEM_UID ? 'Les alertes de modération et informations officielles seront affichées ici.' : 'C’est le début de votre conversation privée.'}</p>
          </div>
          {messages.map((message, messageIndex) => {
            const isFriendMessage = message.senderUid === friend.id
              || (message.senderUid !== currentUserId && message.author === friendName)
            const isSystemMessage = message.senderUid === 'novacord-system'
            const isOwnMessage = message.senderUid === currentUserId
            const previousMessage = messageIndex > 0 ? messages[messageIndex - 1] : null
            const hasMessageSeparator = !previousMessage
              || previousMessage.senderUid !== message.senderUid
              || (isSystemMessage !== (previousMessage.senderUid === 'novacord-system'))
            const inviteLink = getCommunityInviteLink(message.text)
            const officialMessage = isSystemMessage ? formatOfficialDmMessage(message.text) : null
            return (
            <article className={`message${isSystemMessage ? ' message-system' : ''}${isOwnMessage && !isSystemMessage ? ' message-sent' : ''}${hasMessageSeparator ? ' message-separated' : ''}`} key={message.id}>
              {isSystemMessage ? (
                <img className="avatar message-avatar novacord-system-avatar" src="/novacord-bot.png?v=20261204" alt="NovaCord" />
              ) : isFriendMessage && !isGroup ? (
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
                  image={isGroup ? '' : currentAppearance.avatar}
                  overlay={isGroup ? '' : currentAppearance.avatarOverlay}
                  frame={isGroup ? 'none' : currentAppearance.avatarFrame}
                  effect={isGroup ? 'none' : currentAppearance.avatarEffect}
                  effectColor={isGroup ? friend.color : currentAppearance.effectColor}
                  avatarScale={isGroup ? 1 : currentAppearance.avatarScale}
                  avatarPositionX={isGroup ? 50 : currentAppearance.avatarPositionX}
                  avatarPositionY={isGroup ? 50 : currentAppearance.avatarPositionY}
                  fallback={message.author.slice(0, 2).toUpperCase()}
                  className="avatar message-avatar"
                  backgroundColor={isGroup ? friend.color : '#7967c8'}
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
                    {isSystemMessage && <img className="dm-system-bot-badge" src="/badges/bot.png" alt="Bot officiel" />}
                  </strong>
                  <time>{message.time}</time>
                </div>
                {message.text && (
                  officialMessage ? (
                    <article className="dm-official-message-card">
                      <header>
                        <span>ANNONCE OFFICIELLE</span>
                        {officialMessage.reason && <b>{officialMessage.reason}</b>}
                      </header>
                      <h3>{officialMessage.title}</h3>
                      <div>
                        {officialMessage.sections.map((section, index) => (
                          <p key={`${message.id}-section-${index}`}>
                            {parseDirectMessageContent(section).map((part, partIndex) => part.type === 'gif'
                              ? <img key={`gif-${partIndex}`} className="dm-server-gif" src={part.url} alt="GIF de serveur" loading="lazy" referrerPolicy="no-referrer" />
                              : <span key={`text-${partIndex}`}>{renderCommunityInviteText(part.value)}</span>)}
                          </p>
                        ))}
                      </div>
                      <footer><span>NOVA</span><b>NovaCord Service Support</b></footer>
                    </article>
                  ) : editingMessageId === message.id ? (
                    <form className="dm-message-edit" onSubmit={async (event) => {
                      event.preventDefault()
                      if (!editingMessageText.trim()) return
                      try {
                        await editFirebaseDirectMessage(currentUserId, friend.id, message.id, editingMessageText)
                        setEditingMessageId('')
                        setEditingMessageText('')
                      } catch (editError) {
                        setComposerError(editError instanceof Error ? editError.message : 'Impossible de modifier ce message.')
                      }
                    }}>
                      <textarea value={editingMessageText} maxLength={10000} rows={2} onChange={(event) => setEditingMessageText(event.target.value)} autoFocus />
                      <div>
                        <button type="button" onClick={() => { setEditingMessageId(''); setEditingMessageText('') }}>Annuler</button>
                        <button type="submit">Enregistrer</button>
                      </div>
                    </form>
                  ) : (
                    <div className="dm-message-text-wrap">
                      <p className="dm-message-content">
                        {parseDirectMessageContent(message.text).map((part, index) => part.type === 'gif'
                          ? <img key={`gif-${index}`} className="dm-server-gif" src={part.url} alt="GIF de serveur" loading="lazy" referrerPolicy="no-referrer" />
                          : <span key={`text-${index}`}>{renderCommunityInviteText(part.value)}</span>)}
                      </p>
                      {isOwnMessage && !isSystemMessage && (
                        <div className="dm-message-actions">
                          <button type="button" onClick={() => { setEditingMessageId(message.id); setEditingMessageText(message.text) }}>Modifier</button>
                          <button type="button" onClick={async () => {
                            if (!window.confirm('Supprimer définitivement ce message ?')) return
                            try {
                              await deleteFirebaseDirectMessage(currentUserId, friend.id, message.id)
                            } catch (deleteError) {
                              setComposerError(deleteError instanceof Error ? deleteError.message : 'Impossible de supprimer ce message.')
                            }
                          }}>Supprimer</button>
                        </div>
                      )}
                    </div>
                  )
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
        {friend.id === NOVACORD_SYSTEM_UID ? (
          <div className="dm-official-notice" role="note">Cette conversation est réservée aux messages officiels de NovaCord et ne peut pas recevoir de réponse.</div>
        ) : <div className="dm-compose-wrap">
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
            <textarea
              ref={messageInputRef}
              value={draft}
              maxLength={10000}
              rows={1}
              onChange={(event) => {
                onDraftChange(event.target.value)
                setComposerError('')
              }}
              onInput={(event) => {
                const textarea = event.currentTarget
                textarea.style.height = '30px'
                textarea.style.height = `${Math.min(96, Math.max(30, textarea.scrollHeight))}px`
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  void sendMessage()
                }
              }}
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
          {!isBlocked && !hasFriendship && <p className="dm-error" role="status">Ajoute cette personne à tes amis pour échanger des messages. Les appels restent disponibles.</p>}
          {error && <p className="dm-error" role="alert">{error}</p>}
        </div>}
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
              profile?.banner || friendAppearance?.banner || '',
              profile?.bannerColor || friendAppearance?.bannerColor || '#34314e',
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
              <GameActivityBadge
                name={profile?.gameName ?? ''}
                desktopName={profile?.desktopActivityName}
                desktopKind={profile?.desktopActivityKind}
              />
              {spotifyActivity && (
                <a className="dm-profile-listening" href={spotifyActivity.url ?? undefined} target={spotifyActivity.url ? '_blank' : undefined} rel="noopener noreferrer">
                  {spotifyActivity.coverUrl
                    ? <img src={spotifyActivity.coverUrl} alt="" />
                    : <span><Music size={17} /></span>}
                  <div><small>Écoute sur Spotify</small><strong>{spotifyActivity.title}</strong><b>{spotifyActivity.artist}</b></div>
                </a>
              )}
              <p style={{ color: friendAppearance?.textColor }}>{profile?.about || 'Cet utilisateur n’a pas encore ajouté de bio.'}</p>
              <div><small>Identifiant public</small><code>{profile?.publicId || 'Indisponible'}</code></div>
              <section className="dm-profile-badges" aria-label="Badges du profil">
                <small>Badges</small>
                <div className={`profile-badge-row profile-badge-style-${friendAppearance?.badgeStyle ?? 'subtle'}`}>
                  {badges.length
                    ? badges.filter((badgeId) => badgeId !== 'nitro').map((badgeId) => {
                      const badge = badgeCatalog.find((item) => item.id === badgeId)
                      return badge ? <ProfileBadgeIcon key={badgeId} badge={badge} /> : null
                    })
                    : <span>Aucun badge pour le moment.</span>}
                </div>
              </section>
              {friend.id === NOVACORD_SYSTEM_UID ? (
                <p className="dm-official-notice">Compte officiel NovaCord · les messages de cette conversation sont envoyés automatiquement.</p>
              ) : <div className="dm-profile-actions">
                <button type="button" className="remove-friend-action" disabled={profileActionPending || !hasFriendship} onClick={() => void onRemoveFriend()}>
                  <Trash2 size={14} /> Supprimer de mes amis
                </button>
                <button type="button" disabled={profileActionPending} onClick={() => void toggleBlock()}>
                  <Ban size={14} /> {isBlocked ? 'Débloquer' : 'Bloquer'}
                </button>
                <button type="button" disabled={profileActionPending} onClick={() => { setShowReportForm((show) => !show); setProfileActionError('') }}>
                  <Flag size={14} /> Signaler
                </button>
              </div>}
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
  currentUserId,
  currentUserName,
  currentUserHandle,
  isOwner,
  onJoinedCommunity,
  onClose,
}: {
  currentUserId: string
  currentUserName: string
  currentUserHandle: string
  isOwner: boolean
  onJoinedCommunity: (community: Community) => void
  onClose: () => void
}) {
  const [members, setMembers] = useState<Friend[]>([])
  const [directorySearch, setDirectorySearch] = useState('')
  const [directoryLoading, setDirectoryLoading] = useState(true)
  const [directoryError, setDirectoryError] = useState('')
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [firebaseReason, setFirebaseReason] = useState('')
  const [firebaseNotice, setFirebaseNotice] = useState('')
  const [staffCopiedId, setStaffCopiedId] = useState('')
  const [accountResult, setAccountResult] = useState<{
    uid: string
    status: FirebaseAccountStatus
    details: Awaited<ReturnType<typeof fetchFirebaseStaffAccountDetails>>
  } | null>(null)
  const [accountError, setAccountError] = useState<{ uid: string; message: string } | null>(null)
  const [isApplyingFirebaseAction, setIsApplyingFirebaseAction] = useState(false)
  const [staffTab, setStaffTab] = useState<'members' | 'reports' | 'servers' | 'announcements'>('members')
  const [reportTickets, setReportTickets] = useState<Awaited<ReturnType<typeof listFirebaseSupportTickets>>['tickets']>([])
  const [reportsLoading, setReportsLoading] = useState(false)
  const [reportsError, setReportsError] = useState('')
  const [selectedReportTicket, setSelectedReportTicket] = useState<Awaited<ReturnType<typeof getFirebaseSupportTicket>>['ticket'] | null>(null)
  const [selectedReportMessages, setSelectedReportMessages] = useState<Awaited<ReturnType<typeof listFirebaseSupportTicketMessages>>>([])
  const [reportResolution, setReportResolution] = useState('')
  const [reportActionNotice, setReportActionNotice] = useState('')
  const [serverSearch, setServerSearch] = useState('')
  const [serverResults, setServerResults] = useState<Community[]>([])
  const [serverActionNotice, setServerActionNotice] = useState('')
  const [serverActionReason, setServerActionReason] = useState('')
  const [serverSearchLoading, setServerSearchLoading] = useState(false)
  const [joiningServerId, setJoiningServerId] = useState('')
  const [serverMembers, setServerMembers] = useState<Record<string, Awaited<ReturnType<typeof fetchFirebaseStaffCommunityMembers>>>>({})
  const [serverMembersLoadingId, setServerMembersLoadingId] = useState('')
  const [selectedStaffMemberProfile, setSelectedStaffMemberProfile] = useState<FirebasePublicProfile | null>(null)
  const [staffProfileUid, setStaffProfileUid] = useState('')
  const [staffProfileBadges, setStaffProfileBadges] = useState<BadgeId[]>([])
  const [customInviteStatuses, setCustomInviteStatuses] = useState<Record<string, boolean>>({})
  const [announcementKind, setAnnouncementKind] = useState<'announcement' | 'update'>('announcement')
  const [announcementTitle, setAnnouncementTitle] = useState('')
  const [announcementMessage, setAnnouncementMessage] = useState('')
  const [announcementNotice, setAnnouncementNotice] = useState('')
  const visibleMembers = useMemo(() => {
    const search = directorySearch.trim().toLowerCase()
    return search
      ? members.filter((member) => `${member.name} ${member.handle} ${member.id}`.toLowerCase().includes(search))
      : members
  }, [directorySearch, members])
  const selectedMember = members.find((member) => member.id === selectedMemberId)
    ?? null
  const selectedMemberUid = selectedMember?.id ?? ''
  const currentAccount = accountResult?.uid === selectedMemberUid ? accountResult : null
  const currentAccountError = accountError?.uid === selectedMemberUid ? accountError.message : ''
  const firebaseLoading = Boolean(selectedMemberUid && !currentAccount && !currentAccountError)
    || isApplyingFirebaseAction
  const firebaseStatus = currentAccount?.status ?? null
  const accountDetails = currentAccount?.details ?? null

  useEffect(() => {
    let active = true
    const unsubscribe = subscribeFirebaseRecentUsers((users) => {
      if (!active) return
      setDirectoryError('')
      const recentMembers = users.filter((user) => user.id !== currentUserId)
      setMembers(recentMembers)
      setSelectedMemberId((current) => current && recentMembers.some((member) => member.id === current)
        ? current
        : recentMembers[0]?.id ?? '')
      setDirectoryLoading(false)
    }, (error) => {
      if (!active) return
      console.error('Impossible de synchroniser les comptes récents du panel Staff.', error)
      setDirectoryError(error.message)
      setDirectoryLoading(false)
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [currentUserId])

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

  useEffect(() => {
    if (!staffProfileUid) return
    let active = true
    const unsubscribe = subscribeFirebasePublicProfile(staffProfileUid, (profile) => {
      if (active) setSelectedStaffMemberProfile(profile)
    }, (error) => {
      if (active) setServerActionNotice(error.message)
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [staffProfileUid])

  useEffect(() => subscribeFirebaseBadgeAssignments((assignments) => {
    setStaffProfileBadges(staffProfileUid ? (assignments[staffProfileUid] ?? []) : [])
  }, (error) => setServerActionNotice(error.message)), [staffProfileUid])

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
      const actionNotice = action === 'warning'
        ? result.notificationSent
          ? 'Avertissement enregistré et message officiel envoyé en MP.'
          : 'Avertissement enregistré, mais le MP officiel n’a pas pu être envoyé. Informe la personne par un autre moyen.'
        : action === 'expire-warning'
          ? result.notificationSent
            ? 'Avertissement retiré et message officiel envoyé en MP.'
            : 'Avertissement retiré, mais le MP officiel n’a pas pu être envoyé. Informe la personne par un autre moyen.'
          : 'Sanction enregistrée côté serveur.'
      setFirebaseNotice(result.permanentlySuspended
        ? `Compte suspendu définitivement et désactivé dans Firebase Auth. ${actionNotice}`
        : actionNotice)
      if (action !== 'expire-warning') setFirebaseReason('')
    } catch (error) {
      console.error('La sanction Firebase a échoué.', error)
      setFirebaseNotice(error instanceof Error ? error.message : 'La fonction de modération Firebase a échoué.')
    } finally {
      setIsApplyingFirebaseAction(false)
    }
  }

  useEffect(() => {
    if (staffTab !== 'reports') return
    let active = true
    setReportsLoading(true)
    void listFirebaseSupportTickets('novacord-support', { category: 'Signalement' })
      .then((result) => {
        if (active) {
          setReportTickets(result.tickets)
          setReportsError('')
        }
      })
      .catch((error) => {
        if (active) setReportsError(error instanceof Error ? error.message : 'Impossible de charger les signalements.')
      })
      .finally(() => {
        if (active) setReportsLoading(false)
      })
    return () => { active = false }
  }, [staffTab])

  const openReportTicket = async (ticketId: string) => {
    setReportActionNotice('')
    setReportResolution('')
    try {
      const [ticketResult, messages] = await Promise.all([
        getFirebaseSupportTicket('novacord-support', ticketId),
        listFirebaseSupportTicketMessages('novacord-support', ticketId),
      ])
      setSelectedReportTicket(ticketResult.ticket)
      setSelectedReportMessages(messages)
    } catch (error) {
      setSelectedReportTicket(null)
      setReportActionNotice(error instanceof Error ? error.message : 'Impossible d’ouvrir ce signalement.')
    }
  }

  useEffect(() => {
    if (staffTab !== 'servers' || !isOwner) return
    let active = true
    void fetchFirebaseOwnerCustomInviteServers()
      .then((servers) => {
        if (active) setCustomInviteStatuses(Object.fromEntries(servers.map((server) => [server.id, server.allowed])))
      })
      .catch((error) => {
        if (active) setServerActionNotice(error instanceof Error ? error.message : 'Impossible de charger les autorisations.')
      })
    return () => { active = false }
  }, [staffTab, isOwner])

  useEffect(() => {
    if (staffTab !== 'servers') return
    const query = serverSearch.trim()
    if (query.length < 2) {
      setServerResults([])
      setServerSearchLoading(false)
      return
    }
    let active = true
    setServerSearchLoading(true)
    const timer = window.setTimeout(() => {
      void searchFirebaseCommunities(query)
        .then((results) => {
          if (active) {
            setServerResults(results)
            setServerSearchLoading(false)
          }
        })
        .catch((error) => {
          if (active) {
            setServerSearchLoading(false)
            setServerActionNotice(error instanceof Error ? error.message : 'Impossible de rechercher les serveurs.')
          }
        })
    }, 250)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [serverSearch, staffTab])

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
          <nav className="staff-panel-tabs" aria-label="Sections du panel Staff">
            <button className={staffTab === 'members' ? 'active' : ''} onClick={() => setStaffTab('members')}><Users size={14} /> Membres</button>
            <button className={staffTab === 'reports' ? 'active' : ''} onClick={() => setStaffTab('reports')}><Flag size={14} /> Signalements</button>
            <button className={staffTab === 'servers' ? 'active' : ''} onClick={() => setStaffTab('servers')}><Shield size={14} /> Serveurs</button>
            {isOwner && <button className={staffTab === 'announcements' ? 'active' : ''} onClick={() => setStaffTab('announcements')}><Bell size={14} /> Annonces</button>}
          </nav>
          {staffTab === 'reports' && (
            <section className="staff-history-section">
              <h3>Signalements <span>{reportTickets.length}</span></h3>
              {reportsLoading && <p className="staff-section-note">Chargement des signalements…</p>}
              {reportsError && <p className="staff-notice" role="alert">{reportsError}</p>}
              <div className="staff-report-list">
                {reportTickets.map((ticket) => (
                  <article key={ticket.id} className="staff-report-card">
                    <div><strong>{ticket.humanId}</strong><b>{ticket.status}</b></div>
                    <h4>{ticket.title}</h4>
                    <p>{ticket.description}</p>
                    <small>Signalé par {ticket.reporterUid} · membre visé {ticket.targetUid}</small>
                    <button
                      type="button"
                      className="staff-report-open"
                      onClick={() => void openReportTicket(ticket.id)}
                    >
                      {ticket.status === 'closed' ? 'Voir' : 'Open'}
                    </button>
                  </article>
                ))}
                {!reportsLoading && reportTickets.length === 0 && <p className="staff-empty-state">Aucun signalement enregistré.</p>}
              </div>
              {selectedReportTicket && (
                <section className="staff-report-detail">
                  <header>
                    <div>
                      <strong>{selectedReportTicket.humanId}</strong>
                      <small>{selectedReportTicket.status}</small>
                    </div>
                    <button type="button" aria-label="Fermer le détail" onClick={() => {
                      setSelectedReportTicket(null)
                      setSelectedReportMessages([])
                      setReportResolution('')
                    }}><X size={14} /></button>
                  </header>
                  <h4>{selectedReportTicket.title}</h4>
                  <p>{selectedReportTicket.description}</p>
                  {selectedReportTicket.targetUid && (
                    <div className="staff-report-target">
                      <span>Membre signalé : <code>{selectedReportTicket.targetUid}</code></span>
                      {selectedReportTicket.reportReason && <span>Motif : {selectedReportTicket.reportReason}</span>}
                    </div>
                  )}
                  <div className="staff-report-messages">
                    {selectedReportMessages.map((message) => (
                      <article key={message.id}>
                        <small>{message.senderUid.slice(0, 12)}</small>
                        <p>{message.body}</p>
                      </article>
                    ))}
                    {selectedReportMessages.length === 0 && <p className="staff-empty-state">Aucun message dans ce signalement.</p>}
                  </div>
                  {selectedReportTicket.targetUid && selectedReportTicket.status !== 'closed' && (
                    <div className="staff-action-buttons">
                      <button onClick={async () => {
                        try {
                          await ticketFirebaseSupportAction('novacord-support', selectedReportTicket.id, 'remove-reported-profile-assets', { removeAvatar: true, removeBanner: false })
                          setReportActionNotice('Photo de profil retirée.')
                        } catch (error) {
                          setReportActionNotice(error instanceof Error ? error.message : 'Impossible de retirer la PDP.')
                        }
                      }}>Retirer la PDP</button>
                      <button onClick={async () => {
                        try {
                          await ticketFirebaseSupportAction('novacord-support', selectedReportTicket.id, 'remove-reported-profile-assets', { removeAvatar: false, removeBanner: true })
                          setReportActionNotice('Bannière retirée.')
                        } catch (error) {
                          setReportActionNotice(error instanceof Error ? error.message : 'Impossible de retirer la bannière.')
                        }
                      }}>Retirer la bannière</button>
                    </div>
                  )}
                  <div className="staff-action-buttons">
                    <button
                      type="button"
                      className="staff-ban-button"
                      onClick={async () => {
                        if (!window.confirm(`Supprimer définitivement le ticket ${selectedReportTicket.humanId} ?`)) return
                        try {
                          await ticketFirebaseSupportAction('novacord-support', selectedReportTicket.id, 'delete-ticket')
                          setReportTickets((current) => current.filter((ticket) => ticket.id !== selectedReportTicket.id))
                          setSelectedReportTicket(null)
                          setSelectedReportMessages([])
                          setReportActionNotice('Ticket supprimé et salon associé supprimé.')
                        } catch (error) {
                          setReportActionNotice(error instanceof Error ? error.message : 'Impossible de supprimer le ticket.')
                        }
                      }}
                    >Supprimer le ticket</button>
                  </div>
                  {selectedReportTicket.status !== 'closed' && (
                    <label className="staff-report-resolution">
                      Décision de clôture
                      <textarea value={reportResolution} maxLength={2000} onChange={(event) => setReportResolution(event.target.value)} placeholder="Explique la décision prise…" />
                      <button
                        type="button"
                        className="staff-ban-button"
                        disabled={!reportResolution.trim()}
                        onClick={async () => {
                          try {
                            await ticketFirebaseSupportAction('novacord-support', selectedReportTicket.id, 'close-ticket', { resolutionDetails: reportResolution.trim() })
                            setSelectedReportTicket((current) => current ? { ...current, status: 'closed' } : null)
                            setReportTickets((current) => current.map((ticket) => ticket.id === selectedReportTicket.id ? { ...ticket, status: 'closed' } : ticket))
                            setReportActionNotice('Signalement fermé et notifications envoyées.')
                            setReportResolution('')
                          } catch (error) {
                            setReportActionNotice(error instanceof Error ? error.message : 'Impossible de fermer le signalement.')
                          }
                        }}
                      >Fermer le signalement</button>
                    </label>
                  )}
                  {reportActionNotice && <p className="staff-notice" role="alert">{reportActionNotice}</p>}
                </section>
              )}
            </section>
          )}
          {staffTab === 'servers' && (
            <section className="staff-history-section staff-server-management">
              <div className="staff-server-management-header">
                <h3>Serveurs NovaCord</h3>
                <div className="staff-server-search-row">
                  <label className="staff-directory-search staff-server-directory-search">
                    <Search size={16} />
                    <input
                      value={serverSearch}
                      onChange={(event) => setServerSearch(event.target.value)}
                      placeholder="Rechercher un serveur par nom ou identifiant"
                      aria-label="Rechercher un serveur"
                    />
                    {serverSearch && <button type="button" aria-label="Effacer la recherche" onClick={() => setServerSearch('')}><X size={14} /></button>}
                  </label>
                </div>
                <div className="staff-server-warning-form">
                  <label>Motif d’avertissement
                    <textarea value={serverActionReason} onChange={(event) => setServerActionReason(event.target.value)} maxLength={500} placeholder="Règle enfreinte ou décision de modération…" />
                  </label>
                </div>
              </div>
              {serverActionNotice && <p className="staff-notice" role="alert">{serverActionNotice}</p>}
              {serverSearch.trim().length >= 2 && serverSearchLoading && <p className="staff-empty-state">Recherche des serveurs…</p>}
              <div className="staff-server-results">
                {serverResults.map((community) => (
                  <article key={community.id} className="staff-server-card">
                    <div>
                      {community.icon
                        ? <img src={community.icon} alt="" />
                        : <span style={{ backgroundColor: community.color }}>{community.name.slice(0, 2).toUpperCase()}</span>}
                      <b>{community.name}</b>
                    </div>
                    <small>{community.id}</small>
                    {isOwner && (
                      <div className="staff-custom-invite-access">
                        <span>Invitation personnalisée</span>
                        <strong>{customInviteStatuses[community.id] ? 'Autorisée' : 'Désactivée'}</strong>
                        <button disabled={!isOwner} onClick={async () => {
                          const allowed = !customInviteStatuses[community.id]
                          try {
                            await setFirebaseOwnerCustomInviteAccess(community.id, allowed)
                            setCustomInviteStatuses((current) => ({ ...current, [community.id]: allowed }))
                            setServerActionNotice(`Invitation personnalisée ${allowed ? 'autorisée' : 'désactivée'} pour « ${community.name} ».`)
                          } catch (error) {
                            setServerActionNotice(error instanceof Error ? error.message : 'Impossible de modifier l’autorisation.')
                          }
                        }}>{customInviteStatuses[community.id] ? 'Désactiver' : 'Activer'}</button>
                      </div>
                    )}
                    {serverMembers[community.id] && (
                      <div className="staff-server-member-list">
                        {serverMembers[community.id].map((member) => (
                          <button
                            type="button"
                            key={member.uid}
                            onClick={() => {
                              setSelectedMemberId(member.uid)
                              setSelectedStaffMemberProfile(null)
                              setStaffProfileUid(member.uid)
                            }}
                          >
                            <span>{member.displayName.slice(0, 2).toUpperCase()}</span>
                            <b>{member.displayName}</b>
                            <small>@{member.username}</small>
                            <strong>Voir le profil</strong>
                          </button>
                        ))}
                        {serverMembers[community.id].length === 0 && <p>Aucun membre trouvé.</p>}
                      </div>
                    )}
                    <div className="staff-action-buttons">
                      <button
                        disabled={serverMembersLoadingId === community.id}
                        onClick={async () => {
                          if (serverMembers[community.id]) {
                            setServerMembers((current) => {
                              const next = { ...current }
                              delete next[community.id]
                              return next
                            })
                            return
                          }
                          setServerMembersLoadingId(community.id)
                          try {
                            const members = await fetchFirebaseStaffCommunityMembers(community.id)
                            setServerMembers((current) => ({
                              ...current,
                              [community.id]: members,
                            }))
                          } catch (error) {
                            setServerActionNotice(error instanceof Error ? error.message : 'Impossible de charger les membres.')
                          } finally {
                            setServerMembersLoadingId('')
                          }
                        }}
                      >
                        {serverMembersLoadingId === community.id ? 'Chargement…' : serverMembers[community.id] ? 'Masquer les membres' : 'Voir les membres'}
                      </button>
                      <button
                        disabled={joiningServerId === community.id}
                        onClick={async () => {
                          setJoiningServerId(community.id)
                          setServerActionNotice('')
                          try {
                            const joinedCommunity = await forceJoinFirebaseCommunity(community.id, {
                              displayName: currentUserName,
                              username: currentUserHandle,
                            })
                            setServerActionNotice(`Tu as rejoint « ${joinedCommunity.name} ».`)
                            onJoinedCommunity(joinedCommunity)
                          } catch (error) {
                            setServerActionNotice(error instanceof Error ? error.message : 'Impossible de rejoindre ce serveur.')
                          } finally {
                            setJoiningServerId('')
                          }
                        }}
                      >
                        {joiningServerId === community.id ? 'Connexion…' : 'Rejoindre'}
                      </button>
                      <button disabled={!serverActionReason.trim()} onClick={async () => {
                        try {
                          await warnFirebaseCommunity(community.id, serverActionReason.trim())
                          setServerActionNotice(`« ${community.name} » a reçu un avertissement officiel par MP.`)
                          setServerActionReason('')
                        } catch (error) {
                          setServerActionNotice(error instanceof Error ? error.message : 'Impossible d’avertir ce serveur.')
                        }
                      }}>Avertir</button>
                      <button className="staff-ban-button" onClick={async () => {
                        if (!window.confirm(`Supprimer définitivement « ${community.name} » ?`)) return
                        try {
                          await deleteFirebaseCommunity(community.id)
                          setServerResults((current) => current.filter((server) => server.id !== community.id))
                          setServerActionNotice(`« ${community.name} » a été supprimé.`)
                        } catch (error) {
                          setServerActionNotice(error instanceof Error ? error.message : 'Impossible de supprimer ce serveur.')
                        }
                      }}>Supprimer</button>
                    </div>
                  </article>
                ))}
                {serverSearch.trim().length >= 2 && serverResults.length === 0 && <p className="staff-empty-state">Aucun serveur correspondant.</p>}
              </div>
            </section>
          )}
          {staffTab === 'announcements' && isOwner && (
            <section className="staff-history-section staff-announcement-section">
              <header className="staff-announcement-heading">
                <div>
                  <small>COMMUNICATION OFFICIELLE</small>
                  <h3>Annonces NovaCord</h3>
                </div>
                <span>Via le bot NovaCord</span>
              </header>
              <div className="staff-announcement-layout">
                <div className="staff-announcement-form">
                  <div className="staff-announcement-type">
                    <button type="button" className={announcementKind === 'announcement' ? 'active' : ''} onClick={() => setAnnouncementKind('announcement')}>
                      <Bell size={14} /> Annonce globale
                    </button>
                    <button type="button" className={announcementKind === 'update' ? 'active' : ''} onClick={() => setAnnouncementKind('update')}>
                      <Zap size={14} /> Mise à jour
                    </button>
                  </div>
                  <label>Titre
                    <input value={announcementTitle} maxLength={120} onChange={(event) => setAnnouncementTitle(event.target.value)} placeholder="Ex. Nouvelle fonctionnalité disponible" />
                  </label>
                  <label>Message
                    <textarea value={announcementMessage} maxLength={2000} onChange={(event) => setAnnouncementMessage(event.target.value)} placeholder="Rédigez le message officiel envoyé à tous les membres…" />
                  </label>
                  <footer>
                    <span>{announcementMessage.length}/2000</span>
                    <button
                      type="button"
                      className="staff-announcement-send"
                      disabled={!announcementTitle.trim() || !announcementMessage.trim()}
                      onClick={async () => {
                        try {
                          setAnnouncementNotice('Envoi en cours…')
                          const recipients = await sendOwnerAnnouncement(announcementKind, announcementTitle.trim(), announcementMessage.trim())
                          setAnnouncementNotice(`Envoyé à ${recipients} compte(s).`)
                          setAnnouncementTitle('')
                          setAnnouncementMessage('')
                        } catch (error) {
                          setAnnouncementNotice(error instanceof Error ? error.message : 'Impossible d’envoyer l’annonce.')
                        }
                      }}
                    >
                      <Send size={13} /> Envoyer à tous
                    </button>
                  </footer>
                  {announcementNotice && <p className="staff-notice" role="status">{announcementNotice}</p>}
                </div>
                <aside className="staff-announcement-preview">
                  <div className="staff-announcement-preview-head">
                    <img src="/novacord-bot.png?v=20261204" alt="" />
                    <div><strong>NovaCord</strong><small>Message officiel</small></div>
                  </div>
                  <div className="staff-announcement-preview-body">
                    <span>{announcementKind === 'update' ? 'MISE À JOUR' : 'ANNONCE OFFICIELLE'}</span>
                    <h4>{announcementTitle.trim() || 'Titre de votre message'}</h4>
                    <p>{announcementMessage.trim() || 'Votre texte apparaîtra ici dans l’aperçu.'}</p>
                  </div>
                </aside>
              </div>
            </section>
          )}
          {staffTab === 'members' && (
          <div className="staff-panel-grid">
            <section className="staff-moderation-section">
              <h3>Membres <span>{members.length}</span></h3>
              <p className="staff-section-note">Comptes récents en temps réel · jusqu’à 100 utilisateurs, sans avoir besoin de les ajouter en ami.</p>
              <label className="staff-directory-search">
                <Search size={13} />
                <input value={directorySearch} onChange={(event) => setDirectorySearch(event.target.value)} placeholder="Rechercher un compte" aria-label="Rechercher un compte utilisateur" />
              </label>
              {directoryLoading && <p className="staff-section-note">Chargement des comptes récents…</p>}
              {directoryError && <p className="staff-notice" role="alert">{directoryError}</p>}
              {visibleMembers.length ? (
                <div className="staff-member-list">
                  {visibleMembers.map((member) => (
                    <button key={member.id} className={selectedMemberUid === member.id ? 'selected' : ''} aria-pressed={selectedMemberUid === member.id} onClick={() => {
                      setSelectedMemberId(member.id)
                      setFirebaseReason('')
                      setFirebaseNotice('')
                      setStaffCopiedId('')
                      setStaffProfileUid(member.id)
                    }}>
                      <span className="staff-member-avatar" style={{ backgroundColor: member.color }}>{member.name.slice(0, 2).toUpperCase()}</span>
                      <span><strong>{member.name}</strong><small>@{member.handle}</small></span>
                    </button>
                  ))}
                </div>
              ) : !directoryLoading && !directoryError ? <p className="staff-empty-state">{directorySearch ? 'Aucun compte ne correspond à cette recherche.' : 'Aucun autre compte utilisateur trouvé.'}</p> : null}
              {selectedMember && (
                <div className="staff-member-details">
                  <div className="staff-copyable-id">
                    <span><small>ID public NovaCord</small><code>{selectedMember.publicId || 'Indisponible'}</code></span>
                    <button
                      type="button"
                      disabled={!selectedMember.publicId}
                      onClick={() => void navigator.clipboard.writeText(selectedMember.publicId ?? '').then(() => setStaffCopiedId('public'))}
                    >
                      <Copy size={13} /> {staffCopiedId === 'public' ? 'Copié' : 'Copier'}
                    </button>
                  </div>
                  <div className="staff-copyable-id">
                    <span><small>UID Firebase</small><code>{selectedMember.id}</code></span>
                    <button type="button" onClick={() => void navigator.clipboard.writeText(selectedMember.id).then(() => setStaffCopiedId('uid'))}>
                      <Copy size={13} /> {staffCopiedId === 'uid' ? 'Copié' : 'Copier'}
                    </button>
                  </div>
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
                      <button disabled={firebaseLoading || !currentAccount || firebaseStatus.permanentlySuspended} onClick={() => void submitFirebaseAction('expire-warning', infraction.id)}>Retirer l’avertissement</button>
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
          )}
          {staffProfileUid && selectedStaffMemberProfile && (
            <div className="staff-profile-modal-backdrop" onMouseDown={(event) => {
              if (event.target === event.currentTarget) setStaffProfileUid('')
            }}>
              <article className="staff-profile-modal" role="dialog" aria-modal="true" aria-label={`Profil complet de ${selectedStaffMemberProfile.name}`}>
                <button type="button" className="staff-profile-modal-close" onClick={() => setStaffProfileUid('')}><X size={16} /></button>
                <div className="staff-profile-modal-banner" style={profileBannerStyle(selectedStaffMemberProfile.banner, selectedStaffMemberProfile.bannerColor, selectedStaffMemberProfile.bannerScale, selectedStaffMemberProfile.bannerPositionX, selectedStaffMemberProfile.bannerPositionY)} />
                <div className="staff-profile-modal-content">
                  <ProfileAvatar
                    image={selectedStaffMemberProfile.avatar}
                    overlay={selectedStaffMemberProfile.avatarOverlay}
                    frame={selectedStaffMemberProfile.avatarFrame}
                    effect={selectedStaffMemberProfile.avatarEffect}
                    effectColor={selectedStaffMemberProfile.effectColor}
                    avatarScale={selectedStaffMemberProfile.avatarScale}
                    avatarPositionX={selectedStaffMemberProfile.avatarPositionX}
                    avatarPositionY={selectedStaffMemberProfile.avatarPositionY}
                    fallback={selectedStaffMemberProfile.name.slice(0, 2).toUpperCase()}
                    className="staff-profile-modal-avatar"
                    backgroundColor="#6259a9"
                  />
                  <h2>{selectedStaffMemberProfile.name}</h2>
                  <span>@{selectedStaffMemberProfile.handle}</span>
                  <p>{selectedStaffMemberProfile.about || 'Cet utilisateur n’a pas encore ajouté de biographie.'}</p>
                  <div className="staff-copyable-id">
                    <span><small>Identifiant public</small><code>{selectedStaffMemberProfile.publicId || 'Indisponible'}</code></span>
                    <button type="button" disabled={!selectedStaffMemberProfile.publicId} onClick={() => void navigator.clipboard.writeText(selectedStaffMemberProfile.publicId || '')}><Copy size={13} /> Copier</button>
                  </div>
                  <div className="staff-profile-modal-badges">
                    {staffProfileBadges.filter((badgeId) => badgeId !== 'nitro').map((badgeId) => {
                      const badge = badgeCatalog.find((item) => item.id === badgeId)
                      return badge ? <ProfileBadgeIcon key={badgeId} badge={badge} /> : null
                    })}
                    {staffProfileBadges.filter((badgeId) => badgeId !== 'nitro').length === 0 && <small>Aucun badge attribué</small>}
                  </div>
                </div>
              </article>
            </div>
          )}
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
  | 'overview' | 'welcome' | 'farewell' | 'profile' | 'boosts' | 'emojis' | 'stickers' | 'soundboard'
  | 'channels' | 'tickets' | 'suggestions' | 'logs' | 'moderation' | 'automation' | 'security'
  | 'roles' | 'members' | 'invites' | 'customInvite' | 'access' | 'audit' | 'bans' | 'nativeBot' | 'hosting'

const serverSettingsGroups: { label: string; sections: { id: ServerSettingsSection; label: string }[] }[] = [
  { label: 'Accueil', sections: [{ id: 'overview', label: 'Vue générale' }, { id: 'profile', label: 'Profil et tag' }, { id: 'boosts', label: 'Boosts' }] },
  { label: 'NovaCord Bot', sections: [{ id: 'nativeBot', label: 'Créer mon bot' }, { id: 'hosting', label: 'Hébergement du bot' }] },
  { label: 'Accueil membre', sections: [{ id: 'welcome', label: 'Bienvenue' }, { id: 'farewell', label: 'Au revoir' }] },
  { label: 'Contenu', sections: [{ id: 'channels', label: 'Salons et catégories' }] },
  { label: 'Support', sections: [{ id: 'tickets', label: 'Tickets Support' }, { id: 'suggestions', label: 'Suggestions' }] },
  { label: 'Expressions', sections: [{ id: 'emojis', label: 'Émojis' }, { id: 'stickers', label: 'Autocollants' }, { id: 'soundboard', label: 'Soundboard' }] },
  { label: 'Membres', sections: [{ id: 'roles', label: 'Rôles' }, { id: 'members', label: 'Membres' }, { id: 'invites', label: 'Invitations' }, { id: 'customInvite', label: 'Invitation personnalisée' }, { id: 'access', label: 'Accès' }] },
  { label: 'Modération', sections: [{ id: 'moderation', label: 'Modération' }, { id: 'logs', label: 'Logs' }, { id: 'audit', label: 'Journal du serveur' }, { id: 'bans', label: 'Bannissements' }] },
  { label: 'Système', sections: [{ id: 'automation', label: 'Automatisation' }, { id: 'security', label: 'Sécurité' }] },
]

const builtInCommunitySounds = COMMUNITY_SOUND_CATALOG

function CommunityDirectorySettings({ communityId }: { communityId: string }) {
  const [published, setPublished] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void updateCommunityDirectorySettings(communityId)
      .then((value) => { if (active) setPublished(value) })
      .catch((caught: unknown) => {
        console.error('Impossible de charger la visibilité du serveur.', caught)
        if (active) setError(caught instanceof Error ? caught.message : 'Impossible de charger la visibilité.')
      })
    return () => { active = false }
  }, [communityId])

  const toggle = async () => {
    if (published === null || busy) return
    setBusy(true)
    setError('')
    try {
      setPublished(await updateCommunityDirectorySettings(communityId, !published))
    } catch (caught) {
      console.error('Impossible de modifier la visibilité du serveur.', caught)
      setError(caught instanceof Error ? caught.message : 'Impossible de modifier la visibilité.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="community-directory-settings">
      <strong>Annuaire des serveurs publics</strong>
      <p>La publication affiche le nom, l’icône, la description et le nombre de membres. Les visiteurs peuvent rejoindre sans invitation.</p>
      <button type="button" disabled={published === null || busy} onClick={() => void toggle()}>
        {published === null ? 'Chargement…' : published ? 'Retirer de l’annuaire' : 'Publier dans l’annuaire'}
      </button>
      {published !== null && <small>{published ? 'Ce serveur est public.' : 'Ce serveur n’est pas publié.'}</small>}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

function ServerSettingsView({
  community,
  currentUid,
  initialSection,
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
  onRemoveCategory,
  onDelete,
  onCreateChannel,
}: {
  community: Community
  currentUid: string
  initialSection?: ServerSettingsSection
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
  onRemoveCategory: (categoryId: string) => void
  onDelete: () => void
  onCreateChannel: (type: 'text' | 'voice') => void
}) {
  const [selectedSection, setSelectedSection] = useState<ServerSettingsSection>(initialSection ?? 'channels')
  const [channelSearch, setChannelSearch] = useState('')
  const [selectedChannelId, setSelectedChannelId] = useState(community.channels[0]?.id ?? '')
  const [channelCategoryDraft, setChannelCategoryDraft] = useState('')
  const [channelNameDraft, setChannelNameDraft] = useState('')
  const [channelTopicDraft, setChannelTopicDraft] = useState('')
  const [categoryNameDraft, setCategoryNameDraft] = useState('')
  const [channelPermissionSearch, setChannelPermissionSearch] = useState('')
  const [channelPermissionFilter, setChannelPermissionFilter] = useState<'all' | 'allow' | 'deny' | 'inherit' | 'modified'>('all')
  const [channelPermissionCategory, setChannelPermissionCategory] = useState<'all' | 'general' | 'channels' | 'messages' | 'members' | 'moderation' | 'voice' | 'advanced'>('all')
  const [channelPermissionDraft, setChannelPermissionDraft] = useState<CommunityChannelOverwrite[] | null>(null)
  const [channelPermissionBaseline, setChannelPermissionBaseline] = useState<CommunityChannelOverwrite[] | null>(null)
  const [channelPermissionTargetKey, setChannelPermissionTargetKey] = useState('')
  const [channelPreviewOpen, setChannelPreviewOpen] = useState(false)
  const [supportTickets, setSupportTickets] = useState<Awaited<ReturnType<typeof listFirebaseSupportTickets>>['tickets']>([])
  const [supportDashboard, setSupportDashboard] = useState<Record<string, unknown>>({})
  const [selectedSupportTicketId, setSelectedSupportTicketId] = useState('')
  const [supportTicketMessages, setSupportTicketMessages] = useState<Awaited<ReturnType<typeof listFirebaseSupportTicketMessages>>>([])
  const [supportTicketReply, setSupportTicketReply] = useState('')
  const [supportTicketResolution, setSupportTicketResolution] = useState('')
  const [suggestionTitle, setSuggestionTitle] = useState('')
  const [suggestionDescription, setSuggestionDescription] = useState('')
  const [serverSettings, setServerSettings] = useState<Record<string, unknown>>({})
  const [nativeBot, setNativeBot] = useState<NativeBot | null>(null)
  const [nativeBotModules, setNativeBotModules] = useState<NativeBotModule[]>([])
  const [nativeBotCommands, setNativeBotCommands] = useState<NativeBotCommand[]>([])
  const [nativeBotAutomations, setNativeBotAutomations] = useState<NativeBotAutomation[]>([])
  const [nativeBotHistory, setNativeBotHistory] = useState<NativeBotHistory[]>([])
  const [nativeBotName, setNativeBotName] = useState('')
  const [nativeBotDescription, setNativeBotDescription] = useState('')
  const [nativeBotAvatar, setNativeBotAvatar] = useState('')
  const [nativeBotAccent, setNativeBotAccent] = useState('#806cff')
  const [nativeBotEnabled, setNativeBotEnabled] = useState(true)
  const [nativeBotCodeLanguage, setNativeBotCodeLanguage] = useState<'javascript' | 'python'>('javascript')
  const [nativeBotCodeSource, setNativeBotCodeSource] = useState('')
  const [nativeBotCodeStatus, setNativeBotCodeStatus] = useState<'draft' | 'ok' | 'error'>('draft')
  const [nativeBotCodeOutput, setNativeBotCodeOutput] = useState('')
  const [nativeBotPackage, setNativeBotPackage] = useState<NativeBotPackage | null>(null)
  const [nativeBotPackageLoading, setNativeBotPackageLoading] = useState(false)
  const [nativeBotPackageError, setNativeBotPackageError] = useState('')
  const [nativeBotHosting, setNativeBotHosting] = useState<NativeBotHosting | null>(null)
  const [nativeBotHostLogs, setNativeBotHostLogs] = useState<NativeBotHostLog[]>([])
  const [nativeBotHostQuota, setNativeBotHostQuota] = useState<NativeBotHostQuota | null>(null)
  const [hostingLogFilter, setHostingLogFilter] = useState('')
  const [hostingTab, setHostingTab] = useState<'console' | 'files' | 'databases' | 'schedules' | 'users' | 'backups' | 'network' | 'startup' | 'settings' | 'activity'>('console')
  const [hostingFiles, setHostingFiles] = useState<Array<{ path: string; isDirectory: boolean; contentType: string; size: number; source: 'package' | 'host'; updatedAt: string | null }>>([])
  const [hostingSelectedFile, setHostingSelectedFile] = useState('')
  const [hostingFileContent, setHostingFileContent] = useState('')
  const [hostingVariables, setHostingVariables] = useState<{ key: string; secret: boolean; updatedAt: string }[]>([])
  const [hostingVariableKey, setHostingVariableKey] = useState('')
  const [hostingVariableValue, setHostingVariableValue] = useState('')
  const [hostingVariableSecret, setHostingVariableSecret] = useState(true)
  const [hostingSchedules, setHostingSchedules] = useState<Record<string, unknown>[]>([])
  const [hostingBackups, setHostingBackups] = useState<Record<string, unknown>[]>([])
  const [hostingCpuLimit, setHostingCpuLimit] = useState(25)
  const [hostingMemoryLimit, setHostingMemoryLimit] = useState(128)
  const [hostingDiskLimit, setHostingDiskLimit] = useState(256)
  const [hostingNetworkRestricted, setHostingNetworkRestricted] = useState(true)
  const [hostingScheduleName, setHostingScheduleName] = useState('')
  const [hostingScheduleCron, setHostingScheduleCron] = useState('0 * * * *')
  const [hostingScheduleEnabled, setHostingScheduleEnabled] = useState(true)
  const importNativeBotZip = async (file: File | undefined) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setNativeBotPackageError('Sélectionne un fichier .zip.')
      return
    }
    if (file.size > 100 * 1024 * 1024) {
      setNativeBotPackageError('Le package doit faire 100 Mo maximum.')
      return
    }
    setNativeBotPackageLoading(true)
    setNativeBotPackageError('')
    try {
      let activeBot = nativeBot
      if (!activeBot) {
        activeBot = await saveFirebaseNativeBot(community.id, {
          name: nativeBotName.trim() || 'Mon bot NovaCord',
          description: nativeBotDescription.trim(),
          avatarUrl: nativeBotAvatar.trim(),
          accentColor: nativeBotAccent,
          enabled: nativeBotEnabled,
          configuration: {},
        })
        setNativeBot(activeBot)
      }
      const archive = await JSZip.loadAsync(file)
      const entries = Object.values(archive.files).filter((entry) => !entry.dir)
      if (entries.length === 0) throw new Error('Le fichier ZIP est vide.')
      const files = await Promise.all(entries.map(async (entry) => {
        const path = entry.name.replace(/\\/g, '/').replace(/^\/+/, '')
        if (!path || path.includes('../') || path.includes('/../')) {
          throw new Error(`Chemin de fichier non autorisé : ${entry.name}`)
        }
        const blob = await entry.async('uint8array')
        const sourceCode = /\.(js|mjs|cjs|ts|tsx|jsx|py)$/i.test(path)
        return {
          path,
          size: blob.byteLength,
          contentType: /\.(js|mjs|cjs|ts|tsx|jsx)$/i.test(path)
            ? 'text/javascript'
            : /\.py$/i.test(path)
              ? 'text/x-python'
              : 'application/octet-stream',
          sourceCode,
        }
      }))
      let packageJson: Record<string, unknown> = {}
      const packageEntry = archive.file('package.json')
      if (packageEntry) {
        try { packageJson = JSON.parse(await packageEntry.async('text')) as Record<string, unknown> } catch {}
      }
      const declaredEntrypoint = typeof packageJson.main === 'string'
        ? packageJson.main.replace(/^\.\//, '')
        : ''
      const entrypointCandidates = [
        declaredEntrypoint,
        'main.js',
        'index.js',
        'src/index.js',
        'main.py',
        'index.py',
        'src/index.py',
        'bot.js',
        'bot.py',
      ].filter(Boolean)
      const entrypoint = entrypointCandidates.find((path) => archive.file(path))
        ?? files.find((item) => item.sourceCode)?.path
        ?? ''
      if (!entrypoint) throw new Error('Aucun point d’entrée JavaScript ou Python trouvé.')
      const entrypointEntry = archive.file(entrypoint)
      if (!entrypointEntry) throw new Error('Le point d’entrée du package est introuvable.')
      const source = await entrypointEntry.async('text')
      if (source.length > 100_000) throw new Error('Le fichier principal dépasse 100 000 caractères.')
      const language: 'javascript' | 'python' = /\.py$/i.test(entrypoint) ? 'python' : 'javascript'
      const imported = await importFirebaseNativeBotPackage(
        community.id,
        file,
        {
          name: typeof packageJson.name === 'string' ? packageJson.name : file.name.replace(/\.zip$/i, ''),
          version: typeof packageJson.version === 'string' ? packageJson.version : '1.0.0',
          description: typeof packageJson.description === 'string' ? packageJson.description : '',
          entrypoint,
          files,
        },
        language,
        source,
        entrypoint,
      )
      setNativeBotPackage(imported)
      setNativeBotCodeLanguage(language)
      setNativeBotCodeSource(source)
      setNativeBotCodeStatus('draft')
      setNativeBotCodeOutput(`Package importé : ${imported.fileCount} fichier(s). Point d’entrée : ${entrypoint}`)
      const dashboard = await fetchFirebaseNativeBot(community.id)
      setNativeBotHistory(dashboard.history)
    } catch (error) {
      setNativeBotPackageError(error instanceof Error ? error.message : 'Impossible d’importer le package ZIP.')
    } finally {
      setNativeBotPackageLoading(false)
    }
  }
  const [nativeCommandName, setNativeCommandName] = useState('')
  const [nativeCommandTrigger, setNativeCommandTrigger] = useState('')
  const [nativeCommandResponse, setNativeCommandResponse] = useState('')
  const [nativeAutomationName, setNativeAutomationName] = useState('')
  const [nativeAutomationTrigger, setNativeAutomationTrigger] = useState<'member_join' | 'member_leave' | 'message' | 'reaction' | 'schedule'>('member_join')
  const [nativeAutomationValue, setNativeAutomationValue] = useState('')
  const [suggestions, setSuggestions] = useState<CommunitySuggestion[]>([])
  const [selectedRoleId, setSelectedRoleId] = useState(community.roles[0]?.id ?? '')
  const [roleName, setRoleName] = useState('')
  const [roleColor, setRoleColor] = useState('#9b86ff')
  const [roleIcon, setRoleIcon] = useState('')
  const [roleSearch, setRoleSearch] = useState('')
  const [roleMemberSearch, setRoleMemberSearch] = useState('')
  const [permissionSearch, setPermissionSearch] = useState('')
  const [permissionFilter, setPermissionFilter] = useState<'all' | 'allowed' | 'denied' | 'neutral' | 'recent'>('all')
  const [recentPermissionIds, setRecentPermissionIds] = useState<string[]>([])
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
    unlimited: false,
  })
  const [dataLoading, setDataLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [settingsError, setSettingsError] = useState(syncError)
  const [emojiName, setEmojiName] = useState('')
  const [emojiValue, setEmojiValue] = useState('')
  const [stickerName, setStickerName] = useState('')
  const [stickerUrl, setStickerUrl] = useState('')
  const [customSoundName, setCustomSoundName] = useState('')
  const [customInviteAllowed, setCustomInviteAllowed] = useState(false)
  const [customInviteSlug, setCustomInviteSlug] = useState('')
  const [customInviteSavedSlug, setCustomInviteSavedSlug] = useState('')
  const [customInviteActive, setCustomInviteActive] = useState(false)
  const [customInviteUses, setCustomInviteUses] = useState(0)
  const [customInviteUniqueUses, setCustomInviteUniqueUses] = useState(0)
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
  const canCreateChannels = isOwner || canManageChannels || currentPermissions.has('channels.create')
  const canEditChannels = isOwner || canManageChannels || currentPermissions.has('channels.edit')
  const canDeleteChannels = isOwner || canManageChannels || currentPermissions.has('channels.delete')
  const canDuplicateChannels = isOwner || canManageChannels || currentPermissions.has('channels.duplicate')
  const canMoveChannels = isOwner || canManageChannels || currentPermissions.has('channels.move')
  const canManageCategories = isOwner || canManageChannels || currentPermissions.has('channels.manage_categories')
  const canViewChannelPermissions = isOwner || canManageChannels || currentPermissions.has('channels.permissions.view')
  const canEditChannelPermissions = isOwner || canManageChannels || currentPermissions.has('channels.permissions.edit')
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
      case 'channels': return currentPermissions.has('channels.manage')
        || currentPermissions.has('channels.create')
        || currentPermissions.has('channels.edit')
        || currentPermissions.has('channels.delete')
        || currentPermissions.has('channels.duplicate')
        || currentPermissions.has('channels.move')
        || currentPermissions.has('channels.manage_categories')
        || currentPermissions.has('channels.permissions.view')
      case 'tickets': return community.id === 'novacord-support'
        && (isOwner || community.roles.some((role) =>
          currentRoleIds.has(role.id)
          && ['Fondateur', 'Administrateur', 'Responsable Support', 'Modérateur', 'Support'].includes(role.name)))
      case 'welcome':
      case 'farewell':
      case 'suggestions':
      case 'logs':
      case 'moderation':
      case 'automation':
      case 'security': return canManageServerSettings
      case 'nativeBot': return canManageServerSettings
      case 'hosting': return canManageServerSettings
      case 'profile':
      case 'emojis':
      case 'stickers':
      case 'soundboard': return canCustomizeServer
      case 'boosts': return canViewBoostStatus
      case 'roles': return canManageRoles || canManagePermissions
      case 'members': return canViewMembers
      case 'invites': return canManageInvites
      case 'customInvite': return isOwner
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
  const everyoneRolePermissions = normalizeCommunityPermissions(
    community.roles.find((role) => role.name === '@everyone')?.permissions ?? [],
  )
  const filteredPermissionOptions = permissionOptions.filter((permission) => {
    const matchesSearch = `${permission.label} ${permission.key} ${permission.description}`
      .toLocaleLowerCase()
      .includes(permissionSearch.trim().toLocaleLowerCase())
    if (!matchesSearch) return false
    const allowed = normalizedSelectedRolePermissions.includes(permission.key)
    const inheritedNeutral = !allowed && everyoneRolePermissions.includes(permission.key)
    if (permissionFilter === 'allowed') return allowed
    if (permissionFilter === 'denied') return !allowed && !inheritedNeutral
    if (permissionFilter === 'neutral') return inheritedNeutral
    if (permissionFilter === 'recent') return recentPermissionIds.includes(permission.key)
    return true
  })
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
        const [loadedInvites, loadedBans, loadedLogs, nativeBotDashboard, nativeBotHostingDashboard] = await Promise.all([
          canManageInvites ? fetchFirebaseCommunityInvites(community.id) : Promise.resolve([]),
          canViewBans || canUnbanMembers ? fetchFirebaseCommunityBans(community.id) : Promise.resolve([]),
          canViewAuditLogs ? fetchFirebaseCommunityAuditLogs(community.id) : Promise.resolve([]),
          canManageServerSettings ? fetchFirebaseNativeBot(community.id) : Promise.resolve({ bot: null, package: null, modules: [], commands: [], automations: [], history: [] }),
          canManageServerSettings ? fetchFirebaseNativeBotHosting(community.id) : Promise.resolve({ hosting: null, logs: [], quota: null }),
        ])
        if (!active) return
        setInvites(loadedInvites)
        setBans(loadedBans)
        setAuditLogs(loadedLogs)
        setNativeBot(nativeBotDashboard.bot)
        setNativeBotModules(nativeBotDashboard.modules)
        setNativeBotCommands(nativeBotDashboard.commands)
        setNativeBotAutomations(nativeBotDashboard.automations)
        setNativeBotHistory(nativeBotDashboard.history)
        setNativeBotPackage(nativeBotDashboard.package)
        setNativeBotHosting(nativeBotHostingDashboard.hosting)
        setNativeBotHostLogs(nativeBotHostingDashboard.logs)
        setNativeBotHostQuota(nativeBotHostingDashboard.quota)
        if (nativeBotHostingDashboard.hosting) {
          setHostingCpuLimit(nativeBotHostingDashboard.hosting.cpuLimitPct)
          setHostingMemoryLimit(nativeBotHostingDashboard.hosting.memoryLimitMb)
          setHostingDiskLimit(nativeBotHostingDashboard.hosting.diskLimitMb)
          setHostingNetworkRestricted(nativeBotHostingDashboard.hosting.networkRestricted)
        }
        if (nativeBotDashboard.bot) {
          setNativeBotName(nativeBotDashboard.bot.name)
          setNativeBotDescription(nativeBotDashboard.bot.description)
          setNativeBotAvatar(nativeBotDashboard.bot.avatarUrl)
          setNativeBotAccent(nativeBotDashboard.bot.accentColor)
          setNativeBotEnabled(nativeBotDashboard.bot.enabled)
          setNativeBotCodeLanguage(nativeBotDashboard.bot.codeLanguage)
          setNativeBotCodeSource(nativeBotDashboard.bot.codeSource)
          setNativeBotCodeStatus(nativeBotDashboard.bot.codeStatus)
          setNativeBotCodeOutput(nativeBotDashboard.bot.lastExecutionResult)
        }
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
    canManageServerSettings,
    canUnbanMembers,
    canViewAuditLogs,
    canViewBans,
    canViewBoostStatus,
    canViewMembers,
    community.id,
    community.ownerUid,
  ])

  useEffect(() => {
    if (!canManageServerSettings) return
    let active = true
    const refreshHosting = async () => {
      try {
        const dashboard = await fetchFirebaseNativeBotHosting(community.id)
        if (!active) return
        setNativeBotHosting(dashboard.hosting)
        setNativeBotHostLogs(dashboard.logs)
        setNativeBotHostQuota(dashboard.quota)
        if (dashboard.hosting) {
          setHostingCpuLimit(dashboard.hosting.cpuLimitPct)
          setHostingMemoryLimit(dashboard.hosting.memoryLimitMb)
          setHostingDiskLimit(dashboard.hosting.diskLimitMb)
          setHostingNetworkRestricted(dashboard.hosting.networkRestricted)
        }
      } catch (error) {
        if (active) {
          setNativeBotHosting(null)
          console.error('Impossible de rafraîchir NovaCord Bot Hosting.', error)
        }
      }
    }
    void refreshHosting()
    const timer = window.setInterval(refreshHosting, 5000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [canManageServerSettings, community.id])

  useEffect(() => {
    if (!canManageServerSettings || selectedSection !== 'hosting') return
    let active = true
    const loadHostingTab = async () => {
      try {
        if (hostingTab === 'files') {
          const files = await fetchFirebaseNativeBotHostFiles(community.id)
          if (active) setHostingFiles(files)
        } else if (hostingTab === 'settings') {
          const variables = await fetchFirebaseNativeBotHostVariables(community.id)
          if (active) setHostingVariables(variables)
        } else if (hostingTab === 'schedules') {
          const schedules = await fetchFirebaseNativeBotHostSchedules(community.id)
          if (active) setHostingSchedules(schedules)
        } else if (hostingTab === 'backups') {
          const backups = await fetchFirebaseNativeBotHostBackups(community.id)
          if (active) setHostingBackups(backups)
        }
      } catch (error) {
        if (active) setSettingsError(error instanceof Error ? error.message : 'Impossible de charger cet onglet d’hébergement.')
      }
    }
    void loadHostingTab()
    return () => { active = false }
  }, [canManageServerSettings, community.id, hostingTab, selectedSection])

  useEffect(() => {
    if (community.id !== 'novacord-support' || !canAccessSection('tickets')) return
    let active = true
    void Promise.all([
      fetchFirebaseSupportTicketDashboard(community.id),
      listFirebaseSupportTickets(community.id),
    ]).then(([dashboard, result]) => {
      if (!active) return
      setSupportDashboard(dashboard)
      setSupportTickets(result.tickets)
    }).catch((error) => {
      if (active) setSettingsError(error instanceof Error ? error.message : 'Impossible de charger les tickets.')
    })
    return () => { active = false }
  }, [community.id, isOwner, viewerRoleIds])

  useEffect(() => {
    let active = true
    void fetchFirebaseServerSettings(community.id).then((settings) => {
      if (active) setServerSettings(settings)
    }).catch((error) => {
      if (active) setSettingsError(error instanceof Error ? error.message : 'Impossible de charger les paramètres.')
    })
    void fetchFirebaseCommunitySuggestions(community.id).then((items) => {
      if (active) setSuggestions(items)
    }).catch(() => undefined)
    if (isOwner) {
      void fetchFirebaseCustomInvite(community.id).then((result) => {
        if (!active) return
        setCustomInviteAllowed(result.allowed)
        setCustomInviteSavedSlug(result.invite?.slug ?? '')
        setCustomInviteSlug(result.invite?.slug ?? '')
        setCustomInviteActive(result.invite?.active ?? false)
        setCustomInviteUses(result.invite?.uses ?? 0)
        setCustomInviteUniqueUses(result.invite?.uniqueUses ?? 0)
      }).catch((error) => {
        if (active) setSettingsError(error instanceof Error ? error.message : 'Impossible de charger le lien personnalisé.')
      })
    }
    return () => { active = false }
  }, [community.id])

  const update = (changes: Partial<Community>) => onUpdate({ ...community, ...changes })
  const updateServerSetting = (key: string, value: Record<string, unknown>) => {
    setServerSettings((current) => ({ ...current, [key]: value }))
  }
  const saveServerSettings = () => runAction(async () => {
    const saved = await saveFirebaseServerSettings(community.id, serverSettings)
    setServerSettings(saved)
  })
  const settingRecord = (key: string): Record<string, unknown> => {
    const value = serverSettings[key]
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? value as Record<string, unknown>
      : {}
  }
  const openSupportTicket = async (ticketId: string) => {
    setSelectedSupportTicketId(ticketId)
    try {
      await getFirebaseSupportTicket(community.id, ticketId)
      setSupportTicketMessages(await listFirebaseSupportTicketMessages(community.id, ticketId))
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : 'Impossible d’ouvrir ce ticket.')
    }
  }
  const sendSupportTicketReply = async () => {
    if (!selectedSupportTicketId || !supportTicketReply.trim()) return
    try {
      await sendFirebaseSupportTicketMessage(community.id, selectedSupportTicketId, supportTicketReply.trim())
      setSupportTicketReply('')
      setSupportTicketMessages(await listFirebaseSupportTicketMessages(community.id, selectedSupportTicketId))
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : 'Impossible d’envoyer la réponse.')
    }
  }
  const categories = community.categories ?? []
  const selectedChannel = community.channels.find((channel) => channel.id === selectedChannelId) ?? null
  const visibleChannels = community.channels.filter((channel) => (
    `${channel.name} ${channel.topic ?? ''} ${channel.description ?? ''}`
      .toLocaleLowerCase()
      .includes(channelSearch.trim().toLocaleLowerCase())
  ))

  const createCategory = () => {
    const name = categoryNameDraft.trim()
    if (!name || !canManageCategories) return
    update({
      categories: [
        ...categories,
        { id: crypto.randomUUID(), name, position: categories.length, overwrites: [] },
      ],
    })
    setCategoryNameDraft('')
  }

  const duplicateChannel = (channelId: string) => {
    const source = community.channels.find((channel) => channel.id === channelId)
    if (!source || !canDuplicateChannels) return
    const copy = {
      ...source,
      id: crypto.randomUUID(),
      name: `${source.name}-copie`.slice(0, 64),
      position: community.channels.length,
      createdAt: new Date().toISOString(),
      overwrites: source.overwrites?.map((overwrite) => ({ ...overwrite, allow: [...overwrite.allow], deny: [...overwrite.deny] })),
    }
    update({ channels: [...community.channels, copy] })
    setSelectedChannelId(copy.id)
  }

  const removeChannel = (channelId: string) => {
    const channel = community.channels.find((item) => item.id === channelId)
    if (!channel || !canDeleteChannels) return
    if (!window.confirm(`Supprimer définitivement le salon « ${channel.name} » ?`)) return
    const remaining = community.channels.filter((item) => item.id !== channelId)
    update({ channels: remaining })
    setSelectedChannelId(remaining[0]?.id ?? '')
  }

  const moveChannel = (channelId: string, targetCategoryId: string) => {
    if (!canMoveChannels) return
    update({
      channels: community.channels.map((channel) => channel.id === channelId
        ? { ...channel, categoryId: targetCategoryId || undefined }
        : channel),
    })
  }

  const reorderChannel = (channelId: string, targetId: string) => {
    if (!canMoveChannels || channelId === targetId) return
    const channels = [...community.channels]
    const from = channels.findIndex((channel) => channel.id === channelId)
    const target = channels.findIndex((channel) => channel.id === targetId)
    if (from < 0 || target < 0) return
    const [moved] = channels.splice(from, 1)
    channels.splice(target, 0, moved)
    update({ channels: channels.map((channel, position) => ({ ...channel, position })) })
  }

  const saveSelectedChannel = () => {
    if (!selectedChannel || !canEditChannels) return
    update({
      channels: community.channels.map((channel) => channel.id === selectedChannel.id
        ? {
            ...channel,
            name: channelNameDraft.trim() || channel.name,
            topic: channelTopicDraft.trim() || undefined,
            categoryId: channelCategoryDraft || undefined,
          }
        : channel),
    })
    setChannelPreviewOpen(false)
  }

  useEffect(() => {
    setChannelNameDraft(selectedChannel?.name ?? '')
    setChannelTopicDraft(selectedChannel?.topic ?? '')
    setChannelCategoryDraft(selectedChannel?.categoryId ?? '')
  }, [selectedChannel?.id, selectedChannel?.name, selectedChannel?.topic, selectedChannel?.categoryId])

  useEffect(() => {
    const initial = (selectedChannel?.overwrites ?? []).map((overwrite) => ({
      ...overwrite,
      allow: [...overwrite.allow],
      deny: [...overwrite.deny],
    }))
    setChannelPermissionDraft(initial)
    setChannelPermissionBaseline(initial.map((overwrite) => ({
      ...overwrite,
      allow: [...overwrite.allow],
      deny: [...overwrite.deny],
    })))
    const everyoneRole = community.roles.find((role) => role.name === '@everyone')
    setChannelPermissionTargetKey(everyoneRole ? `role:${everyoneRole.id}` : '')
  }, [selectedChannel?.id])

  const channelPermissionOptions = [
    ['channel.view', 'Voir le salon'],
    ['channel.connect', 'Se connecter au salon'],
    ['channel.manage', 'Gérer le salon'],
    ['channel.edit', 'Modifier le salon'],
    ['channel.delete', 'Supprimer le salon'],
    ['channel.manage_permissions', 'Gérer les permissions'],
    ['message.send', 'Envoyer des messages'],
    ['message.read', 'Lire les messages'],
    ['message.edit_own', 'Modifier ses messages'],
    ['messages.delete_own', 'Supprimer ses messages'],
    ['messages.delete_all', 'Supprimer tous les messages'],
    ['message.pin', 'Épingler des messages'],
    ['message.attach_files', 'Joindre des fichiers'],
    ['message.embed_links', 'Intégrer des liens'],
    ['message.mention_everyone', 'Mentionner everyone'],
    ['message.use_emojis', 'Utiliser les émojis'],
    ['members.view', 'Voir les membres'],
    ['members.manage', 'Gérer les membres'],
    ['members.timeout', 'Expulser temporairement'],
    ['members.kick', 'Expulser'],
    ['members.ban', 'Bannir'],
    ['voice.connect', 'Se connecter en vocal'],
    ['voice.speak', 'Parler'],
    ['voice.stream', 'Partager sa vidéo'],
    ['voice.mute_members', 'Couper les micros'],
    ['voice.deafen_members', 'Mettre en sourdine'],
    ['voice.move_members', 'Déplacer des membres'],
  ] as const

  const setChannelOverwrite = (
    targetId: string,
    targetType: 'role' | 'member',
    permission: string,
    state: 'allow' | 'deny' | 'inherit',
  ) => {
    if (!selectedChannel || !canEditChannelPermissions) return
    const overwrites = (channelPermissionDraft ?? []).map((overwrite) => ({
      ...overwrite,
      allow: [...overwrite.allow],
      deny: [...overwrite.deny],
    }))
    const existingIndex = overwrites.findIndex((item) => item.id === targetId && item.type === targetType)
    const overwrite = existingIndex >= 0
      ? { ...overwrites[existingIndex], allow: [...overwrites[existingIndex].allow], deny: [...overwrites[existingIndex].deny] }
      : { id: targetId, type: targetType, allow: [], deny: [] }
    if (existingIndex >= 0) overwrites.splice(existingIndex, 1)
    overwrite.allow = overwrite.allow.filter((key: string) => key !== permission)
    overwrite.deny = overwrite.deny.filter((key: string) => key !== permission)
    if (state === 'allow') overwrite.allow.push(permission)
    if (state === 'deny') overwrite.deny.push(permission)
    if (overwrite.allow.length || overwrite.deny.length) overwrites.push(overwrite)
    setChannelPermissionDraft(overwrites.filter((item) => item.allow.length || item.deny.length))
  }

  const getDraftPermissionState = (
    overwrites: readonly CommunityChannelOverwrite[],
    targetId: string,
    targetType: 'role' | 'member',
    permission: string,
  ): 'allow' | 'deny' | 'inherit' => {
    const overwrite = overwrites.find((item) => item.id === targetId && item.type === targetType)
    if (overwrite?.allow.includes(permission)) return 'allow'
    if (overwrite?.deny.includes(permission)) return 'deny'
    return 'inherit'
  }

  const channelPermissionDirty = Boolean(
    selectedChannel
    && channelPermissionBaseline
    && channelPermissionDraft
    && JSON.stringify(channelPermissionBaseline) !== JSON.stringify(channelPermissionDraft),
  )

  const cancelChannelPermissionDraft = () => {
    if (!channelPermissionBaseline) return
    setChannelPermissionDraft(channelPermissionBaseline.map((overwrite) => ({
      ...overwrite,
      allow: [...overwrite.allow],
      deny: [...overwrite.deny],
    })))
  }

  const resetChannelPermissionDraft = () => {
    if (!selectedChannel || !canEditChannelPermissions) return
    if (!window.confirm('Réinitialiser toutes les permissions spécifiques de ce salon ?')) return
    setChannelPermissionDraft([])
  }

  const saveChannelPermissionDraft = async () => {
    if (!selectedChannel || !channelPermissionDraft || !channelPermissionBaseline || !canEditChannelPermissions) return
    const targets: Array<{ id: string; type: 'role' | 'member' }> = [
      ...[community.roles.find((role) => role.name === '@everyone'), ...community.roles.filter((role) => role.name !== '@everyone')]
        .filter((role): role is Role => Boolean(role))
        .map((role) => ({ id: role.id, type: 'role' as const })),
      ...members.map((member) => ({ id: member.uid, type: 'member' as const })),
    ]
    await runAction(async () => {
      update({
        channels: community.channels.map((channel) => channel.id === selectedChannel.id
          ? {
              ...channel,
              name: channelNameDraft.trim() || channel.name,
              topic: channelTopicDraft.trim() || undefined,
              categoryId: channelCategoryDraft || undefined,
              overwrites: channelPermissionDraft,
            }
          : channel),
      })
      for (const target of targets) {
        for (const [permission] of channelPermissionOptions) {
          const before = getDraftPermissionState(channelPermissionBaseline, target.id, target.type, permission)
          const after = getDraftPermissionState(channelPermissionDraft, target.id, target.type, permission)
          if (before !== after) {
            await saveFirebaseChannelPermission(
              community.id,
              selectedChannel.id,
              target.type,
              target.id,
              permission,
              after,
            )
          }
        }
      }
      setChannelPermissionBaseline(channelPermissionDraft.map((overwrite) => ({
        ...overwrite,
        allow: [...overwrite.allow],
        deny: [...overwrite.deny],
      })))
    })
  }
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
    const roleIds = [...new Set(assigned
      ? [...member.roleIds, selectedRole.id]
      : member.roleIds.filter((id) => id !== selectedRole.id))]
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
    setRecentPermissionIds((current) => [...new Set([...keys, ...current])].slice(0, 20))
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
        !isBanner,
      )
      update(isBanner ? { serverBanner: image } : { icon: image })
    })
  }

  const importCommunityEmoji = (file: File | undefined) => {
    if (!file) return
    void runAction(async () => {
      const name = emojiName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_')
      if (!name) throw new Error('Saisis le nom de l’émoji avant l’import.')
      if (!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Format d’émoji accepté : PNG, JPG, WEBP ou GIF.')
      if ((community.emojis?.length ?? 0) >= communityBoostLimits.emojiLimit) throw new Error('La limite d’émojis de ce serveur est atteinte.')
      const source = await readImageFile(file)
      const image = await optimizeImage(source, 128, 25_000, 'Cet émoji reste trop volumineux après optimisation.')
      update({ emojis: [...(community.emojis ?? []), { id: crypto.randomUUID(), name, value: image }] })
      setEmojiName('')
    })
  }

  const importCommunitySticker = (file: File | undefined) => {
    if (!file) return
    void runAction(async () => {
      const name = stickerName.trim()
      if (!name) throw new Error('Saisis le nom de l’autocollant avant l’import.')
      if (!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Format d’autocollant accepté : PNG, JPG, WEBP ou GIF.')
      if ((community.stickers?.length ?? 0) >= communityBoostLimits.stickerLimit) throw new Error('La limite d’autocollants de ce serveur est atteinte.')
      const source = await readImageFile(file)
      const image = await optimizeImage(source, 256, 60_000, 'Cet autocollant reste trop volumineux après optimisation.')
      update({ stickers: [...(community.stickers ?? []), { id: crypto.randomUUID(), name: name.slice(0, 32), url: image }] })
      setStickerName('')
    })
  }

  const importCommunitySound = (file: File | undefined) => {
    if (!file) return
    void runAction(async () => {
      const name = customSoundName.trim()
      if (!name) throw new Error('Saisis le nom du son avant l’import.')
      if (!/^audio\/(?:mpeg|mp4|ogg|wav|x-wav|vnd\.wave)$/.test(file.type) && !/\.(mp3|m4a|ogg|wav)$/i.test(file.name)) {
        throw new Error('Format audio accepté : MP3, M4A, OGG ou WAV.')
      }
      if (file.size > 5 * 1024 * 1024) throw new Error('La limite est de 5 Mo par son.')
      if (configuredCommunitySounds.length >= communityBoostLimits.soundboardSlots) throw new Error('La limite de sons du serveur est atteinte.')
      const attachment = await uploadFirebaseMessageAttachment(file, {
        type: 'server',
        communityId: community.id,
        channelId: 'support-open-ticket',
      })
      const id = `custom-${crypto.randomUUID()}`
      update({
        soundboard: [...configuredCommunitySounds, id],
        customSounds: [...(community.customSounds ?? []), { id, name: name.slice(0, 32), attachmentId: attachment.id }],
      })
      setCustomSoundName('')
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
        <header className="server-settings-topbar">
          {community.icon
            ? <img className="server-settings-community-icon" src={community.icon} alt="" />
            : <span className="server-settings-community-icon-fallback" style={{ backgroundColor: community.color }}>{community.name.slice(0, 2).toUpperCase()}</span>}
          <span>{community.name}</span>
          {showStaffButton && <button className="staff-open-button" onClick={onOpenStaff}><Shield size={15} /> Panel Staff</button>}
        </header>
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
              {isOwner && <CommunityDirectorySettings key={community.id} communityId={community.id} />}
              <div className="server-channel-actions">
                <button disabled={!canCreateChannels} onClick={() => onCreateChannel('text')}><Hash size={15} /> Ajouter un salon textuel</button>
                <button disabled={!canCreateChannels} onClick={() => onCreateChannel('voice')}><Volume2 size={15} /> Ajouter un salon vocal</button>
              </div>
            </section>
          )}

          {selectedSection === 'nativeBot' && canAccessSection('nativeBot') && (
            <section className="native-bot-dashboard">
              <header className="native-bot-heading">
                <div className="native-bot-avatar" style={{ background: nativeBotAccent }}>
                  {nativeBotAvatar
                    ? <img src={nativeBotAvatar} alt="" />
                    : <Bot size={24} />}
                </div>
                <div>
                  <small>BOT NATIF NOVACORD</small>
                  <h2>{nativeBotName.trim() || 'Mon bot NovaCord'}</h2>
                  <p>{nativeBotDescription.trim() || 'Configure un bot indépendant directement sur NovaCord.'}</p>
                </div>
                <span className={`native-bot-status ${nativeBotEnabled ? 'online' : 'offline'}`}>
                  <i /> {nativeBotEnabled ? 'Configuration active' : 'Configuration désactivée'}
                </span>
              </header>

              <section className="hosting-infrastructure-notice" role="note">
                <strong>Hébergement permanent non provisionné</strong>
                <p>Cloudflare Workers et Vercel exécutent des fonctions à courte durée. Un processus Docker persistant reste nécessaire pour une disponibilité 24 h/24.</p>
              </section>
              <nav className="hosting-tabs" aria-label="Onglets de l’hébergement">
                {([
                  ['console', 'État & journaux'],
                  ['files', 'Fichiers R2'],
                  ['settings', 'Variables'],
                ] as const).map(([tab, label]) => (
                  <button type="button" key={tab} className={hostingTab === tab ? 'active' : ''} onClick={() => setHostingTab(tab)}>{label}</button>
                ))}
              </nav>

              <div className="native-bot-layout">
                <aside className="native-bot-settings">
                  <h3>Identité du bot</h3>
                  <label className="server-settings-field">
                    <span>Nom</span>
                    <input value={nativeBotName} maxLength={48} onChange={(event) => setNativeBotName(event.target.value)} placeholder="Ex. Gardien NovaCord" />
                  </label>
                  <label className="server-settings-field">
                    <span>Description</span>
                    <textarea value={nativeBotDescription} maxLength={500} onChange={(event) => setNativeBotDescription(event.target.value)} placeholder="Décris le rôle de ton bot…" />
                  </label>
                  <label className="server-settings-field">
                    <span>Avatar (URL HTTPS)</span>
                    <input value={nativeBotAvatar} onChange={(event) => setNativeBotAvatar(event.target.value)} placeholder="https://..." />
                  </label>
                  <label className="server-settings-field">
                    <span>Couleur</span>
                    <input type="color" value={nativeBotAccent} onChange={(event) => setNativeBotAccent(event.target.value)} />
                  </label>
                  <label className="permission-option">
                    <span><b>Bot activé</b><small>Active les modules configurés pour ce serveur.</small></span>
                    <input type="checkbox" checked={nativeBotEnabled} onChange={(event) => setNativeBotEnabled(event.target.checked)} />
                  </label>
                  <button
                    type="button"
                    className="native-bot-save"
                    disabled={!nativeBotName.trim() || actionLoading}
                    onClick={() => void runAction(async () => {
                      const saved = await saveFirebaseNativeBot(community.id, {
                        name: nativeBotName.trim(),
                        description: nativeBotDescription.trim(),
                        avatarUrl: nativeBotAvatar.trim(),
                        accentColor: nativeBotAccent,
                        enabled: nativeBotEnabled,
                        configuration: {},
                      })
                      setNativeBot(saved)
                      setNativeBotName(saved.name)
                      setNativeBotDescription(saved.description)
                      setNativeBotAvatar(saved.avatarUrl)
                      setNativeBotAccent(saved.accentColor)
                      setNativeBotEnabled(saved.enabled)
                      const dashboard = await fetchFirebaseNativeBot(community.id)
                      setNativeBotModules(dashboard.modules)
                      setNativeBotHistory(dashboard.history)
                    })}
                  >
                    <Save size={15} /> {nativeBot ? 'Enregistrer le bot' : 'Créer le bot'}
                  </button>
                  {nativeBot && (
                    <button
                      type="button"
                      className="native-bot-delete"
                      disabled={actionLoading}
                      onClick={() => {
                        if (!window.confirm('Supprimer définitivement le bot de ce serveur ?')) return
                        void runAction(async () => {
                          await deleteFirebaseNativeBot(community.id)
                          setNativeBot(null)
                          setNativeBotModules([])
                          setNativeBotCommands([])
                          setNativeBotAutomations([])
                          setNativeBotHistory([])
                          setNativeBotName('')
                          setNativeBotDescription('')
                          setNativeBotAvatar('')
                          setNativeBotAccent('#806cff')
                          setNativeBotEnabled(true)
                        })
                      }}
                    >
                      <Trash2 size={15} /> Supprimer le bot
                    </button>
                  )}
                </aside>

                <div className="native-bot-content">
                  <section className="native-bot-modules">
                    <div className="native-bot-section-heading">
                      <div><small>MODULES</small><h3>Fonctionnalités du bot</h3></div>
                    </div>
                    <div className="native-bot-module-grid">
                      {([
                        ['welcome', 'Bienvenue', 'Message personnalisé lors de l’arrivée'],
                        ['farewell', 'Départ', 'Message personnalisé lors du départ'],
                        ['tickets', 'Tickets', 'Panneaux, équipes et transcriptions'],
                        ['suggestions', 'Suggestions', 'Votes, statut et réponse du staff'],
                        ['moderation', 'Modération', 'Sanctions, motifs et historique'],
                        ['logs', 'Logs', 'Actions et modifications du serveur'],
                        ['automations', 'Automatisations', 'Déclencheurs et actions sans code'],
                        ['commands', 'Commandes', 'Déclencheurs personnalisés avec réponse'],
                      ] as const).map(([moduleId, label, description]) => {
                        const module = nativeBotModules.find((item) => item.id === moduleId)
                        return (
                          <article key={moduleId}>
                            <div><strong>{label}</strong><small>{description}</small></div>
                            <input
                              type="checkbox"
                              aria-label={`Activer ${label}`}
                              checked={module?.enabled === true}
                              disabled={!nativeBot}
                              onChange={(event) => void runAction(async () => {
                                await saveFirebaseNativeBotModule(community.id, moduleId, event.target.checked, module?.configuration ?? {})
                                setNativeBotModules((current) => {
                                  const next = current.filter((item) => item.id !== moduleId)
                                  return [...next, {
                                    id: moduleId,
                                    enabled: event.target.checked,
                                    configuration: module?.configuration ?? {},
                                    updatedAt: new Date().toISOString(),
                                  }]
                                })
                              })}
                            />
                          </article>
                        )
                      })}
                    </div>
                  </section>

                  <section className="native-bot-code">
                    <div className="native-bot-section-heading">
                      <div><small>PACKAGE DU BOT</small><h3>Importer un projet complet</h3></div>
                      <span className={`native-bot-code-status ${nativeBotCodeStatus}`}>{nativeBotCodeStatus === 'ok' ? 'Validé' : nativeBotCodeStatus === 'error' ? 'Erreur' : nativeBotPackage ? 'Importé' : 'ZIP requis'}</span>
                    </div>
                    <div className="native-bot-package-import">
                      <label className="native-bot-package-drop" htmlFor="native-bot-package-file" role="button" tabIndex={0}>
                        <Upload size={24} />
                        <strong>{nativeBotPackageLoading ? 'Analyse du package…' : 'Cliquer pour importer un fichier ZIP'}</strong>
                        <small>Projet JavaScript ou Python · 100 Mo maximum · fichiers conservés dans NovaCord</small>
                        <input
                          id="native-bot-package-file"
                          type="file"
                          accept=".zip,application/zip"
                          disabled={nativeBotPackageLoading}
                          onChange={(event) => {
                            void importNativeBotZip(event.currentTarget.files?.[0])
                            event.currentTarget.value = ''
                          }}
                        />
                      </label>
                      {nativeBotPackageError && <p className="native-bot-package-error" role="alert">{nativeBotPackageError}</p>}
                      {nativeBotPackage && (
                        <div className="native-bot-package-summary">
                          <div>
                            <strong>{nativeBotPackage.fileName}</strong>
                            <small>{nativeBotPackage.fileCount} fichier(s) · {(nativeBotPackage.fileSize / 1024 / 1024).toFixed(2)} Mo</small>
                          </div>
                          <span>{nativeBotPackage.entrypoint}</span>
                        </div>
                      )}
                      {nativeBotPackage?.files.length ? (
                        <div className="native-bot-package-files">
                          {nativeBotPackage.files.slice(0, 20).map((item) => (
                            <span key={item.path}>
                              <b>{item.path}</b>
                              <small>{item.sourceCode ? 'Code' : 'Fichier'} · {item.size < 1024 ? `${item.size} o` : `${(item.size / 1024).toFixed(1)} Ko`}</small>
                            </span>
                          ))}
                          {nativeBotPackage.files.length > 20 && <small>+{nativeBotPackage.files.length - 20} autre(s) fichier(s)</small>}
                        </div>
                      ) : null}
                    </div>
                    <div className="native-bot-code-toolbar">
                      <label>
                        Langage détecté
                        <select value={nativeBotCodeLanguage} disabled={!nativeBot} onChange={(event) => setNativeBotCodeLanguage(event.target.value as 'javascript' | 'python')}>
                          <option value="javascript">JavaScript</option>
                          <option value="python">Python</option>
                        </select>
                      </label>
                      <button
                        type="button"
                        disabled={!nativeBot || !nativeBotCodeSource.trim() || actionLoading}
                        onClick={() => void runAction(async () => {
                          await saveFirebaseNativeBotCode(community.id, nativeBotCodeLanguage, nativeBotCodeSource)
                          const result = await testFirebaseNativeBotCode(community.id)
                          setNativeBotCodeStatus(result.status)
                          setNativeBotCodeOutput(typeof result.output === 'string' ? result.output : JSON.stringify(result.result ?? null))
                        })}
                      ><Zap size={14} /> Tester</button>
                      <button
                        type="button"
                        disabled={!nativeBot || nativeBotCodeStatus !== 'ok' || !nativeBotEnabled || actionLoading}
                        onClick={() => void runAction(async () => {
                          const result = await executeFirebaseNativeBotCode(community.id, { type: 'manual', channelId: selectedChannelId || null })
                          setNativeBotCodeStatus(result.status)
                          setNativeBotCodeOutput(typeof result.output === 'string' ? result.output : JSON.stringify(result.result ?? null))
                        })}
                      ><Bot size={14} /> Exécuter</button>
                    </div>
                    <textarea
                      className="native-bot-code-editor"
                      value={nativeBotCodeSource}
                      disabled={!nativeBot}
                      maxLength={100000}
                      spellCheck={false}
                      onChange={(event) => setNativeBotCodeSource(event.target.value)}
                      placeholder={nativeBotCodeLanguage === 'javascript'
                        ? 'export default async function(event, context) {\n  return { messages: [\"Bonjour !\"] }\n}'
                        : 'def handle(event, context):\n    return {\"messages\": [\"Bonjour !\"]}'}
                    />
                    <pre className="native-bot-code-output" role="status">
                      {nativeBotCodeOutput || 'Aucune sortie d’exécution.'}
                    </pre>
                  </section>

                  <section className="native-bot-commands">
                    <div className="native-bot-section-heading">
                      <div><small>PERSONNALISATION</small><h3>Commandes du bot</h3></div>
                    </div>
                    <div className="native-bot-command-form">
                      <input value={nativeCommandName} maxLength={48} onChange={(event) => setNativeCommandName(event.target.value)} placeholder="Nom de la commande" />
                      <input value={nativeCommandTrigger} maxLength={64} onChange={(event) => setNativeCommandTrigger(event.target.value)} placeholder="Déclencheur, ex. aide" />
                      <textarea value={nativeCommandResponse} maxLength={2000} onChange={(event) => setNativeCommandResponse(event.target.value)} placeholder="Réponse du bot…" />
                      <button
                        type="button"
                        disabled={!nativeBot || !nativeCommandName.trim() || !nativeCommandTrigger.trim() || !nativeCommandResponse.trim()}
                        onClick={() => void runAction(async () => {
                          const saved = await saveFirebaseNativeBotCommand(community.id, {
                            name: nativeCommandName.trim(),
                            description: '',
                            trigger: nativeCommandTrigger.trim(),
                            response: nativeCommandResponse.trim(),
                            permissions: [],
                            conditions: {},
                            actions: [],
                            enabled: true,
                          })
                          setNativeBotCommands((current) => [{
                            id: saved.id,
                            name: saved.name,
                            description: '',
                            trigger: saved.trigger,
                            response: saved.response,
                            permissions: [],
                            conditions: {},
                            actions: [],
                            enabled: saved.enabled,
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          }, ...current.filter((command) => command.id !== saved.id)])
                          setNativeCommandName('')
                          setNativeCommandTrigger('')
                          setNativeCommandResponse('')
                        })}
                      >
                        <Plus size={14} /> Ajouter
                      </button>
                    </div>
                    <div className="native-bot-list">
                      {nativeBotCommands.map((command) => (
                        <article key={command.id}>
                          <div><strong>/{command.trigger}</strong><b>{command.name}</b></div>
                          <p>{command.response}</p>
                          <footer>
                            <button type="button" onClick={() => void runAction(async () => {
                              await saveFirebaseNativeBotCommand(community.id, {
                                commandId: command.id,
                                name: command.name,
                                description: command.description,
                                trigger: command.trigger,
                                response: command.response,
                                permissions: command.permissions,
                                conditions: command.conditions,
                                actions: command.actions,
                                enabled: !command.enabled,
                              })
                              setNativeBotCommands((current) => current.map((item) => item.id === command.id ? { ...item, enabled: !item.enabled } : item))
                            })}>{command.enabled ? 'Désactiver' : 'Activer'}</button>
                            <button type="button" className="danger" onClick={() => {
                              if (!window.confirm('Supprimer cette commande ?')) return
                              void runAction(async () => {
                                await deleteFirebaseNativeBotCommand(community.id, command.id)
                                setNativeBotCommands((current) => current.filter((item) => item.id !== command.id))
                              })
                            }}>Supprimer</button>
                          </footer>
                        </article>
                      ))}
                      {nativeBotCommands.length === 0 && <p className="server-settings-note">Aucune commande personnalisée.</p>}
                    </div>
                  </section>

                  <section className="native-bot-automations">
                    <div className="native-bot-section-heading">
                      <div><small>AUTOMATISATIONS</small><h3>Règles du bot</h3></div>
                    </div>
                    <div className="native-bot-automation-form">
                      <input value={nativeAutomationName} maxLength={48} onChange={(event) => setNativeAutomationName(event.target.value)} placeholder="Nom de la règle" />
                      <select value={nativeAutomationTrigger} onChange={(event) => setNativeAutomationTrigger(event.target.value as typeof nativeAutomationTrigger)}>
                        <option value="member_join">Arrivée d’un membre</option>
                        <option value="member_leave">Départ d’un membre</option>
                        <option value="message">Nouveau message</option>
                        <option value="reaction">Réaction</option>
                        <option value="schedule">Planification</option>
                      </select>
                      <input value={nativeAutomationValue} maxLength={500} onChange={(event) => setNativeAutomationValue(event.target.value)} placeholder="Valeur ou salon concerné" />
                      <button
                        type="button"
                        disabled={!nativeBot || !nativeAutomationName.trim()}
                        onClick={() => void runAction(async () => {
                          const saved = await saveFirebaseNativeBotAutomation(community.id, {
                            name: nativeAutomationName.trim(),
                            triggerType: nativeAutomationTrigger,
                            triggerValue: nativeAutomationValue.trim(),
                            conditions: {},
                            actions: [{ type: 'send_message', value: 'Automatisation NovaCord' }],
                            enabled: true,
                          })
                          setNativeBotAutomations((current) => [{
                            id: String(saved.id),
                            name: nativeAutomationName.trim(),
                            triggerType: nativeAutomationTrigger,
                            triggerValue: nativeAutomationValue.trim(),
                            conditions: {},
                            actions: [{ type: 'send_message', value: 'Automatisation NovaCord' }],
                            enabled: true,
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          }, ...current])
                          setNativeAutomationName('')
                          setNativeAutomationValue('')
                        })}
                      ><Plus size={14} /> Ajouter</button>
                    </div>
                    <div className="native-bot-list">
                      {nativeBotAutomations.map((automation) => (
                        <article key={automation.id}>
                          <div><strong>{automation.name}</strong><b>{automation.triggerType.replaceAll('_', ' ')}</b></div>
                          <p>{automation.triggerValue || 'Toute la communauté'}</p>
                          <footer>
                            <button type="button" onClick={() => void runAction(async () => {
                              await saveFirebaseNativeBotAutomation(community.id, {
                                automationId: automation.id,
                                name: automation.name,
                                triggerType: automation.triggerType,
                                triggerValue: automation.triggerValue,
                                conditions: automation.conditions,
                                actions: automation.actions,
                                enabled: !automation.enabled,
                              })
                              setNativeBotAutomations((current) => current.map((item) => item.id === automation.id ? { ...item, enabled: !item.enabled } : item))
                            })}>{automation.enabled ? 'Désactiver' : 'Activer'}</button>
                            <button type="button" className="danger" onClick={() => {
                              if (!window.confirm('Supprimer cette automatisation ?')) return
                              void runAction(async () => {
                                await deleteFirebaseNativeBotAutomation(community.id, automation.id)
                                setNativeBotAutomations((current) => current.filter((item) => item.id !== automation.id))
                              })
                            }}>Supprimer</button>
                          </footer>
                        </article>
                      ))}
                      {nativeBotAutomations.length === 0 && <p className="server-settings-note">Aucune automatisation configurée.</p>}
                    </div>
                  </section>

                  <section className="native-bot-history">
                    <div className="native-bot-section-heading">
                      <div><small>HISTORIQUE</small><h3>Modifications du bot</h3></div>
                      <History size={16} />
                    </div>
                    <div className="native-bot-history-list">
                      {nativeBotHistory.map((entry) => (
                        <article key={entry.id}>
                          <span>{entry.action.replaceAll('-', ' ')}</span>
                          <time>{new Date(entry.createdAt).toLocaleString('fr-FR')}</time>
                        </article>
                      ))}
                      {nativeBotHistory.length === 0 && <p className="server-settings-note">Aucune modification enregistrée.</p>}
                    </div>
                  </section>
                </div>
              </div>
            </section>
          )}

          {selectedSection === 'hosting' && canAccessSection('hosting') && (
            <section className="hosting-dashboard">
              <header className="hosting-heading">
                <div className="hosting-heading-icon"><Activity size={22} /></div>
                <div>
                  <small>NOVACORD BOT HOSTING</small>
                  <h2>Hébergement du bot</h2>
                  <p>Le processus n’est exécuté que si un orchestrateur externe est configuré et répond.</p>
                </div>
                <span className={`hosting-status ${nativeBotHosting?.status ?? 'unknown'}`}>
                  <i />
                  {!nativeBotHosting || nativeBotHosting.status === 'unknown' ? 'État non vérifié'
                    : nativeBotHosting?.status === 'running' ? 'En ligne'
                    : nativeBotHosting?.status === 'paused' ? 'En pause'
                      : nativeBotHosting?.status === 'error' ? 'Erreur'
                        : nativeBotHosting?.status === 'starting' || nativeBotHosting?.status === 'restarting' || nativeBotHosting?.status === 'redeploying'
                          ? 'Opération en cours'
                          : 'Arrêté'}
                </span>
              </header>

              {hostingTab === 'console' && (
              <>
              <div className="hosting-control-grid">
                <section className="hosting-control-card">
                  <div className="hosting-card-heading">
                    <div><small>PROCESSUS</small><h3>Contrôle</h3></div>
                    <span>{nativeBotHosting?.health === 'healthy'
                      ? 'Santé correcte'
                      : !nativeBotHosting || nativeBotHosting.status === 'unknown'
                        ? 'État non vérifié'
                        : 'Santé non confirmée'}</span>
                  </div>
                  <div className="hosting-bot-summary">
                    <div className="hosting-bot-avatar" style={{ background: nativeBotAccent }}>
                      {nativeBotAvatar ? <img src={nativeBotAvatar} alt="" /> : <Bot size={22} />}
                    </div>
                    <div>
                      <strong>{nativeBotName.trim() || 'Mon bot NovaCord'}</strong>
                      <small>{nativeBotHosting?.processId
                        ? `Processus ${nativeBotHosting.processId.slice(0, 12)}`
                        : !nativeBotHosting || nativeBotHosting.status === 'unknown'
                          ? 'État du processus inconnu'
                          : 'Identifiant de processus non communiqué'}</small>
                    </div>
                  </div>
                  <div className="hosting-actions">
                    <button type="button" disabled={!nativeBot || nativeBotHosting?.status === 'running'} onClick={() => void runAction(async () => {
                      await hostFirebaseNativeBotAction(community.id, 'start')
                      const dashboard = await fetchFirebaseNativeBotHosting(community.id)
                      setNativeBotHosting(dashboard.hosting)
                      setNativeBotHostLogs(dashboard.logs)
                    })}><Play size={14} /> Démarrer</button>
                    <button type="button" disabled={!nativeBot || nativeBotHosting?.status === 'stopped'} onClick={() => void runAction(async () => {
                      await hostFirebaseNativeBotAction(community.id, 'stop')
                      const dashboard = await fetchFirebaseNativeBotHosting(community.id)
                      setNativeBotHosting(dashboard.hosting)
                      setNativeBotHostLogs(dashboard.logs)
                    })}><Square size={14} /> Arrêter</button>
                    <button type="button" disabled={!nativeBot} onClick={() => void runAction(async () => {
                      await hostFirebaseNativeBotAction(community.id, 'restart')
                      const dashboard = await fetchFirebaseNativeBotHosting(community.id)
                      setNativeBotHosting(dashboard.hosting)
                      setNativeBotHostLogs(dashboard.logs)
                    })}><RotateCcw size={14} /> Redémarrer</button>
                    <button type="button" disabled={!nativeBot} onClick={() => void runAction(async () => {
                      await hostFirebaseNativeBotAction(community.id, 'redeploy')
                      const dashboard = await fetchFirebaseNativeBotHosting(community.id)
                      setNativeBotHosting(dashboard.hosting)
                      setNativeBotHostLogs(dashboard.logs)
                    })}><Download size={14} /> Redéployer</button>
                    <button type="button" disabled={!nativeBot || nativeBotHosting?.status === 'paused'} onClick={() => void runAction(async () => {
                      await hostFirebaseNativeBotAction(community.id, 'pause')
                      const dashboard = await fetchFirebaseNativeBotHosting(community.id)
                      setNativeBotHosting(dashboard.hosting)
                      setNativeBotHostLogs(dashboard.logs)
                    })}><Pause size={14} /> Pause</button>
                    <button type="button" disabled={!nativeBot || nativeBotHosting?.status !== 'paused'} onClick={() => void runAction(async () => {
                      await hostFirebaseNativeBotAction(community.id, 'resume')
                      const dashboard = await fetchFirebaseNativeBotHosting(community.id)
                      setNativeBotHosting(dashboard.hosting)
                      setNativeBotHostLogs(dashboard.logs)
                    })}><Play size={14} /> Reprendre</button>
                  </div>
                  {nativeBotHosting?.lastError && (
                    <p className="hosting-last-error" role="alert">Dernière erreur : {nativeBotHosting.lastError}</p>
                  )}
                  <dl className="hosting-facts">
                    <div><dt>Dernier démarrage</dt><dd>{!nativeBotHosting || nativeBotHosting.status === 'unknown' ? 'Non vérifié' : nativeBotHosting.startedAt ? new Date(nativeBotHosting.startedAt).toLocaleString('fr-FR') : 'Aucun démarrage signalé'}</dd></div>
                    <div><dt>Dernier arrêt</dt><dd>{!nativeBotHosting || nativeBotHosting.status === 'unknown' ? 'Non vérifié' : nativeBotHosting.stoppedAt ? new Date(nativeBotHosting.stoppedAt).toLocaleString('fr-FR') : 'Aucun arrêt signalé'}</dd></div>
                    <div><dt>Temps actif</dt><dd>{!nativeBotHosting || nativeBotHosting.status === 'unknown' ? 'Non vérifié' : `${Math.floor(nativeBotHosting.uptimeSeconds / 3600)} h ${Math.floor((nativeBotHosting.uptimeSeconds % 3600) / 60)} m`}</dd></div>
                    <div><dt>Redémarrages</dt><dd>{!nativeBotHosting || nativeBotHosting.status === 'unknown' ? 'Non mesuré' : nativeBotHosting.restartCount}</dd></div>
                  </dl>
                </section>

                <section className="hosting-stats-card">
                  <div className="hosting-card-heading">
                    <div><small>STATISTIQUES</small><h3>Ressources réelles</h3></div>
                    <span>{nativeBotHosting?.measuredAt ? `Mesuré ${new Date(nativeBotHosting.measuredAt).toLocaleTimeString('fr-FR')}` : 'En attente'}</span>
                  </div>
                  <div className="hosting-stats-grid">
                    <article><Cpu size={15} /><span>CPU</span><strong>Non mesuré</strong><small>limite {(nativeBotHosting?.cpuLimitPct ?? 25)}%</small></article>
                    <article><Gauge size={15} /><span>RAM</span><strong>Non mesurée</strong><small>limite {(nativeBotHosting?.memoryLimitMb ?? 128)} Mo</small></article>
                    <article><HardDrive size={15} /><span>Disque</span><strong>Non mesuré</strong><small>limite {(nativeBotHosting?.diskLimitMb ?? 256)} Mo</small></article>
                    <article><Activity size={15} /><span>Événements</span><strong>Non mesuré</strong><small>métriques non fournies par le fournisseur</small></article>
                  </div>
                  <div className="hosting-resource-controls">
                    <label>CPU maximum <output>{hostingCpuLimit}%</output><input type="range" min="1" max="100" value={hostingCpuLimit} onChange={(event) => setHostingCpuLimit(Number(event.target.value))} /></label>
                    <label>RAM maximum <output>{hostingMemoryLimit} Mo</output><input type="range" min="32" max="4096" step="32" value={hostingMemoryLimit} onChange={(event) => setHostingMemoryLimit(Number(event.target.value))} /></label>
                    <label>Disque maximum <output>{hostingDiskLimit} Mo</output><input type="range" min="64" max="10240" step="64" value={hostingDiskLimit} onChange={(event) => setHostingDiskLimit(Number(event.target.value))} /></label>
                    <label className="hosting-network-toggle"><span><b>Réseau restreint</b><small>Limite les accès réseau sortants du bot.</small></span><input type="checkbox" checked={hostingNetworkRestricted} onChange={(event) => setHostingNetworkRestricted(event.target.checked)} /></label>
                    <button type="button" disabled={!nativeBot} onClick={() => void runAction(async () => {
                      await updateFirebaseNativeBotHostingResources(community.id, {
                        cpuLimitPct: hostingCpuLimit,
                        memoryLimitMb: hostingMemoryLimit,
                        diskLimitMb: hostingDiskLimit,
                        networkRestricted: hostingNetworkRestricted,
                      })
                      const dashboard = await fetchFirebaseNativeBotHosting(community.id)
                      setNativeBotHosting(dashboard.hosting)
                      setNativeBotHostLogs(dashboard.logs)
                    })}><Save size={14} /> Appliquer les limites</button>
                  </div>
                </section>
              </div>

              <section className="hosting-console">
                <div className="hosting-card-heading">
                  <div><small>ÉVÉNEMENTS DE CONTRÔLE</small><h3>Journaux d’hébergement</h3></div>
                  <div className="hosting-console-actions">
                    <label><Search size={13} /><input value={hostingLogFilter} onChange={(event) => setHostingLogFilter(event.target.value)} placeholder="Rechercher…" /></label>
                    <button type="button" onClick={async () => {
                      const text = nativeBotHostLogs.map((log) => `${log.createdAt} [${log.level}] ${log.category} ${log.message}`).join('\n')
                      try { await navigator.clipboard.writeText(text) } catch {}
                    }}><Copy size={13} /> Copier</button>
                    <button type="button" onClick={() => {
                      const text = nativeBotHostLogs.map((log) => `${log.createdAt} [${log.level}] ${log.category} ${log.message}`).join('\n')
                      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
                      const url = URL.createObjectURL(blob)
                      const anchor = document.createElement('a')
                      anchor.href = url
                      anchor.download = `novacord-bot-${community.id}-logs.txt`
                      anchor.click()
                      URL.revokeObjectURL(url)
                    }}><Download size={13} /> Télécharger</button>
                    <button type="button" onClick={() => void runAction(async () => {
                      await clearFirebaseNativeBotHostLogs(community.id)
                      setNativeBotHostLogs([])
                    })}><Trash2 size={13} /> Effacer</button>
                  </div>
                </div>
                <div className="hosting-console-output" role="log" aria-live="polite">
                  {nativeBotHostLogs
                    .filter((log) => {
                      const search = hostingLogFilter.trim().toLocaleLowerCase()
                      return !search || `${log.level} ${log.category} ${log.message}`.toLocaleLowerCase().includes(search)
                    })
                    .map((log) => (
                      <article className={`level-${log.level}`} key={log.id}>
                        <time>{new Date(log.createdAt).toLocaleString('fr-FR')}</time>
                        <b>{log.level.toUpperCase()}</b>
                        <span>{log.category}</span>
                        <p>{log.message}</p>
                      </article>
                    ))}
                  {nativeBotHostLogs.length === 0 && <p className="hosting-console-empty">Aucun journal d’hébergement.</p>}
                </div>
              </section>

              {nativeBotHostQuota && (
                <section className="hosting-quota">
                  <Terminal size={16} />
                  <div><strong>Quota du propriétaire</strong><small>{nativeBotHostQuota.botCount} / {nativeBotHostQuota.botCountLimit} bots · {nativeBotHostQuota.tasksPerHour} tâches / heure</small></div>
                  <span>{Math.min(100, Math.round((nativeBotHostQuota.botCount / nativeBotHostQuota.botCountLimit) * 100))}%</span>
                </section>
              )}
              </>
              )}

              {hostingTab === 'files' && (
                <section className="hosting-panel-card">
                  <div className="hosting-card-heading">
                    <div><small>STOCKAGE R2</small><h3>Fichiers persistants</h3></div>
                    <button type="button" onClick={() => void runAction(async () => setHostingFiles(await fetchFirebaseNativeBotHostFiles(community.id)))}><RotateCcw size={13} /> Actualiser</button>
                  </div>
                  <p className="hosting-panel-empty">Ce stockage est conservé dans R2 et synchronisé avec Pterodactyl lorsqu’un adaptateur d’hébergement est configuré.</p>
                  <div className="hosting-files-layout">
                    <aside className="hosting-file-tree">
                      {hostingFiles.map((file) => (
                        <button type="button" key={file.path} className={hostingSelectedFile === file.path ? 'active' : ''} onClick={async () => {
                          setHostingSelectedFile(file.path)
                          if (file.source === 'package') setHostingFileContent('')
                          else {
                            try { setHostingFileContent(await fetchFirebaseNativeBotHostFile(community.id, file.path)) }
                            catch (error) { setHostingFileContent(error instanceof Error ? error.message : 'Impossible de lire le fichier.') }
                          }
                        }}>
                          <span>{file.isDirectory ? '▸' : '•'}</span><b>{file.path}</b><small>{file.size < 1024 ? `${file.size} o` : `${(file.size / 1024).toFixed(1)} Ko`}</small>
                        </button>
                      ))}
                      {hostingFiles.length === 0 && <p>Aucun fichier importé.</p>}
                    </aside>
                    <div className="hosting-file-editor">
                      <header>
                        <strong>{hostingSelectedFile || 'Sélectionne un fichier'}</strong>
                        {hostingFiles.find((file) => file.path === hostingSelectedFile)?.source === 'package' && <small>Archive ZIP : contenu non extrait dans l’éditeur</small>}
                        {hostingSelectedFile && hostingFiles.find((file) => file.path === hostingSelectedFile)?.source !== 'package' && (
                          <button type="button" onClick={() => void runAction(async () => writeFirebaseNativeBotHostFile(community.id, hostingSelectedFile, hostingFileContent))}><Save size={13} /> Enregistrer</button>
                        )}
                      </header>
                      <textarea value={hostingFileContent} onChange={(event) => setHostingFileContent(event.target.value)} readOnly={hostingFiles.find((file) => file.path === hostingSelectedFile)?.source !== 'host'} placeholder="Contenu du fichier sélectionné…" spellCheck={false} />
                    </div>
                  </div>
                </section>
              )}

              {hostingTab === 'databases' && (
                <section className="hosting-panel-card">
                  <div className="hosting-card-heading"><div><small>DONNÉES</small><h3>Bases de données</h3></div></div>
                  <p className="hosting-panel-empty">Aucune base persistante n’est provisionnée. L’hébergement réel devra fournir cette ressource avec des identifiants injectés dans l’environnement.</p>
                </section>
              )}

              {hostingTab === 'schedules' && (
                <section className="hosting-panel-card">
                  <div className="hosting-card-heading"><div><small>AUTOMATISATION</small><h3>Planifications</h3></div></div>
                  <div className="hosting-inline-form">
                    <input value={hostingScheduleName} onChange={(event) => setHostingScheduleName(event.target.value)} placeholder="Nom de la planification" />
                    <input value={hostingScheduleCron} onChange={(event) => setHostingScheduleCron(event.target.value)} placeholder="0 * * * *" />
                    <label><input type="checkbox" checked={hostingScheduleEnabled} onChange={(event) => setHostingScheduleEnabled(event.target.checked)} /> Activée</label>
                    <button type="button" disabled={!hostingScheduleName.trim()} onClick={() => void runAction(async () => {
                      await saveFirebaseNativeBotHostSchedule(community.id, { name: hostingScheduleName.trim(), cronExpression: hostingScheduleCron, payload: {}, enabled: hostingScheduleEnabled })
                      setHostingSchedules(await fetchFirebaseNativeBotHostSchedules(community.id))
                      setHostingScheduleName('')
                    })}><Plus size={13} /> Ajouter</button>
                  </div>
                  <div className="hosting-list">
                    {hostingSchedules.map((schedule) => (
                      <article key={String(schedule.id)}>
                        <div><strong>{String(schedule.name ?? 'Planification')}</strong><span>{String(schedule.cronExpression ?? '')}</span></div>
                        <button type="button" onClick={() => void runAction(async () => {
                          await deleteFirebaseNativeBotHostSchedule(community.id, String(schedule.id))
                          setHostingSchedules(await fetchFirebaseNativeBotHostSchedules(community.id))
                        })}><Trash2 size={13} /> Supprimer</button>
                      </article>
                    ))}
                    {hostingSchedules.length === 0 && <p className="hosting-panel-empty">Aucune planification enregistrée.</p>}
                  </div>
                </section>
              )}

              {hostingTab === 'users' && (
                <section className="hosting-panel-card">
                  <div className="hosting-card-heading"><div><small>ACCÈS</small><h3>Utilisateurs du bot</h3></div></div>
                  <p className="hosting-panel-empty">La gestion de sous-utilisateurs sera disponible lorsque l’orchestrateur aura un modèle d’accès hébergeur.</p>
                </section>
              )}

              {hostingTab === 'backups' && (
                <section className="hosting-panel-card">
                  <div className="hosting-card-heading">
                    <div><small>SAUVEGARDE</small><h3>Archives</h3></div>
                    <button type="button" onClick={() => void runAction(async () => {
                      await createFirebaseNativeBotHostBackup(community.id)
                      setHostingBackups(await fetchFirebaseNativeBotHostBackups(community.id))
                    })}><Download size={13} /> Créer une sauvegarde</button>
                  </div>
                  <div className="hosting-list">
                    {hostingBackups.map((backup) => (
                      <article key={String(backup.id)}>
                        <div><strong>{String(backup.fileName)}</strong><span>{backup.createdAt ? new Date(String(backup.createdAt)).toLocaleString('fr-FR') : ''}</span></div>
                      </article>
                    ))}
                    {hostingBackups.length === 0 && <p className="hosting-panel-empty">Aucune sauvegarde créée.</p>}
                  </div>
                </section>
              )}

              {hostingTab === 'network' && (
                <section className="hosting-panel-card">
                  <div className="hosting-card-heading"><div><small>RÉSEAU</small><h3>Restrictions</h3></div></div>
                  <label className="hosting-network-toggle"><span><b>Réseau sortant restreint</b><small>Appliqué par l’orchestrateur lorsque le processus existe.</small></span><input type="checkbox" checked={hostingNetworkRestricted} onChange={(event) => setHostingNetworkRestricted(event.target.checked)} /></label>
                </section>
              )}

              {hostingTab === 'startup' && (
                <section className="hosting-panel-card">
                  <div className="hosting-card-heading"><div><small>DÉMARRAGE</small><h3>Point d’entrée</h3></div></div>
                  <p className="hosting-panel-empty">Entrypoint détecté : {nativeBotPackage?.entrypoint || 'Aucun package importé'}</p>
                </section>
              )}

              {hostingTab === 'settings' && (
                <section className="hosting-panel-card">
                  <div className="hosting-card-heading"><div><small>PARAMÈTRES</small><h3>Variables d’environnement</h3></div></div>
                  <p className="hosting-panel-empty">Les valeurs sont chiffrées dans NovaCord. Elles ne sont transmises au processus que si l’adaptateur d’hébergement est opérationnel.</p>
                  <div className="hosting-inline-variables">
                    <input value={hostingVariableKey} onChange={(event) => setHostingVariableKey(event.target.value)} placeholder="NOM_VARIABLE" />
                    <input value={hostingVariableValue} type={hostingVariableSecret ? 'password' : 'text'} onChange={(event) => setHostingVariableValue(event.target.value)} placeholder="Valeur" />
                    <label><input type="checkbox" checked={hostingVariableSecret} onChange={(event) => setHostingVariableSecret(event.target.checked)} /> Secret</label>
                    <button type="button" disabled={!hostingVariableKey.trim()} onClick={() => void runAction(async () => {
                      await setFirebaseNativeBotHostVariable(community.id, hostingVariableKey.trim(), hostingVariableValue, hostingVariableSecret)
                      setHostingVariables(await fetchFirebaseNativeBotHostVariables(community.id))
                      setHostingVariableKey('')
                      setHostingVariableValue('')
                    })}><Plus size={13} /> Ajouter</button>
                  </div>
                  <div className="hosting-list">
                    {hostingVariables.map((variable) => (
                      <article key={variable.key}>
                        <div><strong>{variable.key}</strong><span>{variable.secret ? 'Secret masqué' : 'Valeur visible'}</span></div>
                        <button type="button" onClick={() => void runAction(async () => {
                          await deleteFirebaseNativeBotHostVariable(community.id, variable.key)
                          setHostingVariables(await fetchFirebaseNativeBotHostVariables(community.id))
                        })}><Trash2 size={13} /> Supprimer</button>
                      </article>
                    ))}
                    {hostingVariables.length === 0 && <p className="hosting-panel-empty">Aucune variable configurée.</p>}
                  </div>
                </section>
              )}

              {hostingTab === 'activity' && (
                <section className="hosting-panel-card">
                  <div className="hosting-card-heading"><div><small>ACTIVITÉ</small><h3>Événements du bot</h3></div></div>
                  <div className="hosting-console-output">
                    {nativeBotHostLogs.map((log) => (
                      <article className={`level-${log.level}`} key={log.id}>
                        <time>{new Date(log.createdAt).toLocaleString('fr-FR')}</time>
                        <b>{log.level.toUpperCase()}</b>
                        <span>{log.category}</span>
                        <p>{log.message}</p>
                      </article>
                    ))}
                    {nativeBotHostLogs.length === 0 && <p className="hosting-console-empty">Aucune activité enregistrée.</p>}
                  </div>
                </section>
              )}
            </section>
          )}

          {selectedSection === 'channels' && canAccessSection('channels') && (
            <section className="channel-manager">
              <header className="channel-manager-heading">
                <div>
                  <h2>Salons</h2>
                  <p>Organisation, catégories, paramètres et accès des salons.</p>
                </div>
                <div className="channel-manager-actions">
                  {canCreateChannels && <button onClick={() => onCreateChannel('text')}><Hash size={15} /> Salon textuel</button>}
                  {canCreateChannels && <button onClick={() => onCreateChannel('voice')}><Volume2 size={15} /> Salon vocal</button>}
                </div>
              </header>

              <div className="channel-manager-grid">
                <aside className="channel-manager-sidebar">
                  <label className="channel-manager-search">
                    <Search size={14} />
                    <input value={channelSearch} onChange={(event) => setChannelSearch(event.target.value)} placeholder="Rechercher un salon…" />
                  </label>
                  {canManageCategories && (
                    <div className="channel-category-create">
                      <input value={categoryNameDraft} maxLength={64} onChange={(event) => setCategoryNameDraft(event.target.value)} placeholder="Nouvelle catégorie" />
                      <button disabled={!categoryNameDraft.trim()} onClick={createCategory}><Plus size={14} /></button>
                    </div>
                  )}

                  {[{ id: '', name: 'Sans catégorie' }, ...categories].map((category) => {
                    const categoryChannels = visibleChannels.filter((channel) => (channel.categoryId ?? '') === category.id)
                    if (channelSearch.trim() && categoryChannels.length === 0) return null
                    return (
                      <div className="channel-category-block" key={category.id || 'uncategorized'}>
                        <div className="channel-category-heading">
                          <span>{category.name}</span>
                          {category.id && canManageCategories && (
                            <button aria-label={`Supprimer la catégorie ${category.name}`} title="Supprimer la catégorie" onClick={() => onRemoveCategory(category.id)}><Trash2 size={12} /></button>
                          )}
                        </div>
                        <div
                          className="channel-category-drop"
                          onDragOver={(event) => event.preventDefault()}
                        >
                          {categoryChannels.map((channel) => (
                            <button
                              key={channel.id}
                              draggable={canMoveChannels}
                              onDragStart={(event) => event.dataTransfer.setData('text/channel-id', channel.id)}
                              onDragOver={(event) => event.preventDefault()}
                              onDrop={(event) => {
                                event.preventDefault()
                                const draggedId = event.dataTransfer.getData('text/channel-id')
                                if (draggedId) reorderChannel(draggedId, channel.id)
                              }}
                              className={`channel-manager-row ${selectedChannelId === channel.id ? 'selected' : ''}`}
                              onClick={() => setSelectedChannelId(channel.id)}
                            >
                              {channel.type === 'voice' || channel.type === 'private_voice' || channel.type === 'afk'
                                ? <Volume2 size={15} />
                                : <Hash size={15} />}
                              <span>{channel.name}</span>
                              {channel.private && <Shield size={12} />}
                            </button>
                          ))}
                          {category.id && canMoveChannels && (
                            <button
                              className="channel-category-target"
                              onDragOver={(event) => event.preventDefault()}
                              onDrop={(event) => {
                                event.preventDefault()
                                const draggedId = event.dataTransfer.getData('text/channel-id')
                                if (draggedId) moveChannel(draggedId, category.id)
                              }}
                            >
                              Déposer dans cette catégorie
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </aside>

                {selectedChannel ? (
                  <div className="channel-manager-main">
                    <header className="channel-detail-heading">
                      <div>
                        <small>{selectedChannel.type === 'voice' ? 'SALON VOCAL' : 'SALON TEXTUEL'}</small>
                        <h3>{selectedChannel.name}</h3>
                      </div>
                      <span>{community.channels.findIndex((channel) => channel.id === selectedChannel.id) + 1} / {community.channels.length}</span>
                    </header>

                    <div className="channel-detail-tabs">
                      <label>
                        <span>Nom</span>
                        <input value={channelNameDraft} maxLength={64} disabled={!canEditChannels} onChange={(event) => setChannelNameDraft(event.target.value)} />
                      </label>
                      <label>
                        <span>Sujet / description</span>
                        <textarea value={channelTopicDraft} maxLength={1024} disabled={!canEditChannels} onChange={(event) => setChannelTopicDraft(event.target.value)} />
                      </label>
                      <label>
                        <span>Catégorie</span>
                        <select value={channelCategoryDraft} disabled={!canMoveChannels} onChange={(event) => setChannelCategoryDraft(event.target.value)}>
                          <option value="">Sans catégorie</option>
                          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                        </select>
                      </label>
                      <label>
                        <span>Type</span>
                        <select
                          value={selectedChannel.type}
                          disabled={!canEditChannels}
                          onChange={(event) => update({
                            channels: community.channels.map((channel) => channel.id === selectedChannel.id
                              ? { ...channel, type: event.target.value as CommunityChannel['type'] }
                              : channel),
                          })}
                        >
                          <option value="text">Texte général</option>
                          <option value="announcement">Annonces</option>
                          <option value="discussion">Discussion</option>
                          <option value="suggestion">Suggestions</option>
                          <option value="commands">Commandes</option>
                          <option value="forum">Forum</option>
                          <option value="stage">Stage</option>
                          <option value="media">Média</option>
                          <option value="voice">Vocal général</option>
                          <option value="private_voice">Vocal privé</option>
                          <option value="afk">AFK</option>
                        </select>
                      </label>
                    </div>

                    <div className="channel-detail-options">
                      <label><input type="checkbox" checked={Boolean(selectedChannel.nsfw)} disabled={!canEditChannels} onChange={(event) => update({ channels: community.channels.map((channel) => channel.id === selectedChannel.id ? { ...channel, nsfw: event.target.checked } : channel) })} /><span><b>Contenu sensible</b><small>Marquer ce salon comme sensible.</small></span></label>
                      <label><input type="checkbox" checked={Boolean(selectedChannel.private)} disabled={!canEditChannels} onChange={(event) => update({ channels: community.channels.map((channel) => channel.id === selectedChannel.id ? { ...channel, private: event.target.checked } : channel) })} /><span><b>Salon privé</b><small>Restreindre les accès aux rôles ou membres autorisés.</small></span></label>
                      <label><input type="checkbox" checked={selectedChannel.syncPermissions !== false} disabled={!canEditChannels} onChange={(event) => update({ channels: community.channels.map((channel) => channel.id === selectedChannel.id ? { ...channel, syncPermissions: event.target.checked } : channel) })} /><span><b>Synchroniser avec la catégorie</b><small>Les permissions suivent celles de la catégorie.</small></span></label>
                    </div>

                    <div className="channel-advanced-grid">
                      <label><span>Mode lent (secondes)</span><input type="number" min={0} max={21600} disabled={!canEditChannels} value={selectedChannel.slowmodeSeconds ?? 0} onChange={(event) => update({ channels: community.channels.map((channel) => channel.id === selectedChannel.id ? { ...channel, slowmodeSeconds: Math.max(0, Math.min(21600, Number(event.target.value) || 0)) } : channel) })} /></label>
                      {(selectedChannel.type.includes('voice') || selectedChannel.type === 'afk') && (
                        <>
                          <label><span>Limite d’utilisateurs</span><input type="number" min={0} max={99} disabled={!canEditChannels} value={selectedChannel.userLimit ?? 0} onChange={(event) => update({ channels: community.channels.map((channel) => channel.id === selectedChannel.id ? { ...channel, userLimit: Math.max(0, Math.min(99, Number(event.target.value) || 0)) } : channel) })} /></label>
                          <label><span>Débit audio (kbps)</span><input type="number" min={8} max={384} step={8} disabled={!canEditChannels} value={selectedChannel.bitrate ?? 64} onChange={(event) => update({ channels: community.channels.map((channel) => channel.id === selectedChannel.id ? { ...channel, bitrate: Math.max(8, Math.min(384, Number(event.target.value) || 64)) } : channel) })} /></label>
                        </>
                      )}
                    </div>

                    {canViewChannelPermissions && (
                      <div className="channel-permissions-editor">
                        <header className="channel-permissions-heading">
                          <div><h4>Permissions du salon</h4><p>Configure chaque rôle ou membre avec précision.</p></div>
                          {channelPermissionDirty && <span className="channel-permission-unsaved"><i /> Modifications non enregistrées</span>}
                        </header>
                        {(() => {
                          const permissionTargets = [
                            ...[community.roles.find((role) => role.name === '@everyone'), ...community.roles.filter((role) => role.name !== '@everyone')]
                              .filter((role): role is Role => Boolean(role))
                              .map((role) => ({ id: role.id, type: 'role' as const, name: role.name, subtitle: 'Rôle', color: role.color })),
                            ...members.map((member) => ({ id: member.uid, type: 'member' as const, name: member.displayName, subtitle: `@${member.username}`, color: '#806cff' })),
                          ]
                          const states = permissionTargets.flatMap((target) =>
                            channelPermissionOptions.map(([key]) => getDraftPermissionState(channelPermissionDraft ?? [], target.id, target.type, key)),
                          )
                          const allowedCount = states.filter((state) => state === 'allow').length
                          const deniedCount = states.filter((state) => state === 'deny').length
                          const neutralCount = states.filter((state) => state === 'inherit').length
                          const categoryLabels: Record<'general' | 'channels' | 'messages' | 'members' | 'moderation' | 'voice' | 'advanced', string> = {
                            general: 'Général',
                            channels: 'Salons',
                            messages: 'Messages',
                            members: 'Membres',
                            moderation: 'Modération',
                            voice: 'Vocal',
                            advanced: 'Fonctionnalités avancées',
                          }
                          const getCategory = (key: string): 'general' | 'channels' | 'messages' | 'members' | 'moderation' | 'voice' | 'advanced' =>
                            key.startsWith('channel.') ? (key === 'channel.view' || key === 'channel.connect' ? 'general' : 'channels')
                              : key.startsWith('message') || key.startsWith('messages') ? 'messages'
                                : key.startsWith('members') ? 'members'
                                  : key.startsWith('voice') ? 'voice'
                                    : key.includes('ban') || key.includes('kick') || key.includes('timeout') || key.includes('delete') ? 'moderation'
                                      : 'advanced'
                          const visibleOptions = channelPermissionOptions.filter(([key, label]) => {
                            const matchesSearch = `${label} ${key}`.toLocaleLowerCase().includes(channelPermissionSearch.trim().toLocaleLowerCase())
                            const categoryMatches = channelPermissionCategory === 'all' || getCategory(key) === channelPermissionCategory
                            return matchesSearch && categoryMatches
                          })
                          return (
                            <>
                              <div className="channel-permission-summary" aria-label="Résumé des permissions">
                                <article className="allow"><span>Autorisées</span><strong>{allowedCount}</strong></article>
                                <article className="deny"><span>Refusées</span><strong>{deniedCount}</strong></article>
                                <article className="inherit"><span>Neutres</span><strong>{neutralCount}</strong></article>
                                <article><span>Total</span><strong>{states.length}</strong></article>
                              </div>
                              <div className="channel-permission-controls">
                                <label className="channel-permission-search"><Search size={16} /><input value={channelPermissionSearch} onChange={(event) => setChannelPermissionSearch(event.target.value)} placeholder="Rechercher une permission…" /></label>
                                <div className="channel-permission-filter-row">
                                  <select value={channelPermissionFilter} onChange={(event) => setChannelPermissionFilter(event.target.value as typeof channelPermissionFilter)} aria-label="Filtrer les permissions">
                                    <option value="all">Toutes les permissions</option>
                                    <option value="allow">Autorisées</option>
                                    <option value="deny">Refusées</option>
                                    <option value="inherit">Neutres</option>
                                    <option value="modified">Modifiées récemment</option>
                                  </select>
                                  <select value={channelPermissionCategory} onChange={(event) => setChannelPermissionCategory(event.target.value as typeof channelPermissionCategory)} aria-label="Filtrer par catégorie">
                                    <option value="all">Toutes les catégories</option>
                                    {Object.entries(categoryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                                  </select>
                                </div>
                              </div>
                              <div className="channel-permission-target-tabs" role="tablist" aria-label="Cible des permissions">
                                {permissionTargets.map((target) => (
                                  <button
                                    type="button"
                                    role="tab"
                                    aria-selected={channelPermissionTargetKey === `${target.type}:${target.id}`}
                                    className={channelPermissionTargetKey === `${target.type}:${target.id}` ? 'active' : ''}
                                    onClick={() => setChannelPermissionTargetKey(`${target.type}:${target.id}`)}
                                    key={`${target.type}:${target.id}`}
                                  >
                                    {target.name}
                                  </button>
                                ))}
                              </div>
                              <div className="channel-permission-targets">
                                {permissionTargets.filter((target) => channelPermissionTargetKey
                                  ? channelPermissionTargetKey === `${target.type}:${target.id}`
                                  : target.type === 'role'
                                ).map((target) => {
                                  return (
                                    <section className="channel-permission-target" key={`${target.type}-${target.id}`}>
                                      <header>
                                        <span className="channel-permission-target-avatar" style={{ backgroundColor: target.color }}>{target.name.slice(0, 2).toUpperCase()}</span>
                                        <span><b>{target.name}</b><small>{target.subtitle}</small></span>
                                      </header>
                                      {(['general', 'channels', 'messages', 'members', 'moderation', 'voice', 'advanced'] as const).map((category) => {
                                        const categoryOptions = visibleOptions.filter(([key]) => getCategory(key) === category)
                                        if (!categoryOptions.length) return null
                                        const configuredCount = categoryOptions.filter(([key]) => {
                                          const state = getDraftPermissionState(channelPermissionDraft ?? [], target.id, target.type, key)
                                          return state !== 'inherit'
                                        }).length
                                        return (
                                          <details className="channel-permission-category" open={channelPermissionSearch.trim().length > 0 || channelPermissionCategory !== 'all'}>
                                            <summary>
                                              <span><b>{categoryLabels[category]}</b><small>{configuredCount} permission(s) configurée(s)</small></span>
                                              <ChevronDown size={15} />
                                            </summary>
                                            <div>
                                              {categoryOptions.map(([key, label]) => {
                                                const state = getDraftPermissionState(channelPermissionDraft ?? [], target.id, target.type, key)
                                                if (channelPermissionFilter !== 'all' && (
                                                  channelPermissionFilter === 'modified'
                                                    ? getDraftPermissionState(channelPermissionBaseline ?? [], target.id, target.type, key) === state
                                                    : state !== channelPermissionFilter
                                                )) return null
                                                return (
                                                  <div className="channel-permission-card" key={key}>
                                                    <div className="channel-permission-card-copy">
                                                      <b>{label}</b>
                                                      <small>{key.startsWith('channel.') ? 'Détermine l’accès et la gestion de ce salon.' : key.startsWith('voice.') ? 'Détermine le comportement vocal dans ce salon.' : 'Détermine les actions disponibles dans ce salon.'}</small>
                                                    </div>
                                                    <div className="channel-permission-states" role="group" aria-label={`État de ${label}`}>
                                                      {(['allow', 'deny', 'inherit'] as const).map((nextState) => (
                                                        <button
                                                          type="button"
                                                          key={nextState}
                                                          disabled={!canEditChannelPermissions}
                                                          className={`channel-permission-state ${nextState}${state === nextState ? ' active' : ''}`}
                                                          aria-pressed={state === nextState}
                                                          onClick={() => setChannelOverwrite(target.id, target.type, key, nextState)}
                                                        >
                                                          <span>{nextState === 'allow' ? '✓' : nextState === 'deny' ? '×' : '—'}</span>
                                                          <b>{nextState === 'allow' ? 'Autorisé' : nextState === 'deny' ? 'Refusé' : 'Neutre'}</b>
                                                        </button>
                                                      ))}
                                                    </div>
                                                  </div>
                                                )
                                              })}
                                            </div>
                                          </details>
                                        )
                                      })}
                                    </section>
                                  )
                                })}
                              </div>
                              <div className="channel-permission-actions">
                                <button type="button" className="secondary" disabled={!channelPermissionDirty} onClick={cancelChannelPermissionDraft}><RotateCcw size={15} /> Annuler</button>
                                <button type="button" className="danger" disabled={!canEditChannelPermissions} onClick={resetChannelPermissionDraft}><Trash2 size={15} /> Réinitialiser</button>
                                <button type="button" className="save" disabled={!channelPermissionDirty || !canEditChannelPermissions} onClick={() => void saveChannelPermissionDraft()}><Save size={15} /> Enregistrer</button>
                              </div>
                            </>
                          )
                        })()}
                      </div>
                    )}

                    {!canViewChannelPermissions && (
                      <footer className="channel-detail-actions">
                        {canDuplicateChannels && <button onClick={() => duplicateChannel(selectedChannel.id)}><Copy size={14} /> Dupliquer</button>}
                        {canDeleteChannels && <button className="danger" onClick={() => removeChannel(selectedChannel.id)}><Trash2 size={14} /> Supprimer</button>}
                        {canEditChannels && <button
                          className={channelPreviewOpen ? 'active' : ''}
                          onClick={() => setChannelPreviewOpen((open) => !open)}
                        ><Search size={14} /> Aperçu</button>}
                        {canEditChannels && <button className="save" onClick={saveSelectedChannel} disabled={!channelNameDraft.trim()}><Save size={14} /> Enregistrer</button>}
                      </footer>
                    )}

                    {channelPreviewOpen && (
                      <div className="channel-preview">
                        <span>Aperçu</span>
                        <b>{channelNameDraft || selectedChannel.name}</b>
                        <p>{channelTopicDraft || 'Aucune description.'}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="channel-manager-empty">Sélectionnez un salon pour afficher ses paramètres.</div>
                )}
              </div>
            </section>
          )}

          {selectedSection === 'welcome' && canAccessSection('welcome') && (
            <section className="server-settings-card server-configuration-section">
              <div className="server-settings-card-heading">
                <div><h2>Bienvenue</h2><p>Variables : {'{user}'}, {'{username}'}, {'{server}'}, {'{memberCount}'}</p></div>
              </div>
              {(() => {
                const welcome = settingRecord('welcomeSettings')
                const enabled = welcome.enabled === true
                return (
                  <>
                    <label className="permission-option"><span><b>Système de bienvenue</b><small>Envoyer un message lorsqu’un nouveau membre rejoint.</small></span><input type="checkbox" checked={enabled} onChange={(event) => updateServerSetting('welcomeSettings', { ...welcome, enabled: event.target.checked })} /></label>
                    <label className="server-settings-field"><span>Titre</span><input disabled={!enabled} value={String(welcome.title ?? '')} maxLength={120} onChange={(event) => updateServerSetting('welcomeSettings', { ...welcome, title: event.target.value })} /></label>
                    <label className="server-settings-field"><span>Description</span><textarea disabled={!enabled} value={String(welcome.description ?? '')} maxLength={2000} onChange={(event) => updateServerSetting('welcomeSettings', { ...welcome, description: event.target.value })} /></label>
                    <label className="server-settings-field"><span>Salon de destination</span><select disabled={!enabled} value={String(welcome.channelId ?? '')} onChange={(event) => updateServerSetting('welcomeSettings', { ...welcome, channelId: event.target.value })}><option value="">Choisir un salon</option>{community.channels.filter((channel) => channel.type === 'text').map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}</select></label>
                    <label className="server-settings-field"><span>Couleur d’accentuation</span><input disabled={!enabled} type="color" value={String(welcome.accentColor ?? '#806cff')} onChange={(event) => updateServerSetting('welcomeSettings', { ...welcome, accentColor: event.target.value })} /></label>
                    <label className="permission-option"><span><b>Afficher l’avatar</b><small>Afficher la photo du nouveau membre.</small></span><input type="checkbox" disabled={!enabled} checked={welcome.showAvatar !== false} onChange={(event) => updateServerSetting('welcomeSettings', { ...welcome, showAvatar: event.target.checked })} /></label>
                    <div className="server-configuration-preview"><small>APERÇU</small><b>{String(welcome.title ?? 'Bienvenue')}</b><p>{String(welcome.description ?? 'Bienvenue sur le serveur.')}</p></div>
                  </>
                )
              })()}
              <footer className="server-configuration-actions"><button onClick={saveServerSettings} disabled={actionLoading}><Save size={14} /> Enregistrer</button></footer>
            </section>
          )}

          {selectedSection === 'farewell' && canAccessSection('farewell') && (
            <section className="server-settings-card server-configuration-section">
              <div className="server-settings-card-heading"><div><h2>Au revoir</h2><p>Configurer le message envoyé après le départ d’un membre.</p></div></div>
              {(() => {
                const farewell = settingRecord('farewellSettings')
                return (
                  <>
                    <label className="permission-option"><span><b>Système au revoir</b><small>Activer la publication des départs.</small></span><input type="checkbox" checked={farewell.enabled === true} onChange={(event) => updateServerSetting('farewellSettings', { ...farewell, enabled: event.target.checked })} /></label>
                    <label className="server-settings-field"><span>Message</span><textarea value={String(farewell.message ?? '')} maxLength={2000} onChange={(event) => updateServerSetting('farewellSettings', { ...farewell, message: event.target.value })} /></label>
                    <label className="server-settings-field"><span>Salon</span><select value={String(farewell.channelId ?? '')} onChange={(event) => updateServerSetting('farewellSettings', { ...farewell, channelId: event.target.value })}><option value="">Choisir un salon</option>{community.channels.filter((channel) => channel.type === 'text').map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}</select></label>
                    <div className="server-configuration-preview"><small>APERÇU</small><p>{String(farewell.message ?? '{username} a quitté {server}.')}</p></div>
                  </>
                )
              })()}
              <footer className="server-configuration-actions"><button onClick={saveServerSettings} disabled={actionLoading}><Save size={14} /> Enregistrer</button></footer>
            </section>
          )}

          {selectedSection === 'suggestions' && canAccessSection('suggestions') && (
            <section className="server-settings-card server-configuration-section">
              <div className="server-settings-card-heading"><div><h2>Suggestions</h2><p>Suggestions, votes, commentaires et statuts.</p></div></div>
              {(() => {
                const suggestionSettings = settingRecord('suggestionSettings')
                return (
                  <>
                    <label className="permission-option"><span><b>Suggestions activées</b><small>Permettre la publication de suggestions.</small></span><input type="checkbox" checked={suggestionSettings.enabled === true} onChange={(event) => updateServerSetting('suggestionSettings', { ...suggestionSettings, enabled: event.target.checked })} /></label>
                    <label className="server-settings-field"><span>Message d’accueil</span><textarea value={String(suggestionSettings.welcomeMessage ?? '')} maxLength={2000} onChange={(event) => updateServerSetting('suggestionSettings', { ...suggestionSettings, welcomeMessage: event.target.value })} /></label>
                    <label className="server-settings-field"><span>Salon</span><select value={String(suggestionSettings.channelId ?? '')} onChange={(event) => updateServerSetting('suggestionSettings', { ...suggestionSettings, channelId: event.target.value })}><option value="">Choisir un salon</option>{community.channels.filter((channel) => channel.type === 'text').map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}</select></label>
                    <div className="server-configuration-grid">
                      <label className="permission-option"><span><b>Votes positifs</b></span><input type="checkbox" checked={suggestionSettings.positiveVotes !== false} onChange={(event) => updateServerSetting('suggestionSettings', { ...suggestionSettings, positiveVotes: event.target.checked })} /></label>
                      <label className="permission-option"><span><b>Votes négatifs</b></span><input type="checkbox" checked={suggestionSettings.negativeVotes !== false} onChange={(event) => updateServerSetting('suggestionSettings', { ...suggestionSettings, negativeVotes: event.target.checked })} /></label>
                      <label className="permission-option"><span><b>Commentaires</b></span><input type="checkbox" checked={suggestionSettings.commentsEnabled !== false} onChange={(event) => updateServerSetting('suggestionSettings', { ...suggestionSettings, commentsEnabled: event.target.checked })} /></label>
                      <label className="permission-option"><span><b>Notifications</b></span><input type="checkbox" checked={suggestionSettings.notificationsEnabled !== false} onChange={(event) => updateServerSetting('suggestionSettings', { ...suggestionSettings, notificationsEnabled: event.target.checked })} /></label>
                    </div>
                  </>
                )
              })()}
              {settingRecord('suggestionSettings').enabled === true && (
                <form className="server-suggestion-create" onSubmit={(event) => {
                  event.preventDefault()
                  if (!suggestionTitle.trim() || !suggestionDescription.trim()) return
                  void createFirebaseCommunitySuggestion(community.id, suggestionTitle.trim(), suggestionDescription.trim())
                    .then((suggestion) => {
                      setSuggestions((current) => [suggestion, ...current])
                      setSuggestionTitle('')
                      setSuggestionDescription('')
                    })
                    .catch((error) => setSettingsError(error instanceof Error ? error.message : 'Impossible de publier la suggestion.'))
                }}>
                  <input value={suggestionTitle} maxLength={120} onChange={(event) => setSuggestionTitle(event.target.value)} placeholder="Titre de la suggestion" />
                  <textarea value={suggestionDescription} maxLength={3000} onChange={(event) => setSuggestionDescription(event.target.value)} placeholder="Décris ton idée…" />
                  <button type="submit" disabled={!suggestionTitle.trim() || !suggestionDescription.trim()}><Plus size={14} /> Publier</button>
                </form>
              )}
              <div className="server-suggestion-list">
                {suggestions.map((suggestion) => (
                  <article key={suggestion.id}>
                    <div><strong>{suggestion.title}</strong><b className={`ticket-status ${suggestion.status}`}>{suggestion.status}</b></div>
                    <p>{suggestion.description}</p>
                    <footer>
                      <button onClick={() => void voteFirebaseCommunitySuggestion(community.id, suggestion.id, 1)}>▲ {suggestion.positiveVotes}</button>
                      <button onClick={() => void voteFirebaseCommunitySuggestion(community.id, suggestion.id, -1)}>▼ {suggestion.negativeVotes}</button>
                      <select value={suggestion.status} onChange={(event) => void updateFirebaseCommunitySuggestionStatus(community.id, suggestion.id, event.target.value as 'pending' | 'accepted' | 'rejected' | 'progress' | 'completed')}>
                        <option value="pending">En attente</option><option value="accepted">Acceptée</option><option value="rejected">Refusée</option><option value="progress">En cours</option><option value="completed">Terminée</option>
                      </select>
                    </footer>
                  </article>
                ))}
                {suggestions.length === 0 && <p className="server-settings-note">Aucune suggestion publiée.</p>}
              </div>
              <footer className="server-configuration-actions"><button onClick={saveServerSettings} disabled={actionLoading}><Save size={14} /> Enregistrer</button></footer>
            </section>
          )}

          {selectedSection === 'logs' && canAccessSection('logs') && (
            <section className="server-settings-card server-configuration-section">
              <div className="server-settings-card-heading"><div><h2>Logs</h2><p>Choisissez les événements enregistrés et leur espace de destination.</p></div></div>
              {(() => {
                const logSettings = settingRecord('logSettings')
                const categories = typeof logSettings.categories === 'object' && logSettings.categories !== null && !Array.isArray(logSettings.categories)
                  ? logSettings.categories as Record<string, unknown>
                  : {}
                const labels: Record<string, string> = {
                  memberJoin: 'Connexions des membres', memberLeave: 'Déconnexions', messageDeleted: 'Messages supprimés',
                  messageEdited: 'Messages modifiés', profileChanged: 'Profils modifiés', roleChanged: 'Rôles modifiés',
                  permissionChanged: 'Permissions modifiées', channelChanged: 'Espaces modifiés', settingsChanged: 'Paramètres modifiés',
                  moderation: 'Modération', ticket: 'Tickets', suggestion: 'Suggestions', administrative: 'Actions administratives',
                }
                return (
                  <>
                    <label className="permission-option"><span><b>Journalisation activée</b></span><input type="checkbox" checked={logSettings.enabled === true} onChange={(event) => updateServerSetting('logSettings', { ...logSettings, enabled: event.target.checked })} /></label>
                    <label className="server-settings-field"><span>Salon des logs</span><select value={String(logSettings.channelId ?? '')} onChange={(event) => updateServerSetting('logSettings', { ...logSettings, channelId: event.target.value })}><option value="">Choisir un salon</option>{community.channels.filter((channel) => channel.type === 'text').map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}</select></label>
                    <label className="server-settings-field"><span>Durée de conservation (jours)</span><input type="number" min={1} max={365} value={Number(logSettings.retentionDays ?? 30)} onChange={(event) => updateServerSetting('logSettings', { ...logSettings, retentionDays: Math.min(365, Math.max(1, Number(event.target.value) || 30)) })} /></label>
                    <div className="server-configuration-grid">
                      {Object.entries(labels).map(([key, label]) => (
                        <label className="permission-option" key={key}><span><b>{label}</b></span><input type="checkbox" checked={categories[key] !== false} onChange={(event) => updateServerSetting('logSettings', { ...logSettings, categories: { ...categories, [key]: event.target.checked } })} /></label>
                      ))}
                    </div>
                  </>
                )
              })()}
              <footer className="server-configuration-actions"><button onClick={saveServerSettings} disabled={actionLoading}><Save size={14} /> Enregistrer</button></footer>
            </section>
          )}

          {selectedSection === 'moderation' && canAccessSection('moderation') && (
            <section className="server-settings-card server-configuration-section">
              <div className="server-settings-card-heading"><div><h2>Modération</h2><p>Outils, sanctions, filtres et protection anti-abus.</p></div></div>
              {(() => {
                const moderation = settingRecord('moderationSettings')
                return (
                  <div className="server-configuration-grid">
                    {[
                      ['enabled', 'Outils de modération'],
                      ['warningsEnabled', 'Avertissements'],
                      ['sanctionsEnabled', 'Sanctions'],
                      ['spamProtection', 'Protection anti-spam'],
                      ['suspiciousLinkProtection', 'Liens suspects'],
                      ['abuseProtection', 'Protection anti-abus'],
                    ].map(([key, label]) => (
                      <label className="permission-option" key={key}><span><b>{label}</b></span><input type="checkbox" checked={moderation[key] === true} onChange={(event) => updateServerSetting('moderationSettings', { ...moderation, [key]: event.target.checked })} /></label>
                    ))}
                  </div>
                )
              })()}
              <footer className="server-configuration-actions"><button onClick={saveServerSettings} disabled={actionLoading}><Save size={14} /> Enregistrer</button></footer>
            </section>
          )}

          {selectedSection === 'automation' && canAccessSection('automation') && (
            <section className="server-settings-card server-configuration-section">
              <div className="server-settings-card-heading"><div><h2>Automatisation</h2><p>Messages, réponses et règles automatiques.</p></div></div>
              {(() => {
                const automation = settingRecord('automationSettings')
                return (
                  <div className="server-configuration-grid">
                    <label className="permission-option"><span><b>Automatisation activée</b></span><input type="checkbox" checked={automation.enabled === true} onChange={(event) => updateServerSetting('automationSettings', { ...automation, enabled: event.target.checked })} /></label>
                    <label className="permission-option"><span><b>Réponses automatiques</b></span><input type="checkbox" checked={automation.autoRepliesEnabled === true} onChange={(event) => updateServerSetting('automationSettings', { ...automation, autoRepliesEnabled: event.target.checked })} /></label>
                    <label className="permission-option"><span><b>Messages programmés</b></span><input type="checkbox" checked={automation.scheduledMessagesEnabled === true} onChange={(event) => updateServerSetting('automationSettings', { ...automation, scheduledMessagesEnabled: event.target.checked })} /></label>
                    <label className="permission-option"><span><b>Notifications personnalisées</b></span><input type="checkbox" checked={automation.notificationsEnabled !== false} onChange={(event) => updateServerSetting('automationSettings', { ...automation, notificationsEnabled: event.target.checked })} /></label>
                  </div>
                )
              })()}
              <footer className="server-configuration-actions"><button onClick={saveServerSettings} disabled={actionLoading}><Save size={14} /> Enregistrer</button></footer>
            </section>
          )}

          {selectedSection === 'security' && canAccessSection('security') && (
            <section className="server-settings-card server-configuration-section">
              <div className="server-settings-card-heading"><div><h2>Sécurité</h2><p>Protection anti-spam, anti-flood et accès administratifs.</p></div></div>
              {(() => {
                const security = settingRecord('securitySettings')
                return (
                  <>
                    <div className="server-configuration-grid">
                      {[
                        ['antiSpam', 'Protection anti-spam'],
                        ['antiFlood', 'Protection anti-flood'],
                        ['suspiciousBehaviorDetection', 'Détection des comportements suspects'],
                        ['administrativeAccessRestricted', 'Accès administratifs restreints'],
                        ['sensitiveAccessLog', 'Journal des accès sensibles'],
                      ].map(([key, label]) => (
                        <label className="permission-option" key={key}><span><b>{label}</b></span><input type="checkbox" checked={security[key] === true} onChange={(event) => updateServerSetting('securitySettings', { ...security, [key]: event.target.checked })} /></label>
                      ))}
                    </div>
                    <label className="server-settings-field"><span>Limite de tentatives</span><input type="number" min={1} max={100} value={Number(security.accessAttemptLimit ?? 5)} onChange={(event) => updateServerSetting('securitySettings', { ...security, accessAttemptLimit: Math.min(100, Math.max(1, Number(event.target.value) || 5)) })} /></label>
                  </>
                )
              })()}
              <footer className="server-configuration-actions"><button onClick={saveServerSettings} disabled={actionLoading}><Save size={14} /> Enregistrer</button></footer>
            </section>
          )}

          {selectedSection === 'tickets' && canAccessSection('tickets') && (
            <section className="support-dashboard">
              <header className="support-dashboard-heading">
                <div><small>TICKET SUPPORT</small><h2>Tableau de bord</h2></div>
              </header>
              <div className="support-dashboard-cards">
                {[
                  ['Ouverts', supportDashboard.open],
                  ['En attente', supportDashboard.waiting],
                  ['Fermés', supportDashboard.closed],
                  ['Attribués', supportDashboard.assigned],
                  ['Non pris', supportDashboard.unclaimed],
                ].map(([label, value]) => (
                  <article key={String(label)}><strong>{String(value ?? 0)}</strong><span>{String(label)}</span></article>
                ))}
              </div>
              <div className="support-ticket-list">
                {supportTickets.map((ticket) => (
                  <article key={ticket.id}>
                    <div><strong>{ticket.humanId}</strong><span>{ticket.category}</span></div>
                    <h3><button onClick={() => void openSupportTicket(ticket.id)}>{ticket.title}</button></h3>
                    <p>{ticket.description}</p>
                    {ticket.category === 'Signalement' && (
                      <div className="server-settings-note">
                        <strong>Signalement</strong>
                        <span>Signalé par : {ticket.reporterUid}</span>
                        <span>Membre visé : {ticket.targetUid}</span>
                        {ticket.reportReason && <span>Motif : {ticket.reportReason}</span>}
                      </div>
                    )}
                    <footer>
                      <b className={`ticket-status ${ticket.status}`}>{ticket.status}</b>
                      {ticket.assignedUid
                        ? <span>Attribué à {ticket.assignedUid.slice(0, 12)}</span>
                        : <button onClick={() => void ticketFirebaseSupportAction(community.id, ticket.id, 'claim-ticket').then(() => {
                            setSupportTickets((current) => current.map((item) => item.id === ticket.id
                              ? { ...item, status: 'claimed', assignedUid: currentUid }
                              : item))
                          })}>Prendre en charge</button>}
                      {ticket.category === 'Signalement' && ticket.targetUid && ticket.status !== 'closed' && (
                        <>
                          <button onClick={() => void ticketFirebaseSupportAction(community.id, ticket.id, 'remove-reported-profile-assets', { removeAvatar: true, removeBanner: false })}>
                            Retirer la PDP
                          </button>
                          <button onClick={() => void ticketFirebaseSupportAction(community.id, ticket.id, 'remove-reported-profile-assets', { removeAvatar: false, removeBanner: true })}>
                            Retirer la bannière
                          </button>
                        </>
                      )}
                      {ticket.status !== 'closed'
                        ? <button disabled={!supportTicketResolution.trim()} onClick={() => void ticketFirebaseSupportAction(community.id, ticket.id, 'close-ticket', { resolutionDetails: supportTicketResolution.trim() }).then(() => {
                            setSupportTickets((current) => current.map((item) => item.id === ticket.id
                              ? { ...item, status: 'closed', closedAt: new Date().toISOString(), closedByUid: currentUid }
                              : item))
                            setSupportTicketResolution('')
                          })}>Fermer</button>
                        : <button onClick={() => void ticketFirebaseSupportAction(community.id, ticket.id, 'reopen-ticket').then(() => {
                            setSupportTickets((current) => current.map((item) => item.id === ticket.id
                              ? { ...item, status: 'open', closedAt: null, closedByUid: null }
                              : item))
                          })}>Rouvrir</button>}
                      <button className="danger-button" onClick={async () => {
                        if (!window.confirm(`Supprimer définitivement le ticket ${ticket.humanId} ?`)) return
                        try {
                          await ticketFirebaseSupportAction(community.id, ticket.id, 'delete-ticket')
                          setSupportTickets((current) => current.filter((item) => item.id !== ticket.id))
                          if (selectedSupportTicketId === ticket.id) setSelectedSupportTicketId('')
                        } catch (error) {
                          setSettingsError(error instanceof Error ? error.message : 'Impossible de supprimer ce ticket.')
                        }
                      }}>Supprimer</button>
                    </footer>
                  </article>
                ))}
                {supportTickets.length === 0 && <p className="server-settings-note">Aucun ticket enregistré.</p>}
              </div>
              {selectedSupportTicketId && (
                <div className="support-ticket-detail">
                  <header><strong>Conversation du ticket</strong></header>
                  <div className="support-ticket-reply">
                    <input value={supportTicketResolution} maxLength={2000} onChange={(event) => setSupportTicketResolution(event.target.value)} placeholder="Décision ou motif de clôture (obligatoire)…" />
                  </div>
                  <div className="support-ticket-messages">
                    {supportTicketMessages.map((message) => (
                      <article key={message.id}>
                        <small>{message.senderUid.slice(0, 12)} · {new Date(message.createdAt).toLocaleString('fr-FR')}</small>
                        {message.isInternal && <b>Note interne</b>}
                        <p>{message.body}</p>
                      </article>
                    ))}
                  </div>
                  <div className="support-ticket-reply">
                    <input value={supportTicketReply} maxLength={5000} onChange={(event) => setSupportTicketReply(event.target.value)} placeholder="Répondre au ticket…" />
                    <button disabled={!supportTicketReply.trim()} onClick={() => void sendSupportTicketReply()}>Envoyer</button>
                  </div>
                </div>
              )}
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
              <div className="server-profile-boost-perks">
                <article className={boostStatus.count >= 3 ? 'active' : ''}>
                  <div className="server-profile-perk-preview"><span>{community.tag || 'GGEZ'}</span></div>
                  <div><strong>Tag du serveur</strong><small>{boostStatus.count >= 3 ? 'Avantage disponible' : 'Débloqué à 3 boosts'}</small></div>
                </article>
                <article className={boostStatus.count >= 2 ? 'active' : ''}>
                  <div className="server-profile-perk-preview server-profile-perk-badges"><i>◈</i><i>◆</i><i>✦</i></div>
                  <div><strong>Packs de badges</strong><small>{boostStatus.count >= 2 ? 'Avantage disponible' : 'Débloqué à 2 boosts'}</small></div>
                </article>
                <article className={boostStatus.count >= 3 ? 'active' : ''}>
                  <div className="server-profile-perk-preview server-profile-perk-roles"><b>W</b><strong>Wumpus</strong></div>
                  <div><strong>Styles de rôles</strong><small>{boostStatus.count >= 3 ? 'Avantage disponible' : 'Débloqué à 3 boosts'}</small></div>
                </article>
              </div>
              <label className="server-settings-field server-tag-field">
                <span>Tag (4 caractères maximum)</span>
                <div>
                  <input
                    disabled={!canCustomizeServer || boostStatus.count < 3}
                    maxLength={4}
                    value={community.tag ?? ''}
                    onChange={(event) => update({ tag: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
                    placeholder={boostStatus.count >= 3 ? 'Ex. GGEZ' : 'Nécessite 3 boosts'}
                  />
                  <span className={boostStatus.count >= 3 ? 'server-tag-status active' : 'server-tag-status'}>
                    {boostStatus.count >= 3 ? 'Disponible' : `${Math.max(0, 3 - boostStatus.count)} boost${3 - boostStatus.count === 1 ? '' : 's'} requis`}
                  </span>
                </div>
              </label>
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
              <div className="server-boost-perks">
                {COMMUNITY_BOOST_PERKS.map((perk) => {
                  const key = perk.id === 'server-tag'
                    ? 'serverTag'
                    : perk.id === 'badge-pack'
                      ? 'badgePack'
                      : 'roleStyles'
                  const unlocked = boostStatus.count >= perk.requiredBoosts
                  const active = Boolean(community.boostPerks?.[key])
                  return (
                    <article key={perk.id} className={active ? 'active' : ''}>
                      {perk.id === 'server-tag' && <div className="boost-perk-tag-preview"><span>{community.tag || 'GGEZ'}</span></div>}
                      {perk.id === 'badge-pack' && <div className="boost-perk-badge-preview"><span>◈</span><span>◆</span><span>✦</span></div>}
                      {perk.id === 'role-styles' && (
                        <div className="boost-perk-role-preview">
                          <span className="boost-role-avatar">W</span>
                          <strong>Wumpus</strong>
                        </div>
                      )}
                      <div className="server-boost-tier-heading">
                        <strong>{perk.title}</strong>
                        <span>{perk.requiredBoosts} boosts requis</span>
                      </div>
                      <p>{perk.description}</p>
                      {perk.id === 'role-styles' && <small className="boost-perk-expiry">Expire le 05/12</small>}
                      {canManageServerSettings
                        ? <button
                            disabled={actionLoading || !unlocked || active}
                            onClick={() => update({
                              boostPerks: {
                                serverTag: community.boostPerks?.serverTag ?? false,
                                badgePack: community.boostPerks?.badgePack ?? false,
                                roleStyles: community.boostPerks?.roleStyles ?? false,
                                [key]: true,
                              },
                            })}
                          >
                            {active ? 'Actif' : unlocked ? 'Activer' : `Encore ${perk.requiredBoosts - boostStatus.count} boost${perk.requiredBoosts - boostStatus.count === 1 ? '' : 's'}`}
                          </button>
                        : <span className="server-boost-tier-state">{active ? 'Actif' : unlocked ? 'Disponible' : 'Verrouillé'}</span>}
                    </article>
                  )
                })}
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
                <button className="server-settings-action" disabled={actionLoading || boostStatus.available === 0} onClick={() => void changeBoostAllocation(true)}>
                  Attribuer un boost
                </button>
                <button className="server-settings-action" disabled={actionLoading || boostStatus.boostCount === 0} onClick={() => void changeBoostAllocation(false)}>Retirer un boost</button>
              </div>
              <p className="server-settings-note">
                Ton quota dépend de ton abonnement : Nova High inclut 1 boost, Nova Mid 2 et Nova Low 3. Tu peux les répartir entre plusieurs serveurs.
              </p>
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
              {canCustomizeServer && <label className="server-settings-action">
                Importer un émoji
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  importCommunityEmoji(file)
                }} />
              </label>}
              <div className="server-settings-list">
                {(community.emojis ?? []).map((emoji) => <article key={emoji.id}>
                  {emoji.value.startsWith('data:image/') ? <img className="server-sticker-preview" src={emoji.value} alt="" /> : <strong>{emoji.value}</strong>}
                  <span>:{emoji.name}:</span>
                  {canCustomizeServer && <button onClick={() => update({ emojis: community.emojis?.filter((item) => item.id !== emoji.id) })}>Supprimer</button>}
                </article>)}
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
              {canCustomizeServer && <label className="server-settings-action">
                Importer un autocollant
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  importCommunitySticker(file)
                }} />
              </label>}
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
              {(community.customSounds ?? []).map((sound) => (
                <label className="permission-option" key={sound.id}>
                  <span><b>{sound.name}</b><small>Son importé</small></span>
                  <input type="checkbox" disabled={!canCustomizeServer} checked={configuredCommunitySounds.includes(sound.id)} onChange={(event) => {
                    update({
                      soundboard: event.target.checked
                        ? [...configuredCommunitySounds, sound.id]
                        : configuredCommunitySounds.filter((id) => id !== sound.id),
                      customSounds: event.target.checked
                        ? community.customSounds
                        : community.customSounds,
                    })
                  }} />
                  {canCustomizeServer && <button onClick={() => update({
                    soundboard: configuredCommunitySounds.filter((id) => id !== sound.id),
                    customSounds: (community.customSounds ?? []).filter((item) => item.id !== sound.id),
                  })}>Supprimer</button>}
                </label>
              ))}
              {canCustomizeServer && <div className="server-settings-inline-form">
                <input aria-label="Nom du son" placeholder="Nom du son" maxLength={32} value={customSoundName} onChange={(event) => setCustomSoundName(event.target.value)} />
                <label className="server-settings-action">
                  Importer un son
                  <input type="file" accept="audio/mpeg,audio/mp4,audio/ogg,audio/wav,.mp3,.m4a,.ogg,.wav" onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    importCommunitySound(file)
                  }} />
                </label>
              </div>}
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
                            <p>Les changements sont enregistrés après validation par le bouton Enregistrer.</p>
                          </div>
                          <span>
                            <button type="button" disabled={!canManageSelectedRolePermissions} onClick={() => updateRolePermissions(permissionOptions.map((item) => item.key), true)}><Check size={14} /> Tout activer</button>
                            <button type="button" disabled={!canManageSelectedRolePermissions} onClick={() => updateRolePermissions(permissionOptions.map((item) => item.key), false)}>Tout désactiver</button>
                            <button type="button" disabled={!canManageSelectedRolePermissions} title="Reprendre les permissions de @everyone" onClick={resetSelectedRolePermissions}><RotateCcw size={13} /> Réinitialiser</button>
                          </span>
                        </div>
                        {!isOwner && canManageSelectedRolePermissions && <p className="role-hierarchy-note">Vous pouvez uniquement accorder les permissions que vous possédez déjà. Celles de vos autres rôles se cumulent.</p>}
                        <div className="role-permission-summary">
                          <article className="allowed"><span>Autorisées</span><strong>{normalizedSelectedRolePermissions.length}</strong></article>
                          <article className="neutral"><span>Neutres</span><strong>{permissionOptions.filter((permission) => !normalizedSelectedRolePermissions.includes(permission.key) && everyoneRolePermissions.includes(permission.key)).length}</strong></article>
                          <article className="denied"><span>Refusées</span><strong>{permissionOptions.filter((permission) => !normalizedSelectedRolePermissions.includes(permission.key) && !everyoneRolePermissions.includes(permission.key)).length}</strong></article>
                          <article><span>Total</span><strong>{permissionOptions.length}</strong></article>
                        </div>
                        <div className="role-permission-controls">
                          <label className="roles-search permission-search"><Search size={15} /><input value={permissionSearch} onChange={(event) => setPermissionSearch(event.target.value)} placeholder="Rechercher une permission…" aria-label="Rechercher une permission" /></label>
                          <select value={permissionFilter} onChange={(event) => setPermissionFilter(event.target.value as typeof permissionFilter)} aria-label="Filtrer les permissions">
                            <option value="all">Toutes les permissions</option>
                            <option value="allowed">Autorisées</option>
                            <option value="denied">Refusées</option>
                            <option value="neutral">Neutres</option>
                            <option value="recent">Modifiées récemment</option>
                          </select>
                        </div>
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
                      const roleIds = [...new Set(event.target.checked ? [...member.roleIds, role.id] : member.roleIds.filter((id) => id !== role.id))]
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

          {selectedSection === 'customInvite' && canAccessSection('customInvite') && (
            <section className="server-settings-card custom-invite-settings">
              <div className="server-settings-card-heading">
                <div><h2>Invitation personnalisée</h2><p>Créer un lien facile à partager pour votre serveur.</p></div>
                <b className={customInviteAllowed ? 'custom-invite-status allowed' : 'custom-invite-status'}>
                  {customInviteAllowed ? 'Autorisé par NovaCord' : 'Accès non autorisé'}
                </b>
              </div>
              {!customInviteAllowed ? (
                <p className="server-settings-note">Un Owner NovaCord doit autoriser les invitations personnalisées sur ce serveur.</p>
              ) : (
                <>
                  <label className="server-settings-field">
                    <span>Nom personnalisé</span>
                    <div className="custom-invite-input">
                      <b>{typeof window !== 'undefined' ? 'www.novacord.fr/?invite=' : '?invite='}</b>
                      <input
                        value={customInviteSlug}
                        maxLength={32}
                        onChange={(event) => setCustomInviteSlug(event.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32))}
                        placeholder="monserveur"
                      />
                    </div>
                  </label>
                  <div className="custom-invite-preview">
                    <span>Aperçu du lien</span>
                    <code>{window.location.origin}/?invite={customInviteSlug || 'monserveur'}</code>
                    <button type="button" disabled={!customInviteSlug} onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/?invite=${customInviteSlug}`)}>
                      <Copy size={14} /> Copier
                    </button>
                  </div>
                  <div className="custom-invite-stats">
                    <article><span>Utilisations</span><strong>{customInviteUses}</strong></article>
                    <article><span>Membres uniques</span><strong>{customInviteUniqueUses}</strong></article>
                    <article><span>Statut</span><strong>{customInviteActive ? 'Actif' : 'Inactif'}</strong></article>
                  </div>
                  <div className="custom-invite-actions">
                    <button className="server-settings-action" disabled={actionLoading || customInviteSlug.length < 3} onClick={() => void runAction(async () => {
                      await saveFirebaseCustomInvite(community.id, customInviteSlug)
                      const result = await fetchFirebaseCustomInvite(community.id)
                      setCustomInviteSavedSlug(result.invite?.slug ?? customInviteSlug)
                      setCustomInviteSlug(result.invite?.slug ?? customInviteSlug)
                      setCustomInviteActive(result.invite?.active ?? false)
                      setCustomInviteUses(result.invite?.uses ?? 0)
                      setCustomInviteUniqueUses(result.invite?.uniqueUses ?? 0)
                    })}><Save size={14} /> {customInviteSavedSlug ? 'Modifier' : 'Créer'}</button>
                    {customInviteSavedSlug && (
                      <>
                        <button className="server-settings-action" disabled={actionLoading} onClick={() => void runAction(async () => {
                          const active = await setFirebaseCustomInviteActive(community.id, !customInviteActive)
                          setCustomInviteActive(active)
                        })}>{customInviteActive ? 'Désactiver' : 'Activer'}</button>
                        <button className="danger-button" disabled={actionLoading} onClick={() => {
                          if (!window.confirm('Supprimer définitivement ce lien personnalisé ?')) return
                          void runAction(async () => {
                            await deleteFirebaseCustomInvite(community.id)
                            setCustomInviteSavedSlug('')
                            setCustomInviteSlug('')
                            setCustomInviteActive(false)
                            setCustomInviteUses(0)
                            setCustomInviteUniqueUses(0)
                          })
                        }}><Trash2 size={14} /> Supprimer</button>
                      </>
                    )}
                  </div>
                </>
              )}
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

export function ExternalConnectionRow({ provider, label, connection, loading, onToggle }: {
  provider: ExternalProfileConnection['provider']
  label: string
  connection: ExternalProfileConnection | undefined
  loading: boolean
  onToggle: () => void
}) {
  const spotifyInDevelopment = provider === 'spotify'
  const status = connection
    ? `${connection.displayName || connection.username || 'Connecté'}${spotifyInDevelopment ? ' · En cours de développement' : ''}`
    : spotifyInDevelopment ? 'En cours de développement' : 'Non connecté'
  return (
    <div className={connection ? 'connected' : ''}>
      <Link2 size={14} />
      <strong>{label}</strong>
      <span>{status}</span>
      <button type="button" disabled={loading || (spotifyInDevelopment && !connection)} onClick={onToggle}>
        {connection ? 'Déconnecter' : spotifyInDevelopment ? 'Indisponible' : 'Connecter'}
      </button>
    </div>
  )
}

function SettingsView({
  oauthReturn,
  onClearOAuthReturn,
  profile,
  spotifyActivity,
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
  nitroBillingAction,
  nitroBillingError,
  onStartNitroCheckout,
  onManageNitroSubscription,
  onRefreshNitroSubscription,
  interfaceBackground,
  onUploadInterfaceBackground,
  onSaveInterfaceBackgroundPreferences,
  onDeleteInterfaceBackground,
  onPreviewInterfaceBackground,
  profileId,
  gameUserId,
  publicId,
  isOwner,
  canManageBadges,
  canManageStaffBadges,
  canDeleteAnyServer,
  onDeleteAnyCommunity,
  earnedBadges,
  onAssignBadge,
  onRemoveBadge,
  onAssignNitro,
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
  oauthReturn: ExternalOAuthResult | null
  onClearOAuthReturn: () => void
  profile: Profile
  spotifyActivity: ExternalProfileConnection['activity']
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
  nitroBillingAction: NitroPlan | 'portal' | null
  nitroBillingError: string
  onStartNitroCheckout: (plan: NitroPlan) => void
  onManageNitroSubscription: () => void
  onRefreshNitroSubscription: () => void
  interfaceBackground: FirebaseInterfaceBackground | null
  onUploadInterfaceBackground: (file: File) => Promise<void>
  onSaveInterfaceBackgroundPreferences: (preferences: Omit<FirebaseInterfaceBackground, 'dataUrl'>) => Promise<void>
  onDeleteInterfaceBackground: () => Promise<void>
  onPreviewInterfaceBackground: (background: FirebaseInterfaceBackground) => void
  profileId: string
  gameUserId: string
  publicId: string
  isOwner: boolean
  canManageBadges: boolean
  canManageStaffBadges: boolean
  canDeleteAnyServer: boolean
  onDeleteAnyCommunity: (communityId: string) => Promise<void>
  earnedBadges: Set<BadgeId>
  onAssignBadge: (targetPublicId: string, badgeId: BadgeId) => Promise<void>
  onRemoveBadge: (targetPublicId: string, badgeId: BadgeId) => Promise<boolean>
  onAssignNitro: (targetPublicId: string, plan: NitroPlan, durationMonths: number | null) => Promise<void>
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
  const { t } = useNovaCordLanguage()
  const [profileSaveToast, setProfileSaveToast] = useState('')
  const [interfaceBackgroundPreview, setInterfaceBackgroundPreview] = useState(interfaceBackground)
  const [interfaceBackgroundError, setInterfaceBackgroundError] = useState('')
  const [interfaceBackgroundSaving, setInterfaceBackgroundSaving] = useState(false)
  const [interfaceNitroModalOpen, setInterfaceNitroModalOpen] = useState(false)
  useEffect(() => setInterfaceBackgroundPreview(interfaceBackground), [interfaceBackground])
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
  const [externalConnections, setExternalConnections] = useState<ExternalProfileConnection[]>([])
  const [externalConnectionsLoading, setExternalConnectionsLoading] = useState(false)
  const [externalConnectionError, setExternalConnectionError] = useState('')
  const [usernameDraftState, setUsernameDraftState] = useState(() => ({
    source: profile.handle,
    value: profile.handle,
  }))
  const usernameDraft = usernameDraftState.source === profile.handle ? usernameDraftState.value : profile.handle
  const [usernameSaving, setUsernameSaving] = useState(false)
  const [usernameNotice, setUsernameNotice] = useState('')
  const [usernameError, setUsernameError] = useState('')
  const [showProfileEditor, setShowProfileEditor] = useState(Boolean(oauthReturn))
  const [profileNavCollapsed, setProfileNavCollapsed] = useState(false)
  const [activeProfileSection, setActiveProfileSection] = useState('profile-section-main')
  const [settingsCategory, setSettingsCategory] = useState<'home' | 'account' | 'display' | 'privacy' | 'messaging' | 'notifications' | 'games' | 'language'>('home')
  const [adminTargetId, setAdminTargetId] = useState(() => isOwner ? publicId : '')
  const [adminBadgeId, setAdminBadgeId] = useState<BadgeId>('admin')
  const [adminNitroPlan, setAdminNitroPlan] = useState<NitroPlan>('perqui')
  const [adminNitroDurationMonths, setAdminNitroDurationMonths] = useState<number | null>(1)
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
  const [serverTagMenuOpen, setServerTagMenuOpen] = useState(false)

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
    let active = true
    const refreshExternalConnections = async () => {
      setExternalConnectionsLoading(true)
      try {
        const connections = await listFirebaseExternalConnections()
        if (active) {
          setExternalConnections(connections)
          setExternalConnectionError('')
        }
      } catch (error: unknown) {
        if (active) setExternalConnectionError(error instanceof Error ? error.message : 'Impossible de charger les connexions externes.')
      } finally {
        if (active) setExternalConnectionsLoading(false)
      }
    }
    void refreshExternalConnections()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!oauthReturn) return
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('profile-section-connections')?.scrollIntoView({ block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [oauthReturn])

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
        void uploadFirebaseProfileAvatar(file)
          .then((url) => saveProfileImage('avatar', url))
          .catch((error: unknown) => setUploadError(error instanceof Error ? error.message : 'Impossible d’importer le GIF.'))
        return
      }

      if (key === 'bannerImage' && file.type === 'image/gif') {
        void uploadFirebaseProfileBanner(file)
          .then((url) => saveProfileImage('bannerImage', url))
          .catch((error: unknown) => setUploadError(error instanceof Error ? error.message : 'Impossible d’importer le GIF.'))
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
  const beginBannerDrag = (event: ReactPointerEvent<HTMLDivElement>, fit: 'width' | 'cover' = 'width') => {
    const imageInfo = bannerImageInfo?.source === appearance.bannerImage ? bannerImageInfo : null
    if (!imageInfo || event.button !== 0) return
    const { width, height } = event.currentTarget.getBoundingClientRect()
    if (width <= 0 || height <= 0) return
    const overflow = bannerDragOverflow(width, height, imageInfo.width, imageInfo.height, appearance.bannerScale, fit)
    bannerDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      positionX: appearance.bannerPositionX,
      positionY: appearance.bannerPositionY,
      currentX: appearance.bannerPositionX,
      currentY: appearance.bannerPositionY,
      overflowX: overflow.x,
      overflowY: overflow.y,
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

  const removeBadge = async (badgeToRemove: BadgeId = adminBadgeId) => {
    const targetId = adminTargetId.trim()
    if (!/^\d{18}$/.test(targetId)) {
      setAdminNotice('Saisis un identifiant public NovaCord à 18 chiffres.')
      return
    }
    setAdminNotice('')
    try {
      const removed = await onRemoveBadge(targetId, badgeToRemove)
      setAdminNotice(removed
        ? `Badge « ${badgeCatalog.find((badge) => badge.id === badgeToRemove)?.name ?? badgeToRemove} » retiré de ${targetId}.`
        : `Ce compte ne possède pas le badge « ${badgeCatalog.find((badge) => badge.id === badgeToRemove)?.name ?? badgeToRemove} ».`)
    } catch (error) {
      setAdminNotice(error instanceof Error ? error.message : 'Impossible de retirer ce badge.')
    }
  }

  const assignNitro = async () => {
    const targetId = adminTargetId.trim()
    if (!/^\d{18}$/.test(targetId)) {
      setAdminNotice('Saisis un identifiant public NovaCord à 18 chiffres.')
      return
    }
    setAdminNotice('')
    try {
      await onAssignNitro(targetId, adminNitroPlan, adminNitroDurationMonths)
      onRefreshNitroSubscription()
      const durationLabel = adminNitroDurationMonths === null
        ? 'sans expiration'
        : adminNitroDurationMonths === 12
          ? 'pour 1 an'
          : adminNitroDurationMonths % 12 === 0
            ? `pour ${adminNitroDurationMonths / 12} ans`
            : `pour ${adminNitroDurationMonths} mois`
      setAdminNotice(`${adminNitroPlan === 'perqui' ? 'Nova Low' : adminNitroPlan === 'deluxe' ? 'Nova Mid' : 'Nova High'} attribué à ${targetId} ${durationLabel}.`)
    } catch (error) {
      setAdminNotice(error instanceof Error ? error.message : 'Impossible d’attribuer ce Nitro.')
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
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const settingsTabs: { id: typeof settingsCategory; label: string; icon: ReactNode }[] = [
    { id: 'home', label: t('settingsOverview'), icon: <LayoutDashboard size={15} /> },
    { id: 'account', label: t('myAccount'), icon: <Users size={15} /> },
    { id: 'display', label: t('customization'), icon: <Palette size={15} /> },
    { id: 'language', label: t('language'), icon: <Languages size={15} /> },
    { id: 'privacy', label: t('privacySettings'), icon: <Shield size={15} /> },
    { id: 'messaging', label: t('messagingSettings'), icon: <MessageCircle size={15} /> },
    { id: 'notifications', label: t('notificationSettings'), icon: <Bell size={15} /> },
    { id: 'games', label: t('gameActivity'), icon: <Gamepad2 size={15} /> },
  ]
  const settingsOverviewGroups: {
    title: string
    items: { title: string; description: string; icon: ReactNode; onClick: () => void }[]
  }[] = [
    {
      title: t('accountGroup'),
      items: [
        { title: 'Informations personnelles', description: 'Identifiant, nom affiché et adresse e-mail.', icon: <UserRound size={19} />, onClick: () => setSettingsCategory('account') },
        { title: 'Sécurité du compte', description: 'Consulte le statut et les informations de sécurité.', icon: <Shield size={19} />, onClick: () => setSettingsCategory('account') },
      ],
    },
    {
      title: t('customizationGroup'),
      items: [
        { title: 'Apparence et accessibilité', description: 'Zoom du texte et arrière-plan de NovaCord.', icon: <Palette size={19} />, onClick: () => setSettingsCategory('display') },
        { title: 'Langue', description: 'Choisis ta langue préférée.', icon: <Languages size={19} />, onClick: () => setSettingsCategory('language') },
        { title: 'Profil et badges', description: 'Personnalise ton profil et ses éléments visuels.', icon: <BadgeCheck size={19} />, onClick: () => setShowProfileEditor(true) },
      ],
    },
    {
      title: t('privacyGroup'),
      items: [
        { title: 'Données personnelles', description: 'Gère tes préférences de confidentialité.', icon: <Shield size={19} />, onClick: () => setSettingsCategory('privacy') },
        { title: 'Messagerie et utilisateurs bloqués', description: 'Contrôle les demandes et les personnes pouvant te contacter.', icon: <MessageCircle size={19} />, onClick: () => setSettingsCategory('messaging') },
      ],
    },
    {
      title: t('notificationsGroup'),
      items: [
        { title: 'Notifications et alertes', description: 'Sons, notifications de bureau et badge de messages.', icon: <Bell size={19} />, onClick: () => setSettingsCategory('notifications') },
      ],
    },
    {
      title: t('otherGroup'),
      items: [
        { title: 'Activité de jeu', description: 'Choisis le jeu affiché sur ton profil.', icon: <Gamepad2 size={19} />, onClick: () => setSettingsCategory('games') },
        { title: 'Centre familial', description: 'Les fonctions de supervision ne sont pas encore disponibles.', icon: <Users size={19} />, onClick: () => { setSettingsCategory('account'); window.requestAnimationFrame(() => scrollToAccountSection('account-family')) } },
      ],
    },
  ]
  const selectedSettingsLabel = settingsTabs.find((tab) => tab.id === settingsCategory)?.label ?? t('settings')

  const profileEditorSections = [
    { id: 'profile-section-main', label: 'Profil principal', icon: <UserRound size={15} /> },
    { id: 'profile-section-avatar', label: 'Avatar et décoration', icon: <ImageIcon size={15} /> },
    { id: 'profile-section-banner', label: 'Bannière', icon: <Upload size={15} /> },
    { id: 'profile-section-voice', label: 'Apparence en vocal', icon: <Mic size={15} /> },
    { id: 'profile-section-name', label: 'Apparence du pseudo', icon: <Palette size={15} /> },
    { id: 'profile-section-card', label: 'Carte de profil', icon: <SlidersHorizontal size={15} /> },
    { id: 'profile-section-bio', label: 'Biographie', icon: <MessageCircle size={15} /> },
    { id: 'profile-section-badges', label: 'Badges', icon: <BadgeCheck size={15} /> },
    { id: 'profile-section-connections', label: 'Connexions', icon: <Link2 size={15} /> },
    { id: 'profile-section-advanced', label: 'Paramètres avancés', icon: <Settings size={15} /> },
  ]

  const scrollToProfileSection = (sectionId: string) => {
    setActiveProfileSection(sectionId)
    const section = document.getElementById(sectionId)
    const main = document.querySelector<HTMLElement>('.profile-settings-main')
    if (!section || !main) return
    const toolbar = main.querySelector<HTMLElement>('.profile-editor-toolbar')
    const offset = toolbar?.getBoundingClientRect().height ?? 0
    const scrollTop = main.scrollTop
      + section.getBoundingClientRect().top
      - main.getBoundingClientRect().top
      - offset
      - 12
    main.scrollTo({
      top: Math.max(0, scrollTop),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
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

  const connectExternalProvider = async (provider: ExternalProfileConnection['provider']) => {
    onClearOAuthReturn()
    setExternalConnectionError('')
    try {
      const authorizeUrl = await startFirebaseExternalOAuth(provider)
      window.location.assign(authorizeUrl)
    } catch (error) {
      setExternalConnectionError(error instanceof Error ? error.message : `Impossible de connecter ${provider}.`)
    }
  }

  const disconnectExternalProvider = async (provider: ExternalProfileConnection['provider']) => {
    setExternalConnectionError('')
    try {
      await disconnectFirebaseExternalConnection(provider)
      setExternalConnections((current) => current.filter((connection) => connection.provider !== provider))
    } catch (error) {
      setExternalConnectionError(error instanceof Error ? error.message : `Impossible de déconnecter ${provider}.`)
    }
  }

  const removeProfileImage = (key: 'avatar' | 'bannerImage') => {
    const imageName = key === 'avatar' ? 'ton avatar' : 'ta bannière'
    if (!window.confirm(`Supprimer ${imageName} de ton profil ?`)) return
    onAppearanceChange((current) => ({ ...current, [key]: '' }))
  }

  useEffect(() => {
    if (!showProfileEditor) return
    const main = document.querySelector('.profile-settings-main')
    if (!main) return
    const sections = main.querySelectorAll<HTMLElement>('.profile-editor-controls [id^="profile-section-"]')
    const observer = new IntersectionObserver((entries) => {
      const visibleSections = entries.filter((entry) => entry.isIntersecting)
      const activeSection = visibleSections.sort((first, second) => (
        first.boundingClientRect.top - second.boundingClientRect.top
      ))[0]
      if (activeSection) setActiveProfileSection(activeSection.target.id)
    }, { root: main, rootMargin: '-15% 0px -65% 0px', threshold: 0 })
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [showProfileEditor])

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
      <div className="account-settings-layout account-settings-modern">
        <main className="account-settings-main">
          <header className="settings-command-bar">
            <button type="button" className="settings-brand" onClick={() => setSettingsCategory('home')} aria-label="Accueil des paramètres">
              <span className="settings-brand-mark">N</span>
              <span><small>NOVACORD / ESPACE PERSONNEL</small><strong>{selectedSettingsLabel}</strong></span>
            </button>
            <div className="settings-command-user">
              <span>{profile.name || 'Ton compte'}</span>
              <button type="button" aria-label="Fermer les paramètres" onClick={onClose}><X size={18} /></button>
            </div>
          </header>
          <nav className="settings-top-navigation" aria-label="Rubriques des paramètres">
            {settingsTabs.map((tab) => (
              <button
                type="button"
                key={tab.id}
                className={settingsCategory === tab.id ? 'active' : ''}
                aria-current={settingsCategory === tab.id ? 'page' : undefined}
                onClick={() => setSettingsCategory(tab.id)}
              >
                {tab.icon}<span>{tab.label}</span>
              </button>
            ))}
          </nav>
          <div className="account-settings-scroll">
            {settingsCategory === 'home' ? (
              <section className="settings-overview">
                <div className="settings-overview-heading">
                  <span className="settings-eyebrow">{t('settingsEyebrow')}</span>
                  <h1>{t('settingsTitle')}</h1>
                  <p>{t('settingsDescription')}</p>
                </div>
                {settingsOverviewGroups.map((group) => (
                  <section className="settings-overview-group" key={group.title}>
                    <h2>{group.title}</h2>
                    <div className="settings-overview-grid">
                      {group.items.map((item) => (
                        <button type="button" className="settings-overview-card" key={item.title} onClick={item.onClick}>
                          <span className="settings-overview-icon">{item.icon}</span>
                          <span className="settings-overview-copy"><strong>{item.title}</strong><small>{item.description}</small></span>
                          <ChevronRight className="settings-overview-arrow" size={17} />
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
              </section>
            ) : settingsCategory === 'display' ? (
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
                  <div className="interface-background-setting">
                    <div className="text-zoom-heading">
                      <span>
                        <strong>Arrière-plan personnalisé</strong>
                        <small>Ajoutez une image personnelle à toute l’interface NovaCord.</small>
                      </span>
                      <span className={nitroPlan ? 'nitro-feature-status active' : 'nitro-feature-status'}>{nitroPlan ? 'NovaCord Nitro actif' : 'NovaCord Nitro requis'}</span>
                    </div>
                    <div
                      className="interface-background-preview"
                      style={interfaceBackgroundPreview?.dataUrl ? {
                        backgroundImage: `url("${interfaceBackgroundPreview.dataUrl}")`,
                        backgroundSize: interfaceBackgroundPreview.fitMode === 'fill' ? '100% 100%' : interfaceBackgroundPreview.fitMode,
                        filter: `brightness(${interfaceBackgroundPreview.brightness / 100})`,
                      } : undefined}
                    >
                      {interfaceBackgroundPreview?.dataUrl && (
                        <span
                          className="interface-background-preview-overlay"
                          style={{ opacity: interfaceBackgroundPreview.overlayOpacity / 100 }}
                        />
                      )}
                      <div className="interface-background-preview-ui">
                        <i /><i /><i />
                        <span><b>Aperçu NovaCord</b><small>Votre arrière-plan en temps réel</small></span>
                      </div>
                    </div>
                    {interfaceBackgroundError && <p className="settings-load-error" role="alert">{interfaceBackgroundError}</p>}
                    <div className="interface-background-controls">
                      <label className="interface-background-upload">
                        <Upload size={16} />
                        <span><b>Importer une image</b><small>PNG, JPG, WEBP ou GIF · 10 Mo maximum</small></span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          disabled={!nitroPlan || interfaceBackgroundSaving}
                          onClick={(event) => {
                            if (!nitroPlan) {
                              event.preventDefault()
                              setInterfaceNitroModalOpen(true)
                            }
                          }}
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0]
                            event.currentTarget.value = ''
                            if (!file) return
                            if (!nitroPlan) {
                              setInterfaceNitroModalOpen(true)
                              return
                            }
                            const reader = new FileReader()
                            reader.onload = () => {
                              if (typeof reader.result !== 'string') return
                              const next: FirebaseInterfaceBackground = {
                                dataUrl: reader.result as string,
                                fitMode: interfaceBackgroundPreview?.fitMode ?? 'cover',
                                brightness: interfaceBackgroundPreview?.brightness ?? 100,
                                opacity: interfaceBackgroundPreview?.opacity ?? 100,
                                overlayOpacity: interfaceBackgroundPreview?.overlayOpacity ?? 45,
                              }
                              setInterfaceBackgroundPreview(next)
                              onPreviewInterfaceBackground(next)
                            }
                            reader.readAsDataURL(file)
                            setInterfaceBackgroundError('')
                            void onUploadInterfaceBackground(file)
                              .then(() => setInterfaceBackgroundSaving(false))
                              .catch((error) => setInterfaceBackgroundError(error instanceof Error ? error.message : 'Impossible d’importer l’arrière-plan.'))
                          }}
                        />
                      </label>
                      <label>
                        Mode d’affichage
                        <select
                          value={interfaceBackgroundPreview?.fitMode ?? 'cover'}
                          disabled={!nitroPlan || !interfaceBackgroundPreview?.dataUrl}
                          onChange={(event) => setInterfaceBackgroundPreview((current) => {
                            if (!current) return current
                            const next = { ...current, fitMode: event.target.value as 'cover' | 'contain' | 'fill' }
                            onPreviewInterfaceBackground(next)
                            return next
                          })}
                        >
                          <option value="cover">Couvrir</option>
                          <option value="contain">Contenir</option>
                          <option value="fill">Adapter</option>
                        </select>
                      </label>
                    </div>
                    <div className="interface-background-ranges">
                      <label>Luminosité <output>{interfaceBackgroundPreview?.brightness ?? 100}%</output>
                        <input type="range" min="20" max="160" value={interfaceBackgroundPreview?.brightness ?? 100} disabled={!nitroPlan || !interfaceBackgroundPreview?.dataUrl} onChange={(event) => setInterfaceBackgroundPreview((current) => {
                          if (!current) return current
                          const next = { ...current, brightness: Number(event.target.value) }
                          onPreviewInterfaceBackground(next)
                          return next
                        })} />
                      </label>
                      <label>Opacité de l’image <output>{interfaceBackgroundPreview?.opacity ?? 100}%</output>
                        <input type="range" min="10" max="100" value={interfaceBackgroundPreview?.opacity ?? 100} disabled={!nitroPlan || !interfaceBackgroundPreview?.dataUrl} onChange={(event) => setInterfaceBackgroundPreview((current) => {
                          if (!current) return current
                          const next = { ...current, opacity: Number(event.target.value) }
                          onPreviewInterfaceBackground(next)
                          return next
                        })} />
                      </label>
                      <label>Overlay sombre <output>{interfaceBackgroundPreview?.overlayOpacity ?? 45}%</output>
                        <input type="range" min="0" max="90" value={interfaceBackgroundPreview?.overlayOpacity ?? 45} disabled={!nitroPlan || !interfaceBackgroundPreview?.dataUrl} onChange={(event) => setInterfaceBackgroundPreview((current) => {
                          if (!current) return current
                          const next = { ...current, overlayOpacity: Number(event.target.value) }
                          onPreviewInterfaceBackground(next)
                          return next
                        })} />
                      </label>
                    </div>
                    <div className="interface-background-actions">
                      <button
                        type="button"
                        disabled={!nitroPlan || !interfaceBackgroundPreview?.dataUrl || interfaceBackgroundSaving}
                        onClick={() => {
                          if (!interfaceBackgroundPreview) return
                          setInterfaceBackgroundSaving(true)
                          void onSaveInterfaceBackgroundPreferences({
                            fitMode: interfaceBackgroundPreview.fitMode,
                            brightness: interfaceBackgroundPreview.brightness,
                            opacity: interfaceBackgroundPreview.opacity,
                            overlayOpacity: interfaceBackgroundPreview.overlayOpacity,
                          }).then(() => setInterfaceBackgroundSaving(false)).catch((error) => {
                            setInterfaceBackgroundSaving(false)
                            setInterfaceBackgroundError(error instanceof Error ? error.message : 'Impossible d’appliquer le fond.')
                          })
                        }}
                      >Appliquer</button>
                      <button
                        type="button"
                        disabled={!nitroPlan || interfaceBackgroundSaving}
                        onClick={() => {
                          setInterfaceBackgroundSaving(true)
                          void onDeleteInterfaceBackground()
                            .then(() => setInterfaceBackgroundPreview(null))
                            .catch((error) => setInterfaceBackgroundError(error instanceof Error ? error.message : 'Impossible de réinitialiser le fond.'))
                            .finally(() => setInterfaceBackgroundSaving(false))
                        }}
                      >Réinitialiser</button>
                    </div>
                  </div>
                  {interfaceNitroModalOpen && (
                    <div className="interface-nitro-modal-backdrop" onMouseDown={(event) => {
                      if (event.target === event.currentTarget) setInterfaceNitroModalOpen(false)
                    }}>
                      <article className="interface-nitro-modal" role="dialog" aria-modal="true" aria-labelledby="interface-nitro-title">
                        <button type="button" aria-label="Fermer" onClick={() => setInterfaceNitroModalOpen(false)}><X size={16} /></button>
                        <span className="interface-nitro-modal-icon"><Sparkles size={24} /></span>
                        <h2 id="interface-nitro-title">Personnalisation réservée à NovaCord Nitro</h2>
                        <p>Toutes les formules Nova Low, Nova Mid et Nova High débloquent les arrière-plans personnalisés.</p>
                        <button type="button" onClick={() => setInterfaceNitroModalOpen(false)}>Compris</button>
                      </article>
                    </div>
                  )}
                </section>
              </section>
            ) : settingsCategory === 'account' ? (
            <section className="account-settings-content account-settings-account">
              <section className="account-settings-section account-identity-section" id="account-info">
                <div className="account-identity-heading">
                  <ProfileAvatar
                    image={appearance.avatar}
                    overlay={appearance.avatarOverlay}
                    frame={appearance.avatarFrame}
                    effect={appearance.avatarEffect}
                    effectColor={appearance.effectColor}
                    avatarScale={appearance.avatarScale}
                    avatarPositionX={appearance.avatarPositionX}
                    avatarPositionY={appearance.avatarPositionY}
                    fallback={profile.name.slice(0, 2).toUpperCase()}
                    className="account-identity-avatar"
                    backgroundColor="#6259a9"
                    label={`Photo de profil de ${profile.name}`}
                  />
                  <div className="account-identity-copy">
                    <span className="settings-eyebrow">{t('accountGroup')}</span>
                    <h1>{t('identityTitle')}</h1>
                    <p>{t('identityDescription')}</p>
                  </div>
                  <button type="button" className="account-identity-edit" onClick={() => setShowProfileEditor(true)}>
                    {t('customizeProfileAction')} <ChevronRight size={15} />
                  </button>
                </div>
                <div className="account-identity-grid">
                  <article className="account-identity-card">
                    <small>NOM D’UTILISATEUR</small>
                    <strong>{profile.handle || 'Non défini'}</strong>
                    <button type="button" onClick={() => setShowProfileEditor(true)}>Modifier dans le profil</button>
                  </article>
                  <article className="account-identity-card">
                    <small>NOM AFFICHÉ</small>
                    <strong>{profile.name || 'Non défini'}</strong>
                    <button type="button" onClick={() => setShowProfileEditor(true)}>Modifier dans le profil</button>
                  </article>
                  <article className="account-identity-card account-identity-email">
                    <small>ADRESSE E-MAIL</small>
                    <strong>{authUser.email}</strong>
                    <span className="account-verified-status"><Check size={13} /> Adresse vérifiée</span>
                  </article>
                  <article className="account-identity-card">
                    <small>NUMÉRO DE TÉLÉPHONE</small>
                    <strong>Aucun numéro associé</strong>
                    <span className="account-feature-unavailable">Ajout non disponible</span>
                  </article>
                </div>
              </section>
              <section className="account-settings-section account-security-section" id="account-security">
                <div className="account-section-heading">
                  <div><span className="settings-eyebrow">{t('securityEyebrow')}</span><h2>{t('securityHeading')}</h2></div>
                  <p>{t('securityDescription')}</p>
                </div>
                <div className="account-security-grid">
                  <article><span className="account-security-symbol"><Shield size={17} /></span><div><strong>Mot de passe</strong><small>Protégé localement · jamais affiché</small></div><b>Actif</b></article>
                  <article><span className="account-security-symbol"><BadgeCheck size={17} /></span><div><strong>Authentification à deux facteurs</strong><small>Cette option n’est pas encore disponible.</small></div><b className="account-feature-unavailable">Bientôt</b></article>
                  <article><span className="account-security-symbol"><Monitor size={17} /></span><div><strong>Appareils connectés</strong><small>Session enregistrée dans ce navigateur.</small></div><b>1 appareil</b></article>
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
                      ? 'Votre abonnement gratuit Nova Low est offert avec le badge Owner. Vous pouvez aussi gérer un abonnement Stripe existant.'
                      : 'Choisissez une offre Nitro et payez mensuellement via Stripe.'}
                  </p>
                  {nitroSubscriptionLoading && <p className="account-settings-note" role="status">Vérification de l’abonnement…</p>}
                  {nitroBillingError && <div className="settings-load-error" role="alert"><p>{nitroBillingError}</p></div>}
                  <div className="nitro-offers-grid">
                    {nitroPlans.map((plan) => {
                      const isActive = nitroPlan === plan.id
                      return (
                        <article className={`nitro-offer-card ${isActive ? 'selected' : ''}`} key={plan.id}>
                          <h4>
                            <span className="nitro-offer-title"><BadgeMark key={plan.image} image={plan.image} fallback={plan.icon} className="nitro-offer-logo" />{plan.name}</span>
                            <span>{nitroIsFree && plan.id === 'perqui' ? 'Offert' : plan.price}<small>{!(nitroIsFree && plan.id === 'perqui') && '/mois'}</small></span>
                          </h4>
                          <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
                          <button
                            aria-pressed={isActive}
                            disabled={nitroSubscriptionLoading || nitroBillingAction !== null || isActive || (nitroIsFree && plan.id === 'perqui')}
                            onClick={() => onStartNitroCheckout(plan.id)}
                          >
                            {nitroBillingAction === plan.id
                              ? 'Ouverture de Stripe…'
                              : isActive
                                ? 'Abonnement actif'
                                : nitroIsFree && plan.id === 'perqui'
                                  ? 'Offert avec Owner'
                                  : 'S’abonner avec Stripe'}
                          </button>
                        </article>
                      )
                    })}
                  </div>
                  {(nitroHasStripeCustomer || (nitroPlan !== null && !nitroIsFree)) && (
                    <button className="nitro-manage-button" disabled={nitroBillingAction !== null} onClick={onManageNitroSubscription}>
                      {nitroBillingAction === 'portal' ? 'Ouverture de Stripe…' : 'Gérer ou résilier mon abonnement'}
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
                          <button disabled={!status || status.available === 0} onClick={() => onBoostedServerChange(community.id, true)}>
                            Ajouter
                          </button>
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
                      {' — Tu peux attribuer ou retirer les badges, y compris Owner. Les abonnements Nitro se gèrent avec les actions dédiées.'}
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
                    <label>Badge à gérer
                      <select value={adminBadgeId} onChange={(event) => {
                        if (isBadgeId(event.target.value)) setAdminBadgeId(event.target.value)
                      }}>
                        {badgeCatalog.map((badge) => <option key={badge.id} value={badge.id}>{badge.name}</option>)}
                      </select>
                    </label>
                    <button className="badge-admin-submit" onClick={() => void assignBadge()}>Attribuer le badge</button>
                    <button className="badge-admin-submit" onClick={() => void removeBadge()}>Retirer le badge</button>
                    <label>Offre Nitro à attribuer
                      <select value={adminNitroPlan} onChange={(event) => setAdminNitroPlan(event.target.value as NitroPlan)}>
                        <option value="perqui">Nova Low</option>
                        <option value="deluxe">Nova Mid</option>
                        <option value="kaitoune">Nova High</option>
                      </select>
                    </label>
                    <label>Durée du Nitro
                      <select
                        value={adminNitroDurationMonths === null ? 'lifetime' : String(adminNitroDurationMonths)}
                        onChange={(event) => setAdminNitroDurationMonths(event.target.value === 'lifetime' ? null : Number(event.target.value))}
                      >
                        {Array.from({ length: 12 }, (_, index) => index + 1).map((months) => (
                          <option key={months} value={months}>{months === 1 ? '1 mois' : `${months} mois`}</option>
                        ))}
                        {[24, 36, 48, 60].map((months) => (
                          <option key={`year-${months}`} value={months}>{months === 12 ? '1 an' : `${months / 12} ans`}</option>
                        ))}
                        <option value="lifetime">Permanent / sans expiration</option>
                      </select>
                    </label>
                    <button className="badge-admin-submit" onClick={() => void assignNitro()}>
                      Attribuer le Nitro
                    </button>
                    <button
                      className="badge-admin-submit"
                      onClick={() => void (async () => {
                        setAdminNotice('')
                        try {
                          await revokeAllFirebaseNitroPlans()
                          setAdminNotice('Tous les Nitro ont été retirés. Seuls les Owners conservent le Nitro.')
                        } catch (error) {
                          setAdminNotice(error instanceof Error ? error.message : 'Impossible de retirer les Nitro.')
                        }
                      })()}
                    >
                      Retirer tous les Nitro
                    </button>
                    <button
                      className="badge-admin-submit"
                      onClick={() => void (async () => {
                        const targetId = adminTargetId.trim()
                        if (!/^\d{18}$/.test(targetId)) {
                          setAdminNotice('Saisis l’identifiant public du membre dont tu veux retirer le Nitro.')
                          return
                        }
                        setAdminNotice('')
                        try {
                          await revokeFirebaseNitroPlan(targetId)
                          setAdminNotice(`Nitro retiré pour le compte ${targetId}.`)
                        } catch (error) {
                          setAdminNotice(error instanceof Error ? error.message : 'Impossible de retirer ce Nitro.')
                        }
                      })()}
                    >
                      Retirer le Nitro de cet ID
                    </button>
                    {adminNotice && <p className="admin-notice" role="status">{adminNotice}</p>}
                  </section>
                )}
                {canManageStaffBadges && (
                  <section className="badge-admin-panel manager-staff-admin-panel">
                    <h3>Panneau Manager Staff</h3>
                    <p className="account-settings-note">Tu peux attribuer ou retirer les badges Admin, Modérateur et Support. Les badges Owner et Manager Staff restent réservés au panneau Owner.</p>
                    <label>ID public NovaCord<input value={adminTargetId} onChange={(event) => setAdminTargetId(event.target.value)} placeholder="Identifiant public à 18 chiffres" inputMode="numeric" maxLength={18} /></label>
                    <label>Badge à gérer
                      <select value={staffBadgeId} onChange={(event) => {
                        if (isBadgeId(event.target.value) && ['admin', 'moderator', 'support'].includes(event.target.value)) setStaffBadgeId(event.target.value)
                      }}>
                        {badgeCatalog.filter((badge) => ['admin', 'moderator', 'support'].includes(badge.id)).map((badge) => <option key={badge.id} value={badge.id}>{badge.name}</option>)}
                      </select>
                    </label>
                    <button className="badge-admin-submit" onClick={() => void assignBadge(staffBadgeId)}>Attribuer le badge</button>
                    <button className="badge-admin-submit" onClick={() => void removeBadge(staffBadgeId)}>Retirer le badge</button>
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
                gameUserId={gameUserId}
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
        <button className="profile-settings-back" onClick={closeProfileEditor}>‹ Retour aux paramètres</button>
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
      </aside>}
      {!profileSyncReady && (
        <div className="profile-sync-loading" role="status"><LoaderCircle size={18} /> Chargement de ton profil NovaCord…</div>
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
        <div className="profile-editor-layout">
          <div className="profile-editor-controls">
        <section id="profile-section-main">
          <h3>Plaque nominative</h3>
          <p className="profile-section-description">Choisis le nom et les informations qui apparaissent sur ta carte de profil.</p>
          <label className="profile-editor-field">
            <span>Nom affiché</span>
            <small>Jusqu’à 32 caractères. Ton nom s’actualise dans l’aperçu.</small>
            <div className="nameplate-input"><UserRound size={19} /><input aria-label="Nom affiché" value={profile.name} maxLength={32} onChange={(event) => onProfileChange({ ...profile, name: event.target.value })} /></div>
          </label>
          <label className="profile-editor-field">
            <span>Statut personnalisé</span>
            <small>Ajoute une courte phrase visible sur ton profil.</small>
            <input value={profile.status} maxLength={60} onChange={(event) => onProfileChange({ ...profile, status: event.target.value })} placeholder="Disponible pour discuter" />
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
            <div className="avatar-edit-actions">
              <button type="button" className="remove-banner" onClick={() => removeProfileImage('avatar')}>
                Supprimer l’avatar
              </button>
              <button
                type="button"
                className="avatar-crop-reset"
                onClick={() => onAppearanceChange((current) => ({
                  ...current,
                  avatarScale: 1,
                  avatarPositionX: 50,
                  avatarPositionY: 50,
                }))}
              >
                Réinitialiser le cadrage
              </button>
            </div>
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
          <small className="banner-gif-note">Les GIF d’avatar jusqu’à 10 Mo et les cadres GIF animés sont pris en charge.</small>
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
          <div className="nickname-preview" style={nicknameTextStyle(appearance.nameStyle, appearance.nameColor, appearance.nameSize, appearance.nameWeight, appearance.nameEffect, appearance.nameGradientEnd)}>{decorateNickname(profile.name || 'Votre pseudo', appearance.nameDecoration)}</div>
          <label className="nickname-style-control">Style typographique
            <select
              aria-label="Style typographique du pseudonyme"
              value={appearance.nameStyle}
              onChange={(event) => {
                const style = event.target.value
                if ([
                  'normal', 'bold', 'italic', 'bold-italic',
                  'underline', 'strike', 'small-caps', 'monospace', 'serif', 'spaced',
                ].includes(style)) {
                  onAppearanceChange((current) => ({ ...current, nameStyle: style as NicknameStyle }))
                }
              }}
            >
              <option value="normal">Classique</option>
              <option value="bold">Gras</option>
              <option value="italic">Italique</option>
              <option value="bold-italic">Gras italique</option>
              <option value="underline">Souligné</option>
              <option value="strike">Barré</option>
              <option value="small-caps">Petites capitales</option>
              <option value="monospace">Monospace</option>
              <option value="serif">Sérif</option>
              <option value="spaced">Espacé</option>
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
          <label className="nickname-style-control">Caractères spéciaux du pseudo
            <select aria-label="Caractères spéciaux du pseudo" value={appearance.nameDecoration} onChange={(event) => {
              const nameDecoration = event.target.value
              if (['none', 'sparkles', 'crown', 'stars', 'brackets', 'hearts', 'glitch', 'code'].includes(nameDecoration)) {
                onAppearanceChange((current) => ({ ...current, nameDecoration: nameDecoration as NicknameDecoration }))
              }
            }}>
              <option value="none">Aucun</option>
              <option value="sparkles">Étincelles ✦ pseudo ✦</option>
              <option value="crown">Couronne ♛ pseudo ♛</option>
              <option value="stars">Étoiles ★ pseudo ★</option>
              <option value="brackets">Cadre japonais 「pseudo」</option>
              <option value="hearts">Cœurs ♡ pseudo ♡</option>
              <option value="glitch">Glitch ⌁pseudo⌁</option>
              <option value="code">Code &lt;pseudo&gt;</option>
            </select>
          </label>
        </section>
        <section id="profile-section-voice">
          <h3>Apparence en vocal</h3>
          <p className="profile-section-description">Choisis comment les autres verront ton profil dans les vocaux de serveur et les appels privés. La caméra et le partage d’écran restent visibles.</p>
          <fieldset className="voice-appearance-options">
            <legend>Présentation de mon profil en vocal</legend>
            <label className={appearance.voiceDisplayMode === 'classic' ? 'selected' : ''}>
              <input type="radio" name="voice-display-mode" value="classic" checked={appearance.voiceDisplayMode === 'classic'} onChange={() => onAppearanceChange((current) => ({ ...current, voiceDisplayMode: 'classic' }))} />
              <span><strong>Classique</strong><small>Grande bannière et photo de profil</small></span>
            </label>
            <label className={appearance.voiceDisplayMode === 'avatar' ? 'selected' : ''}>
              <input type="radio" name="voice-display-mode" value="avatar" checked={appearance.voiceDisplayMode === 'avatar'} onChange={() => onAppearanceChange((current) => ({ ...current, voiceDisplayMode: 'avatar' }))} />
              <span><strong>Photo de profil</strong><small>Carré sans bannière</small></span>
            </label>
          </fieldset>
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
            <div className="dm-banner-editor">
              <span>Aperçu de ta bannière dans les MP</span>
              <div
                className={`dm-banner-preview profile-banner-draggable${isBannerDragging ? ' is-dragging' : ''}`}
                title="Glisse pour ajuster la bannière des MP"
                onPointerDown={(event) => beginBannerDrag(event, 'cover')}
                onPointerMove={moveBanner}
                onPointerUp={endBannerDrag}
                onPointerCancel={endBannerDrag}
                onLostPointerCapture={endBannerDrag}
              >
                <DirectMessageBanner
                  image={appearance.bannerImage}
                  color={appearance.bannerColor}
                  scale={appearance.bannerScale}
                  positionX={bannerDragPreview?.x ?? appearance.bannerPositionX}
                  positionY={bannerDragPreview?.y ?? appearance.bannerPositionY}
                />
                <div className="dm-banner-preview-heading" aria-hidden="true">
                  <MessageCircle size={18} />
                  <strong>{profile.name || 'Votre pseudo'}</strong>
                  <small>@{profile.handle || 'membre'}</small>
                </div>
              </div>
              <small>Glisse l’image ou utilise les curseurs. Le cadrage s’applique aussi à ta bannière de profil et peut varier selon la largeur de l’écran.</small>
            </div>
          )}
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
          <small className="banner-gif-note">Les GIF animés jusqu’à 10 Mo sont conservés et partagés avec le profil.</small>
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
        </section>
        <section id="avatar-profile-effects">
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
        <section id="profile-section-bio">
          <h3>Biographie</h3>
          <p className="profile-section-description">Présente-toi en quelques mots. La bio est visible sur ta carte de profil.</p>
          <label className="profile-bio-editor">
            <span>À propos de toi</span>
            <textarea aria-label="Bio du profil" value={profile.about} maxLength={190} rows={5} onChange={(event) => onProfileChange({ ...profile, about: event.target.value })} placeholder="Présente-toi à ta communauté…" />
            <small>{profile.about.length}/190 caractères</small>
          </label>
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
          {oauthReturn && <p className={oauthReturn.status === 'failed' ? 'upload-error' : 'banner-gif-note'} role={oauthReturn.status === 'failed' ? 'alert' : 'status'}>{externalOAuthResultMessage(oauthReturn)}</p>}
          <div className="profile-connection-list">
            {([
              ['spotify', 'Spotify'],
              ['github', 'GitHub'],
              ['youtube', 'YouTube'],
              ['twitch', 'Twitch'],
            ] as const).map(([provider, label]) => {
              const connection = externalConnections.find((item) => item.provider === provider)
              return <ExternalConnectionRow
                key={provider}
                provider={provider}
                label={label}
                connection={connection}
                loading={externalConnectionsLoading}
                onToggle={() => void (connection ? disconnectExternalProvider(provider) : connectExternalProvider(provider))}
              />
            })}
          </div>
          {externalConnections.find((connection) => connection.provider === 'spotify')?.activityError && (
            <p className="upload-error" role="alert">{externalConnections.find((connection) => connection.provider === 'spotify')?.activityError}</p>
          )}
          {externalConnectionError && <p className="upload-error" role="alert">{externalConnectionError}</p>}
          {externalConnectionsLoading && <small className="banner-gif-note">Chargement des connexions externes…</small>}
        </section>
        <section id="profile-section-advanced">
          <h3>Paramètres avancés</h3>
          <label className="profile-autosave-setting">
            <span><strong>Sauvegarde automatique</strong><small>Enregistre les changements sur le serveur NovaCord.</small></span>
            <input type="checkbox" checked={profileAutoSave} onChange={(event) => onProfileAutoSaveChange(event.target.checked)} />
          </label>
          <div className="profile-storage-note"><Shield size={14} /><span>Les images sont limitées en taille et optimisées avant leur partage.</span></div>
        </section>
          </div>
          <div className="profile-editor-preview">
        <article className="full-profile-preview" id="profile-preview" style={{ ...profileCardStyle(appearance), color: appearance.textColor }}>
          <div
            className={`full-profile-banner${appearance.bannerImage ? ` profile-banner-draggable${isBannerDragging ? ' is-dragging' : ''}` : ''}`}
            style={bannerStyle}
            title={appearance.bannerImage ? 'Glisse pour ajuster le cadrage de la bannière' : undefined}
            onPointerDown={(event) => beginBannerDrag(event)}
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
            <div className="full-profile-name" style={nicknameTextStyle(appearance.nameStyle, appearance.nameColor, appearance.nameSize, appearance.nameWeight, appearance.nameEffect, appearance.nameGradientEnd)}>{decorateNickname(profile.name || 'Votre pseudo', appearance.nameDecoration)}</div>
            <div className="full-profile-status">{presenceStatus === 'online' ? profile.status || 'Disponible pour discuter' : presenceOptions.find((option) => option.id === presenceStatus)?.label}</div>
            {spotifyActivity && (
              <a className="profile-listening-card full-profile-listening" href={spotifyActivity.url ?? undefined} target={spotifyActivity.url ? '_blank' : undefined} rel="noopener noreferrer">
                {spotifyActivity.coverUrl
                  ? <img src={spotifyActivity.coverUrl} alt="" />
                  : <span><Music size={17} /></span>}
                <div><small>Écoute sur Spotify</small><strong>{spotifyActivity.title}</strong><b>{spotifyActivity.artist}</b></div>
              </a>
            )}
            <div className="full-profile-meta" style={{ color: appearance.textColor }}><span>@{profile.handle || 'utilisateur'}</span><i>·</i>
              <div className="server-tag-select">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={serverTagMenuOpen}
                  onClick={() => setServerTagMenuOpen((open) => !open)}
                >
                  {profile.serverTag
                    ? (() => {
                        const selectedCommunity = communities.find((community) => community.id === profile.serverTag)
                        return selectedCommunity
                          ? `[${selectedCommunity.tag || 'TAG'}] ${selectedCommunity.name}`
                          : 'Tag du serveur'
                      })()
                    : 'Ajouter un tag…'}
                  <ChevronDown size={11} />
                </button>
                {serverTagMenuOpen && (
                  <div className="server-tag-options" role="listbox" aria-label="Tag du serveur">
                    <button type="button" role="option" aria-selected={profile.serverTag === ''} onClick={() => {
                      onProfileChange({ ...profile, serverTag: '' })
                      setServerTagMenuOpen(false)
                    }}>Aucun tag</button>
                    {communities.map((community) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={profile.serverTag === community.id}
                        key={community.id}
                        onClick={() => {
                          onProfileChange({ ...profile, serverTag: community.id })
                          setServerTagMenuOpen(false)
                        }}
                      >
                        {community.icon
                          ? <img src={community.icon} alt="" />
                          : <span style={{ backgroundColor: community.color }}>{community.name.slice(0, 2).toUpperCase()}</span>}
                        <b>{community.tag ? `[${community.tag}]` : '[TAG]'}</b>
                        <small>{community.name}</small>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className={`profile-badge-row profile-badge-style-${appearance.badgeStyle}`}>
              {badgeCatalog.filter((badge) => earnedBadges.has(badge.id)).map((badge) => <ProfileBadgeIcon key={badge.id} badge={badge} nitroPlan={nitroPlan} />)}
              {earnedBadges.size === 0 && <span className="profile-empty-badges">Aucun badge attribué</span>}
            </div>
            <div className={`profile-actions-row profile-stats-style-${appearance.statsStyle}`}><span>{friendsCount} ami{friendsCount === 1 ? '' : 's'}</span><span>{communities.length} serveur{communities.length === 1 ? '' : 's'}</span></div>
            <section className="full-profile-bio"><h3>Bio</h3><p>{profile.about || 'Présente-toi à ta communauté…'}</p></section>
            <section className="profile-connections">
              <h3>Connexions</h3>
              {externalConnectionsLoading ? (
                <p>Chargement des connexions…</p>
              ) : externalConnections.length > 0 ? (
                <div className="profile-connected-services">
                  {externalConnections.map((connection) => {
                    const labels: Record<ExternalProfileConnection['provider'], string> = {
                      spotify: 'Spotify',
                      github: 'GitHub',
                      youtube: 'YouTube',
                      twitch: 'Twitch',
                    }
                    return (
                      <span key={connection.provider}>
                        <Link2 size={12} />
                        <strong>{labels[connection.provider]}</strong>
                        <small>{connection.displayName || connection.username || 'Connecté'}</small>
                      </span>
                    )
                  })}
                </div>
              ) : (
                <p>Aucune connexion OAuth configurée ou authentifiée.</p>
              )}
            </section>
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
          </div>
        </div>
      </main>
      {profileSaveToast && <div className="profile-save-toast" role="status"><Check size={15} />{profileSaveToast}</div>}
    </div>
  )
}

export default App

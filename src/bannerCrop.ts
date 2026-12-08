import type { CSSProperties } from 'react'
import type { FirebasePublicProfile } from './socialMessaging'

export type CallProfile = Pick<FirebasePublicProfile,
  'name' | 'handle' | 'avatar' | 'banner' | 'bannerColor' | 'bannerPositionX' | 'bannerPositionY'
> & Partial<Pick<FirebasePublicProfile, 'voiceDisplayMode'>>

export function callBannerStyle(profile: CallProfile | null): CSSProperties {
  const banner = profile?.banner ?? ''
  return {
    backgroundColor: profile?.bannerColor ?? '#34314e',
    backgroundImage: banner
      ? `linear-gradient(180deg,rgba(8,9,16,.08),rgba(8,9,16,.68)),url(${JSON.stringify(banner)})`
      : 'radial-gradient(ellipse at 35% 18%,rgba(128,108,255,.36),transparent 46%),linear-gradient(135deg,#242039,#11131d 72%)',
    backgroundSize: banner ? 'cover, cover' : 'cover',
    backgroundPosition: banner
      ? `center,${profile?.bannerPositionX ?? 50}% ${profile?.bannerPositionY ?? 50}%`
      : 'center',
  }
}

export function bannerDragOverflow(width: number, height: number, imageWidth: number, imageHeight: number, scale: number, fit: 'width' | 'cover') {
  const backgroundWidth = fit === 'cover'
    ? imageWidth * Math.max(width / imageWidth, height / imageHeight) * scale
    : width * scale
  return {
    x: Math.max(0, backgroundWidth - width),
    y: Math.max(0, backgroundWidth * imageHeight / imageWidth - height),
  }
}

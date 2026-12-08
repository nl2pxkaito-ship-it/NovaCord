import {
  collection,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'
import { assignFirebaseBadge, getFirebaseFirestore, grantFirebaseNitro, removeFirebaseBadge, revokeAllFirebaseNitro, revokeFirebaseNitro } from './firebaseAuth'

export type BadgeId =
  | 'tenure'
  | 'booster'
  | 'nitro'
  | 'nitro-perqui'
  | 'nitro-deluxe'
  | 'nitro-kaitoune'
  | 'exclusive'
  | 'mutual'
  | 'bot'
  | 'partner'
  | 'event'
  | 'reactive'
  | 'eco'
  | 'verified'
  | 'moderator'
  | 'manager-staff'
  | 'admin'
  | 'support'
  | 'owner'
  | 'beta-tester'
  | 'streamer'

const badgeIds = new Set<BadgeId>([
  'tenure',
  'booster',
  'nitro',
  'nitro-perqui',
  'nitro-deluxe',
  'nitro-kaitoune',
  'exclusive',
  'mutual',
  'bot',
  'partner',
  'event',
  'reactive',
  'eco',
  'verified',
  'moderator',
  'manager-staff',
  'admin',
  'support',
  'owner',
  'beta-tester',
  'streamer',
])

function isBadgeId(value: unknown): value is BadgeId {
  return typeof value === 'string' && [...badgeIds].some((badgeId) => badgeId === value)
}

export function subscribeFirebaseBadgeAssignments(
  onAssignments: (assignments: Record<string, BadgeId[]>) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(collection(getFirebaseFirestore(), 'badgeAssignments'), (snapshot) => {
    const assignments: Record<string, BadgeId[]> = {}
    for (const assignment of snapshot.docs) {
      const badges = assignment.data().badges
      if (!Array.isArray(badges) || !badges.every(isBadgeId)) {
        onError(new Error('Une attribution de badge enregistrée dans Firestore est invalide.'))
        return
      }
      assignments[assignment.id] = badges
    }
    onAssignments(assignments)
  }, onError)
}

export async function grantFirebaseBadge(targetPublicId: string, badgeId: BadgeId): Promise<void> {
  const publicId = targetPublicId.trim()
  if (!/^\d{18}$/.test(publicId)) {
    throw new Error('Saisis un identifiant public NovaCord à 18 chiffres.')
  }
  if (!badgeIds.has(badgeId)) throw new Error('Ce badge n’existe pas.')
  await assignFirebaseBadge(publicId, badgeId)
}

export async function removeFirebaseBadgeAssignment(targetPublicId: string, badgeId: BadgeId): Promise<boolean> {
  const publicId = targetPublicId.trim()
  if (!/^\d{18}$/.test(publicId)) {
    throw new Error('Saisis un identifiant public NovaCord à 18 chiffres.')
  }
  if (!badgeIds.has(badgeId)) throw new Error('Ce badge n’existe pas.')
  return removeFirebaseBadge(publicId, badgeId)
}

export async function grantFirebaseNitroPlan(
  targetPublicId: string,
  plan: 'perqui' | 'deluxe' | 'kaitoune',
  durationMonths: number | null = null,
): Promise<void> {
  const publicId = targetPublicId.trim()
  if (!/^\d{18}$/.test(publicId)) {
    throw new Error('Saisis un identifiant public NovaCord à 18 chiffres.')
  }
  await grantFirebaseNitro(publicId, plan, durationMonths)
}

export async function revokeAllFirebaseNitroPlans(): Promise<void> {
  await revokeAllFirebaseNitro()
}

export async function revokeFirebaseNitroPlan(targetPublicId: string): Promise<void> {
  const publicId = targetPublicId.trim()
  if (!/^\d{18}$/.test(publicId)) {
    throw new Error('Saisis un identifiant public NovaCord à 18 chiffres.')
  }
  await revokeFirebaseNitro(publicId)
}

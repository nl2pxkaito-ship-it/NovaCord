import {
  collection,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'
import { assignFirebaseBadge, getFirebaseFirestore } from './firebaseAuth'

export type BadgeId =
  | 'tenure'
  | 'booster'
  | 'nitro'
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

const badgeIds = new Set<BadgeId>([
  'tenure',
  'booster',
  'nitro',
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

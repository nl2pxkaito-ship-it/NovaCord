import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { getFirebaseFirestore } from './firebaseAuth'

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

  const db = getFirebaseFirestore()
  const matchingProfiles = await getDocs(query(
    collection(db, 'users'),
    where('publicId', '==', publicId),
    limit(2),
  ))
  if (matchingProfiles.empty) {
    throw new Error('Aucun profil ne correspond à cet identifiant public.')
  }
  if (matchingProfiles.size > 1) {
    throw new Error('Cet identifiant public n’est pas unique.')
  }

  const targetProfile = matchingProfiles.docs[0]
  const assignmentRef = doc(db, 'badgeAssignments', targetProfile.id)
  await runTransaction(db, async (transaction) => {
    const assignment = await transaction.get(assignmentRef)
    const currentBadges = assignment.exists() ? assignment.data().badges : []
    if (!Array.isArray(currentBadges) || !currentBadges.every(isBadgeId)) {
      throw new Error('Une attribution de badge enregistrée dans Firestore est invalide.')
    }

    transaction.set(assignmentRef, {
      publicId,
      badges: [...new Set([...currentBadges, badgeId])],
      updatedAt: serverTimestamp(),
    })
  })
}

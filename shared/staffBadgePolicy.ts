export const managerAssignableStaffBadges = ['admin', 'moderator', 'support'] as const
export const globalCommunityDeleteBadges = ['owner', 'manager-staff', 'admin', 'moderator', 'support'] as const

export function canAssignStaffBadge(actorBadges: readonly string[], badgeId: string): boolean {
  return actorBadges.includes('owner')
    || (actorBadges.includes('manager-staff') && managerAssignableStaffBadges.some((id) => id === badgeId))
}

export function hasGlobalCommunityDeleteAccess(actorBadges: readonly string[]): boolean {
  return globalCommunityDeleteBadges.some((badgeId) => actorBadges.includes(badgeId))
}

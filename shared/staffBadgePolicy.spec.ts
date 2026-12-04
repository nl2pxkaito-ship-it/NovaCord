import { describe, expect, it } from 'vitest'
import { canAssignStaffBadge, hasGlobalCommunityDeleteAccess } from './staffBadgePolicy'

describe('staff badge policy', () => {
  it('lets Owners assign any badge', () => {
    expect(canAssignStaffBadge(['owner'], 'manager-staff')).toBe(true)
    expect(canAssignStaffBadge(['owner'], 'owner')).toBe(true)
  })

  it('limits Manager Staff badge grants to Admin, Moderator, and Support', () => {
    for (const badge of ['admin', 'moderator', 'support']) {
      expect(canAssignStaffBadge(['manager-staff'], badge)).toBe(true)
    }
    expect(canAssignStaffBadge(['manager-staff'], 'owner')).toBe(false)
    expect(canAssignStaffBadge(['manager-staff'], 'manager-staff')).toBe(false)
  })

  it('grants global server deletion only to the five staff badges', () => {
    for (const badge of ['owner', 'manager-staff', 'admin', 'moderator', 'support']) {
      expect(hasGlobalCommunityDeleteAccess([badge])).toBe(true)
    }
    expect(hasGlobalCommunityDeleteAccess(['verified', 'nitro'])).toBe(false)
  })
})

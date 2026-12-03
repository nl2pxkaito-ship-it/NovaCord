import { describe, expect, it } from 'vitest'
import { canAssignCommunityRoles, hasCommunityRolePermission } from './firebaseBackend'

const roles = [
  { id: 'moderator', permissions: ['manageRoles', 'viewChannels'] },
  { id: 'admin', permissions: ['manageServer', 'manageRoles', 'viewChannels'] },
]

describe('shared community role authorization', () => {
  it('requires an assigned role containing the requested permission', () => {
    expect(hasCommunityRolePermission(roles, ['moderator'], 'manageRoles')).toBe(true)
    expect(hasCommunityRolePermission(roles, ['moderator'], 'manageServer')).toBe(false)
  })

  it('prevents assigning permissions stronger than the actor has', () => {
    expect(canAssignCommunityRoles(roles, ['moderator'], ['admin'])).toBe(false)
    expect(canAssignCommunityRoles(roles, ['admin'], ['moderator'])).toBe(true)
  })
})

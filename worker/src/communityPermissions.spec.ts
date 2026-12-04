import { describe, expect, it } from 'vitest'
import { canAssignCommunityRoles, canManageCommunityRoleChanges, hasCommunityRolePermission } from './firebaseBackend'

const roles = [
  { id: 'admin', permissions: ['manageServer', 'manageRoles', 'viewChannels'] },
  { id: 'moderator', permissions: ['manageRoles', 'viewChannels'] },
  { id: 'everyone', permissions: ['viewChannels'] },
]

describe('shared community role authorization', () => {
  it('requires an assigned role containing the requested permission', () => {
    expect(hasCommunityRolePermission(roles, ['moderator'], 'manageRoles')).toBe(true)
    expect(hasCommunityRolePermission(roles, ['moderator'], 'manageServer')).toBe(false)
  })

  it('prevents assigning permissions stronger than the actor has', () => {
    expect(canAssignCommunityRoles(roles, ['moderator'], ['admin'])).toBe(false)
    expect(canAssignCommunityRoles(roles, ['admin'], ['moderator'])).toBe(true)
    expect(canAssignCommunityRoles(roles, ['moderator'], ['moderator'], ['moderator'])).toBe(true)
    expect(canAssignCommunityRoles(roles, ['moderator'], ['admin'], ['admin'])).toBe(true)
    expect(canAssignCommunityRoles(roles, ['moderator'], ['everyone'], ['admin'])).toBe(false)
  })

  it('lets role managers edit only roles below their highest role', () => {
    const hierarchy = [
      { id: 'admin', name: 'Admin', permissions: ['manageServer', 'manageRoles', 'viewChannels'] },
      { id: 'moderator', name: 'Modérateur', permissions: ['manageRoles', 'viewChannels'] },
      { id: 'everyone', name: '@everyone', permissions: ['viewChannels'] },
    ]
    const inserted = [
      ...hierarchy.slice(0, 2),
      { id: 'helper', name: 'Aide', permissions: ['viewChannels'] },
      hierarchy[2],
    ]
    const escalated = [
      ...hierarchy.slice(0, 2),
      { id: 'helper', name: 'Aide', permissions: ['manageServer'] },
      hierarchy[2],
    ]
    expect(canManageCommunityRoleChanges(hierarchy, inserted, ['moderator'])).toBe(true)
    expect(canManageCommunityRoleChanges(hierarchy, escalated, ['moderator'])).toBe(false)
    expect(canManageCommunityRoleChanges(hierarchy, [hierarchy[1], hierarchy[0], hierarchy[2]], ['moderator'])).toBe(false)
    expect(canManageCommunityRoleChanges(hierarchy, hierarchy.slice(0, 2), ['moderator'])).toBe(false)
  })
})

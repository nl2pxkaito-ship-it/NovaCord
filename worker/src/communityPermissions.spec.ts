import { describe, expect, it } from 'vitest'
import {
  canAssignCommunityRoles,
  canManageCommunityMemberRoleTarget,
  canManageCommunityRoleChanges,
  hasCommunityRolePermission,
} from './firebaseBackend'

const roles = [
  { id: 'admin', permissions: ['settings.manage', 'roles.manage', 'channels.view'] },
  { id: 'moderator', permissions: ['roles.manage', 'channels.view'] },
  { id: 'everyone', permissions: ['channels.view'] },
]

describe('shared community role authorization', () => {
  it('requires an assigned role containing the requested permission', () => {
    expect(hasCommunityRolePermission(roles, ['moderator'], 'roles.manage')).toBe(true)
    expect(hasCommunityRolePermission(roles, ['moderator'], 'settings.manage')).toBe(false)
    expect(hasCommunityRolePermission([
      { id: 'writer', permissions: ['messages.send'] },
      { id: 'speaker', permissions: ['voice.join'] },
    ], ['writer', 'speaker'], 'voice.join')).toBe(true)
  })

  it('prevents assigning permissions stronger than the actor has', () => {
    expect(canAssignCommunityRoles(roles, ['moderator'], ['admin'])).toBe(false)
    expect(canAssignCommunityRoles(roles, ['admin'], ['moderator'])).toBe(true)
    expect(canAssignCommunityRoles(roles, ['moderator'], ['moderator'], ['moderator'])).toBe(true)
    expect(canAssignCommunityRoles(roles, ['moderator'], ['admin'], ['admin'])).toBe(true)
    expect(canAssignCommunityRoles(roles, ['moderator'], ['everyone'], ['admin'])).toBe(false)
  })

  it('allows the owner to assign roles to themselves without making the owner target editable by others', () => {
    expect(canManageCommunityMemberRoleTarget('owner', 'owner', 'owner')).toBe(true)
    expect(canManageCommunityMemberRoleTarget('moderator', 'owner', 'owner')).toBe(false)
    expect(canManageCommunityMemberRoleTarget('moderator', 'owner', 'moderator')).toBe(true)
  })

  it('lets role managers edit only roles below their highest role', () => {
    const hierarchy = [
      { id: 'admin', name: 'Admin', permissions: ['settings.manage', 'roles.manage', 'channels.view'] },
      { id: 'moderator', name: 'Modérateur', permissions: ['roles.manage', 'channels.view'] },
      { id: 'everyone', name: '@everyone', permissions: ['channels.view'] },
    ]
    const inserted = [
      ...hierarchy.slice(0, 2),
      { id: 'helper', name: 'Aide', permissions: ['channels.view'] },
      hierarchy[2],
    ]
    const escalated = [
      ...hierarchy.slice(0, 2),
      { id: 'helper', name: 'Aide', permissions: ['settings.manage'] },
      hierarchy[2],
    ]
    expect(canManageCommunityRoleChanges(hierarchy, inserted, ['moderator'])).toBe(true)
    expect(canManageCommunityRoleChanges(hierarchy, escalated, ['moderator'])).toBe(false)
    expect(canManageCommunityRoleChanges(hierarchy, [hierarchy[1], hierarchy[0], hierarchy[2]], ['moderator'])).toBe(false)
    expect(canManageCommunityRoleChanges(hierarchy, hierarchy.slice(0, 2), ['moderator'])).toBe(false)
    const changedEveryone = hierarchy.map((role) => (
      role.name === '@everyone' ? { ...role, permissions: [...role.permissions, 'messages.send'] } : role
    ))
    expect(canManageCommunityRoleChanges(hierarchy, changedEveryone, ['moderator'])).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import {
  hasCommunityPermission,
  isCommunityPermission,
  normalizeCommunityPermissions,
} from './communityPermissions'

describe('custom community permission catalog', () => {
  it('uses stable namespaced identifiers and rejects unknown permissions', () => {
    expect(isCommunityPermission('moderation.ban')).toBe(true)
    expect(isCommunityPermission('manage-everything')).toBe(false)
  })

  it('expands stored legacy permissions without losing their existing access', () => {
    expect(normalizeCommunityPermissions(['manageRoles', 'manageServer'])).toEqual(expect.arrayContaining([
      'roles.manage',
      'permissions.manage',
      'members.manage',
      'settings.manage',
      'customization.manage',
      'invites.manage',
      'moderation.ban',
      'logs.activity.view',
    ]))
    expect(hasCommunityPermission(['viewChannels'], 'members.view')).toBe(true)
  })

  it('includes granular channel and voice authorization identifiers', () => {
    expect(isCommunityPermission('channels.permissions.edit')).toBe(true)
    expect(isCommunityPermission('channels.manage_categories')).toBe(true)
    expect(isCommunityPermission('voice.move_members')).toBe(true)
    expect(isCommunityPermission('channels.manage_overwrites')).toBe(true)
  })
})

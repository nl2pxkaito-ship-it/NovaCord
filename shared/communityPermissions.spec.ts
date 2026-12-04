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
})

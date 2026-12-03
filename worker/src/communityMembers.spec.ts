import { describe, expect, it } from 'vitest'
import { toPublicCommunityMember } from './firebaseBackend'

describe('shared community member response', () => {
  it('maps database column names into the public API shape', () => {
    expect(toPublicCommunityMember({
      firebase_uid: 'member-1',
      display_name: 'Member',
      username: 'member',
      role_ids_json: '["role-1"]',
      joined_at: '2026-12-03T12:00:00.000Z',
    })).toEqual({
      uid: 'member-1',
      displayName: 'Member',
      username: 'member',
      roleIds: ['role-1'],
      joinedAt: '2026-12-03T12:00:00.000Z',
    })
  })
})

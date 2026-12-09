import { describe, expect, it } from 'vitest'
import { appendGroupMembers, createGroupMemberList } from './groupConversationRules'

describe('group conversation limits', () => {
  it('counts the creator toward the 20-person maximum', () => {
    const invited = Array.from({ length: 19 }, (_, index) => `friend-${index}`)
    expect(createGroupMemberList('owner', invited)).toHaveLength(20)
    expect(() => createGroupMemberList('owner', [...invited, 'friend-20'])).toThrow('entre 2 et 20')
  })

  it('allows adding existing members but rejects a group larger than 20', () => {
    const members = ['owner', 'friend-1']
    expect(appendGroupMembers(members, ['friend-1', 'friend-2'])).toEqual(['owner', 'friend-1', 'friend-2'])
    expect(() => appendGroupMembers(Array.from({ length: 20 }, (_, index) => `member-${index}`), ['new-member']))
      .toThrow('20 personnes')
  })
})

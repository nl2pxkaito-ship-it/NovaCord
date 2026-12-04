import { describe, expect, it } from 'vitest'
import {
  COMMUNITY_BOOST_BASE_LIMITS,
  COMMUNITY_BOOST_GOAL,
  COMMUNITY_BOOST_TIERS,
  getCommunityBoostLevel,
  getCommunityBoostLimits,
  getNitroBoostQuota,
} from '../shared/communityBoosts'

describe('community boost tiers', () => {
  it('unlocks levels at 2, 7 and 14 boosts', () => {
    expect(COMMUNITY_BOOST_GOAL).toBe(33)
    expect(getCommunityBoostLevel(1)).toBe(0)
    expect(getCommunityBoostLevel(2)).toBe(1)
    expect(getCommunityBoostLevel(6)).toBe(1)
    expect(getCommunityBoostLevel(7)).toBe(2)
    expect(getCommunityBoostLevel(14)).toBe(3)
  })

  it('applies the activated capacity and keeps base limits below level one', () => {
    expect(getCommunityBoostLimits(0)).toEqual(COMMUNITY_BOOST_BASE_LIMITS)
    expect(getCommunityBoostLimits(1).emojiLimit).toBe(100)
    expect(getCommunityBoostLimits(2).stickerLimit).toBe(45)
    expect(getCommunityBoostLimits(3).soundboardSlots).toBe(16)
    expect(COMMUNITY_BOOST_TIERS[2].perks).toContain('Bannière de serveur')
  })

  it('assigns the correct number of boost units to Nitro plans', () => {
    expect(getNitroBoostQuota('kaitoune')).toBe(1)
    expect(getNitroBoostQuota('deluxe')).toBe(2)
    expect(getNitroBoostQuota('perqui')).toBe(3)
    expect(getNitroBoostQuota(null, true)).toBe(3)
    expect(getNitroBoostQuota(null)).toBe(0)
  })
})

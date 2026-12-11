import { describe, expect, it, vi } from 'vitest'
import { NOVACORD_LANGUAGES } from './languagePreferences'
import { hasUnreadUpdateAnnouncement, markUpdateAnnouncementRead, updateAnnouncementCopy } from './updateAnnouncements'

describe('update announcements', () => {
  it('shows each release once per account and browser storage', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    }

    expect(hasUnreadUpdateAnnouncement('account-a', 'release-1', storage)).toBe(true)
    expect(markUpdateAnnouncementRead('account-a', 'release-1', storage)).toBe(true)
    expect(hasUnreadUpdateAnnouncement('account-a', 'release-1', storage)).toBe(false)
    expect(hasUnreadUpdateAnnouncement('account-a', 'release-2', storage)).toBe(true)
    expect(hasUnreadUpdateAnnouncement('account-b', 'release-1', storage)).toBe(true)
  })

  it('does not mark an announcement read when storage fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(markUpdateAnnouncementRead('account-a', 'release-1', {
      setItem: () => { throw new Error('storage unavailable') },
    })).toBe(false)
    expect(console.error).toHaveBeenCalledOnce()
  })

  it('provides complete localized notes for all supported languages', () => {
    expect(Object.keys(updateAnnouncementCopy)).toHaveLength(NOVACORD_LANGUAGES.length)
    for (const { code } of NOVACORD_LANGUAGES) {
      const copy = updateAnnouncementCopy[code]
      expect(copy.title).not.toBe('')
      expect(copy.intro).not.toBe('')
      expect(copy.features).toHaveLength(7)
      expect(copy.features.every(Boolean)).toBe(true)
      expect(copy.acknowledge).not.toBe('')
      expect(copy.saveError).not.toBe('')
    }
  })

  it('describes the server navigation and discovery changes in French', () => {
    const frenchAnnouncement = updateAnnouncementCopy.fr
    expect(frenchAnnouncement.intro).toContain('serveurs')
    expect(frenchAnnouncement.features.join(' ')).toContain('barre latérale NovaCord')
    expect(frenchAnnouncement.features.join(' ')).toContain('annuaire public')
    expect(frenchAnnouncement.features.join(' ')).toContain('sans invitation')
    expect(frenchAnnouncement.features.join(' ')).toContain('Partenariats')
    expect(frenchAnnouncement.features.join(' ')).toContain('24 h')
    expect(frenchAnnouncement.features.join(' ')).toContain('staff')
    expect(frenchAnnouncement.features.join(' ')).toContain('20 personnes')
    expect(frenchAnnouncement.features.join(' ')).toContain('dossiers')
    expect(frenchAnnouncement.intro).toContain('synchronisation des groupes privés est résolu')
  })
})

import { describe, expect, it, vi } from 'vitest'
import { createServerFolder, deleteServerFolder, moveCommunityToFolder, readServerFolders } from './serverFolders'

describe('server folders', () => {
  it('creates a named folder and moves servers without duplicating them', () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'folder-id' })
    const folder = createServerFolder([], '  Jeux  ')
    const moved = moveCommunityToFolder(folder, 'server-a', 'folder-id')
    expect(moved[0].name).toBe('Jeux')
    expect(moveCommunityToFolder(moved, 'server-a', 'folder-id')[0].communityIds).toEqual(['server-a'])
    expect(moveCommunityToFolder(moved, 'server-a', null)[0].communityIds).toEqual([])
    vi.unstubAllGlobals()
  })

  it('rejects invalid names and removes empty folders without changing server data', () => {
    const folder = { id: 'folder-id', name: 'Jeux', communityIds: [] }
    expect(() => createServerFolder([], '  ')).toThrow('Le nom du dossier')
    expect(deleteServerFolder([folder], folder.id)).toEqual([])
  })

  it('loads only valid persisted folders', () => {
    const storage = { getItem: () => JSON.stringify([{ id: 'f', name: ' Jeux ', communityIds: ['a', 'a', 1], extra: true }]) }
    expect(readServerFolders('key', storage)).toEqual([])
  })
})

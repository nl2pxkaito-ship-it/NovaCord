export type ServerFolder = {
  id: string
  name: string
  communityIds: string[]
}

type StorageReader = Pick<Storage, 'getItem'>

export function readServerFolders(key: string, storage: StorageReader = localStorage): ServerFolder[] {
  try {
    const stored: unknown = JSON.parse(storage.getItem(key) ?? '[]')
    if (!Array.isArray(stored)) return []
    return stored.filter((folder): folder is ServerFolder => (
      typeof folder === 'object'
      && folder !== null
      && typeof folder.id === 'string'
      && typeof folder.name === 'string'
      && folder.name.trim().length > 0
      && Array.isArray(folder.communityIds)
      && folder.communityIds.every((id: unknown) => typeof id === 'string')
    )).map((folder) => ({
      id: folder.id,
      name: folder.name.trim().slice(0, 32),
      communityIds: [...new Set(folder.communityIds)],
    }))
  } catch {
    return []
  }
}

export function createServerFolder(folders: readonly ServerFolder[], nameInput: string): ServerFolder[] {
  const name = nameInput.trim()
  if (!name || name.length > 32) throw new Error('Le nom du dossier doit contenir de 1 à 32 caractères.')
  return [...folders, { id: crypto.randomUUID(), name, communityIds: [] }]
}

export function moveCommunityToFolder(
  folders: readonly ServerFolder[],
  communityId: string,
  folderId: string | null,
): ServerFolder[] {
  if (folderId !== null && !folders.some((folder) => folder.id === folderId)) {
    throw new Error('Ce dossier n’existe plus.')
  }
  return folders.map((folder) => ({
    ...folder,
    communityIds: folder.id === folderId
      ? [...new Set([...folder.communityIds.filter((id) => id !== communityId), communityId])]
      : folder.communityIds.filter((id) => id !== communityId),
  }))
}

export function deleteServerFolder(folders: readonly ServerFolder[], folderId: string): ServerFolder[] {
  return folders.filter((folder) => folder.id !== folderId)
}

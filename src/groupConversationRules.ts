export function createGroupMemberList(uid: string, invitedUids: readonly string[]): string[] {
  const members = [...new Set([uid, ...invitedUids])]
  if (!uid || members.length < 2 || members.length > 20 || members.some((member) => !member)) {
    throw new Error('Un groupe doit réunir entre 2 et 20 personnes.')
  }
  return members
}

export function appendGroupMembers(currentUids: readonly string[], addedUids: readonly string[]): string[] {
  if (currentUids.length < 2 || currentUids.length > 20 || new Set(currentUids).size !== currentUids.length) {
    throw new Error('La liste des membres du groupe est invalide.')
  }
  const members = [...new Set([...currentUids, ...addedUids])]
  if (members.some((member) => !member)) throw new Error('La liste des membres du groupe est invalide.')
  if (members.length > 20) throw new Error('Un groupe ne peut pas dépasser 20 personnes.')
  return members
}

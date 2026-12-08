export function planFileSync({ r2Hash, pterodactylHash, previousHash }) {
  if (r2Hash && pterodactylHash) {
    if (r2Hash === pterodactylHash) return 'unchanged'
    if (previousHash === r2Hash) return 'pterodactyl-to-r2'
    if (previousHash === pterodactylHash) return 'r2-to-pterodactyl'
    return 'preserve-conflict-and-use-r2'
  }

  if (r2Hash) return previousHash === r2Hash ? 'delete-r2' : 'r2-to-pterodactyl'
  if (pterodactylHash) return previousHash === pterodactylHash ? 'delete-pterodactyl' : 'pterodactyl-to-r2'
  return 'unchanged'
}

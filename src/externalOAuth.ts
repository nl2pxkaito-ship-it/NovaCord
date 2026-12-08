export type ExternalOAuthResult = {
  provider: 'spotify' | 'github' | 'youtube' | 'twitch'
  status: 'connected' | 'failed'
  reason: string | null
}

export function readExternalOAuthResult(search: string): ExternalOAuthResult | null {
  const params = new URLSearchParams(search)
  const provider = params.get('external_connection')
  const status = params.get('status')
  if ((provider !== 'spotify' && provider !== 'github' && provider !== 'youtube' && provider !== 'twitch')
    || (status !== 'connected' && status !== 'failed')) return null
  return { provider, status, reason: params.get('reason') }
}

export function externalOAuthResultMessage(result: ExternalOAuthResult): string {
  const label = { spotify: 'Spotify', github: 'GitHub', youtube: 'YouTube', twitch: 'Twitch' }[result.provider]
  if (result.status === 'connected') return `${label} est connecté à ton profil.`
  if (result.reason === 'cancelled') return `La connexion ${label} a été annulée.`
  if (result.reason === 'expired') return `La demande ${label} a expiré ou est invalide. Relance la connexion.`
  if (result.provider === 'spotify' && result.reason === 'spotify-premium-required') {
    return 'Spotify exige un abonnement Premium pour le propriétaire de l’application Spotify. Contacte l’équipe NovaCord.'
  }
  if (result.provider === 'spotify' && result.reason === 'spotify-forbidden') {
    return 'Spotify a refusé l’accès au compte. Si l’application est en mode développement, l’équipe NovaCord doit vérifier que ce compte Spotify figure parmi les utilisateurs autorisés.'
  }
  if (result.provider === 'spotify' && result.reason === 'spotify-token-refused') {
    return 'Spotify a refusé la connexion. Réessaie ; si le problème persiste, contacte l’équipe NovaCord pour vérifier la configuration Spotify.'
  }
  return `La connexion ${label} a échoué. Réessaie ; si le problème persiste, contacte l’équipe NovaCord.`
}

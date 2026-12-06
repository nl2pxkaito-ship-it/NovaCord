export const COMMUNITY_PERMISSION_GROUPS = [
  { id: 'access', label: 'Accès au serveur', description: 'Lire les salons et participer.' },
  { id: 'administration', label: 'Administration', description: 'Gérer le serveur, ses rôles et ses membres.' },
  { id: 'channels', label: 'Gestion des salons', description: 'Créer et gérer les salons du serveur.' },
  { id: 'moderation', label: 'Modération', description: 'Appliquer et consulter les mesures de modération.' },
  { id: 'text', label: 'Permissions textuelles', description: 'Envoyer des messages dans les salons.' },
  { id: 'voice', label: 'Permissions vocales', description: 'Rejoindre les salons vocaux.' },
  { id: 'logs', label: 'Statistiques et logs', description: 'Consulter les journaux d’activité disponibles.' },
  { id: 'customization', label: 'Personnalisation', description: 'Personnaliser le profil et les expressions du serveur.' },
] as const

export type CommunityPermissionGroupId = (typeof COMMUNITY_PERMISSION_GROUPS)[number]['id']

export const COMMUNITY_PERMISSION_DEFINITIONS = [
  { id: 'channels.view', group: 'access', label: 'Voir les salons', description: 'Accéder aux salons du serveur.' },
  { id: 'channels.create', group: 'channels', label: 'Créer des salons', description: 'Créer des salons et des catégories.' },
  { id: 'channels.edit', group: 'channels', label: 'Modifier les salons', description: 'Modifier le nom, le sujet et les paramètres des salons.' },
  { id: 'channels.delete', group: 'channels', label: 'Supprimer des salons', description: 'Supprimer des salons après confirmation.' },
  { id: 'channels.duplicate', group: 'channels', label: 'Dupliquer des salons', description: 'Créer une copie d’un salon et de ses paramètres.' },
  { id: 'channels.move', group: 'channels', label: 'Déplacer des salons', description: 'Changer la catégorie ou la position des salons.' },
  { id: 'channels.manage_categories', group: 'channels', label: 'Gérer les catégories', description: 'Créer, modifier, supprimer et réorganiser les catégories.' },
  { id: 'channels.manage_settings', group: 'channels', label: 'Gérer les paramètres avancés', description: 'Modifier les paramètres avancés des salons.' },
  { id: 'channels.permissions.view', group: 'channels', label: 'Voir les permissions des salons', description: 'Consulter les autorisations individuelles des salons.' },
  { id: 'channels.permissions.edit', group: 'channels', label: 'Modifier les permissions des salons', description: 'Éditer les autorisations des rôles et des membres.' },
  { id: 'channels.access.grant', group: 'channels', label: 'Accorder des accès privés', description: 'Ajouter des rôles ou membres à un salon privé.' },
  { id: 'channels.access.revoke', group: 'channels', label: 'Retirer des accès privés', description: 'Retirer des rôles ou membres d’un salon privé.' },
  { id: 'channels.access.manage_private', group: 'channels', label: 'Gérer les salons privés', description: 'Créer et administrer les salons réservés.' },
  { id: 'voice.manage', group: 'voice', label: 'Gérer les salons vocaux', description: 'Modifier les paramètres généraux des salons vocaux.' },
  { id: 'voice.change_limit', group: 'voice', label: 'Modifier les limites vocales', description: 'Changer la limite d’utilisateurs d’un salon vocal.' },
  { id: 'voice.mute_members', group: 'voice', label: 'Couper les membres', description: 'Couper le micro des membres en vocal.' },
  { id: 'voice.move_members', group: 'voice', label: 'Déplacer les membres', description: 'Déplacer les membres entre salons vocaux.' },
  { id: 'voice.manage_access', group: 'voice', label: 'Gérer les accès vocaux', description: 'Modifier les accès aux salons vocaux.' },
  { id: 'channels.manage_webhooks', group: 'channels', label: 'Gérer les webhooks', description: 'Créer et supprimer les webhooks des salons.' },
  { id: 'channels.manage_threads', group: 'channels', label: 'Gérer les fils', description: 'Gérer les fils publics et privés.' },
  { id: 'channels.manage_slowmode', group: 'channels', label: 'Gérer le mode lent', description: 'Configurer la durée du mode lent.' },
  { id: 'channels.manage_overwrites', group: 'channels', label: 'Gérer les overwrites', description: 'Modifier les autorisations Discord des salons.' },
  { id: 'members.view', group: 'access', label: 'Consulter les membres', description: 'Voir les membres et leurs rôles.' },
  { id: 'messages.send', group: 'text', label: 'Envoyer des messages', description: 'Écrire dans les salons textuels.' },
  { id: 'messages.delete_own', group: 'text', label: 'Supprimer ses messages', description: 'Supprimer les messages envoyés par soi-même.' },
  { id: 'messages.delete_all', group: 'moderation', label: 'Supprimer tous les messages', description: 'Supprimer les messages de tous les membres du serveur.' },
  { id: 'voice.join', group: 'voice', label: 'Rejoindre les salons vocaux', description: 'Obtenir un jeton d’accès vocal pour ce serveur.' },
  { id: 'channels.manage', group: 'channels', label: 'Gérer les salons', description: 'Créer et modifier la liste des salons.' },
  { id: 'roles.manage', group: 'administration', label: 'Gérer les rôles', description: 'Créer, renommer, réordonner et supprimer les rôles sous votre rang.' },
  { id: 'permissions.manage', group: 'administration', label: 'Gérer les permissions', description: 'Modifier les permissions des rôles que vous êtes autorisé à gérer.' },
  { id: 'members.manage', group: 'administration', label: 'Gérer les rôles des membres', description: 'Attribuer ou retirer les rôles situés sous votre rang.' },
  { id: 'settings.manage', group: 'administration', label: 'Gérer les paramètres du serveur', description: 'Modifier le nom, les règles d’accès et les niveaux de boosts activés.' },
  { id: 'invites.manage', group: 'administration', label: 'Gérer les invitations', description: 'Consulter, créer et révoquer les invitations du serveur.' },
  { id: 'moderation.kick', group: 'moderation', label: 'Expulser un membre', description: 'Retirer un membre du serveur sans le bannir.' },
  { id: 'moderation.ban', group: 'moderation', label: 'Bannir un membre', description: 'Bannir un membre et empêcher son retour par invitation.' },
  { id: 'moderation.bans.view', group: 'moderation', label: 'Consulter les bannissements', description: 'Voir la liste des membres bannis et les motifs enregistrés.' },
  { id: 'moderation.unban', group: 'moderation', label: 'Débannir un membre', description: 'Retirer un bannissement existant.' },
  { id: 'logs.activity.view', group: 'logs', label: 'Consulter les journaux d’activité', description: 'Lire le journal des actions du serveur.' },
  { id: 'customization.manage', group: 'customization', label: 'Personnaliser le serveur', description: 'Modifier le profil, les émojis, autocollants et sons du serveur.' },
] as const satisfies readonly {
  id: string
  group: CommunityPermissionGroupId
  label: string
  description: string
}[]

export type CommunityPermission = (typeof COMMUNITY_PERMISSION_DEFINITIONS)[number]['id']

const permissionIds = new Set<string>(COMMUNITY_PERMISSION_DEFINITIONS.map(({ id }) => id))

const legacyPermissionExpansion: Record<string, readonly CommunityPermission[]> = {
  viewChannels: ['channels.view', 'members.view'],
  sendMessages: ['messages.send'],
  createChannels: ['channels.manage', 'channels.create', 'channels.edit', 'channels.manage_categories'],
  manageRoles: ['roles.manage', 'permissions.manage', 'members.manage', 'members.view'],
  joinVoice: ['voice.join'],
  manageServer: [
    'settings.manage',
    'customization.manage',
    'invites.manage',
    'moderation.kick',
    'moderation.ban',
    'moderation.bans.view',
    'moderation.unban',
    'logs.activity.view',
    'members.view',
  ],
}

export type LegacyCommunityPermission = keyof typeof legacyPermissionExpansion
export type StoredCommunityPermission = CommunityPermission | LegacyCommunityPermission

export function isStoredCommunityPermission(value: unknown): value is StoredCommunityPermission {
  return typeof value === 'string' && (permissionIds.has(value) || value in legacyPermissionExpansion)
}

export function isCommunityPermission(value: unknown): value is CommunityPermission {
  return typeof value === 'string' && permissionIds.has(value)
}

export function normalizeCommunityPermissions(values: readonly unknown[]): CommunityPermission[] {
  const permissions = new Set<CommunityPermission>()
  for (const value of values) {
    if (typeof value !== 'string') continue
    if (isCommunityPermission(value)) {
      permissions.add(value)
      continue
    }
    for (const permission of legacyPermissionExpansion[value] ?? []) permissions.add(permission)
  }
  return [...permissions]
}

export function hasCommunityPermission(
  permissions: readonly unknown[],
  requested: CommunityPermission,
): boolean {
  return normalizeCommunityPermissions(permissions).includes(requested)
}

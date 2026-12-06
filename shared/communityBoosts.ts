export const COMMUNITY_BOOST_GOAL = 33

export const COMMUNITY_BOOST_PERKS = [
  {
    id: 'server-tag',
    title: 'Tag du serveur',
    description: 'Laisse les membres représenter ton serveur partout sur Novacord.',
    requiredBoosts: 3,
  },
  {
    id: 'badge-pack',
    title: 'Packs de badges de tag de serveur',
    description: 'Démarque-toi avec des packs de badges spéciaux pour ton tag de serveur.',
    requiredBoosts: 2,
  },
  {
    id: 'role-styles',
    title: 'Styles de rôles améliorés',
    description: 'Donne à certains rôles la possibilité de se démarquer avec des degrés de couleur.',
    requiredBoosts: 3,
  },
] as const

export const COMMUNITY_BOOST_BASE_LIMITS = {
  emojiLimit: 50,
  stickerLimit: 30,
  soundboardSlots: 4,
}

export const COMMUNITY_BOOST_TIERS = [
  {
    level: 1,
    requiredBoosts: 2,
    emojiLimit: 100,
    stickerLimit: 40,
    soundboardSlots: 8,
    perks: ['100 émojis', '40 autocollants', '8 sons'],
  },
  {
    level: 2,
    requiredBoosts: 7,
    emojiLimit: 150,
    stickerLimit: 45,
    soundboardSlots: 12,
    perks: ['150 émojis', '45 autocollants', '12 sons'],
  },
  {
    level: 3,
    requiredBoosts: 14,
    emojiLimit: 250,
    stickerLimit: 60,
    soundboardSlots: 16,
    perks: ['250 émojis', '60 autocollants', '16 sons', 'Bannière de serveur'],
  },
] as const

export const COMMUNITY_SOUND_CATALOG = [
  { id: 'ping', label: 'Ping' },
  { id: 'boop', label: 'Boop' },
  { id: 'alert', label: 'Alerte' },
  { id: 'win', label: 'Victoire' },
  { id: 'chime', label: 'Carillon' },
  { id: 'pop', label: 'Pop' },
  { id: 'laser', label: 'Laser' },
  { id: 'whoosh', label: 'Whoosh' },
  { id: 'heartbeat', label: 'Battement' },
  { id: 'bounce', label: 'Rebond' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'spark', label: 'Étincelle' },
  { id: 'horn', label: 'Klaxon' },
  { id: 'boing', label: 'Boing' },
  { id: 'sweep', label: 'Balayage' },
  { id: 'drum', label: 'Tambour' },
] as const

export function getCommunityBoostLevel(boostCount: number): number {
  return COMMUNITY_BOOST_TIERS.reduce(
    (level, tier) => boostCount >= tier.requiredBoosts ? tier.level : level,
    0,
  )
}

export function getCommunityBoostLimits(activeLevel: number) {
  const tier = [...COMMUNITY_BOOST_TIERS].reverse().find((item) => item.level <= activeLevel)
  return tier ?? COMMUNITY_BOOST_BASE_LIMITS
}

export function getNitroBoostQuota(plan: string | null, hasFreeNitro = false): number {
  if (hasFreeNitro || plan === 'perqui') return 3
  if (plan === 'deluxe') return 2
  if (plan === 'kaitoune') return 1
  return 0
}

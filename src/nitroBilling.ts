import { getFirebaseIdToken } from './firebaseAuth'

export type NitroPlan = 'perqui' | 'deluxe' | 'kaitoune'
export type NitroFeature =
  | 'themes'
  | 'animatedNickname'
  | 'serverEmojis'
  | 'exclusiveBadge'
  | 'customCursor'
  | 'scheduledMessages'
  | 'premiumRoles'
  | 'advancedFileSharing'
  | 'gamingCard'
  | 'accountLevel'
  | 'hideFromSearch'
export type NitroSubscriptionStatus = {
  plan: NitroPlan | null
  active: boolean
  free: boolean
  hasStripeCustomer: boolean
  currentPeriodEnd: number | null
}

const plansByFeature: Record<NitroFeature, readonly NitroPlan[]> = {
  themes: ['perqui', 'deluxe', 'kaitoune'],
  animatedNickname: ['perqui', 'deluxe', 'kaitoune'],
  serverEmojis: ['perqui', 'deluxe', 'kaitoune'],
  exclusiveBadge: ['perqui', 'deluxe'],
  customCursor: ['perqui'],
  scheduledMessages: ['perqui', 'deluxe', 'kaitoune'],
  premiumRoles: ['perqui', 'deluxe', 'kaitoune'],
  advancedFileSharing: ['perqui', 'deluxe'],
  gamingCard: ['perqui', 'deluxe', 'kaitoune'],
  accountLevel: ['perqui', 'deluxe', 'kaitoune'],
  hideFromSearch: ['perqui', 'deluxe', 'kaitoune'],
}

export function hasNitroFeature(plan: NitroPlan | null, feature: NitroFeature): boolean {
  return plan !== null && plansByFeature[feature].includes(plan)
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function requestNitroApi(path: string, body?: unknown): Promise<unknown> {
  if (!apiBaseUrl) {
    throw new Error('L’API Nitro n’est pas configurée. Ajoute VITE_API_BASE_URL dans les variables Vercel.')
  }
  const token = await getFirebaseIdToken()
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = typeof result === 'object'
      && result !== null
      && 'error' in result
      && typeof result.error === 'string'
      ? result.error
      : `L’API Nitro a répondu avec le code ${response.status}.`
    throw new Error(message)
  }
  if (!isRecord(result)) {
    throw new Error('La réponse de l’API Nitro est invalide.')
  }
  return result
}

export async function fetchNitroSubscription(): Promise<NitroSubscriptionStatus> {
  const result = await requestNitroApi('/api/nitro/status')
  if (
    !isRecord(result)
    || typeof result.active !== 'boolean'
    || typeof result.free !== 'boolean'
    || typeof result.hasStripeCustomer !== 'boolean'
    || !(result.plan === null || result.plan === 'perqui' || result.plan === 'deluxe' || result.plan === 'kaitoune')
    || !(result.currentPeriodEnd === null || typeof result.currentPeriodEnd === 'number')
  ) {
    throw new Error('La réponse du statut Nitro est invalide.')
  }
  return {
    plan: result.plan,
    active: result.active,
    free: result.free,
    hasStripeCustomer: result.hasStripeCustomer,
    currentPeriodEnd: result.currentPeriodEnd,
  }
}

export async function startNitroCheckout(plan: NitroPlan): Promise<string> {
  const result = await requestNitroApi('/api/nitro/checkout', { plan })
  if (!isRecord(result) || typeof result.url !== 'string' || !result.url.startsWith('https://checkout.stripe.com/')) {
    throw new Error('Stripe n’a pas fourni une URL de paiement valide.')
  }
  return result.url
}

export async function openNitroCustomerPortal(): Promise<string> {
  const result = await requestNitroApi('/api/nitro/portal', {})
  if (!isRecord(result) || typeof result.url !== 'string' || !result.url.startsWith('https://billing.stripe.com/')) {
    throw new Error('Stripe n’a pas fourni une URL de gestion valide.')
  }
  return result.url
}

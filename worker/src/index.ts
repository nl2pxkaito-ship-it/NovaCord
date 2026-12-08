import Stripe from 'stripe'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { hasFreeNitroEntitlement } from './ownerNitro'
import {
  handleFirebaseBackend,
  handleScheduledFirebaseBackend,
  handleScheduledNativeBotHostingTasks,
  HttpError as FirebaseBackendHttpError,
} from './firebaseBackend'

type NitroPlan = 'perqui' | 'deluxe' | 'kaitoune'

interface Env {
  DB: D1Database
  AI?: Ai
  ATTACHMENTS: R2Bucket
  FIREBASE_PROJECT_ID: string
  FIREBASE_API_KEY?: string
  APP_ORIGIN: string
  STRIPE_SECRET_KEY: string
  STRIPE_WEBHOOK_SECRET: string
  STRIPE_PRICE_NITRO_PERQUI: string
  STRIPE_PRICE_NITRO_DELUXE: string
  STRIPE_PRICE_NITRO_KAITOUNE: string
  GOOGLE_SERVICE_ACCOUNT_JSON: string
  LIVEKIT_URL: string
  LIVEKIT_API_KEY: string
  LIVEKIT_API_SECRET: string
  WORKER_PUBLIC_URL: string
  SPOTIFY_CLIENT_ID: string
  SPOTIFY_CLIENT_SECRET: string
  GITHUB_CLIENT_ID: string
  GITHUB_CLIENT_SECRET: string
  GOOGLE_OAUTH_CLIENT_ID: string
  GOOGLE_OAUTH_CLIENT_SECRET: string
  TWITCH_CLIENT_ID: string
  TWITCH_CLIENT_SECRET: string
  HOSTING_PROVIDER_URL: string
  HOSTING_PROVIDER_SECRET: string
  BOT_RUNNER_URL: string
  BOT_RUNNER_SECRET: string
}

interface SubscriptionRow {
  firebase_uid: string
  stripe_customer_id: string | null
  plan: NitroPlan | null
  status: string | null
  current_period_end: number | null
}

const firebaseJwks = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
)
const stripeCryptoProvider = Stripe.createSubtleCryptoProvider()

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

function corsHeaders(request: Request, env: Env): Headers {
  const headers = new Headers({
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  })
  const origin = request.headers.get('Origin')
  const allowedOrigins = new Set([
    env.APP_ORIGIN,
    'https://novacord.fr',
    'https://www.novacord.fr',
    'https://nova-cord-nine.vercel.app',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ])
  if (origin && allowedOrigins.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
  }
  return headers
}

function jsonResponse(request: Request, env: Env, body: unknown, status = 200): Response {
  const headers = corsHeaders(request, env)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  return new Response(JSON.stringify(body), { status, headers })
}

function getStripe(env: Env): Stripe {
  if (!env.STRIPE_SECRET_KEY) throw new HttpError(503, 'Le paiement Nitro n’est pas encore configuré.')
  return new Stripe(env.STRIPE_SECRET_KEY, {
    httpClient: Stripe.createFetchHttpClient(),
  })
}

async function authenticatedUid(request: Request, env: Env): Promise<{ uid: string; idToken: string; email?: string }> {
  const authorization = request.headers.get('Authorization') ?? ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!token) throw new HttpError(401, 'Connecte-toi pour continuer.')

  try {
    const { payload } = await jwtVerify(token, firebaseJwks, {
      issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,
      audience: env.FIREBASE_PROJECT_ID,
      algorithms: ['RS256'],
    })
    if (typeof payload.sub !== 'string' || !payload.sub) throw new Error('Missing Firebase user ID.')
    return {
      uid: payload.sub,
      idToken: token,
      ...(typeof payload.email === 'string' ? { email: payload.email } : {}),
    }
  } catch {
    throw new HttpError(401, 'La session Firebase est invalide ou expirée. Reconnecte-toi.')
  }
}

function planForPrice(env: Env, priceId: string | undefined): NitroPlan | null {
  if (!priceId) return null
  if (priceId === env.STRIPE_PRICE_NITRO_PERQUI) return 'perqui'
  if (priceId === env.STRIPE_PRICE_NITRO_DELUXE) return 'deluxe'
  if (priceId === env.STRIPE_PRICE_NITRO_KAITOUNE) return 'kaitoune'
  return null
}

function priceIdForPlan(env: Env, plan: NitroPlan): string {
  const priceIds: Record<NitroPlan, string> = {
    perqui: env.STRIPE_PRICE_NITRO_PERQUI,
    deluxe: env.STRIPE_PRICE_NITRO_DELUXE,
    kaitoune: env.STRIPE_PRICE_NITRO_KAITOUNE,
  }
  const priceId = priceIds[plan]
  if (!priceId) throw new HttpError(503, 'Les offres Nitro ne sont pas encore configurées dans Stripe.')
  return priceId
}

async function getSubscription(env: Env, uid: string): Promise<SubscriptionRow | null> {
  return env.DB.prepare(
    'SELECT firebase_uid, stripe_customer_id, plan, status, current_period_end FROM nitro_subscriptions WHERE firebase_uid = ?',
  ).bind(uid).first<SubscriptionRow>()
}

async function getStatus(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') throw new HttpError(405, 'Méthode non autorisée.')
  const { uid, idToken } = await authenticatedUid(request, env)
  const free = await hasFreeNitroEntitlement(uid, idToken, env.FIREBASE_PROJECT_ID)
  const subscription = await getSubscription(env, uid)
  const paidSubscriptionActive = Boolean(
    subscription?.plan
      && (subscription.status === 'active' || subscription.status === 'trialing')
      && (subscription.current_period_end === null || subscription.current_period_end * 1000 > Date.now()),
  )
  const active = free || paidSubscriptionActive
  return jsonResponse(request, env, {
    plan: paidSubscriptionActive ? subscription?.plan ?? null : free ? 'perqui' : null,
    active,
    free,
    hasStripeCustomer: Boolean(subscription?.stripe_customer_id),
    currentPeriodEnd: !paidSubscriptionActive ? null : subscription?.current_period_end ?? null,
  })
}

async function createCheckout(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') throw new HttpError(405, 'Méthode non autorisée.')
  const { uid, idToken, email } = await authenticatedUid(request, env)
  const body: unknown = await request.json().catch(() => null)
  if (typeof body !== 'object' || body === null || !('plan' in body)) {
    throw new HttpError(400, 'Sélectionne une offre Nitro valide.')
  }
  const plan = body.plan
  if (plan !== 'perqui' && plan !== 'deluxe' && plan !== 'kaitoune') {
    throw new HttpError(400, 'Sélectionne une offre Nitro valide.')
  }
  if (plan === 'perqui' && await hasFreeNitroEntitlement(uid, idToken, env.FIREBASE_PROJECT_ID)) {
    throw new HttpError(409, 'Nova Low est offert gratuitement avec le badge Owner.')
  }
  const existing = await getSubscription(env, uid)
  if (existing?.plan
    && (existing.status === 'active' || existing.status === 'trialing')
    && (existing.current_period_end === null || existing.current_period_end * 1000 > Date.now())) {
    throw new HttpError(409, 'Un abonnement Nitro est déjà actif. Utilise le bouton de gestion.')
  }
  const stripe = getStripe(env)
  let customerId = existing?.stripe_customer_id
  if (!customerId) {
    const customer = await stripe.customers.create({
      ...(email ? { email } : {}),
      metadata: { firebaseUid: uid },
    })
    customerId = customer.id
    await env.DB.prepare(
      `INSERT INTO nitro_subscriptions (firebase_uid, stripe_customer_id, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(firebase_uid) DO UPDATE SET stripe_customer_id = excluded.stripe_customer_id, updated_at = excluded.updated_at`,
    ).bind(uid, customerId, Math.floor(Date.now() / 1000)).run()
  }
  const appOrigin = 'https://www.novacord.fr'
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: priceIdForPlan(env, plan), quantity: 1 }],
    success_url: `${appOrigin}/?nitro=success`,
    cancel_url: `${appOrigin}/?nitro=cancelled`,
    client_reference_id: uid,
    metadata: { firebaseUid: uid, plan },
    subscription_data: { metadata: { firebaseUid: uid, plan } },
    allow_promotion_codes: true,
  })
  if (!session.url) throw new HttpError(502, 'Stripe n’a pas fourni une URL de paiement.')
  return jsonResponse(request, env, { url: session.url })
}

async function createPortal(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') throw new HttpError(405, 'Méthode non autorisée.')
  const { uid } = await authenticatedUid(request, env)
  const subscription = await getSubscription(env, uid)
  if (!subscription?.stripe_customer_id) throw new HttpError(404, 'Aucun abonnement Stripe à gérer.')
  const stripe = getStripe(env)
  const session = await stripe.billingPortal.sessions.create({
    customer: subscription.stripe_customer_id,
    return_url: 'https://www.novacord.fr/',
  })
  if (!session.url) throw new HttpError(502, 'Stripe n’a pas fourni une URL de gestion.')
  return jsonResponse(request, env, { url: session.url })
}

async function syncSubscription(env: Env, subscription: Stripe.Subscription): Promise<void> {
  const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id
  let uid: string | undefined = subscription.metadata.firebaseUid || undefined
  if (!uid) {
    const existing = await env.DB.prepare(
      'SELECT firebase_uid FROM nitro_subscriptions WHERE stripe_customer_id = ?',
    ).bind(customerId).first<{ firebase_uid: string }>()
    uid = existing?.firebase_uid
  }
  if (!uid) {
    console.error('Stripe subscription has no matching Firebase account.')
    return
  }

  const plan = planForPrice(env, subscription.items.data[0]?.price.id)
  const isEntitled = (subscription.status === 'active' || subscription.status === 'trialing') && plan !== null
  const currentPeriodEnd = subscription.items.data[0]?.current_period_end ?? null
  await env.DB.prepare(
    `INSERT INTO nitro_subscriptions
       (firebase_uid, stripe_customer_id, stripe_subscription_id, plan, status, current_period_end, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(firebase_uid) DO UPDATE SET
       stripe_customer_id = excluded.stripe_customer_id,
       stripe_subscription_id = excluded.stripe_subscription_id,
       plan = excluded.plan,
       status = excluded.status,
       current_period_end = excluded.current_period_end,
       updated_at = excluded.updated_at`,
  ).bind(
    uid,
    customerId,
    subscription.id,
    isEntitled ? plan : null,
    subscription.status,
    currentPeriodEnd,
    Math.floor(Date.now() / 1000),
  ).run()
}

async function handleWebhook(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') throw new HttpError(405, 'Méthode non autorisée.')
  if (!env.STRIPE_WEBHOOK_SECRET) throw new HttpError(503, 'Le webhook Stripe n’est pas encore configuré.')
  const signature = request.headers.get('stripe-signature')
  if (!signature) throw new HttpError(400, 'Signature Stripe manquante.')

  const stripe = getStripe(env)
  const body = new Uint8Array(await request.arrayBuffer())
  let event: Stripe.Event
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
      undefined,
      stripeCryptoProvider,
    )
  } catch {
    throw new HttpError(400, 'Signature Stripe invalide.')
  }

  if (
    event.type === 'customer.subscription.created'
    || event.type === 'customer.subscription.updated'
    || event.type === 'customer.subscription.deleted'
  ) {
    await syncSubscription(env, event.data.object as Stripe.Subscription)
  }
  return new Response('ok', { status: 200 })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/nitro/webhook') {
      try {
        return await handleWebhook(request, env)
      } catch (error) {
        const status = error instanceof HttpError ? error.status : 500
        if (!(error instanceof HttpError)) console.error('Stripe webhook processing failed.', error)
        return new Response(error instanceof HttpError ? error.message : 'Webhook Stripe indisponible.', { status })
      }
    }

    if (
      url.pathname === '/api/bot-runtime/poll'
      || url.pathname === '/api/bot-runtime/reply'
      || url.pathname === '/api/bot-runtime/ack'
    ) {
      const runtimeResponse = await handleFirebaseBackend(request, env)
      return runtimeResponse ?? new Response('Not found', { status: 404 })
    }

    const headers = corsHeaders(request, env)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })

    try {
      if (request.method === 'GET' && (
        url.pathname === '/api/backend/profile-avatar'
        || url.pathname === '/api/backend/profile-banner'
      )) {
        const firebaseResponse = await handleFirebaseBackend(request, env)
        if (firebaseResponse) {
          const publicHeaders = new Headers(firebaseResponse.headers)
          publicHeaders.set('Access-Control-Allow-Origin', '*')
          publicHeaders.set('Cross-Origin-Resource-Policy', 'cross-origin')
          return new Response(firebaseResponse.body, {
            status: firebaseResponse.status,
            headers: publicHeaders,
          })
        }
      }

      if (request.method === 'GET' && /^\/api\/oauth\/(spotify|github|youtube|twitch)\/callback$/.test(url.pathname)) {
        const firebaseResponse = await handleFirebaseBackend(request, env)
        if (firebaseResponse) return firebaseResponse
      }

      if (!headers.has('Access-Control-Allow-Origin')) {
        return jsonResponse(request, env, { error: 'Origine non autorisée.' }, 403)
      }

      const firebaseResponse = await handleFirebaseBackend(request, env)
      if (firebaseResponse) {
        const mergedHeaders = new Headers(headers)
        firebaseResponse.headers.forEach((value, key) => mergedHeaders.set(key, value))
        return new Response(firebaseResponse.body, {
          status: firebaseResponse.status,
          headers: mergedHeaders,
        })
      }
      if (url.pathname === '/api/nitro/status') return await getStatus(request, env)
      if (url.pathname === '/api/nitro/checkout') return await createCheckout(request, env)
      if (url.pathname === '/api/nitro/portal') return await createPortal(request, env)
      return jsonResponse(request, env, { error: 'Route introuvable.' }, 404)
    } catch (error) {
      const expectedError = error instanceof HttpError || error instanceof FirebaseBackendHttpError
      const status = expectedError ? error.status : 500
      if (!expectedError) console.error('Nitro API request failed.', error)
      return jsonResponse(
        request,
        env,
        { error: expectedError ? error.message : 'Le service Nitro est momentanément indisponible.' },
        status,
      )
    }
  },
  async scheduled(controller: ScheduledController, env: Env, context: ExecutionContext): Promise<void> {
    context.waitUntil(controller.cron === '* * * * *'
      ? handleScheduledNativeBotHostingTasks(env)
      : handleScheduledFirebaseBackend(env))
  },
} satisfies ExportedHandler<Env>

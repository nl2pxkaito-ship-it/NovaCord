import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const [uid, enabledText] = process.argv.slice(2)
if (!uid || !['true', 'false'].includes(enabledText ?? '')) {
  throw new Error('Usage: node scripts/set-staff-claim.mjs <firebase-uid> <true|false>')
}

initializeApp({ credential: applicationDefault() })
const auth = getAuth()
const user = await auth.getUser(uid)
await auth.setCustomUserClaims(uid, { ...user.customClaims, staff: enabledText === 'true' })
console.log(`Staff ${enabledText === 'true' ? 'activé' : 'retiré'} pour ${uid}. Le compte devra renouveler son jeton.`)

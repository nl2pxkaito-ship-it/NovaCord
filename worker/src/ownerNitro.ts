export const rootOwnerUid = '60Px00unZucT52b2DDAONEsqNj32'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function hasFreeNitroEntitlement(
  uid: string,
  idToken: string,
  firebaseProjectId: string,
): Promise<boolean> {
  if (uid === rootOwnerUid) return true

  const documentUrl = new URL(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseProjectId)}/databases/(default)/documents/badgeAssignments/${encodeURIComponent(uid)}`,
  )
  const response = await fetch(documentUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
  })
  if (response.status === 404) return false
  if (!response.ok) {
    throw new Error(`Firestore n’a pas pu vérifier le badge Owner (${response.status}).`)
  }

  const document: unknown = await response.json()
  if (!isRecord(document) || !isRecord(document.fields) || !isRecord(document.fields.badges)) {
    throw new Error('Le document de badges retourné par Firestore est invalide.')
  }
  const arrayValue = document.fields.badges.arrayValue
  if (!isRecord(arrayValue)) {
    throw new Error('La liste de badges retournée par Firestore est invalide.')
  }
  const values = arrayValue.values
  if (values === undefined) return false
  if (!Array.isArray(values) || !values.every(isRecord)) {
    throw new Error('La liste de badges retournée par Firestore est invalide.')
  }

  return values.some((value) => value.stringValue === 'owner')
}

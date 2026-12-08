export async function liveKitIdentityForUid(uid: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid)))
  return `u_${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
}

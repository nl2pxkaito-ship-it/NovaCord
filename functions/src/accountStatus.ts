export type AccountStatusLevel = 'good' | 'limited' | 'very-limited' | 'at-risk' | 'suspended'

export function getAccountStatusLevel(activeWarnings: number, permanentlySuspended: boolean): AccountStatusLevel {
  if (permanentlySuspended || activeWarnings >= 4) return 'suspended'
  if (activeWarnings === 3) return 'at-risk'
  if (activeWarnings === 2) return 'very-limited'
  if (activeWarnings === 1) return 'limited'
  return 'good'
}

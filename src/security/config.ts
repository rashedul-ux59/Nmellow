export const securityConfig = {
  storageKey: 'nmellow:security-verification',
  challengeCode: '246810',
  simulatedLatencyMs: 450,
  password: {
    minLength: 10,
    requireUppercase: true,
    requireLowercase: true,
    requireNumber: true,
    requireSymbol: true,
  },
  historyPageSize: 8,
} as const

export function validatePassword(value: string) {
  const rules = securityConfig.password
  if (value.length < rules.minLength) return `Use at least ${rules.minLength} characters.`
  if (rules.requireUppercase && !/[A-Z]/.test(value)) return 'Add an uppercase letter.'
  if (rules.requireLowercase && !/[a-z]/.test(value)) return 'Add a lowercase letter.'
  if (rules.requireNumber && !/\d/.test(value)) return 'Add a number.'
  if (rules.requireSymbol && !/[^A-Za-z0-9]/.test(value)) return 'Add a symbol.'
  return ''
}

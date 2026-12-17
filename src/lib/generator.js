const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const LOWER = 'abcdefghijkmnopqrstuvwxyz'
const DIGITS = '23456789'
const SYMBOLS = '!@#$%^&*()-_=+[]{}:,.?'

export function generatePassword({
  length = 24,
  upper = true,
  lower = true,
  digits = true,
  symbols = true,
} = {}) {
  if (!Number.isInteger(length) || length < 12 || length > 128) {
    throw new RangeError('Password length must be between 12 and 128 characters.')
  }
  let alphabet = ''
  if (upper) alphabet += UPPER
  if (lower) alphabet += LOWER
  if (digits) alphabet += DIGITS
  if (symbols) alphabet += SYMBOLS
  if (!alphabet) throw new Error('Select at least one character group.')

  const limit = Math.floor(256 / alphabet.length) * alphabet.length
  const output = []
  while (output.length < length) {
    const batch = crypto.getRandomValues(new Uint8Array(Math.max(16, length - output.length)))
    for (const byte of batch) {
      if (byte >= limit) continue
      output.push(alphabet[byte % alphabet.length])
      if (output.length === length) break
    }
  }
  return output.join('')
}

export function estimateEntropyBits(password, enabledGroups = {}) {
  const groups = Object.keys(enabledGroups).length
    ? Object.entries(enabledGroups).filter(([, enabled]) => enabled).map(([name]) => name)
    : ['upper', 'lower', 'digits', 'symbols']
  const sizes = { upper: 24, lower: 25, digits: 8, symbols: SYMBOLS.length }
  const alphabetSize = groups.reduce((sum, group) => sum + (sizes[group] || 0), 0)
  if (!password || alphabetSize < 2) return 0
  return Math.round(password.length * Math.log2(alphabetSize))
}

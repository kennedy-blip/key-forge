const GROUPS = {
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  lower: 'abcdefghijkmnopqrstuvwxyz',
  digits: '23456789',
  symbols: '!@#$%^&*()-_=+[]{}:,.?',
}

function randomIndex(max) {
  const limit = Math.floor(256 / max) * max
  while (true) {
    const value = crypto.getRandomValues(new Uint8Array(1))[0]
    if (value < limit) return value % max
  }
}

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
  const selected = Object.entries({ upper, lower, digits, symbols })
    .filter(([, enabled]) => enabled)
    .map(([name]) => GROUPS[name])
  if (!selected.length) throw new Error('Select at least one character group.')
  if (length < selected.length) throw new RangeError('Password length is too short for the selected groups.')

  const alphabet = selected.join('')
  const output = selected.map(group => group[randomIndex(group.length)])
  while (output.length < length) output.push(alphabet[randomIndex(alphabet.length)])
  for (let index = output.length - 1; index > 0; index--) {
    const swap = randomIndex(index + 1)
    ;[output[index], output[swap]] = [output[swap], output[index]]
  }
  return output.join('')
}

export function estimateEntropyBits(password, enabledGroups = {}) {
  const groups = Object.keys(enabledGroups).length
    ? Object.entries(enabledGroups).filter(([, enabled]) => enabled).map(([name]) => name)
    : Object.keys(GROUPS)
  const alphabetSize = groups.reduce((sum, group) => sum + (GROUPS[group]?.length || 0), 0)
  if (!password || alphabetSize < 2) return 0
  return Math.round(password.length * Math.log2(alphabetSize))
}

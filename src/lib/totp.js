const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

function decodeBase32(value) {
  const normalized = value.toUpperCase().replace(/[\\s=-]/g, '')
  if (!normalized || [...normalized].some(char => !BASE32.includes(char))) {
    throw new Error('Enter a valid Base32 TOTP secret.')
  }
  let bits = ''
  for (const char of normalized) bits += BASE32.indexOf(char).toString(2).padStart(5, '0')
  const bytes = []
  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(Number.parseInt(bits.slice(index, index + 8), 2))
  }
  return new Uint8Array(bytes)
}

export async function generateTOTP(secret, {
  timestamp = Date.now(),
  period = 30,
  digits = 6,
} = {}) {
  if (!Number.isInteger(period) || period < 15 || period > 120) throw new RangeError('TOTP period must be 15–120 seconds.')
  if (![6, 8].includes(digits)) throw new RangeError('TOTP digits must be 6 or 8.')
  const keyBytes = decodeBase32(secret)
  const counter = BigInt(Math.floor(timestamp / 1000 / period))
  const message = new Uint8Array(8)
  new DataView(message.buffer).setBigUint64(0, counter)
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, message))
  const offset = digest[digest.length - 1] & 0x0f
  const binary = ((digest[offset] & 0x7f) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3]
  return String(binary % (10 ** digits)).padStart(digits, '0')
}

export function totpSecondsRemaining(timestamp = Date.now(), period = 30) {
  return period - (Math.floor(timestamp / 1000) % period)
}

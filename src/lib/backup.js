const encoder = new TextEncoder()
const decoder = new TextDecoder()
const BACKUP_FORMAT = 'key-forge-encrypted-backup'
const BACKUP_AAD = encoder.encode('key-forge-backup-v1')
const ITERATIONS = 600000

function bytes(length) {
  return crypto.getRandomValues(new Uint8Array(length))
}
function toBase64(value) {
  let binary = ''
  for (let offset = 0; offset < value.length; offset += 0x8000) {
    binary += String.fromCharCode(...value.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}
function fromBase64(value) {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0))
}

async function deriveBackupKey(password, salt) {
  if (typeof password !== 'string' || password.length < 12) {
    throw new Error('Backup password must contain at least 12 characters.')
  }
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptBackup(payload, password) {
  const salt = bytes(16)
  const iv = bytes(12)
  const key = await deriveBackupKey(password, salt)
  const plaintext = encoder.encode(JSON.stringify(payload))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: BACKUP_AAD },
    key,
    plaintext,
  )
  return {
    format: BACKUP_FORMAT,
    version: 1,
    kdf: 'PBKDF2-SHA-256',
    iterations: ITERATIONS,
    cipher: 'AES-256-GCM',
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertext)),
  }
}

export async function decryptBackup(backup, password) {
  if (!backup || backup.format !== BACKUP_FORMAT || backup.version !== 1 ||
      backup.kdf !== 'PBKDF2-SHA-256' || backup.cipher !== 'AES-256-GCM' ||
      backup.iterations !== ITERATIONS) {
    throw new Error('Unsupported or invalid Key Forge backup file.')
  }
  try {
    const key = await deriveBackupKey(password, fromBase64(backup.salt))
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(backup.iv), additionalData: BACKUP_AAD },
      key,
      fromBase64(backup.ciphertext),
    )
    return JSON.parse(decoder.decode(plaintext))
  } catch {
    throw new Error('Backup password is incorrect or the backup file is damaged.')
  }
}

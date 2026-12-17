const encoder = new TextEncoder()
const decoder = new TextDecoder()
const bytes = n => crypto.getRandomValues(new Uint8Array(n))
const toBase64 = value => btoa(String.fromCharCode(...value))
const fromBase64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0))

async function deriveMasterKey(password, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, material, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey'])
}

export async function createVault(password) {
  const salt = bytes(16)
  const iv = bytes(12)
  const wrappingKey = await deriveMasterKey(password, salt)
  const vaultKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  const wrappedKey = await crypto.subtle.wrapKey('raw', vaultKey, wrappingKey, { name: 'AES-GCM', iv })
  return { salt: toBase64(salt), iv: toBase64(iv), wrappedKey: toBase64(new Uint8Array(wrappedKey)), kdfVersion: 1, iterations: 600000 }
}

export async function unlockVault(password, state) {
  const wrappingKey = await deriveMasterKey(password, fromBase64(state.salt))
  return crypto.subtle.unwrapKey('raw', fromBase64(state.wrappedKey), wrappingKey, { name: 'AES-GCM', iv: fromBase64(state.iv) }, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function encryptObject(key, value, id) {
  const iv = bytes(12)
  const aad = encoder.encode(id)
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, encoder.encode(JSON.stringify(value)))
  return { iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)), aad: id }
}

export async function decryptObject(key, record) {
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(record.iv), additionalData: encoder.encode(record.aad) }, key, fromBase64(record.ciphertext))
  return JSON.parse(decoder.decode(plaintext))
}

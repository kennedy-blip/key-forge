import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
globalThis.crypto ??= webcrypto
import { generatePassword, estimateEntropyBits } from '../../src/lib/generator.js'
import { generateTOTP, totpSecondsRemaining } from '../../src/lib/totp.js'
import { encryptBackup, decryptBackup } from '../../src/lib/backup.js'

test('password generator returns requested length from selected groups', () => {
  const password = generatePassword({ length: 32, upper: true, lower: true, digits: true, symbols: false })
  assert.equal(password.length, 32)
  assert.match(password, /[A-Z]/)
  assert.match(password, /[a-z]/)
  assert.match(password, /[2-9]/)
  assert.ok(estimateEntropyBits(password) > 100)
})

test('password generator rejects unsafe or empty configurations', () => {
  assert.throws(() => generatePassword({ length: 8 }), /12 and 128/)
  assert.throws(() => generatePassword({ upper: false, lower: false, digits: false, symbols: false }), /at least one/)
})

test('TOTP matches RFC 6238 SHA-1 test vector', async () => {
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
  assert.equal(await generateTOTP(secret, { timestamp: 59000, digits: 8 }), '94287082')
  assert.equal(await generateTOTP('GEZD GNBV-GY3TQOJQGEZDGNBVGY3TQOJQ====', { timestamp: 59000, digits: 8 }), '94287082')
})

test('TOTP rejects malformed secrets and reports the period countdown', async () => {
  await assert.rejects(() => generateTOTP('not a valid secret!'), /Base32/)
  assert.equal(totpSecondsRemaining(59000), 1)
})


test('encrypted backup hides payload and restores it with the backup password', async () => {
  const payload = { vault: { wrappedKey: 'wrapped-key-fixture' }, entries: [{ encrypted: 'ciphertext-only' }] }
  const backup = await encryptBackup(payload, 'backup password long enough')
  assert.equal(JSON.stringify(backup).includes('wrapped-key-fixture'), false)
  assert.deepEqual(await decryptBackup(backup, 'backup password long enough'), payload)
  await assert.rejects(() => decryptBackup(backup, 'incorrect backup password'), /incorrect or the backup file is damaged/)
})

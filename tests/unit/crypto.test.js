import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
globalThis.crypto ??= webcrypto
import { createVault, unlockVault, encryptObject, decryptObject } from '../../src/lib/crypto.js'

test('vault key wraps and unwraps; entry data encrypts and decrypts', async () => {
  const state = await createVault('correct horse battery staple')
  const key = await unlockVault('correct horse battery staple', state)
  const payload = { title: 'fixture', password: 'never-store-this-plaintext' }
  const record = await encryptObject(key, payload, 'entry-1')
  assert.equal(await decryptObject(key, record).then(x => x.password), payload.password)
  assert.equal(JSON.stringify(record).includes(payload.password), false)
})

test('wrong master password cannot unwrap the vault key', async () => {
  const state = await createVault('correct horse battery staple')
  await assert.rejects(() => unlockVault('incorrect password', state))
})

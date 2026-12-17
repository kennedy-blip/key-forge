const DB_NAME = 'key-forge-v1'
const STORE_NAMES = ['entries', 'folders', 'devices', 'history', 'vaultState']

export function openVaultDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      for (const name of STORE_NAMES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: name === 'vaultState' ? 'id' : 'id' })
      }
    }
    request.onsuccess = () => {
      const db = request.result
      const actual = [...db.objectStoreNames].sort()
      if (actual.length !== 5 || STORE_NAMES.some(name => !actual.includes(name))) {
        db.close(); reject(new Error('Vault schema mismatch: expected exactly five object stores.')); return
      }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  })
}

export function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function readState(db) {
  const tx = db.transaction('vaultState', 'readonly')
  return requestResult(tx.objectStore('vaultState').get('primary'))
}

export async function writeState(db, value) {
  const tx = db.transaction('vaultState', 'readwrite')
  tx.objectStore('vaultState').put({ id: 'primary', ...value })
  return new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error) })
}

export async function listEntries(db) {
  const tx = db.transaction('entries', 'readonly')
  return requestResult(tx.objectStore('entries').getAll())
}

export async function saveEntry(db, entry) {
  const tx = db.transaction(['entries', 'history'], 'readwrite')
  tx.objectStore('entries').put(entry)
  tx.objectStore('history').add({ id: crypto.randomUUID(), entryId: entry.id, kind: 'audit', action: 'saved', at: Date.now() })
  return new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error) })
}

 
export async function exportVaultSnapshot(db) {
  const stores = ['entries', 'folders', 'devices', 'history']
  const snapshot = { schemaVersion: 1, vaultState: await readState(db), stores: {} }
  for (const name of stores) {
    const tx = db.transaction(name, 'readonly')
    snapshot.stores[name] = await requestResult(tx.objectStore(name).getAll())
  }
  if (!snapshot.vaultState?.salt || !snapshot.vaultState?.iv || !snapshot.vaultState?.wrappedKey) {
    throw new Error('The local vault is not initialized.')
  }
  return snapshot
}

export async function restoreVaultSnapshot(db, snapshot) {
  const names = ['entries', 'folders', 'devices', 'history']
  if (snapshot?.schemaVersion !== 1 ||
      !snapshot.vaultState?.salt || !snapshot.vaultState?.iv || !snapshot.vaultState?.wrappedKey ||
      !snapshot.stores || names.some(name => !Array.isArray(snapshot.stores[name]))) {
    throw new Error('The backup contents are incomplete or unsupported.')
  }
  for (const name of names) {
    for (const record of snapshot.stores[name]) {
      if (!record || typeof record.id !== 'string' || !record.id) {
        throw new Error(`The backup contains an invalid ${name} record.`)
      }
      if (name === 'entries' && (!record.encrypted || typeof record.encrypted.ciphertext !== 'string')) {
        throw new Error('The backup contains an invalid encrypted entry.')
      }
    }
  }
  const tx = db.transaction(['vaultState', ...names], 'readwrite')
  for (const name of ['vaultState', ...names]) tx.objectStore(name).clear()
  tx.objectStore('vaultState').put({ id: 'primary', ...snapshot.vaultState })
  for (const name of names) {
    const store = tx.objectStore(name)
    for (const record of snapshot.stores[name]) store.put(record)
  }
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

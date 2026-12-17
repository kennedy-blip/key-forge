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

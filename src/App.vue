<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { openVaultDB, readState, writeState, listEntries, saveEntry, exportVaultSnapshot, restoreVaultSnapshot } from './lib/db/vault.js'
import { createVault, unlockVault, encryptObject, decryptObject } from './lib/crypto.js'
import { generatePassword } from './lib/generator.js'
import { generateTOTP, totpSecondsRemaining } from './lib/totp.js'
import { encryptBackup, decryptBackup } from './lib/backup.js'

const db = ref(null), vaultState = ref(null), vaultKey = ref(null), entries = ref([])
const password = ref(''), confirmation = ref(''), error = ref(''), query = ref(''), showForm = ref(false)
const draft = ref({ title: '', username: '', secret: '', url: '', notes: '', totpSecret: '' })
const otpCodes = ref({})
const backupPassword = ref(''), backupMessage = ref('')
const isSetup = computed(() => !vaultState.value)
const visibleEntries = computed(() => entries.value.filter(item => [item.title, item.username, item.url].join(' ').toLowerCase().includes(query.value.toLowerCase())))
let idleTimer

async function refreshEntries() {
  const records = await listEntries(db.value)
  const decoded = []
  for (const record of records) {
    if (record.deleted) continue
    try { decoded.push({ ...record, ...await decryptObject(vaultKey.value, record.encrypted) }) } catch { /* corrupt records are not rendered */ }
  }
  entries.value = decoded
}
function armLock() {
  clearTimeout(idleTimer)
  idleTimer = setTimeout(lockVault, 5 * 60 * 1000)
}
async function setupVault() {
  error.value = ''
  if (password.value.length < 12) { error.value = 'Use a master password with at least 12 characters.'; return }
  if (password.value !== confirmation.value) { error.value = 'The passwords do not match.'; return }
  try {
    const state = await createVault(password.value)
    await writeState(db.value, state)
    vaultState.value = state
    vaultKey.value = await unlockVault(password.value, state)
    password.value = ''; confirmation.value = ''; armLock()
  } catch (e) { error.value = e.message || 'Vault setup failed.' }
}
async function unlock() {
  error.value = ''
  try { vaultKey.value = await unlockVault(password.value, vaultState.value); password.value = ''; await refreshEntries(); armLock() }
  catch { error.value = 'Wrong password or corrupted vault.' }
}
function lockVault() {
  clearTimeout(idleTimer); vaultKey.value = null; entries.value = []; otpCodes.value = {}; query.value = ''; showForm.value = false; draft.value = { title: '', username: '', secret: '', url: '', notes: '', totpSecret: '' }
}
function fillGeneratedPassword() {
  try { draft.value.secret = generatePassword({ length: 24 }); error.value = 'A secure password was generated locally.'; armLock() }
  catch (e) { error.value = e.message }
}
async function showOTP(entry) {
  try {
    const code = await generateTOTP(entry.totpSecret)
    otpCodes.value = { ...otpCodes.value, [entry.id]: code }
    const delay = totpSecondsRemaining() * 1000
    setTimeout(() => { const next = { ...otpCodes.value }; delete next[entry.id]; otpCodes.value = next }, delay)
    armLock()
  } catch { error.value = 'Could not generate the authenticator code.' }
}
async function addEntry() {
  if (!draft.value.title.trim()) { error.value = 'Add a title first.'; return }
  try {
    const id = crypto.randomUUID()
    const encrypted = await encryptObject(vaultKey.value, draft.value, id)
    await saveEntry(db.value, { id, type: 'login', createdAt: Date.now(), modifiedAt: Date.now(), encrypted })
    draft.value = { title: '', username: '', secret: '', url: '', notes: '', totpSecret: '' }; showForm.value = false; error.value = ''; await refreshEntries(); armLock()
  } catch (e) { error.value = e.message || 'Could not save entry.' }
}

async function downloadBackup() {
  if (backupPassword.value.length < 12) { backupMessage.value = 'Use a backup password with at least 12 characters.'; return }
  try {
    const snapshot = await exportVaultSnapshot(db.value)
    const encrypted = await encryptBackup(snapshot, backupPassword.value)
    const blob = new Blob([JSON.stringify(encrypted)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `key-forge-backup-${new Date().toISOString().slice(0, 10)}.kfb`
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    backupMessage.value = 'Encrypted backup downloaded. Keep the backup password separate from the file.'
    backupPassword.value = ''
  } catch (e) { backupMessage.value = e.message || 'Could not create the encrypted backup.' }
}
async function restoreBackup(event) {
  const file = event.target.files?.[0]
  if (!file) return
  if (backupPassword.value.length < 12) { backupMessage.value = 'Enter the backup password first.'; event.target.value = ''; return }
  if (!window.confirm('Restore this backup? It will replace all vault data currently stored on this device.')) {
    event.target.value = ''; return
  }
  try {
    const encrypted = JSON.parse(await file.text())
    const snapshot = await decryptBackup(encrypted, backupPassword.value)
    await restoreVaultSnapshot(db.value, snapshot)
    vaultState.value = snapshot.vaultState
    lockVault()
    backupMessage.value = 'Backup restored. Unlock with the master password belonging to that backup.'
    backupPassword.value = ''
  } catch (e) { backupMessage.value = e.message || 'Could not restore this backup.' }
  finally { event.target.value = '' }
}

async function copySecret(value) {
  try { await navigator.clipboard.writeText(value); error.value = 'Copied. Clear your clipboard when finished.'; armLock() }
  catch { error.value = 'Clipboard access is unavailable in this context.' }
}
function handleActivity() { if (vaultKey.value) armLock() }
function handleVisibility() { if (document.hidden && vaultKey.value) lockVault() }
onMounted(async () => {
  window.addEventListener('pointerdown', handleActivity, { passive: true })
  window.addEventListener('keydown', handleActivity)
  document.addEventListener('visibilitychange', handleVisibility)
  window.addEventListener('pagehide', lockVault)
  try { db.value = await openVaultDB(); vaultState.value = await readState(db.value) }
  catch (e) { error.value = e.message || 'Local storage is unavailable.' }
})
onUnmounted(() => {
  clearTimeout(idleTimer)
  window.removeEventListener('pointerdown', handleActivity)
  window.removeEventListener('keydown', handleActivity)
  document.removeEventListener('visibilitychange', handleVisibility)
  window.removeEventListener('pagehide', lockVault)
  db.value?.close(); vaultKey.value = null
})
</script>

<template>
  <main class="shell">
    <header class="topbar"><a class="brand" href="#">KEY<span>·</span>FORGE</a><span class="local-tag">LOCAL VAULT · NO ACCOUNT</span></header>
    <section v-if="!vaultKey" class="gate panel">
      <div class="orb">✳</div><p class="eyebrow">PRIVATE BY DESIGN</p>
      <h1>{{ isSetup ? 'Forge your vault.' : 'Welcome back.' }}</h1>
      <p class="muted">{{ isSetup ? 'Create a master password. Your encrypted vault stays on this device.' : 'Unlock your encrypted local vault.' }}</p>
      <form @submit.prevent="isSetup ? setupVault() : unlock()" class="stack">
        <label>Master password<input v-model="password" type="password" autocomplete="current-password" minlength="12" required placeholder="At least 12 characters"></label>
        <label v-if="isSetup">Confirm master password<input v-model="confirmation" type="password" autocomplete="new-password" required placeholder="Enter it again"></label>
        <button class="primary" type="submit">{{ isSetup ? 'Create encrypted vault' : 'Unlock vault' }} <span>↗</span></button>
      </form>
      <p class="hint">PBKDF2-SHA-256 · 600,000 iterations · AES-256-GCM</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </section>
    <section v-else class="workspace">
      <div class="welcome"><div><p class="eyebrow">YOUR PRIVATE SPACE</p><h1>Vault overview</h1><p class="muted">Your data is encrypted locally on this device.</p></div><button class="quiet" @click="lockVault">Lock now ↗</button></div>
      <div class="toolbar"><input v-model="query" aria-label="Search entries" placeholder="Search your vault…"><button class="primary compact" @click="showForm = !showForm">＋ New entry</button></div>
      <section class="backup-panel panel">
        <div><h2>Encrypted backup</h2><p class="muted">Protect a complete local vault snapshot with a separate backup password.</p></div>
        <label>Backup password<input v-model="backupPassword" type="password" minlength="12" autocomplete="new-password" placeholder="At least 12 characters"></label>
        <div class="backup-actions"><button class="quiet" @click="downloadBackup">Download encrypted backup</button><label class="file-label">Restore backup<input type="file" accept=".kfb,.json,application/json" @change="restoreBackup"></label></div>
        <p class="backup-warning">Restoring replaces the vault currently stored on this device. You will unlock using the vault master password from the backup.</p>
        <p v-if="backupMessage" class="backup-message" role="status">{{ backupMessage }}</p>
      </section>
      <form v-if="showForm" class="entry-form panel" @submit.prevent="addEntry"><h2>New login</h2><label>Title<input v-model="draft.title" required placeholder="e.g. Email account"></label><label>Username<input v-model="draft.username" autocomplete="off"></label><label>Password<input v-model="draft.secret" type="password" autocomplete="new-password"><button type="button" class="quiet" @click="fillGeneratedPassword">Generate secure password</button></label><label>Authenticator secret (Base32)<input v-model="draft.totpSecret" type="text" autocomplete="off" spellcheck="false" placeholder="Optional TOTP secret"></label><label>Website<input v-model="draft.url" type="url" placeholder="https://"></label><label>Notes<textarea v-model="draft.notes" rows="2"></textarea></label><div class="actions"><button type="button" class="quiet" @click="showForm = false">Cancel</button><button class="primary compact">Encrypt and save</button></div></form>
      <div v-if="visibleEntries.length" class="entries"><article v-for="entry in visibleEntries" :key="entry.id" class="entry panel"><div class="entry-icon">⌘</div><div class="entry-copy"><h3>{{ entry.title }}</h3><p>{{ entry.username || entry.url || 'Secure login' }}</p></div><div class="entry-actions"><button class="quiet" :disabled="!entry.secret" @click="copySecret(entry.secret)">Copy password</button><button v-if="entry.totpSecret" class="quiet" @click="showOTP(entry)">2FA code</button></div><code v-if="otpCodes[entry.id]" class="otp-code">{{ otpCodes[entry.id] }}</code></article></div>
      <div v-else class="empty panel"><div class="empty-icon">◇</div><h2>{{ query ? 'No matches found' : 'Your vault starts here.' }}</h2><p class="muted">{{ query ? 'Try a different search term.' : 'Add a login to begin. Nothing has been pre-filled.' }}</p><button v-if="!query" class="primary compact" @click="showForm = true">＋ Add your first entry</button></div>
      <p v-if="error" class="notice" role="status">{{ error }}</p>
    </section>
    <footer>KEY-FORGE <span>·</span> OFFLINE-FIRST SECURITY STUDIO <span>·</span> EARLY BUILD</footer>
  </main>
</template>

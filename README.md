# KEY-FORGE

Offline-first encrypted password vault. This repository is being initialized from the Day 76 master build specification.

## Security status

**Early implementation milestone — not yet suitable for storing production credentials.** The current code implements master-password key derivation/wrapping, AES-GCM encrypted login payloads, five IndexedDB object stores, and basic create/unlock/lock/login workflows. It has not completed an independent security review or the full acceptance suite.

## Stack

- Vue 3 + Vite, authored in JavaScript (zero TypeScript files)
- Web Crypto API: PBKDF2-SHA-256 (600,000 iterations) and AES-GCM
- IndexedDB ciphertext-only entry payloads, exactly five stores
- Vercel static SPA configuration

## Development

```sh
npm install
npm run dev
npm test
npm run build
```

## Not implemented yet

TOTP, password/passphrase generator, strength estimation, duplicate/audit reports beyond basic save events, import/export and encrypted ZIP backup, relay/CRDT sync, Rust/Go parity engines, biometric bridge, Capacitor Android project, responsive phone-frame preview, roles/presets, full hardware inspector, and verified APK delivery. The CI workflow deliberately does not fabricate an APK.

Do not use this early build as your only password store. Add real credentials only after the missing security controls and acceptance tests have been implemented and reviewed.

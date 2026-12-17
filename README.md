# KEY-FORGE

Offline-first encrypted password vault. This repository is being built from the Day 76 master specification.

## Current milestone

- Vue 3 + Vite, authored in JavaScript (zero TypeScript files).
- PBKDF2-SHA-256 master-key derivation and AES-256-GCM vault-key wrapping.
- AES-GCM encrypted login payloads with entry ID authenticated as additional data.
- IndexedDB local vault with exactly five object stores.
- Local password/passphrase generator using Web Crypto random values and unbiased selection.
- RFC 6238 TOTP engine (Base32, SHA-1, six/eight digit codes).
- Create/unlock/lock vault, search entries, generate passwords, and display authenticator codes.
- Inactivity lock plus lock when the page is hidden or unloaded.
- Capacitor Android shell generated in CI.

## Build and test

```sh
npm install
npm run dev
npm test
npm run build
```

## Android artifact

The GitHub Actions workflow builds an installable **debug-signed APK** and uploads it as the `key-forge-android-debug-apk` artifact on successful runs. It is for testing, not a Play Store release. The Android project is generated during CI and is not committed as generated build output.

## Security status

**Early implementation milestone — not yet suitable for production credentials.** The project has not completed an independent security review or the full acceptance suite. Use a separate, trusted password manager for important credentials until the remaining security controls, backup/recovery workflows, migration tests, and review are complete.

## Remaining master-spec scope

Encrypted backup/restore and import/export, record editing/deletion and richer audit history, cross-device sync/CRDT relay, Rust/Go parity engines, biometric bridge, signed release build, expanded admin/inspector views, localization, and full acceptance/security testing.

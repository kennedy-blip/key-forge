# KEY-FORGE

Offline-first encrypted password vault. This repository is being built from the Day 76 master specification.

## Current milestone

- Vue 3 + Vite, authored in JavaScript (zero TypeScript files).
- PBKDF2-SHA-256 master-key derivation and AES-256-GCM vault-key wrapping.
- AES-GCM encrypted login payloads with entry ID authenticated as additional data.
- IndexedDB local vault with exactly five object stores.
- Local password generator using Web Crypto random values, unbiased selection, and guaranteed selected character groups.
- RFC 6238 TOTP engine (Base32, SHA-1, six/eight digit codes).
- Create/unlock/lock vault, search entries, generate passwords, and display authenticator codes.
- Inactivity lock plus lock when the page is hidden or unloaded.
- Password-encrypted backup and restore using a separate backup password and AES-256-GCM.
- Home Beacon client installed in the production web shell for announcements and feedback.
- Capacitor Android shell and CI-built installable debug APK.

## Build and test

```sh
npm install
npm run dev
npm test
npm run build
```

## Home Beacon integration

The web entry point loads the Home Beacon v2.2.0 client with this project's configured project ID and Supabase endpoint. The client is loaded with `defer` so it does not block initial HTML parsing. It provides the browser-based announcements and feedback integration; it does not replace the encrypted local vault.

## Android artifact

The GitHub Actions workflow builds an installable **debug-signed APK** and uploads it as the `key-forge-android-debug-apk` artifact on successful runs. It is for testing, not a Play Store release. The Android project is generated during CI and is not committed as generated build output.

## Encrypted backup

Choose a separate backup password of at least 12 characters. The exported `.kfb` file encrypts the complete vault snapshot. Keep the password separate from the file. Restore replaces the local vault data on the current device; afterward, unlock with the vault master password associated with the restored vault.

## Security status

**Early implementation milestone — not yet suitable for production credentials.** The latest dependency audit reports zero known npm vulnerabilities, but the project has not completed an independent security review or the full acceptance suite. Use a separate, trusted password manager for important credentials until the remaining security controls and review are complete.

## Remaining master-spec scope

Record editing/deletion and richer audit history, cross-device sync/CRDT relay, Rust/Go parity engines, biometric bridge, signed release build, expanded admin/inspector views, localization, and full acceptance/security testing.

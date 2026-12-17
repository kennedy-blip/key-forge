# KEY-FORGE

Offline-first encrypted password vault. This repository is being initialized from the Day 76 master build specification.

## Security status

This is an implementation in progress. Do not store real credentials until the security and acceptance suites are complete. The initial foundation is intentionally explicit about what is and is not implemented.

## Stack

- Vue 3.5 + Vite, authored in JavaScript (no TypeScript)
- Web Crypto API (PBKDF2-SHA-256 and AES-GCM)
- IndexedDB ciphertext-only persistence
- Capacitor Android packaging is planned; native bridge and verified APK are not yet available

## Development

```sh
npm ci
npm run dev
npm run build
npm test
```

## Current scope

The first implementation milestone provides vault creation/unlock, encrypted entry storage, lock controls, and a basic responsive shell. Advanced entry types, TOTP, import/export, sync, native biometrics, and verified APK delivery must not be considered available until implemented and tested.

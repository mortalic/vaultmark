# vaultmark project conventions

Project facts for anyone (person or coding agent) working in this repository.

## Current state of the project

- The server (`server/`, Rust, axum + sqlx/SQLite) runs in Docker on an Unraid
  box. Deployment works and is documented in `UNRAID_INSTRUCTIONS.md`.
- The server has two routes: `GET /healthz` and `/api/sync`. Sync now stores bookmarks in the database.
  `POST` inserts or updates bookmarks and increments device version, `GET` returns all stored bookmarks.
- The server has no authentication. It reads only `PORT`, `DATABASE_PATH` and
  `DATABASE_URL` from the environment. `SECRET_KEY` and `AUTH_TOKEN` are not
  read, and no `.env` file is loaded.
- The extension (`extension/`, Firefox, Manifest V3, plain JavaScript) sends
  bookmarks unencrypted. `encryption.js` exists but sync does not use it yet.
- `ARCHITECTURE.md` describes the intended design, not what is built. When it
  disagrees with the code or with this file, the code and this file are right.

## Deployment: do not change without being asked

- `server/Dockerfile` builds and runs on the same Debian release. The runtime
  image must not be Alpine: the binary is linked against glibc and fails there
  with `exec ./vaultmark-server: no such file or directory`.
- There is one Dockerfile. Do not add variants (`simple.Dockerfile` and
  similar were removed on purpose).
- Do not commit `server/vaultmark.tar.gz` or anything under `server/target/`.
- The Unraid box cannot be reached from a coding session. Changes to the
  server take effect there only after the user rebuilds and reloads the image.

## Server request format

`POST /api/sync` expects exactly this JSON, and answers HTTP 422 if a required
field is missing:

    {
      "device_id": "string",
      "bookmarks": [
        {
          "id": "string",
          "url": "string",
          "title": "string or null",
          "tags": ["string"] or null,
          "created_at": "ISO 8601 string",
          "updated_at": "ISO 8601 string",
          "is_private": false,
          "encrypted_data": "string or null"
        }
      ]
    }

## Module structure

- Extension: `extension/src/` (scripts), `extension/popup/`,
  `extension/sidepanel/`, `extension/options/` (pages)
- Server: `server/src/main.rs` (single file for now)

## Naming

- Use camelCase for variables and functions in JavaScript, snake_case in Rust
- Use PascalCase for classes, interfaces and Rust types
- Use UPPER_SNAKE_CASE for constants
- Prefix private members with _
- Keys in `browser.storage.local` and JSON sent to the server use snake_case

## Async and error handling

- Always use async/await, never callbacks
- Handle all promises with try/catch or .catch()
- Use custom error types for domain-specific errors
- Log errors with context but never expose sensitive data

## Extension specifics

- Target is Firefox. Use the `browser.*` APIs, `background.scripts` (not
  `service_worker`), and no inline scripts in HTML pages.
- Keep `content_security_policy.extension_pages` in `manifest.json` as
  `script-src 'self'`. The Manifest V3 default adds `upgrade-insecure-requests`,
  which silently turns requests to an `http://` LAN server into `https://` and
  makes every sync fail.
- The server URL is a user setting stored as `server_url` in
  `browser.storage.local`. Read it with `getServerUrl()` from
  `extension/src/sync.js`; never hardcode a server address.

## Building and testing

- Server: `cargo build --release` and `cargo test` in `server/`. Build after
  every change to Rust code and fix what breaks.
- Extension: there is no build step. `npm test`, `npm run lint` and
  `npm run format` are placeholders that only print a message, and
  `extension/tests/encryption.test.js` needs jest, which is not installed.
  Do not report these as passing tests.
- The extension can only be exercised for real by loading
  `extension/manifest.json` in Firefox at `about:debugging`. Say in your
  report what still needs that manual check.

## WebCrypto usage

- Never log plaintext data or cryptographic keys
- Use non-extractable keys when possible
- Generate keys with crypto.subtle.generateKey()
- Store keys in browser's keychain using crypto.subtle.importKey()
- Always validate key usage before operations

## Cryptographic decisions

- All cryptographic choices must be documented in ARCHITECTURE.md
- Never implement custom encryption algorithms
- Use established libraries for cryptographic operations
- Review security implications of every crypto decision

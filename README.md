# FergusonLlmBot

A self-hosted, privacy-first bookmark sync system with end-to-end encryption.

## System Overview

This project implements a secure bookmark synchronization system with the following components:

1. **Firefox WebExtension (MV3)** - Captures, tags, and manages bookmarks
2. **Sync Server** - Single binary or small API for syncing data
3. **End-to-End Encryption** - For links marked "private"
4. **Public/Plain Sync** - For links marked "public/plain" that sync as ordinary structured JSON

## Features

- Privacy-first design with end-to-end encryption
- Self-hosted architecture
- Firefox WebExtension support (MV3)
- Conflict resolution and offline capabilities
- Device synchronization with version control

## Architecture

The system is designed with security and privacy as top priorities. All private data is encrypted client-side before being sent to the server, which only ever sees ciphertext blobs.

## License

This project is licensed under the GNU Affero General Public License v3.0 - see the LICENSE file for details.

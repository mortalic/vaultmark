# FergusonLlmBot Architecture

## System Overview

FergusonLlmBot is a self-hosted, privacy-first bookmark synchronization system with end-to-end encryption. The system consists of:

1. **Firefox WebExtension (MV3)** - Captures, tags, and manages bookmarks
2. **Sync Server** - Single binary or small API for syncing data
3. **End-to-End Encryption** - For links marked "private"
4. **Public/Plain Sync** - For links marked "public/plain" that sync as ordinary structured JSON

### Components and Responsibilities

- **Extension**: Client-side component that captures bookmarks, manages tags, handles encryption/decryption, and synchronizes with the server
- **Server**: Receives encrypted data from clients, stores it, and provides synchronization endpoints
- **Encryption Layer**: Handles key generation, storage, and encryption/decryption of private data

## Extension Architecture

### Background Service Worker
The background service worker handles:
- Listening for bookmark events (add, update, delete)
- Managing the sync process with the server
- Handling encryption/decryption operations
- Maintaining synchronization state

### Content Scripts
Content scripts are used to:
- Inject into web pages to capture bookmarks from context menus
- Handle user interactions in the browser UI

### Sidepanel/Popup UI
The sidepanel/popup provides:
- User interface for managing bookmarks
- Tagging system
- Encryption settings
- Sync status display

### Storage Model
- **browser.storage.local**: For temporary data, sync state, and non-sensitive metadata
- **browser.storage.sync**: For syncing user preferences and settings across devices

## Sync Protocol

### Endpoints
[PLANNED]
- POST /bookmarks - Create or update a bookmark
- GET /bookmarks - Retrieve bookmarks
- DELETE /bookmarks/{id} - Delete a bookmark
- POST /sync - Synchronize changes with server

### Payload Shapes
[PLANNED]
- Bookmark objects with encryption metadata
- Sync state objects for conflict resolution
- Version information for tracking changes

### Conflict Resolution Strategy
[PLANNED]
- Last Write Wins (LWW) with version tracking
- Tombstone mechanism for deleted items
- Potential CRDT implementation for future enhancement

### Offline/Retry Behavior
[PLANNED]
- Local queue for pending sync operations
- Retry logic with exponential backoff
- Automatic sync when connection is restored

## Encryption Design

### Key Generation and Storage
[PLANNED]
- Keys generated using WebCrypto API
- Non-extractable keys stored in browser's keychain
- Key derivation from user password or device-specific identifiers
- Potential use of Web Crypto's SubtleCrypto for key generation

### What Gets Encrypted
[PLANNED]
- Private bookmark URLs and titles
- Private bookmark metadata (tags, descriptions)
- All data marked as "private"

### Threat Model
[PLANNED]
- Server is honest-but-curious (knows what data is being sent but cannot decrypt it)
- Client-side attacks are mitigated by non-extractable keys
- Network interception is protected by encryption

### What Is Not Protected
[PLANNED]
- Public bookmark metadata (tags, public descriptions)
- Sync timestamps and version information
- Device identifiers for synchronization purposes

## Data Model

### Bookmarks Schema
[PLANNED]
- id: Unique identifier
- url: Bookmark URL
- title: Bookmark title
- tags: Array of tag strings
- created_at: Timestamp of creation
- updated_at: Timestamp of last update
- is_private: Boolean flag for encryption
- encrypted_data: Ciphertext blob (for private bookmarks)

### Tags Schema
[PLANNED]
- id: Unique identifier
- name: Tag name
- created_at: Timestamp of creation
- updated_at: Timestamp of last update

### Ciphertext Envelopes
[PLANNED]
- encrypted_content: Base64 encoded ciphertext
- encryption_metadata: Metadata about the encryption (algorithm, IV, etc.)
- version: Version of the encryption scheme used

### Sync Metadata
[PLANNED]
- device_id: Unique identifier for the device
- version: Current version number
- updated_at: Timestamp of last update
- sync_status: Status of last sync operation

## Failure Modes and Edge Cases

### Clock Skew
[PLANNED]
- Server-side timestamp validation with tolerance window
- Client-side clock synchronization mechanisms

### Device Conflicts
[PLANNED]
- Version-based conflict resolution
- User notification for conflicts requiring manual resolution

### Key Loss/Recovery
[PLANNED]
- Backup key generation and storage options
- Password recovery mechanism
- Device re-registration process

### Quota Limits
[PLANNED]
- Browser storage quota management
- Data compression strategies
- Automatic cleanup of old data

## Deployment

### Container Design
The sync server runs as a single container with minimal base image (alpine or distroless) and single process.
Configuration is entirely via environment variables:

- `PORT` (default: 3000) - Port the server listens on
- `DATABASE_PATH` (default: `/data/database.sqlite`) - Path to SQLite database file
- `AUTH_TOKEN` (required) - Authentication token for API access
- `MAX_UPLOAD_SIZE` (default: 1048576) - Maximum upload size in bytes
- `LOG_LEVEL` (default: "info") - Logging level (debug, info, warn, error)
- `ALLOWED_ORIGINS` (default: "*") - CORS allowed origins

All persistent state is stored in a single writable volume containing:
- SQLite database file
- Any blob attachments (if implemented)

### Unraid Specifics
The server is designed for self-hosting on Unraid:

- App data is stored under `/mnt/user/appdata/fergusonllmbot/` and mounted at the container's data path
- Port mapping: container listens on port 3000; Unraid maps a user-chosen host port (recommended default: 3001)
- For HTTPS, users can configure reverse-proxy through Nginx Proxy Manager or Swag
- Since private links use end-to-end encryption, TLS only protects transport and metadata, not content

### Volume Mapping
- Host path: `/mnt/user/appdata/fergusonllmbot/`
- Container path: `/data`

### Healthcheck Endpoint
The server provides a health endpoint at `GET /healthz` that returns HTTP 200 for successful status checks.

### Deliverables [PLANNED]
- Multi-stage Dockerfile for building the container image
- docker-compose.yml for non-Unraid users
- Unraid Container Template XML for Community Applications store

### Operational Concerns
- Backup story: Users must back up the entire appdata folder to preserve bookmarks and encryption keys
- Losing the database file results in loss of public bookmarks and ciphertext (key recovery is out of scope)
- Log output goes only to stdout/stderr; no log files are created inside container
- Resource expectations: Minimal RAM/CPU requirements, suitable for low-power systems

## Directory Layout and Module Boundaries

[PLANNED]
- /extension - Firefox extension source code
- /server - Sync server implementation
- /docs - Documentation including this file
- /tests - Unit and integration tests
- /scripts - Build and deployment scripts

## Out of Scope / Future Work

### Planned Features
- Multi-user support with shared bookmarks
- Advanced tag management and search capabilities
- Import/export functionality from other bookmark managers
- Mobile app support (iOS/Android)
- Web-based admin panel for server management

### Technical Debt
- Performance optimization for large bookmark collections
- Enhanced security audit of encryption implementation
- Comprehensive testing suite for edge cases

### Future Enhancements
- Integration with other privacy-focused tools
- Support for additional data types beyond bookmarks
- Advanced synchronization strategies

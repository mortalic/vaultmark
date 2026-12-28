# Vaultmark Encryption Implementation

## Overview

This document describes the end-to-end encryption implementation for the vaultmark extension. All private bookmarks are encrypted client-side using WebCrypto before being sent to the server, which only ever sees ciphertext blobs.

## Key Components

### 1. Encryption Utilities (`extension/src/encryption.js`)

The core encryption functionality is implemented in `encryption.js`:

- **Key Generation**: Uses PBKDF2 with 100,000 iterations and SHA-256 hashing
- **Salt Management**: Each bookmark gets a unique random salt for encryption
- **AES-GCM Encryption**: 256-bit AES in Galois/Counter Mode for authenticated encryption
- **Secure Storage**: Keys are non-extractable (as per WebCrypto specification)

### 2. Integration with Sync Process (`extension/src/background.js`)

The encryption is automatically applied during the sync process:

- All bookmarks marked as private are encrypted before being sent to server
- The encryption password is stored in browser storage and used for key derivation
- Encrypted data is stored locally and sent to server along with metadata

### 3. Options Page Integration (`extension/options/index.html`, `extension/src/options.js`)

Users can set their encryption password through the options page:

- Password input field in settings UI
- Secure storage using browser.storage.local
- Password consistency across devices (required for decryption)

## Security Model

### Threat Model

- **Server is honest-but-curious**: Server knows what data is being sent but cannot decrypt it
- **Client-side attacks**: Non-extractable keys protect against malicious extensions
- **Network interception**: All data is encrypted in transit
- **Data at rest**: Private data stored as ciphertext on server

### What Gets Encrypted

- All private bookmarks (marked as `is_private: true`)
- Private bookmark URLs and titles
- Private bookmark metadata (tags, descriptions)

### What Is Not Protected

- Public bookmark metadata (tags, public descriptions)
- Sync timestamps and version information
- Device identifiers for synchronization purposes

## Implementation Details

### Key Derivation

```
Encryption Key = PBKDF2(password, salt, iterations=100000, hash=SHA-256)
```

### Encryption Process

1. Generate random 16-byte salt per bookmark
2. Derive encryption key from user password using PBKDF2 with salt
3. Encrypt bookmark data using AES-GCM with 12-byte IV
4. Store encrypted data, IV, and salt for decryption

### Decryption Process

1. Retrieve stored salt from encrypted data
2. Derive same encryption key from user password and salt
3. Decrypt data using AES-GCM with stored IV
4. Parse decrypted JSON to reconstruct bookmark

## Usage Requirements

1. Users must set an encryption password in options page
2. The same password must be used across all devices for decryption to work
3. Passwords should be strong (recommended: at least 12 characters with mixed case, numbers, and symbols)
4. Password recovery is not implemented - loss of password means data unrecoverable

## Future Improvements

- Implement key backup mechanisms
- Add password strength validation
- Support for multiple encryption keys
- Enhanced user experience for password management
# vaultmark Firefox Extension

A privacy-first bookmark management extension for Firefox with end-to-end encryption.

## Features

- **End-to-End Encryption**: Private bookmarks are encrypted client-side before being sent to the server
- **Cross-Device Sync**: Synchronize bookmarks across multiple devices
- **Secure Storage**: All private data is stored securely in browser storage
- **User-Friendly Interface**: Intuitive popup and side panel for bookmark management

## Installation

1. Clone this repository
2. Open Firefox and navigate to `about:debugging`
3. Click "This Firefox"
4. Click "Load Temporary Add-on"
5. Select the `manifest.json` file from this directory

## Usage

### Capturing Bookmarks

- **Toolbar Button**: Click the "Save this page" button in the extension popup to save the current page
- **Popup Interface**: Use the extension popup to view and manage bookmarks
- **Side Panel**: Open the side panel for extended bookmark management

### Privacy Settings

- **Private Bookmarks**: Marked with encryption and stored securely
- **Public Bookmarks**: Stored in plain text format for quick access
- **Sync Control**: Choose which bookmarks to sync across devices

## Architecture

The extension follows a secure architecture:

1. **Client-Side Encryption**: Private bookmarks are encrypted using WebCrypto API before transmission
2. **Secure Storage**: Encrypted data is stored in browser's local storage
3. **Server Communication**: Only encrypted blobs are sent to the server
4. **Key Management**: Device-specific keys ensure data integrity and security

## Security Model

- **End-to-End Encryption**: Server never sees plaintext content
- **Non-Extractable Keys**: Browser crypto keys cannot be extracted or read by applications
- **Client-Side Processing**: All encryption/decryption happens in the browser
- **Secure Communication**: Data is transmitted over secure connections

## Development

### Project Structure

```
extension/
├── manifest.json          # Extension configuration
├── icons/               # Extension icons
├── src/                   # Source code
│   ├── background.js       # Background service worker
│   ├── content.js         # Content scripts
│   ├── encryption.js        # Encryption utilities
│   ├── sync.js             # Sync utilities
│   └── popup.js        # Popup UI
├── popup/                # Popup interface
│   └── index.html
└── sidepanel/              # Side panel interface
    └── index.html
```

### Building

The extension is built with modern web technologies and runs directly in Firefox without additional compilation steps.

## License

This project is licensed under the GNU Affero General Public License v3.0 - see the LICENSE file for details.
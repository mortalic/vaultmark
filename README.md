# vaultmark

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

## Server Implementation

This project uses Rust for the server component to provide better performance, security, and memory safety compared to Node.js.

## Installation

### Prerequisites

- Rust (version 1.70 or higher)
- Node.js (version 18 or higher)
- npm (comes with Node.js)
- Firefox browser (for WebExtension)

### Server Setup

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd vaultmark
   ```

2. Install server dependencies:
   ```bash
   cd server
   cargo build
   ```

3. Configure the server by creating a `.env` file in the `server` directory with the following variables:
   ```
   PORT=3000
   SECRET_KEY=<your-secret-key>
   DATABASE_PATH=/data/database.sqlite
   ```

4. Start the server:
   ```bash
   cargo run
   ```

### Firefox WebExtension Setup

1. Open Firefox and navigate to `about:debugging`
2. Click "This Firefox"
3. Click "Load Temporary Add-on"
4. Select the `manifest.json` file from the extension directory

### Development Setup

1. Install all dependencies:
   ```bash
   npm install
   ```

2. Build the project:
   ```bash
   npm run build
   ```

3. Run tests:
   ```bash
   npm test
   ```

4. Lint the code:
   ```bash
   npm run lint
   ```

5. Format the code:
   ```bash
   npm run format
   ```

## Building for Production

### Server Build
```bash
cd server
cargo build --release
```

### Extension Build
The Firefox extension builds directly from source files and requires no compilation steps.

### Docker Deployment
```bash
# Build Docker image (the Dockerfile lives in server/)
cd server
docker build -t vaultmark-server .

# Run container
docker run -d \
  --name=vaultmark \
  --init \
  -p 3000:3000 \
  -v /path/to/data:/app/server/data \
  -e DATABASE_PATH=/app/server/data/database.sqlite \
  --restart unless-stopped \
  vaultmark-server

# Check it
curl http://localhost:3000/healthz
```

The server reads `PORT` (default 3000), `DATABASE_PATH`, and optionally
`DATABASE_URL` from the environment. The database file is created on first
start. `SECRET_KEY` and `AUTH_TOKEN` are not read yet: the server currently has
no authentication, so do not expose it beyond your local network.

## Unraid Deployment

See [UNRAID_INSTRUCTIONS.md](UNRAID_INSTRUCTIONS.md) for building the image,
loading it on the server, and creating the container in the Unraid GUI.

## Testing

### Server Tests
```bash
cd server
cargo test
```

### Extension Tests
```bash
# Run extension tests (if implemented)
npm test
```

## Security Model

vaultmark implements a privacy-first security model with:

1. **End-to-End Encryption**: Private bookmarks are encrypted client-side before transmission
2. **Non-Extractable Keys**: Browser crypto keys cannot be extracted by applications
3. **Client-Side Processing**: All encryption/decryption happens in the browser
4. **Secure Communication**: Data is transmitted over secure connections

## Authentication

The vaultmark server requires authentication for all bookmark operations. Clients must include a valid Authorization header with each request to `/api/sync`. The server accepts any token that starts with "Bearer " (a placeholder implementation).

## Encryption Key Management

Each device generates its own encryption key using PBKDF2 with 100,000 iterations and SHA-256 hashing. The same password and salt must be used across all devices to ensure bookmarks can be decrypted on any device.

**Important**: If you lose your password or change it, private bookmarks will be unrecoverable.

## Reverse Proxy / HTTPS

For production deployments, the vaultmark server should not be exposed directly to the internet. Configure a reverse proxy such as:

### Caddy Example
```caddy
{
    http_port 80
    https_port 443
}

yourdomain.com {
    reverse_proxy localhost:3000
    tls your@email.com
}
```

## License

This project is licensed under the GNU Affero General Public License v3.0 - see the LICENSE file for details.
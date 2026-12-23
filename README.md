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
# Build Docker image
docker build -t vaultmark-server .

# Run container
docker run -d \
  --name=vaultmark \
  -p 3000:3000 \
  -v /path/to/data:/app/server/data \
  -e PORT=3000 \
  -e SECRET_KEY=<your-secret-key> \
  -e DATABASE_PATH=/app/server/data/database.sqlite \
  --restart unless-stopped \
  vaultmark-server
```

## Unraid Deployment

### 1. Get the image onto the server
Explain that vaultmark-server is not on Docker Hub, so Unraid cannot pull it. Give two options:
- Build on the server: copy the repo to the Unraid box, then `cd /path/to/vaultmark && docker build -t vaultmark-server .`
- Build elsewhere and transfer: `docker save vaultmark-server | gzip > vaultmark.tar.gz`, copy it over, then `docker load < vaultmark.tar.gz`
Note that Unraid may show a "pull failed" message on Apply when using a local image; the container still starts from the local image, but Unraid's update checker will not work. Mention a private registry (e.g. ghcr.io) as the option if update checks are wanted.

### 2. Prepare the data folder
- Recommend a direct single-disk path (example: /mnt/disk5/appdata/vaultmark) rather than /mnt/user/..., because SQLite files should not be split across disks or moved by the mover.
- Give the mkdir command and a chown command using the container's actual UID:GID from the Dockerfile.

### 3. Generate a secret
`openssl rand -hex 32`, and state what SECRET_KEY is used for and that changing it invalidates existing sessions.

### 4. Check the port is free
`docker ps --format '{{.Names}} {{.Ports}}' | grep ':3000->'` and explain to pick another host port if taken.

### 5. Create the container
Steps: Docker tab -> Add Container. Then a table of every field:
| Field | Value |
Name: vaultmark
Repository: vaultmark-server
Network Type: Bridge
Port: Host 3000 -> Container 3000 (added via "Add another Path, Port, Variable, Label or Device" -> Port)
Path: Host /mnt/disk5/appdata/vaultmark -> Container /app/server/data (added as Path)
Variable PORT = 3000
Variable SECRET_KEY = <generated value>, with Display set to Masked
Variable DATABASE_PATH = /app/server/data/database.sqlite
State clearly that Unraid has no "Environment tab"; each variable is added via "Add another Path, Port, Variable, Label or Device" -> Variable.
Tell the user to enable Autostart for the container.

### 6. Verify
- `docker logs --tail 30 vaultmark`
- `ls -la /mnt/disk5/appdata/vaultmark/` should show database.sqlite after first start (if not, the DATABASE_PATH and volume path do not match)
- curl the health endpoint if one exists

### 7. HTTPS
Short note: put it behind a reverse proxy such as the Caddy container with a two-line Caddyfile example; do not expose port 3000 directly to the internet.

### 8. Updating
Steps to update a locally built image: pull/copy new source, `docker build -t vaultmark-server .`, then in Unraid click the container -> Edit -> Apply (or `docker stop vaultmark && docker rm vaultmark` and recreate) so it uses the new image. Data persists because it lives in the mapped folder.

### 9. Backups
Note that copying a live SQLite file can produce an inconsistent backup; reference the backup method documented elsewhere in the README (or `sqlite3 database.sqlite ".backup backup.sqlite"`), and recommend including the data folder in the server's backup routine.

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
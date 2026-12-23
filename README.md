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
Since vaultmark-server is not on Docker Hub, Unraid cannot pull it directly from Docker Hub.

Option 1: Build on the server
- Copy the repo to the Unraid box (e.g., `/mnt/disk5/vaultmark`)
- `cd /mnt/disk5/vaultmark && docker build -t vaultmark-server .`

Option 2: Build elsewhere and transfer
- On a different machine, build the image: `docker build -t vaultmark-server .`
- Save the image: `docker save vaultmark-server | gzip > vaultmark.tar.gz` 
- Copy the file to your Unraid box
- Load it on the Unraid server: `docker load < vaultmark.tar.gz`

Note that Unraid may show a "pull failed" message when applying this container, but it will still start from the local image. The update checker in Unraid will not work for locally built images unless you use a private registry (e.g., ghcr.io).

### 2. Prepare the data folder
- Create the directory with a direct single-disk path: 
  ```bash
  mkdir -p /mnt/disk5/appdata/vaultmark
  ```
- Set proper ownership using the container's UID:GID:
  ```bash
  chown -R 1000:1000 /mnt/disk5/appdata/vaultmark
  ```
- A direct disk path is used because SQLite files must not be split across disks or moved by the mover.

### 3. Generate a secret
Generate a random SECRET_KEY:
```bash
openssl rand -hex 32
```

### 4. Check the port is free
Before creating the container, verify that port 3000 is not in use:
```bash
docker ps --format '{{.Names}} {{.Ports}}' | grep ':3000->'
```
If another container is using this port, choose a different host port.

### 5. Create the container
Steps: Docker tab -> Add Container

Fill in these fields:

| Field | Value |
|---------|---------|
| Name | vaultmark |
| Repository | vaultmark-server |
| Network Type | Bridge |
| Port | Host 3000 -> Container 3000 (added via "Add another Path, Port, Variable, Label or Device" -> Port) |
| Path | Host /mnt/disk5/appdata/vaultmark -> Container /app/server/data (added as Path) |
| Variable | PORT = 3000 |
| Variable | SECRET_KEY = <generated value>, with Display set to Masked |
| Variable | DATABASE_PATH = /app/server/data/database.sqlite |

Note: Unraid has no "Environment tab". Each variable must be added via "Add another Path, Port, Variable, Label or Device" -> Variable.

### 6. Verify
- Check container logs: `docker logs --tail 30 vaultmark`
- Confirm database exists in the host folder: `ls -la /mnt/disk5/appdata/vaultmark/` should show database.sqlite after first start (if not, check that DATABASE_PATH and volume path match)
- Test health endpoint: `curl http://localhost:3000/healthz`

When you browse to your Unraid server on port 3000 (e.g., `http://192.168.1.100:3000`), you should see a basic web page indicating the server is running.

### 7. Connect the Firefox extension
- In the Firefox extension, go to the settings/options page (via the "Settings" button in the popup or side panel)
- Enter your server URL in the appropriate field (e.g., `http://<your-unraid-ip>:3000`)
- Enter the AUTH_TOKEN in the authentication token field

### 8. Updating
To update a locally built image:
1. Pull/copy new source code to your Unraid box
2. Rebuild the image: `docker build -t vaultmark-server .`
3. In Unraid, click the container -> Edit -> Apply (this recreates it with the new image)
   - Or stop and remove the container first: `docker stop vaultmark && docker rm vaultmark` then recreate
4. Data persists in the mapped folder

### 9. Backups
- The database.sqlite file should be backed up as part of the data directory
- Copying a live SQLite file can produce inconsistent backups
- Recommended backup method: 
  - Stop the container first: `docker stop vaultmark`
  - Then use: `sqlite3 /mnt/disk5/appdata/vaultmark/database.sqlite ".backup /path/to/backup.sqlite"`
  - Or use the built-in backup feature if available
- Include the entire `/mnt/disk5/appdata/vaultmark` directory in your server's backup routine

### 10. Configuration Details

**SECRET_KEY**: Used for session management and authentication token generation. Changing it invalidates existing sessions.

**AUTH_TOKEN**: Used by the Firefox extension to authenticate with the vaultmark-server API. This token must match what is configured in the Firefox extension settings.

**Encryption Keys**: The server does NOT receive or store encryption keys or passphrases. All encryption/decryption happens in the Firefox extension using client-side browser crypto. The server only receives encrypted data and metadata, never the actual encryption keys.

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
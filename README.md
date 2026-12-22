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
  -e DATABASE_PATH=/data/database.sqlite \
  vaultmark-server
```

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

## License

This project is licensed under the GNU Affero General Public License v3.0 - see the LICENSE file for details.

## Docker Deployment

### Running with Docker

You can run the vaultmark server using Docker:

1. Build the Docker image:
   ```bash
   docker build -t vaultmark-server .
   ```

2. Run the container:
   ```bash
   docker run -d \
     --name=vaultmark \
     -p 3000:3000 \
     -v /path/to/data:/app/server/data \
     -e PORT=3000 \
     -e SECRET_KEY=<your-secret-key> \
     -e DATABASE_PATH=/data/database.sqlite \
     vaultmark-server
   ```

### Unraid Deployment

For Unraid users, follow these steps to deploy on an Unraid server:

1. Open the Unraid GUI and navigate to the "Docker" section
2. Click "Add Container"
3. In the "Name" field, enter `vaultmark`
4. In the "Repository" field, enter `vaultmark-server` (or use a custom image if built locally)
5. Set the "Network Type" to "Bridge"
6. Configure port mapping:
   - Host Port: `3000`
   - Container Port: `3000`
7. Add volume mappings:
   - Host Path: `/path/to/your/vaultmark/data` (where you want to store data)
   - Container Path: `/app/server/data`
8. Set environment variables in the "Environment" tab:
   - `PORT=3000`
   - `SECRET_KEY=<your-secret-key>`
   - `DATABASE_PATH=/data/database.sqlite`
9. Click "Apply" to create and start the container

## License

This project is licensed under the GNU Affero General Public License v3.0 - see the LICENSE file for details.
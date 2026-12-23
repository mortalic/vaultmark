# Unraid Docker Deployment Instructions for vaultmark

## Prerequisites
- Unraid server with Docker support enabled
- Vaultmark Docker image built and available (or pull from Docker Hub)

## Step-by-Step Installation

### 1. Create Required Directory Structure
First, create the data directory on your Unraid server:
```bash
mkdir -p /mnt/user/appdata/vaultmark
```

### 2. Add Container in Unraid GUI
1. Open Unraid GUI and navigate to **Docker** section
2. Click **Add Container**
3. Fill in the container details:

### 3. Container Configuration

**Name**: `vaultmark`  
**Repository**: `vaultmark-server` (or use your custom image name)  
**Network Type**: `Bridge`  

### 4. Port Mapping
- **Host Port**: `3000` (you can change this if needed)
- **Container Port**: `3000`
- **Protocol**: `TCP`

### 5. Volume Mappings
Add the following volume mappings:
```
Host Path: /mnt/user/appdata/vaultmark/data
Container Path: /app/server/data
```

This ensures data persistence for your database and configuration.

### 6. Environment Variables
Set the following environment variables in the "Environment" tab:

```
PORT=3000
SECRET_KEY=<your-secure-secret-key>
DATABASE_PATH=/app/server/data/database.sqlite
AUTH_TOKEN=<your-auth-token>
```

**Important**: Generate secure keys using `openssl rand -hex 32` for both SECRET_KEY and AUTH_TOKEN.

### 7. Advanced Settings (Optional)
For additional security and performance:
1. **Memory Limit**: Set appropriate limits (default usually sufficient)
2. **CPU Affinity**: Assign to specific CPU cores if desired
3. **Restart Policy**: Set to "unless stopped" or "always"

### 8. Start Container
Click **Apply** to create and start the container.

## Configuration Notes

### Data Directory
The `/app/server/data` directory inside the container maps to `/mnt/user/appdata/vaultmark/data` on your host system. This is where:
- SQLite database files are stored
- All persistent data is kept

### Security Considerations
1. **HTTPS**: For production use, configure reverse proxy with HTTPS through Nginx Proxy Manager or SWAG
2. **Firewall**: Ensure port 3000 is properly firewalled if not on internal network
3. **Access Control**: Use your Unraid server's authentication for access

### Backup Strategy
Regularly backup the `/mnt/user/appdata/vaultmark/data` directory to protect your bookmarks and encryption keys.

## Accessing vaultmark
Once running, you can access the server at:
```
http://your-unraid-ip:3000
```

## Updating the Container
1. Stop the container in Unraid GUI
2. Pull latest image from Docker Hub (if using public image)
3. Start the container

The vaultmark server will automatically use any existing database files, maintaining your bookmark history during updates.

## Troubleshooting
- **Container won't start**: Check logs in Unraid Docker section
- **Database issues**: Verify permissions on `/mnt/user/appdata/vaultmark/data` directory
- **Port conflicts**: Ensure port 3000 is not used by another service

The container will automatically create the necessary database files and configuration when first started.

## Example Docker Run Command (for reference)
```bash
docker run -d \
  --name=vaultmark \
  --network=bridge \
  -p 3000:3000 \
  -v /mnt/user/appdata/vaultmark/data:/app/server/data \
  -e PORT=3000 \
  -e SECRET_KEY=<your-secure-secret-key> \
  -e DATABASE_PATH=/app/server/data/database.sqlite \
  -e AUTH_TOKEN=<your-auth-token> \
  --restart unless-stopped \
  vaultmark-server
```

This setup provides a secure, self-hosted bookmark synchronization system that can be easily managed through your Unraid interface while maintaining the privacy-first design of vaultmark.
# Running vaultmark-server on Unraid

The image is not published to a registry, so it is built on a development
machine, copied to the Unraid server as a tarball, and loaded there. The
container is then created once in the Unraid GUI.

## Current limitations

- **No authentication.** The server does not read `SECRET_KEY` or `AUTH_TOKEN`;
  anyone who can reach the port can call the API. Keep it on your LAN.
- **Sync is a stub.** `POST /api/sync` accepts a request and stores nothing;
  `GET /api/sync` returns an empty list.
- **The extension only talks to `http://localhost:3000`** (hardcoded in
  `extension/src/sync.js`). It cannot be pointed at an Unraid server yet.

## Settings the server reads

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Port the server listens on inside the container |
| `DATABASE_PATH` | `/app/server/data/database.sqlite` | SQLite file; created on first start |
| `DATABASE_URL` | unset | Optional `sqlite://...` URL; overrides `DATABASE_PATH` |

No other variables have any effect.

## 1. Build and export the image (development machine)

```bash
cd server
docker build -t vaultmark-server .        # podman works the same way
docker save vaultmark-server | gzip > vaultmark.tar.gz
```

Podman tags the image `localhost/vaultmark-server`; real Docker tags it
`vaultmark-server`. The name is kept when the tarball is loaded on Unraid, and
it is the name to enter in the Repository field in step 4.

Copy `vaultmark.tar.gz` to a share on the Unraid server.

The Dockerfile builds and runs on the same Debian release. Do not change the
runtime stage to Alpine: the binary is linked against glibc and fails there
with `exec ./vaultmark-server: no such file or directory`.

## 2. Load the image (Unraid terminal)

```bash
docker load -i /mnt/user/<share>/vaultmark.tar.gz
docker images | grep vaultmark
```

Note the exact repository name printed, for example `localhost/vaultmark-server`.

## 3. Create the data folder (Unraid terminal)

```bash
mkdir -p /mnt/disk5/appdata/vaultmark
```

Use a direct disk or pool path (`/mnt/disk5/...`, `/mnt/cache/...`) rather than
`/mnt/user/...`, so the SQLite file stays on one device. The container runs as
root, so no `chown` is needed.

## 4. Create the container (Unraid GUI)

If a container named `vaultmark` already exists from the command line, remove
it first (`docker stop vaultmark; docker rm vaultmark`). The data folder is not
affected.

Docker tab -> **Add Container**. Switch **Basic View** to **Advanced View**
(top right) so every field below is visible.

| Field | Value |
|---|---|
| Template | leave empty |
| Name | `vaultmark` |
| Repository | `localhost/vaultmark-server` (the name from step 2) |
| WebUI | `http://[IP]:[PORT:3000]/healthz` |
| Extra Parameters | `--init --restart unless-stopped` |
| Network Type | `Bridge` |
| Privileged | Off |

Then use **Add another Path, Port, Variable, Label or Device** three times:

| Config Type | Name | Container side | Host side / value |
|---|---|---|---|
| Port | `API` | Container Port `3000`, TCP | Host Port `3000` |
| Path | `Data` | Container Path `/app/server/data`, Read/Write | Host Path `/mnt/disk5/appdata/vaultmark` |
| Variable | `Database path` | Key `DATABASE_PATH` | Value `/app/server/data/database.sqlite` |

If host port 3000 is taken, change only the Host Port. Check with:

```bash
docker ps --format '{{.Names}} {{.Ports}}' | grep ':3000->'
```

Click **Apply**. Unraid uses the image loaded in step 2; it only tries to pull
when no local image matches the Repository name, so a pull error here means the
name does not match `docker images`.

`--init` lets the container stop promptly (the server does not handle SIGTERM
itself). The Docker tab will show the update status as not available, because
the image does not come from a registry.

## 5. Verify

```bash
docker logs --tail 20 vaultmark
curl http://localhost:3000/healthz
ls -la /mnt/disk5/appdata/vaultmark/
```

Expected: a log line `Server starting on http://0.0.0.0:3000`, the response
`OK`, and a `database.sqlite` file. There is no web page; `/healthz` and
`/api/sync` are the only routes.

## Updating

1. Rebuild and export on the development machine (step 1) and copy the tarball over.
2. `docker load -i .../vaultmark.tar.gz` on Unraid.
3. Recreate the container so it uses the new image: Docker tab -> click the
   `vaultmark` icon -> **Edit** -> **Apply**.
4. Optionally remove the old, now untagged image: `docker image prune`.

The database in the data folder is kept across updates.

## Backups

Stop the container, then copy `/mnt/disk5/appdata/vaultmark/`. Copying the
SQLite file while the server is running can produce an inconsistent backup.

## Troubleshooting

| Symptom | Cause |
|---|---|
| `exec ./vaultmark-server: no such file or directory` | Image built on an Alpine base, or an old image is still loaded. Rebuild with `server/Dockerfile` and load again. |
| `GLIBC_2.xx not found` | Binary copied into an older base image than it was built on. Build with `server/Dockerfile` instead of copying a host binary. |
| `Failed to open database` in the logs | The data path is not mapped, is read-only, or `DATABASE_PATH` points outside the mapped folder. |
| Unraid reports a failed pull on Apply | Repository does not exactly match the name shown by `docker images`. |
| Port already allocated | Another container uses host port 3000; choose a different Host Port. |

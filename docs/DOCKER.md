# Docker — SaaS-MERN

Containerizes the Express API. Defaults to the **MongoDB Atlas** URI from `.env`; an optional local MongoDB container is available via a compose profile.

## Files
- `Dockerfile` — production image: `node:22-alpine`, prod-only deps (`npm ci --omit=dev`), runs as non-root `node` user, exposes port `3000`, includes a `HEALTHCHECK` on `GET /`.
- `.dockerignore` — keeps `node_modules`, `.env`, logs, `docs/`, etc. out of the build context (secrets never enter the image).
- `docker-compose.yml` — `api` service (always on) + optional `mongo` service (profile `local`).

## Environment
The container does **not** bake in secrets — `.env` is excluded from the image and injected at runtime via `env_file` in compose. Required vars (see your `.env`): `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, Google OAuth keys, `RESEND_API_KEY`, `FRONTEND_URL`. `NODE_ENV` and `PORT` are set to `production` / `3000` by compose.

## Usage

### Build and run (against MongoDB Atlas — default)
```bash
docker compose up --build
```
API is available at http://localhost:3000 (host port follows `PORT` in `.env`, default 3000).

### Run with a local MongoDB instead of Atlas
1. In `.env` set: `MONGODB_URI=mongodb://mongo:27017/saas-mern`
2. Start both services with the `local` profile:
```bash
docker compose --profile local up --build
```
Mongo data persists in the `mongo-data` named volume.

### Plain Docker (no compose)
```bash
docker build -t saas-mern-api .
docker run --rm -p 3000:3000 --env-file .env saas-mern-api
```

## Notes
- Image runs as the unprivileged `node` user; the working directory is `chown`ed so the app's `error_debug.log` remains writable.
- The healthcheck uses `wget` (bundled in alpine/busybox) against `GET /`.
- To rebuild after dependency changes, re-run with `--build` (the `COPY package*.json` + `npm ci` layer is cached until `package*.json` changes).

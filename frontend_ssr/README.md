# STO UA — Next.js frontend

Server-rendered port of the Create React App frontend in `../frontend`, built
on the Next.js App Router. Pages, components and styles are the same; routing,
env vars and the browser-only bits were adapted to Next.js.

## Getting started

```bash
cp .env.example .env.local   # then fill in the values
npm install
npm run dev                  # http://localhost:3000
```

Production: `npm run build && npm start`.

## Docker

Images are built from `docker/Dockerfile.frontend_ssr` with the repository
root as context. Both compose services publish http://localhost:3001.

**`frontend_ssr`: dev server (default).** Runs `next dev` (Dockerfile target
`dev`) with `./frontend_ssr` bind-mounted, so saved changes reload in the
browser without a rebuild.

```bash
docker compose up -d frontend_ssr
```

- `NEXT_PUBLIC_*` values are read from `.env.local` when the server starts:
  `docker compose restart frontend_ssr` after changing them.
- `node_modules` and `.next` live in anonymous volumes. After changing
  `package.json`, recreate them: `docker compose up -d --build -V frontend_ssr`.
- If a deleted route still renders, restart the service. Removing a whole
  folder at once is not always picked up by the watcher.

**`frontend_ssr_prod`: production build.** Runs the standalone server, like a
deployment. It only starts when named, and needs port 3001 free:

```bash
docker compose stop frontend_ssr
docker compose up -d --build frontend_ssr_prod
```

- `NEXT_PUBLIC_*` values are baked into the browser bundle at build time. They
  are compose build args, read from your shell or the root `.env` file.
  Changing them, or any source file, needs a rebuild.

In both, `API_URL_INTERNAL` is set to `http://backend:8000`, so server-side
requests use the compose network. The browser still calls
`http://localhost:8000`.

## Layout

| Path              | What lives there                                              |
| ----------------- | ------------------------------------------------------------- |
| `src/app/`        | Routes (`page.tsx` per URL), root layout, global CSS          |
| `src/views/`      | Page bodies ported from `frontend/src/pages` (client components) |
| `src/components/` | Shared components, plus `Providers`, `NavLink`, `AuthGate`    |
| `src/api/`        | Axios client with token refresh                               |
| `src/store/`      | Redux store (auth)                                            |
| `src/utils/`      | Formatting helpers                                            |

`views/` is not called `pages/` because Next.js would treat that folder as the
Pages Router.

## Routes

| URL               | Page                         |
| ----------------- | ---------------------------- |
| `/`               | Home                         |
| `/sign_in`        | Sign in                      |
| `/sign_up`        | Sign up                      |
| `/confirm_phone`  | Phone confirmation, prefilled from `?phone_number=` |
| `/about`          | About                        |
| `/profile`        | User profile                 |

## Differences from the CRA app

- **Auth hydration.** The session stays in `localStorage`, which the server
  cannot read. The store starts signed out and `Providers` restores the session
  after mount (`auth.hydrated` becomes true). The header's account links and the
  `/profile` page wait for that, so nothing flickers.
- **Sign-up to confirmation** passes the phone number as a query parameter
  instead of router state.
- **Env vars** use the `NEXT_PUBLIC_` prefix, and the API URL is configurable
  through `NEXT_PUBLIC_API_URL` (it was hard-coded before).
- **Bootstrap JS** is imported in the browser only, from `Providers`.
- **Tailwind** from the Next.js template was removed so it does not fight
  Bootstrap's base styles.

# STO.ua

STO.ua is a marketplace of car service stations (СТО) in Ukraine. The current
code covers accounts only: sign-up with a confirmation code sent to Telegram,
sign-in, and user profiles. The station catalogue, the map, reviews and the car
and address reference data have been removed.

The repository is a monorepo: one API and two clients.

| Path                                     | What it is                                         | Local address                                            |
| ---------------------------------------- | -------------------------------------------------- | -------------------------------------------------------- |
| [`backend`](backend)                     | REST API (FastAPI, PostgreSQL, Celery)             | http://localhost:8000                                    |
| [`frontend_ssr`](frontend_ssr)           | Web app (Next.js, server-side rendered)            | http://localhost:3001 in Docker, :3000 with `npm run dev` |
| [`sto_ua_app_mobile`](sto_ua_app_mobile) | Mobile app for iOS and Android, also runs on the web (Expo) | Expo dev server on :8081                        |
| [`docker`](docker)                       | Dockerfiles for the backend and the web app        |                                                          |
| `var/`                                   | Data the Docker stack keeps (Postgres, Redis, uploaded images). Not in git. | |

User-facing text, including the API's error messages, is in Ukrainian.

## Contents

- [Tech stack](#tech-stack)
- [Quick start with Docker](#quick-start-with-docker)
- [Configuration](#configuration)
- [Backend](#backend)
- [Web app](#web-app-frontend_ssr)
- [Mobile app](#mobile-app-sto_ua_app_mobile)
- [Conventions shared by the clients](#conventions-shared-by-the-clients)
- [CI](#ci)

## Tech stack

**Backend**
- Python 3.13, FastAPI served by Uvicorn
- PostgreSQL 13, async SQLAlchemy 2 (asyncpg), Alembic migrations
- Pydantic v2 and pydantic-settings
- pydiator (mediator) and injector / fastapi-injector (dependency injection)
- Celery 5 with Redis 7 as broker and result backend, Flower as the monitoring UI
- JWT (PyJWT), passwords hashed with bcrypt (passlib)
- Telegram Gateway for confirmation codes, SendGrid for email, Pillow for checking uploaded images
- Poetry; pytest with pytest-asyncio, factory_boy and SQLite; Ruff, isort, pyright, pre-commit

**Web app (`frontend_ssr`)**
- Next.js 16 (App Router), React 19, TypeScript
- Redux Toolkit, axios
- Bootstrap 5, Sass modules, Google Maps (`@vis.gl/react-google-maps`)
- npm

**Mobile app (`sto_ua_app_mobile`)**
- Expo SDK 58, React Native 0.88, React 19, TypeScript
- expo-router (file-based routes in `src/app`), react-native-svg
- AsyncStorage (keeps the session), axios
- yarn

## Quick start with Docker

You need Docker with Compose v2.

1. Create the backend's environment file:

   ```bash
   cp backend/.example.env backend/.env
   ```

   Set `TELEGRAM_GATEWAY_TOKEN` in it, or sign-up will fail with 400. Add a
   `JWT_SECRET_KEY` of your own unless the stack is only for local development.
   [Configuration](#configuration) lists every variable.

2. Build and start the stack from the repository root:

   ```bash
   docker compose build
   docker compose up -d
   ```

3. Apply the database migrations. They do not run on startup.

   ```bash
   docker compose exec backend alembic upgrade head
   ```

Once the stack is up:

| Service          | Address                                                | Notes                                                |
| ---------------- | ------------------------------------------------------ | ---------------------------------------------------- |
| `backend`        | http://localhost:8000, API docs at http://localhost:8000/api/docs | Reloads on changes to `backend/src`       |
| `frontend_ssr`   | http://localhost:3001                                  | `next dev`, reloads on changes to `frontend_ssr`     |
| `database`       | `localhost:5432`                                       | Data in `var/postgres`                               |
| `redis`          | Not published on the host                              | `docker compose exec redis redis-cli`                |
| `celery_worker`  |                                                        | Restarts when a `.py` file changes                   |
| `celery_beat`    |                                                        | Sends the periodic tasks (none are scheduled yet)    |
| `flower`         | http://127.0.0.1:5555                                  | Celery UI. It has no login, so it listens on localhost only |

Code changes apply without a rebuild. Dependency changes do not:
- After changing `pyproject.toml` or `poetry.lock`, rebuild and recreate the
  Python services:

  ```bash
  docker compose build backend celery_worker celery_beat
  docker compose up -d backend celery_worker celery_beat
  ```

- After changing `frontend_ssr/package.json`, run
  `docker compose up -d --build -V frontend_ssr`.

To run the web app's production build instead of the dev server, see
[frontend_ssr/README.md](frontend_ssr/README.md#docker).

## Configuration

### Backend (`backend/.env`)

Compose passes this file to `backend`, `celery_worker`, `celery_beat` and the
Postgres image. `backend/src/config.py` reads it when the app starts.

| Variable                                              | Default                          | Purpose |
| ----------------------------------------------------- | -------------------------------- | ------- |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | `postgres`, `postgres`, `postgres`, `database`, `5432` | Postgres connection |
| `POSTGRES_PASSWORD`                                   |                                  | Password the Postgres image sets up the first time. Must match `DB_PASSWORD`. |
| `JWT_SECRET_KEY`                                      | `develop`                        | Signs the access and refresh tokens. Not in `.example.env`: add it. |
| `ACCESS_TOKEN_EXPIRE_MINUTES`                         | `1440` (1 day)                   | Access token lifetime |
| `REFRESH_TOKEN_EXPIRE_MINUTES`                        | `10080` (7 days)                 | Refresh token lifetime |
| `TELEGRAM_GATEWAY_TOKEN`                              | empty                            | Token from https://gateway.telegram.org. Sign-up sends the confirmation code with it and returns 400 without it. |
| `SIGN_UP_LIMIT_PER_IP`, `SIGN_UP_LIMIT_TOTAL`         | `10`, `200`                      | Sign-ups accepted per hour from one IP address and in total |
| `REDIS_URL`                                           | `redis://redis:6379/0`           | Celery broker and result backend. If you change it, change the `--broker` of `flower` in `docker-compose.yml` too. |
| `SENDGRID_API_KEY`, `SENDGRID_NOREPLY_EMAIL`          | empty                            | Email through SendGrid |
| `BACKEND_CORS_ORIGINS`                                | localhost on ports 3000, 3001, 8000 and others | Comma-separated list of origins allowed to call the API |

The sign-up limits are counted in the API process's memory. Under Docker
Desktop all requests arrive from one address, so locally the per-IP limit acts
as the total; raise `SIGN_UP_LIMIT_PER_IP` if it gets in the way. Behind a
reverse proxy, uvicorn needs `FORWARDED_ALLOW_IPS` to see the client addresses.

### Web app (`frontend_ssr/.env.local`)

Copy `frontend_ssr/.env.example`. It sets `NEXT_PUBLIC_API_URL` (the API as
the browser reaches it), `API_URL_INTERNAL` (the API as the Next.js server
reaches it) and the Google Maps key and map ID. `NEXT_PUBLIC_*` values are
built into the browser bundle, so restart or rebuild after changing them.

### Mobile app

`EXPO_PUBLIC_API_URL` is optional. See [Point the app at the API](#point-the-app-at-the-api).

## Backend

### API

The interactive docs at http://localhost:8000/api/docs list every request and
response model. The routes:

| Method | Path                           | Auth         | What it does |
| ------ | ------------------------------ | ------------ | ------------ |
| POST   | `/users/sign_up/`              |              | Creates an account and sends a 6-digit code to the number's Telegram. Rate-limited (429). Signing up again with a number that was never confirmed sends a new code, at most once a minute. |
| POST   | `/users/confirm_phone_number/` |              | Activates the account. Takes the code and the sign-up password. A code is valid for 10 minutes and 5 tries. |
| POST   | `/users/sign_in/`              |              | Returns the user and a session (access token and refresh token) |
| POST   | `/users/refresh_token/`        |              | Exchanges a refresh token for a new session |
| GET    | `/users/user_profile/`         | Bearer token | The current user's profile |
| POST   | `/users/user_profile/`         | Bearer token | Creates the profile. Multipart form with an optional photo. |
| PUT    | `/users/user_profile/`         | Bearer token | Updates the profile. Multipart form. |
| GET    | `/files/...`                   |              | Uploaded images, stored in `var/files` |

Errors share one JSON body with `error_code` and `error_message`. A body that
fails validation returns 422 with the details in `validation_errors`, and a
request body over 6 MB returns 413.

A profile has a type: `USER` (the default) or `CUSTOMER`, which the user
chooses, or `ADMIN`. No endpoint grants `ADMIN`; set it in the database:

```sql
UPDATE user_profiles SET user_type = 'ADMIN' WHERE user_id = <id>;
```

### Code layout (`backend/src`)

| Path                | What lives there |
| ------------------- | ---------------- |
| `api/`              | Routers (`api/routers/`) and FastAPI dependencies: auth, roles, rate limits (`api/depends/`) |
| `application/`      | Use cases, one module per action (`application/use_cases/<domain>/<action>.py`), and the interfaces of external services (`application/interfaces/`) |
| `domain/`           | Entities and repository protocols |
| `infrastructure/`   | SQLAlchemy models and repositories (`infrastructure/db/`), adapters for Telegram Gateway, SendGrid, TurboSMS, Twilio and local file storage (`infrastructure/external/`) |
| `core/`             | App factory (`server.py`), exceptions and their handlers, middlewares |
| `worker/`           | Celery app and tasks |
| `alembic/`          | Migrations |
| `tests/`            | pytest suite and factory_boy factories |
| `module.py`         | Dependency-injection bindings |
| `config.py`         | Settings |

A request goes router → mediator → handler → repository. The router validates
the input as the use case's request model and calls `pydiator.send(req)`.
pydiator finds the handler by the type annotation of its `req` parameter, and
injector builds the handler with its dependencies for each request.

To add a feature:
1. Add the ORM model in `infrastructure/db/models/` and import it in
   `infrastructure/db/models/__init__.py`, so Alembic autogenerate sees it.
2. Add the entity in `domain/entities/` and the repository protocol in
   `domain/repositories/repositories.py`.
3. Implement the repository in `infrastructure/db/sqlalchemy_repositories/<domain>/`
   and bind it in `module.py`.
4. Write the use case (request, response and handler in one module) in
   `application/use_cases/<domain>/`.
5. Add the route in `api/routers/` and include its router in
   `api/routers/__init__.py`. A handler that no router imports is not registered.
6. Generate a migration (see below).

### Migrations

```bash
docker compose exec backend alembic upgrade head
docker compose exec backend alembic revision --autogenerate -m "describe change"
```

### Background tasks

Tasks live in `worker/tasks.py` and are registered with `@async_task`. Like a
route, a task only sends a request to pydiator. There are no tasks yet. To add
one:
- put its module in the `include` list in `worker/celery_app.py`;
- send it from API code with `await some_task.enqueue(...)`, which returns 503
  if Redis is unreachable;
- add periodic tasks to `beat_schedule` in the same file.

Never run a task inside the API process. The worker runs one task at a time.

To run a task now and see its result in the worker's log:

```bash
docker compose exec celery_worker \
  celery -A worker.celery_app:celery_app call worker.tasks.<task_name> --kwargs '{"user_id": 1}'
```

### Tests

The tests use SQLite, so they need neither Postgres nor Docker. They do not
cover Postgres-specific behaviour.

Install the dependencies into `.venv` at the repository root, where
`pyrightconfig.json` looks for them:

```bash
POETRY_VIRTUALENVS_IN_PROJECT=true poetry install --no-root
```

Then run the tests from `backend/src`, which must be on `PYTHONPATH`:

```bash
cd backend/src
PYTHONPATH=. ../../.venv/bin/pytest tests/                                             # all tests
PYTHONPATH=. ../../.venv/bin/pytest tests/users/test_sign_in.py::test_user_succes_login  # one test
```

Or inside the running container: `docker compose exec backend pytest tests/`.

### Lint and format

Run from the repository root:

```bash
.venv/bin/ruff check .          # lint
.venv/bin/ruff format .         # format (88 columns)
git ls-files -z -- '*.py' | xargs -0 .venv/bin/isort   # import order
.venv/bin/pyright               # type check
```

Pass isort the tracked files rather than `.`: the `skip` in `.isort.cfg`
replaces isort's default skips, so `isort .` would also walk `.venv`.

`pre-commit install` sets up a hook that runs all four, plus pytest in the
backend container, before each commit. `pre-commit run --all-files` runs it by
hand.

## Web app (`frontend_ssr`)

```bash
cd frontend_ssr
cp .env.example .env.local
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run build
```

| URL              | Page |
| ---------------- | ---- |
| `/`              | Home |
| `/sign_up`       | Sign up |
| `/confirm_phone` | Phone confirmation |
| `/sign_in`       | Sign in |
| `/profile`       | User profile |

Next.js 16 differs from older versions. Read the guide for the API you need
in `frontend_ssr/node_modules/next/dist/docs/` before writing code.
[frontend_ssr/README.md](frontend_ssr/README.md) covers the Docker services
and the folder layout.

## Mobile app (`sto_ua_app_mobile`)

### Prerequisites

- [Node.js](https://nodejs.org/) LTS and [yarn](https://classic.yarnpkg.com/)
- The API running on port 8000 (see [Quick start with Docker](#quick-start-with-docker))
- Somewhere to run the app:
  - [Expo Go](https://expo.dev/go) on a phone, a version that supports Expo SDK 58
  - the iOS Simulator (macOS with Xcode)
  - an Android emulator (Android Studio)

### Install and start

```bash
cd sto_ua_app_mobile
yarn install
yarn start         # starts the Expo dev server and prints a QR code
```

In the terminal where Expo runs, press `i` for the iOS Simulator, `a` for the
Android emulator or `w` for the web version, or scan the QR code with Expo Go
(Android) or the Camera app (iOS). `yarn ios`, `yarn android` and `yarn web`
open a platform directly. `yarn lint` runs the linter.

The screens are home, sign-up, phone confirmation, sign-in and profile.

### Point the app at the API

You usually don't need to change anything. The app calls port 8000 on the host
it loaded the bundle from, which Expo reports in `hostUri`, so it works on the
simulator, the emulator and a phone on the same Wi-Fi as your computer.

Set `EXPO_PUBLIC_API_URL` when the API is somewhere else, for example with
`expo start --tunnel` or a deployed API:

```bash
EXPO_PUBLIC_API_URL=https://api.example.com yarn start
```

The web version runs on http://localhost:8081, which is not in the backend's
CORS origins. Add it to `BACKEND_CORS_ORIGINS` if the web version has to reach
the API. The iOS and Android apps are not subject to CORS.

Expo SDK 58 differs from older versions: use the docs at
https://docs.expo.dev/versions/v58.0.0/.

## Conventions shared by the clients

- **One design for web and mobile.** Design changes in `frontend_ssr` are
  mirrored in the mobile app:

  | Part              | Web (`frontend_ssr/src`)              | Mobile (`sto_ua_app_mobile/src`) |
  | ----------------- | ------------------------------------- | -------------------------------- |
  | Tokens            | `app/globals.css` (CSS variables)     | `constants/design.ts`            |
  | UI primitives     | `components/ui/ui.module.scss`        | `components/ui/`                 |
  | Car drawings      | `components/blueprints/`              | `components/blueprints.tsx`      |

- **API clients are copied, not shared**: `frontend_ssr/src/api/axios.ts` and
  `sto_ua_app_mobile/src/services/api_service.ts`. Keep their auth behaviour
  in step:
  - the session is stored under the key `auth`;
  - a 401 triggers a single refresh through `/users/refresh_token/`;
  - query arrays go as repeated keys (`ids=1&ids=2`), the form FastAPI expects.
- **New origins.** A new client origin has to be added to
  `BACKEND_CORS_ORIGINS`.

## CI

[`.github/workflows/checking-pr.yml`](.github/workflows/checking-pr.yml) runs on
every pull request into `main`, `master` or `development`. It has three jobs,
using the tool versions `.pre-commit-config.yaml` pins:

- `tests`: pytest on Python 3.13
- `lint`: `ruff check`, `ruff format --diff` and `isort --check-only`
- `pyright`: type check against the locked dependencies

CI only reports. It never fixes or reformats code.

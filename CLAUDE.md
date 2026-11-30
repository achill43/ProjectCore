# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

STO.ua: a marketplace of car service stations (СТО) in Ukraine. The current code covers accounts only: sign-up with a confirmation code sent to Telegram, sign-in and user profiles. The station catalogue, the map, reviews, the car and address reference data and the old Create React App client have been removed. It is a monorepo with one API and two clients:

| Path                | What                                                                       | Port                                     |
| ------------------- | -------------------------------------------------------------------------- | ---------------------------------------- |
| `backend/src`       | FastAPI + async SQLAlchemy (Postgres) + Alembic; Celery tasks in `worker/` | 8000                                     |
| `frontend_ssr`      | Next.js 16 App Router web app                                              | 3001 in Docker, 3000 with `npm run dev`  |
| `sto_ua_app_mobile` | Expo 58 / expo-router app for iOS, Android and the web                     | Expo dev server on 8081                  |

`README.md` is the guide for people: setup, every environment variable, the API routes. `frontend_ssr/README.md` covers the web app's Docker services.

User-facing strings and many code comments are in Ukrainian. Keep new user-facing text, including backend error messages, in Ukrainian.

## Commands

### Full stack (Docker)

```bash
cp backend/.example.env backend/.env               # once; set TELEGRAM_GATEWAY_TOKEN in it
docker compose build
docker compose up -d                               # API docs: http://localhost:8000/api/docs
docker compose exec backend alembic upgrade head   # migrations do not run on startup
```

Address services with `docker compose exec <service>`, not by container name. The compose project takes its name from the directory, so the backend container is `projectcore-backend-1`; the Celery services set their own names (`core-celery-worker`, `core-celery-beat`, `core-flower`).

`backend/src` is bind-mounted into the backend container and uvicorn runs with `reload=True`, so backend edits apply without a rebuild. Dependencies are different: the image installs them when it is built, so after a change to `pyproject.toml` or `poetry.lock` run `docker compose build backend celery_worker celery_beat` and recreate the containers with `docker compose up -d backend celery_worker celery_beat`. Until then, imports of the new packages fail in the containers, and that includes the pre-commit pytest hook. Volume changes in `docker-compose.yml` also take effect only once the container is recreated.

The other services:
- `database`: Postgres 13 on `localhost:5432`.
- `frontend_ssr`: `next dev` on http://localhost:3001 with `./frontend_ssr` bind-mounted. After a `package.json` change, run `docker compose up -d --build -V frontend_ssr`. `frontend_ssr_prod` (compose profile `prod`) runs the production build on the same port; `frontend_ssr/README.md` says how.
- `redis`, Celery's broker and result backend. It is not published on the host: run `docker compose exec redis redis-cli` instead.
- `celery_worker` and `celery_beat`. Both use the backend image, code and `backend/.env`, and watchfiles restarts them when a `.py` file changes. `celery_worker` runs every task. See "Background tasks (Celery)" below.
- `flower`, Celery's web UI at http://127.0.0.1:5555. It has no login, so it is published on localhost only. It does not read `backend/.env`: its `--broker` is written into `docker-compose.yml`, so a change to `REDIS_URL` has to be made there too.

The stack keeps its data in `var/` (Postgres, Redis, uploaded files in `var/files`), which is not in git.

### Backend

The Python dependencies are in the root `pyproject.toml` and install into `.venv` at the repo root, where `pyrightconfig.json` looks for them: `POETRY_VIRTUALENVS_IN_PROJECT=true poetry install --no-root`.

Every backend module imports top-level names such as `config`, `core` and `application`, so commands run from `backend/src` with that directory on `PYTHONPATH`. That is how CI runs them.

```bash
cd backend/src
PYTHONPATH=. ../../.venv/bin/pytest tests/                                            # all tests
PYTHONPATH=. ../../.venv/bin/pytest tests/users/test_sign_in.py::test_user_succes_login  # one test

# Inside Docker instead:
docker compose exec backend pytest tests/

# Migrations (alembic.ini lives in backend/src; env.py takes the URL from config.settings)
docker compose exec backend alembic upgrade head
docker compose exec backend alembic revision --autogenerate -m "describe change"

# Send a Celery task now instead of waiting for beat; the worker's log shows the result:
docker compose exec celery_worker celery -A worker.celery_app:celery_app call worker.tasks.<task_name> --kwargs '{"user_id": 1}'
```

Tests do not need Postgres. They use SQLite (`./test.db` via aiosqlite), create the schema from `Base.metadata` and drop it after each test. Postgres-only behaviour is therefore not covered by the suite.

Lint, format and type check, from the repo root:
- Ruff lints and formats. Its settings are under `[tool.ruff]` in the root `pyproject.toml`: the formatter aims for 88 columns, and the linter allows lines up to 120. `.venv/bin/ruff check .` lints and `.venv/bin/ruff format .` fixes the formatting.
- isort (profile black, line length 88): `git ls-files -z -- '*.py' | xargs -0 .venv/bin/isort`. Pass it the tracked files, not `.`: the `skip` in `.isort.cfg` replaces isort's default skips, so `isort .` would walk `.venv`.
- pyright: `.venv/bin/pyright`.
- `pre-commit run --all-files` runs all of the above (`ruff check` with `--fix`) and pytest in the backend container.
- A `# type: ignore` covers only its own line. When `ruff format` splits a long `async def handle(...) -> X:  # type: ignore`, move the comment after `handle(`, or pyright reports the override again.

### Frontends

```bash
cd frontend_ssr && npm run dev           # http://localhost:3000; npm run build / npm run lint
cd sto_ua_app_mobile && yarn start       # yarn ios / yarn android / yarn web; yarn lint (expo lint)
```

`frontend_ssr` uses npm (`package-lock.json`), the mobile app uses yarn (`yarn.lock`). Neither has a test suite.

## CI (`.github/workflows/checking-pr.yml`)

The only workflow. It runs on PRs into `main`, `master` or `development` when one is opened, pushed to or reopened. Its three jobs use the tool versions `.pre-commit-config.yaml` pins, and they only report; CI never fixes or reformats code:
- `tests` runs pytest in `backend/src` on Python 3.13.
- `lint` runs `ruff check`, `ruff format --diff` and `isort --check-only --diff`. isort gets only the Python files git tracks, for the reason given above.
- `pyright` installs the locked dependencies into `.venv` in the repo root and then runs pyright.

## Backend architecture

### Layout (`backend/src`)

| Path              | What lives there                                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `api/`            | Routers (`api/routers/`) and FastAPI dependencies for auth, roles and rate limits (`api/depends/`)                                     |
| `application/`    | Use cases (`application/use_cases/<domain>/<action>.py`) and the ports for external services (`application/interfaces/`)               |
| `domain/`         | Pydantic entities and response models (`domain/entities/`), repository Protocols and pagination (`domain/repositories/`)                |
| `infrastructure/` | Engine, ORM models and repositories (`infrastructure/db/`); adapters for Telegram Gateway, SendGrid, TurboSMS, Twilio and local file storage (`infrastructure/external/`) |
| `core/`           | App factory (`server.py`), exceptions and their handlers, middlewares, static files. `__main__.py` starts uvicorn; the image runs it as `python core` |
| `worker/`         | Celery app, task base class and tasks                                                                                                  |
| `utils/`          | JWT, password hashing, image checks, the in-memory rate limiter                                                                        |
| top level         | `config.py` (settings), `module.py` (DI bindings), `injector_setup.py`, `pydiator_setup.py`, `request_context.py`                      |

The layers are not isolated: the repository Protocols and `request_context.py` are typed with the ORM models from `infrastructure/db/models`. Follow that pattern rather than adding mappings between layers.

### Request flow: router → mediator → handler → repository

1. **Routers** (`api/routers/*.py`, included by `include_routes` in `api/routers/__init__.py`) are thin. They validate input as the use case's Request model (via `Depends(...)` for query params) and call `await pydiator.send(req=...)`.
2. **Use cases** (`application/use_cases/<domain>/<action>.py`) each define `XRequest(BaseModel, BaseRequest)`, `XResponse(BaseModel, BaseResponse)` and `XHandler(BaseHandler)` in one module.
3. **`pydiator_setup.py`** registers every direct subclass of `BaseHandler` and keys it by the type annotation on the handler's `handle(self, req: XRequest)` parameter. Two consequences:
   - The `req` annotation is mandatory, because it is the routing key.
   - A handler module has to be imported before `setup_pydiator` runs. In the app that happens through the router imports in `core/server.py`, so a handler that no router imports is not registered.
4. Handlers are built by **`injector`** for each request (`RequestHandlerInjectionDecorator`). Dependencies are declared as `Inject[SomeProtocol]` constructor arguments.
5. **Repositories**:
   - The interfaces are `Protocol`s, all in `domain/repositories/repositories.py` and built on the generic `domain/repositories/base_repository.Repository`.
   - The SQLAlchemy implementations live in `infrastructure/db/sqlalchemy_repositories/<domain>/`.
   - The bindings live in `module.py` (`CoreModule`), as `@request_scope` providers that receive the request's `AsyncSession`.
   - Repositories commit on their own (`create`/`update` call `commit`).
   - Paginated lists go through `domain/repositories/pagination.paginate` and return `application.dto.PaginatedEntities`.
6. **External services** are `Protocol`s in `application/interfaces/` (`EmailClientPort`, `SMSClientPort`, `VerificationCodeSenderPort`, `FileStorageService`). Their adapters live in `infrastructure/external/` and are bound in `module.py` too.

To add a feature:
1. Add the ORM model in `infrastructure/db/models/` and import it in `infrastructure/db/models/__init__.py`; Alembic's `env.py` takes `Base` from there, so autogenerate sees only the models imported in it.
2. Add the Pydantic entities in `application/dto/`.
3. Add the repository Protocol, its implementation and its `module.py` provider.
4. Write the use case in `application/use_cases/<domain>/`.
5. Add the route in `api/routers/`. A new router has to be included in `include_routes`.
6. Generate the migration.

### DI and request scope

`core/server.py` passes `RequestScopeOptions(enable_cleanup=True)` to `attach_injector`. Keep it there and not in a module: `attach_injector` overwrites a module-level setting. Without it, request-scoped sessions are never closed and the connection pool runs out after about 15 requests.

`Settings` is bound to the `config.settings` singleton. `config.py` reads `os.environ` when the class is defined, and `DATABASE_URL` is built at import time, so environment variables must be set before `config` is imported.

### Background tasks (Celery)

The package is `worker/`, not `celery/`: `backend/src` is on `sys.path`, and a package with that name would shadow the library.
- `worker/celery_app.py` defines `celery_app`, which uses `REDIS_URL` as broker and result backend. It also holds the `include` list of task modules, the `beat_schedule` and the `async_task` decorator.
- `worker/tasks.py` holds the tasks; it has none at the moment, but Celery and its tests are kept for the next ones. Each is an `async def` registered with `@async_task` and, like a router, only sends a request to pydiator. Use `@async_task`, not `@celery_app.task(base=InjectorTask)`: pyright can't follow Celery's untyped decorator.
- `worker/base.InjectorTask` runs a task the way `InjectorMiddleware` runs a request. Every run gets a request scope on the worker's injector: `injector_setup()` plus a `NullPool` session, with cleanup on. Handlers therefore resolve as they do in a route, and the session is closed when the run ends, failed or not.
- Each worker process builds its injector and calls `setup_pydiator` on its first task, not at import, because the prefork pool forks after the import. Each thread keeps one event loop across runs.
- A new task module has to go into `include`. The worker imports those modules before its first task, and their imports of the use cases are what register the handlers with pydiator in the worker. Routers are not imported there.
- To send a task from async API code, use `await some_task.enqueue(...)`. It runs `apply_async` in a thread, so a slow or missing Redis does not block the event loop. When Redis is unreachable it raises `ServiceUnavailableException` (503) after about 20 s. That is how long the Redis result backend keeps reconnecting before it raises a `RuntimeError`, which `enqueue` catches along with kombu's `OperationalError`. The next send reconnects once Redis is back.
- Never run a task inside the API process, neither by calling it directly nor with `task_always_eager`. The first run points the global pydiator at the worker's injector, which breaks the API's requests.
- Periodic tasks go into `beat_schedule`. It is empty at the moment, so `celery_beat` has nothing to send. A test checks that every task it names is one the worker registers.
- `celery_worker` runs a single process, so tasks run one at a time and a long task delays the others until it ends. Prefetching is off (`worker_disable_prefetch` in `celery_app.py`, not a command-line flag): Redis would redeliver a prefetched, unacknowledged message after `visibility_timeout` (1 hour), so a task waiting behind a long one would run twice. Task arguments travel as JSON, so they are plain values, not request models.

The worker's tests are in `tests/worker/test_worker_tasks.py`. They register a task of their own, `sign_in_task`, which sends the sign-in use case through pydiator, and call it synchronously, the way the worker does, in plain `def` tests. The `worker_sessions` fixture points the worker at the test database and returns the sessions each run opened.

### Auth and current user

- `api/depends/auth_deps.get_current_user` decodes the JWT bearer token, loads the user by phone number and stores it in the request-scoped `RequestContextProvider`.
- Protected routes add `dependencies=[Depends(get_current_user)]`. Handlers then read the user with `RequestContextProvider.get_user()`, which raises if no user is set.
- Routes for certain user types use `Depends(require_roles(UserType.X, ...))` instead, which signs the user in too. The type comes from the user's profile, and a user without a profile counts as `USER`. `get_current_user` reads it in the same query as the user and keeps it in the request context (`get_user()["user_type"]`), so the role check costs no extra query.
- The types are `USER`, `CUSTOMER` and `ADMIN` (`UserType` in `infrastructure/db/models/users.py`). A profile can choose `USER` or `CUSTOMER` (`ProfileUserType` in `create_user_profile.py`). No endpoint grants `ADMIN`: set `user_profiles.user_type = 'ADMIN'` in the database (the `usertype` enum stores member names, not values). No route is limited to a role at the moment; `tests/users/test_require_roles.py` adds an admin-only route of its own to test the dependency.
- Sign-up sends the confirmation code to the user's Telegram through `VerificationCodeSenderPort`, bound to `TelegramGatewayClient` (`infrastructure/external/sms_sender/`). That client calls the Telegram Gateway API and needs `TELEGRAM_GATEWAY_TOKEN`; without it, sign-up returns 400.
  - The user row is written before the code is sent, so a second sign-up of the same number at the same moment hits the unique phone number and sends nothing. If the send fails, a new user is deleted.
  - Signing up again with a number that was never confirmed sends a new code and sets the new password. `users.code_sent_at` limits that to one code per `CODE_RESEND_PAUSE` (60 s, in `create_user.py`), checked atomically in `UserRepository.renew_code`.
  - The code has 6 digits. `/users/confirm_phone_number/` takes it together with the sign-up password, so a re-sign-up by someone else cannot be activated by the owner's code. A code is valid for `CODE_LIFETIME` (10 min) and `MAX_CODE_ATTEMPTS` (5) tries, both in `confirm_phone_number.py`; `UserRepository.use_code_attempt` counts the tries atomically before the comparison. Activation clears the code, and an active user cannot confirm again.
  - `/users/sign_up/` is limited per IP and in total per hour (`SIGN_UP_LIMIT_PER_IP`, `SIGN_UP_LIMIT_TOTAL`) by `api/depends/rate_limit_deps.limit_sign_ups`, which answers 429. The counts are kept in process memory (`utils/rate_limit.FixedWindowRateLimiter` on `app.state`). Behind a reverse proxy, uvicorn needs `FORWARDED_ALLOW_IPS` to see client addresses. Under Docker Desktop every request comes from one address, so the per-IP limit acts as a total.
- `SMSClientPort` (`TurboSMSClient`, plus a Twilio adapter as an alternative) is still bound but no longer used by sign-up. Email goes through `EmailClientPort`, implemented by the SendGrid adapter.

### File uploads

- The profile routes take multipart forms. `api/routers/uploads.read_upload` turns the file part into a `application.dto.UploadedFile`, reading at most one byte past `MAX_IMAGE_SIZE`, so the use cases do not depend on FastAPI and tests can build one from bytes.
- The use cases pass every upload through `utils/images.sanitize_image` before storing it. It accepts PNG, JPEG or WebP whose leading bytes match the extension, up to 5 MB and 40 megapixels, and returns the picture decoded and saved again, without EXIF and other metadata. Store only what it returns.
- `LocalFileStorageService` writes to `/files` in the container (`var/files` on the host). `core/server.py` serves that directory at `/files` through `core/static_files.NoSniffStaticFiles`, which adds `X-Content-Type-Options: nosniff`.

### Errors

Raise the exceptions from `core/exceptions.py`; `core/exception_handles.py` maps them to HTTP responses with an `ErrorResponseModel` body (`error_code`, `error_message`, ...):

| Exception                      | Status |
| ------------------------------ | ------ |
| `ValidationError`              | 400    |
| `EntityAlreadyExistsException` | 400    |
| `NotAutorizationException`     | 401    |
| `PermissionDenideException`    | 403    |
| `EntityNotExistsException`     | 404    |
| `TooManyRequestsException`     | 429    |
| `ServiceUnavailableException`  | 503    |

Two more errors get the same body:
- FastAPI's `RequestValidationError` returns 422 with a generic Ukrainian `error_message` and the details in `validation_errors`.
- `RequestBodyTooLargeException` returns 413. `core/middlewares.MaxBodySizeMiddleware` raises it once a body passes `MAX_REQUEST_BODY_SIZE` (6 MB), before the route runs.

These exceptions do not pass their message to `super().__init__()`, so read it from `exc.error_info`. `get_current_user` and the older `user_login` and `refresh_token` use cases still raise `HTTPException` directly, which FastAPI answers with its own `{"detail": ...}` body.

### Tests (`backend/src/tests`)

The `test_app` fixture in `tests/conftest.py`:
- builds a fresh injector bound to the SQLite session,
- sets up a fake request scope,
- returns `(app, injector, pydiator)`.

Most tests call `pydiator.send(...)` on use cases directly rather than going through HTTP. Route-level tests (multipart forms, request limits, roles) use `http_client` with `auth_headers` instead. `http_app` builds a separate app with `init_app()` and stores uploads under `tmp_path`. Don't combine it with `test_app` or the fixtures built on it, such as `signed_in_user`: both point the shared `pydiator` at their own injector.

Test data comes from factory_boy factories in `tests/factories/`, one per model; `tests/factories/images.py` builds the image bytes uploads carry (`PNG_BYTES`, `phone_photo()`, ...). Use a factory for every row a test needs before it acts. Call a use case only when it is the code under test. Tests import them as `from factories import ...`; pytest puts `tests/` on the import path, and a third-party `tests` package in site-packages shadows `tests.factories`. How the factories work:
- They write through their own synchronous session on the same SQLite file, not through the handlers' `AsyncSession`. The `db_session` fixture binds that session and releases it, so any fixture that uses a factory has to depend on `db_session` or `test_app`.
- Each factory takes related objects by relationship name, such as `UserProfileFactory.create(user=user)`, and copies their ids into the foreign keys. Nested overrides reach further: `UserProfileFactory.create(user__phone_number="+380501234567")`.
- `UserFactory` users sign in with `factories.USER_PASSWORD`. Traits cover other states, such as `UserFactory.create(unconfirmed=True)`. An unconfirmed user's code was sent just now, so a test that signs the number up again has to pass an older `code_sent_at`.

Useful fixtures in `tests/conftest.py`:
- `user_fixture` and `other_user_fixture` are activated users; `admin_profile` makes `user_fixture` an admin.
- `set_context_user` and `signed_in_user` fill `RequestContextProvider` for handlers that need a current user.
- `storage_dir` points file storage at an empty temp directory for `test_app` tests.

`test_app` and `http_app` also bind `VerificationCodeSenderPort` to `fake_code_sender`, an `AsyncMock`. Take that fixture in a test to assert on the code sent at sign-up.

## Frontend notes

- **Same screens on web and mobile.** Web routes are in `frontend_ssr/src/app/` (`/`, `/sign_up`, `/confirm_phone`, `/sign_in`, `/profile`) and render client components from `src/views/`, a name chosen because Next.js would treat a `pages/` folder as the Pages Router. Mobile routes are in `sto_ua_app_mobile/src/app/(tabs)/` and render screens from `src/pages/`. A new screen or UI change usually has to be made in both.
- **One design system.** `frontend_ssr` sets the design and the mobile app mirrors it; mirror design changes in the other client.
  - Web: colour, radius and font tokens are CSS variables in `src/app/globals.css`. Shared classes (buttons, inputs, chips, badges, alerts, cards) are in `src/components/ui/ui.module.scss`, next to `Dialog`. Every modal renders through `Dialog`, whose `onClose` must be stable (`useCallback`). The SVG car drawings are in `src/components/blueprints/`. Bootstrap 5 CSS and Bootstrap Icons are still loaded in `src/app/layout.tsx`; Bootstrap's JS is imported in the browser only, from `Providers`.
  - Mobile: tokens and text presets in `src/constants/design.ts`, primitives in `src/components/ui/` (`Button`, `Input`, `PasswordInput`, `CodeInput`, `Card`, `Chip`, `Alert`, `Dialog`…), drawings in `src/components/blueprints.tsx` (react-native-svg). Each font face is loaded on its own in `src/app/_layout.tsx`, so a style names the face (`fonts.bodySemi`) and sets no `fontWeight`, which can make Android fall back to the system font.
- **Auth state on the web.** The session is in `localStorage`, which the server cannot read. The Redux store starts signed out and `Providers` restores the session after mount, setting `auth.hydrated`; code that depends on the user waits for it, so the page neither flickers nor mismatches the server's HTML.
- **API clients are copied, not shared.** Each client has its own: `frontend_ssr/src/api/axios.ts` and `sto_ua_app_mobile/src/services/api_service.ts`. Keep their auth behaviour in step:
  - the session is stored under the key `auth`, in `localStorage` on the web and `AsyncStorage` on mobile;
  - there is a single-flight refresh on 401 via `/users/refresh_token/`;
  - `paramsSerializer: { indexes: null }` is set because FastAPI expects repeated query keys (`ids=1&ids=2`), not `ids[]=1`.
- **API base URL.**
  - `frontend_ssr` uses `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`), which is inlined into the browser bundle when the dev server starts or the build runs; for `frontend_ssr_prod` it is a Docker build arg. Compose and `.env.example` also set `API_URL_INTERNAL`, the API as the Next.js server reaches it, but no code reads it yet because nothing calls the API from the server. Use it if you add such calls.
  - The mobile app uses port 8000 on the host Expo CLI serves the bundle from (`Constants.expoConfig.hostUri`), because on a phone `localhost` is the phone; `EXPO_PUBLIC_API_URL` overrides it.
- **New origins.** A new client origin has to be added to `BACKEND_CORS_ORIGINS` (the default list in `config.py`, or the comma-separated environment variable). The mobile app's web build on `localhost:8081` is not in it.
- **Next.js 16** (`frontend_ssr/AGENTS.md`): APIs differ from older Next.js. Read the relevant guide in `frontend_ssr/node_modules/next/dist/docs/` before writing Next.js code.
- **Expo 58**: read the versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing mobile code.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

STO.ua: a marketplace of car service stations (СТО) in Ukraine. The service-provider part (providers, their services and addresses, reviews, the map), the car reference data and the address reference data have been removed; what is left is sign-up and user profiles. It is a monorepo with one API and three clients:

| Path                    | What                                                           | Port |
| ----------------------- | -------------------------------------------------------------- | ---- |
| `backend/src`           | FastAPI + async SQLAlchemy (Postgres) + Alembic; Celery tasks in `worker/` | 8000 |
| `frontend`              | Create React App (React 19, Redux Toolkit, react-bootstrap)     | 3000 |
| `frontend_ssr`          | Next.js 16 App Router port of `frontend`                        | 3001 |
| `sto_ua_app_mobile`     | Expo 58 / expo-router app                                       | n/a  |

User-facing strings and many code comments are in Ukrainian. Keep new user-facing text, including backend error messages, in Ukrainian.

## Commands

### Full stack (Docker)

```bash
cp backend/.example.env backend/.env    # once
docker compose build
docker compose up                       # API docs: http://localhost:8000/api/docs
```

`backend/src` is bind-mounted into the backend container and uvicorn runs with `reload=True`, so backend edits apply without a rebuild. Dependencies are different: the image installs them when it is built, so after a change to `pyproject.toml` or `poetry.lock` run `docker compose build backend celery_worker celery_beat` and recreate the containers with `docker compose up -d backend celery_worker celery_beat`. Until then, imports of the new packages fail in the containers, and that includes the pre-commit pytest hook. Volume changes in `docker-compose.yml` also take effect only once the container is recreated. The container is named `sto_project-backend-1`. Migrations do not run on startup.

`docker compose up` also starts the Celery side (see "Background tasks (Celery)" below):
- `redis`, the broker and result backend. It is not published on the host: run `docker compose exec redis redis-cli` instead.
- `celery_worker` (`sto-celery-worker`) and `celery_beat` (`sto-celery-beat`). Both use the backend image, code and `backend/.env`, and watchfiles restarts them when a `.py` file changes. `celery_worker` runs every task.
- `flower`, Celery's web UI at http://localhost:5555.

### Backend

Every backend module imports top-level names such as `config`, `db` and `use_cases`, so commands run from `backend/src` with that directory on `PYTHONPATH`. That is how CI runs them.

```bash
cd backend/src
PYTHONPATH=. ../../.venv/bin/pytest tests/                                            # all tests
PYTHONPATH=. ../../.venv/bin/pytest tests/users/test_sign_in.py::test_user_succes_login  # one test

# Inside Docker instead (this is what the pre-commit pytest hook does):
docker exec sto_project-backend-1 pytest tests/

# Migrations (alembic.ini lives in backend/src; env.py takes the URL from config.settings)
docker exec sto_project-backend-1 alembic upgrade head
docker exec sto_project-backend-1 alembic revision --autogenerate -m "describe change"

# Send a Celery task now instead of waiting for beat; the worker's log shows the result:
docker exec sto-celery-worker celery -A worker.celery_app:celery_app call worker.tasks.<task_name> --kwargs '{"user_id": 1}'
```

Tests do not need Postgres. They use SQLite (`./test.db` via aiosqlite), create the schema from `Base.metadata` and drop it after each test. Postgres-only behaviour is therefore not covered by the suite.

Lint and format:
- Ruff lints and formats. Its settings are under `[tool.ruff]` in the root `pyproject.toml`: the formatter aims for 88 columns, and the linter allows lines up to 120. CI runs `ruff check .` and `ruff format --diff .` from the repo root (with isort and pyright, see "CI" below) and fails on any finding or unformatted file. Locally, `.venv/bin/ruff check .` lints and `.venv/bin/ruff format .` fixes the formatting.
- `pre-commit run --all-files` runs pyright, `ruff check --fix`, `ruff format`, isort (profile black, line length 88) and pytest in the Docker container.
- A `# type: ignore` covers only its own line. When `ruff format` splits a long `async def handle(...) -> X:  # type: ignore`, move the comment after `handle(`, or pyright reports the override again.

### Frontends

```bash
cd frontend && yarn start          # yarn test / yarn build; one test: CI=true yarn test src/App.test.tsx
cd frontend_ssr && npm run dev     # npm run build / npm run lint
cd sto_ua_app_mobile && npx expo start      # npm run lint (expo lint)
```

## CI (`.github/workflows/`)

Both workflows run on PRs into `main`, `master` or `development`:
- `checking-pr.yml` runs three jobs whenever a PR is opened, pushed to or reopened. They use the tool versions `.pre-commit-config.yaml` pins:
  - `tests` runs pytest in `backend/src` on Python 3.13.
  - `lint` runs `ruff check`, `ruff format --diff` and `isort --check-only --diff`. isort gets only the Python files git tracks, because `.isort.cfg` sets `skip`, which replaces isort's default skips such as `.venv`.
  - `pyright` installs the locked dependencies into `.venv` in the repo root, where `pyrightconfig.json` looks for them, and then runs pyright.
- `claude-code-review.yml` runs a Claude Code review bot that posts as a GitHub App. It runs only when a PR is opened, and only for branches of this repo, not forks.

## Backend architecture

### Request flow: router → mediator → handler → repository

1. **Routers** (`routers/*.py`, registered in `routers/__init__.py`) are thin. They validate input as the use case's Request model (via `Depends(...)` for query params) and call `await pydiator.send(req=...)`.
2. **Use cases** (`use_cases/<domain>/<action>.py`) each define `XRequest(BaseModel, BaseRequest)`, `XResponse(BaseModel, BaseResponse)` and `XHandler(BaseHandler)` in one module.
3. **`pydiator_setup.py`** registers every direct subclass of `BaseHandler` and keys it by the type annotation on the handler's `handle(self, req: XRequest)` parameter. Two consequences:
   - The `req` annotation is mandatory, because it is the routing key.
   - A handler module has to be imported before `setup_pydiator` runs. In the app that happens through the router imports in `app/server.py`, so a handler that no router imports is not registered.
4. Handlers are built by **`injector`** for each request (`RequestHandlerInjectionDecorator`). Dependencies are declared as `Inject[SomeProtocol]` constructor arguments.
5. **Repositories**:
   - The interfaces are `Protocol`s, all in `repositories/repositories.py` and built on the generic `base_repository.Repository`.
   - The SQLAlchemy implementations live in `repositories/<domain>/`.
   - The bindings live in `module.py` (`CoreModule`), as `@request_scope` providers that receive the request's `AsyncSession`.
   - Repositories commit on their own (`create`/`update` call `commit`).
   - Paginated lists go through `repositories/pagination.paginate` and return `PaginatedEntities`.

To add a feature: add the ORM model in `models/` (and import it in `models/__init__.py` so Alembic autogenerate sees it), Pydantic schemas in `schemas/`, the repository Protocol, its implementation and its `module.py` provider, then the use case and the route.

### DI and request scope

`app/server.py` passes `RequestScopeOptions(enable_cleanup=True)` to `attach_injector`. Keep it there and not in a module: `attach_injector` overwrites a module-level setting. Without it, request-scoped sessions are never closed and the connection pool runs out after about 15 requests.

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

- `depends/auth_deps.get_current_user` decodes the JWT bearer token, loads the user by phone number and stores it in the request-scoped `RequestContextProvider`.
- Protected routes add `dependencies=[Depends(get_current_user)]`. Handlers then read the user with `RequestContextProvider.get_user()`, which raises if no user is set.
- Routes for certain user types use `Depends(require_roles(UserType.X, ...))` instead, which signs the user in too. The type comes from the user's profile, and a user without a profile counts as `USER`. `get_current_user` reads it in the same query as the user and keeps it in the request context (`get_user()["user_type"]`), so the role check costs no extra query. No route is limited to a role at the moment; `tests/users/test_require_roles.py` adds an admin-only route of its own to test the dependency. A profile can still choose the `STO` type, but nothing checks for it now. No endpoint grants `ADMIN`: set `user_profiles.user_type = 'ADMIN'` in the database (the `usertype` enum stores member names, not values).
- Sign-up sends the confirmation code to the user's Telegram through `VerificationCodeSenderPort`, bound to `TelegramGatewayClient`. That client calls the Telegram Gateway API and needs `TELEGRAM_GATEWAY_TOKEN`; without it, sign-up returns 400.
  - The user row is written before the code is sent, so a second sign-up of the same number at the same moment hits the unique phone number and sends nothing. If the send fails, a new user is deleted.
  - Signing up again with a number that was never confirmed sends a new code and sets the new password. `users.code_sent_at` limits that to one code per `CODE_RESEND_PAUSE` (60 s), checked atomically in `UserRepository.renew_code`.
  - The code has 6 digits. `/users/confirm_phone_number/` takes it together with the sign-up password, so a re-sign-up by someone else cannot be activated by the owner's code. A code is valid for `CODE_LIFETIME` (10 min) and `MAX_CODE_ATTEMPTS` (5) tries, which `UserRepository.use_code_attempt` counts atomically before the comparison. Activation clears the code, and an active user cannot confirm again.
  - `/users/sign_up/` is limited per IP and in total per hour (`SIGN_UP_LIMIT_PER_IP`, `SIGN_UP_LIMIT_TOTAL`) by `depends/rate_limit_deps.limit_sign_ups`, which answers 429. The counts are kept in process memory (`app.state`). Behind a reverse proxy, uvicorn needs `FORWARDED_ALLOW_IPS` to see client addresses. Under Docker Desktop every request comes from one address, so the per-IP limit acts as a total.
- `SMSClientPort` (`TurboSMSClient`, plus a Twilio adapter as an alternative) is still bound but no longer used by sign-up. Email goes through `EmailClientPort`, implemented by SendGrid.

### Errors

Raise the exceptions from `app/exceptions.py`; `app/exception_handles.py` maps them to HTTP responses with an `ErrorResponseModel` body (`error_code`, `error_message`, ...):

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
- `RequestBodyTooLargeException` returns 413. `app/middlewares.MaxBodySizeMiddleware` raises it once a body passes `MAX_REQUEST_BODY_SIZE`, before the route runs.

These exceptions do not pass their message to `super().__init__()`, so read it from `exc.error_info`. Some older user use cases still raise `HTTPException` directly.

### Tests (`backend/src/tests`)

The `test_app` fixture in `tests/conftest.py`:
- builds a fresh injector bound to the SQLite session,
- sets up a fake request scope,
- returns `(app, injector, pydiator)`.

Most tests call `pydiator.send(...)` on use cases directly rather than going through HTTP. Route-level tests (multipart forms, request limits) use `http_client` with `auth_headers` instead. `http_app` builds a separate app with `init_app()` and stores uploads under `tmp_path`. Don't combine it with `test_app` or the fixtures built on it, such as `signed_in_user`: both point the shared `pydiator` at their own injector.

Test data comes from factory_boy factories in `tests/factories/`, one per model. Use a factory for every row a test needs before it acts. Call a use case only when it is the code under test. Tests import them as `from factories import ...`; pytest puts `tests/` on the import path, and a third-party `tests` package in site-packages shadows `tests.factories`. How the factories work:
- They write through their own synchronous session on the same SQLite file, not through the handlers' `AsyncSession`. The `db_session` fixture binds that session and releases it, so any fixture that uses a factory has to depend on `db_session` or `test_app`.
- Each factory takes related objects by relationship name, such as `UserProfileFactory.create(user=user)`, and copies their ids into the foreign keys. Nested overrides reach further: `UserProfileFactory.create(user__phone_number="+380501234567")`.
- `UserFactory` users sign in with `factories.USER_PASSWORD`. Traits cover other states, such as `UserFactory.create(unconfirmed=True)`. An unconfirmed user's code was sent just now, so a test that signs the number up again has to pass an older `code_sent_at`.

Useful fixtures in `tests/conftest.py`:
- `user_fixture` and `other_user_fixture` are activated users.
- `set_context_user` and `signed_in_user` fill `RequestContextProvider` for handlers that need a current user.

`test_app` and `http_app` also bind `VerificationCodeSenderPort` to `fake_code_sender`, an `AsyncMock`. Take that fixture in a test to assert on the code sent at sign-up.

## Frontend notes

- **Mirror changes.** `frontend_ssr` was ported from `frontend`: `src/views/` mirrors `frontend/src/pages/` and `src/components/` mirrors the CRA components. A UI or API-client change in one usually has to be made in the other. `frontend_ssr/README.md` lists the deliberate differences, such as auth hydration after mount and `NEXT_PUBLIC_*` env vars.
- **Design system (`frontend_ssr`, ported to `sto_ua_app_mobile`).** The CRA `frontend` keeps the old Bootstrap look, so design changes are not mirrored there; mirror them in the mobile app.
  - Colour, radius and font tokens are CSS variables in `src/app/globals.css`.
  - Shared classes (buttons, inputs, chips, badges, alerts, cards) are in `src/components/ui/ui.module.scss`, next to `Dialog`.
  - Every modal renders through `Dialog`, whose `onClose` must be stable (`useCallback`).
  - The SVG car drawings are in `src/components/blueprints/`.
  - Mobile counterparts: tokens and text presets in `src/constants/design.ts`, primitives (`Button`, `Input`, `Card`, `Chip`, `Alert`, `Dialog`…) in `src/components/ui/`, drawings in `src/components/blueprints.tsx` (react-native-svg). Each font face is loaded on its own in `src/app/_layout.tsx`, so a style names the face (`fonts.bodySemi`) and sets no `fontWeight`, which can make Android fall back to the system font.
- **API clients are copied, not shared.** Each client has its own: `src/api/axios.ts` on the web, `src/services/api_service.ts` on mobile. They share the auth behaviour:
  - the session is stored under the key `auth`, in `localStorage` on the web and `AsyncStorage` on mobile;
  - there is a single-flight refresh on 401 via `/users/refresh_token/`;
  - `paramsSerializer: { indexes: null }` is set because FastAPI expects repeated query keys (`ids=1&ids=2`), not `ids[]=1`.
- **API base URL.** The CRA app hard-codes `http://localhost:8000`. The mobile app uses port 8000 on the host Expo CLI serves the bundle from (`Constants.expoConfig.hostUri`), because on a phone `localhost` is the phone; `EXPO_PUBLIC_API_URL` overrides it. `frontend_ssr` uses `NEXT_PUBLIC_API_URL`, which is baked in at build time (a Docker build arg), and server-side code uses `API_URL_INTERNAL`.
- **New origins.** A new frontend origin has to be added to `BACKEND_CORS_ORIGINS` in `config.py`.
- **Next.js 16** (`frontend_ssr/AGENTS.md`): APIs differ from older Next.js. Read the relevant guide in `frontend_ssr/node_modules/next/dist/docs/` before writing Next.js code.
- **Expo 58**: read the versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing mobile code.

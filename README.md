# STO.ua

STO.ua is a marketplace of car service stations (СТО) in Ukraine. The
service-provider part (providers, their services, the map and reviews), the
car reference data and the address reference data have been removed; what is
left is sign-up and user profiles.

The repository is a monorepo: one backend API and three clients that use it.

| Part                                     | What it is                     | Port |
| ---------------------------------------- | ------------------------------ | ---- |
| [`backend`](backend)                     | REST API                       | 8000 |
| [`frontend`](frontend)                   | Web app (client-side rendered) | 3000 |
| [`frontend_ssr`](frontend_ssr)           | Web app (server-side rendered) | 3001 |
| [`sto_ua_app_mobile`](sto_ua_app_mobile) | Mobile app for iOS and Android | n/a  |

## Tech stack

### Backend (`backend`)

- **Language:** Python 3.13
- **Framework:** FastAPI (served by Uvicorn)
- **Database:** PostgreSQL 13, async SQLAlchemy 2 with asyncpg, migrations with Alembic
- **Architecture:** router → mediator (pydiator) → use-case handler → repository,
  with dependency injection through `injector` / `fastapi-injector`
- **Validation and settings:** Pydantic v2, pydantic-settings
- **Auth:** JWT (PyJWT), passwords hashed with passlib/bcrypt
- **Integrations:** SMS via TurboSMS (Twilio as an alternative), email via SendGrid
- **Tests and tooling:** pytest with pytest-asyncio on SQLite (aiosqlite),
  Ruff, isort, pyright, pre-commit; dependencies managed with Poetry

### Frontend (`frontend`)

- **Language:** TypeScript
- **Framework:** React 19, bootstrapped with Create React App (react-scripts)
- **State:** Redux Toolkit, react-redux
- **Routing:** React Router 7
- **UI:** react-bootstrap, Bootstrap 5, Bootstrap Icons, Sass
- **Maps:** Leaflet (react-leaflet) and Google Maps (@vis.gl/react-google-maps)
- **HTTP:** axios
- **Package manager:** yarn

### Frontend SSR (`frontend_ssr`)

A server-side rendered port of `frontend`. See [frontend_ssr/README.md](frontend_ssr/README.md)
for its setup and its differences from the CRA app.

- **Language:** TypeScript
- **Framework:** Next.js 16 (App Router), React 19
- **State:** Redux Toolkit, react-redux
- **UI:** Bootstrap 5, Bootstrap Icons, Sass
- **HTTP:** axios
- **Package manager:** npm

### Mobile app (`sto_ua_app_mobile`)

- **Language:** TypeScript
- **Framework:** React Native 0.86 on Expo SDK 57, React 19
- **Navigation:** expo-router (file-based routes in `src/app`)
- **Storage:** AsyncStorage (keeps the auth session)
- **HTTP:** axios
- **Platforms:** iOS, Android, and the web through react-native-web
- **Package manager:** yarn

## Run the backend and web apps with Docker

1. Create the backend environment file and fill in the values:

   ```bash
   cp backend/.example.env backend/.env
   ```

2. Build the images from the repository root:

   ```bash
   docker compose build
   ```

3. Start the containers:

   ```bash
   docker compose up
   ```

4. Apply the database migrations (they do not run on startup):

   ```bash
   docker exec sto_project-backend-1 alembic upgrade head
   ```

The services are then available at:

- API documentation: http://localhost:8000/api/docs
- Web app (`frontend`): http://localhost:3000
- Web app SSR (`frontend_ssr`): http://localhost:3001

## Set up and run the mobile app (`sto_ua_app_mobile`)

### Prerequisites

- [Node.js](https://nodejs.org/) LTS and [yarn](https://classic.yarnpkg.com/)
- The backend running on port 8000 (see [Run the backend and web apps with Docker](#run-the-backend-and-web-apps-with-docker))
- At least one place to run the app:
  - [Expo Go](https://expo.dev/go) on a phone. It must support Expo SDK 57.
  - The iOS Simulator (macOS with Xcode installed)
  - An Android emulator (Android Studio)

### 1. Install dependencies

```bash
cd sto_ua_app_mobile
yarn install
```

### 2. Point the app at the backend

The API address is hard-coded in
[`src/services/api_service.ts`](sto_ua_app_mobile/src/services/api_service.ts):

```ts
const base_url = "http://localhost:8000"
```

`localhost` only works where the app runs on the same machine as the backend.
Change it for your target:

| Where the app runs       | `base_url`                                                     |
| ------------------------ | -------------------------------------------------------------- |
| iOS Simulator, web       | `http://localhost:8000`                                        |
| Android emulator         | `http://10.0.2.2:8000`                                         |
| Physical phone (Expo Go) | `http://<your computer's LAN IP>:8000`, e.g. `http://192.168.1.10:8000` |

For a physical phone, the phone and the computer must be on the same Wi-Fi network.

### 3. Start the app

```bash
yarn start        # starts the Expo dev server and prints a QR code
```

Then, in the terminal where Expo is running:

- press `i` to open the iOS Simulator,
- press `a` to open the Android emulator,
- press `w` to open the web version,
- or scan the QR code with Expo Go (Android) or the Camera app (iOS).

You can also open a platform directly:

```bash
yarn ios
yarn android
yarn web
```

The web version runs on `http://localhost:8081`. That origin is not in the backend's
`BACKEND_CORS_ORIGINS` (`backend/src/config.py`), so add it there if you want the
web version to reach the API. The iOS and Android apps are not affected by CORS.

### 4. Lint

```bash
yarn lint
```

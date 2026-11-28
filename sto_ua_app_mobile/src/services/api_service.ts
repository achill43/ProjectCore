import AsyncStorage from "@react-native-async-storage/async-storage";
import axios, { AxiosError, isAxiosError, type InternalAxiosRequestConfig } from "axios";
import Constants from "expo-constants";
import { router } from "expo-router";
import { Platform } from "react-native";


// On a phone `localhost` is the phone itself, so in development the API is
// reached on the machine that serves the bundle: Expo CLI puts its address in
// `hostUri` ("192.168.0.5:8081"). EXPO_PUBLIC_API_URL overrides it, e.g. for
// `expo start --tunnel` or a deployed API.
const devServerHost = Constants.expoConfig?.hostUri?.split(":")[0];

export const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? `http://${devServerHost ?? "localhost"}:8000`;

export const AUTH_STORAGE_KEY = "auth";

export interface AuthUser {
  id: number;
  phone_number: string;
  is_active: boolean;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
}

export interface StoredAuth {
  user: AuthUser | null;
  session: AuthSession | null;
}

const EMPTY_AUTH: StoredAuth = { user: null, session: null };

export const getStoredAuth = async (): Promise<StoredAuth> => {
  const stored = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
  if (!stored) {
    return EMPTY_AUTH;
  }
  try {
    const { user, session } = JSON.parse(stored);
    return { user: user ?? null, session: session ?? null };
  } catch {
    // ignore corrupted storage
    return EMPTY_AUTH;
  }
};

export const setStoredAuth = async (auth: StoredAuth): Promise<void> => {
  await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
};

export const clearStoredAuth = async (): Promise<void> => {
  await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
};

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 5000,
  headers: {
    "Content-Type": "application/json",
  },
  // FastAPI reads repeated keys (`city_ids=1&city_ids=2`). Axios defaults to
  // `city_ids[]=1`, which it silently ignores, so list filters would never
  // apply.
  paramsSerializer: { indexes: null },
});

// The profile and service provider routes read multipart/form-data rather than
// JSON, because they can carry a photo or an image. Their body has to be a
// form even when no file is sent.
export const toFormData = (fields: Record<string, string | number>): FormData => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, String(value)));
  return form;
};

// React Native's FormData takes a file as its local URI plus the name and type
// to send it under, not as a Blob.
export interface FormDataFile {
  uri: string;
  name: string;
  type: string;
}

// A browser's FormData (Expo web) would turn that object into the string
// "[object Object]", so there the file is read into a Blob first.
export const appendFile = async (
  form: FormData,
  name: string,
  file: FormDataFile
): Promise<void> => {
  if (Platform.OS === "web") {
    const blob = await (await fetch(file.uri)).blob();
    form.append(name, blob, file.name);
    return;
  }
  // The cast is only for TypeScript, which checks FormData against the DOM
  // typings: they know Blob, not React Native's file object.
  form.append(name, file as unknown as Blob);
};

export const multipartConfig = {
  // Has to be set per request: with the instance's JSON default, axios would
  // serialize the FormData into JSON. Axios then drops the header again so
  // that React Native sets it together with the boundary.
  headers: { "Content-Type": "multipart/form-data" },
};

// Requests that carry a file outlast the instance's 5-second default: this
// allows for sending the largest file a route takes over a slow connection,
// as in the web clients.
export const IMAGE_UPLOAD_TIMEOUT_MS = 30000; // a 5 MB photo or image

// The backend returns uploaded files as paths on its own origin ("/files/…"),
// which the app has to load from the API's host.
export const fileUrl = (path: string): string =>
  /^[a-z][a-z\d+.-]*:/i.test(path) ? path : `${BASE_URL}${path}`;

api.interceptors.request.use(async (config) => {
  const { session } = await getStoredAuth();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

// AuthProvider keeps its own copy of the session for the tab bar, so it has
// to hear when the interceptor below signs an expired session out.
type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

export const onSessionExpired = (listener: SessionExpiredListener): (() => void) => {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
};

const REFRESH_TOKEN_PATH = "/users/refresh_token/";

interface RefreshTokenResponse {
  session: AuthSession;
}

// Drops the session and opens the sign-in screen, unless the user has signed
// in again since `expired` was stored.
const expireSession = async (expired: AuthSession): Promise<void> => {
  const { session } = await getStoredAuth();
  if (session?.refresh_token !== expired.refresh_token) {
    return;
  }
  await clearStoredAuth();
  sessionExpiredListeners.forEach((listener) => listener());
  router.replace("/login");
};

// Trades the refresh token for a new access token and stores it, as the web
// clients do. If the backend refuses it (the refresh token has expired too),
// the session is signed out here. Without any answer (no network, say) the
// refresh token may still be good, so the session is kept.
const refreshSession = async (session: AuthSession): Promise<void> => {
  try {
    // A bare axios call on purpose: going through `api` would send this
    // request back through the interceptor below.
    const response = await axios.post<RefreshTokenResponse>(
      `${BASE_URL}${REFRESH_TOKEN_PATH}`,
      { refresh_token: session.refresh_token },
      { headers: { "Content-Type": "application/json" }, timeout: 5000 }
    );
    const { user, session: stored } = await getStoredAuth();
    // A sign-out while the refresh was in flight must not be undone.
    if (stored?.refresh_token === session.refresh_token) {
      await setStoredAuth({ user, session: response.data.session });
    }
  } catch (error) {
    if (!isAxiosError(error) || error.response) {
      await expireSession(session);
    }
    throw error;
  }
};

// One refresh at a time: requests that get a 401 together all wait on the
// same call. It also signs the user out only once if the refresh fails.
let refreshPromise: Promise<void> | null = null;

type RetriableRequestConfig = InternalAxiosRequestConfig & { _retry?: boolean };

// The backend answers 401 only for an expired access token ("Token expired").
// The token is renewed and the request sent again; if it cannot be renewed,
// the request fails for its caller with its 401.
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableRequestConfig | undefined;
    const sentAuthorization = original?.headers?.Authorization;
    // A 401 for a request sent without a token, such as a wrong password at
    // sign-in, is for its caller to handle. A request is renewed only once.
    if (error.response?.status !== 401 || !original || !sentAuthorization || original._retry) {
      return Promise.reject(error);
    }
    const { session } = await getStoredAuth();
    if (!session) {
      return Promise.reject(error);
    }
    original._retry = true;

    // A request sent with an older token, before another request renewed it
    // or the user signed in again, only needs to go again.
    if (sentAuthorization === `Bearer ${session.access_token}`) {
      try {
        refreshPromise ??= refreshSession(session).finally(() => {
          refreshPromise = null;
        });
        await refreshPromise;
      } catch (refreshError) {
        // With no answer from the server, the caller reports the connection
        // error rather than an expired session.
        const noAnswer = isAxiosError(refreshError) && !refreshError.response;
        return Promise.reject(noAnswer ? refreshError : error);
      }
    }
    // The request interceptor sends it with the token stored now.
    return api(original);
  }
);

export default api;

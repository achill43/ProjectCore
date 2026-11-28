import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import store from "../store";
import {
  setAuthData,
  clearAuthData,
  readStoredAuth,
  Session,
} from "../store/authSlice";

export const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const REFRESH_TOKEN_PATH = "/users/refresh_token/";

interface RefreshTokenResponse {
  session: Session;
}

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

api.interceptors.request.use((config) => {
  const access_token = readStoredAuth()?.session?.access_token;
  if (access_token) {
    config.headers.Authorization = `Bearer ${access_token}`;
  }
  return config;
});

const logoutAndRedirect = () => {
  // clearAuthData also drops the entry from localStorage.
  store.dispatch(clearAuthData());
  window.location.href = "/";
};

const refreshAccessToken = async (): Promise<string> => {
  const auth = readStoredAuth();
  const refresh_token = auth?.session?.refresh_token;
  if (!refresh_token || !auth?.user) {
    throw new Error("No refresh token stored");
  }

  // A bare axios call on purpose: going through `api` would send this request
  // back through this same interceptor and recurse if it also answered 401.
  const response = await axios.post<RefreshTokenResponse>(
    `${BASE_URL}${REFRESH_TOKEN_PATH}`,
    { refresh_token },
    { headers: { "Content-Type": "application/json" }, timeout: 5000 }
  );

  const session = response.data.session;
  store.dispatch(setAuthData({ user: auth.user, session }));
  return session.access_token;
};

// One refresh at a time: if several requests get a 401 together they all wait
// on the same call instead of each burning the refresh token.
let refreshPromise: Promise<string> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    const isRefreshCall = original?.url?.includes(REFRESH_TOKEN_PATH);
    // Without a stored refresh token there is nothing to renew — a 401 here is
    // a normal failure (a bad sign-in, say), so let the caller handle it.
    const hasRefreshToken = Boolean(readStoredAuth()?.session?.refresh_token);

    if (
      error.response?.status !== 401 ||
      !original ||
      original._retry ||
      isRefreshCall ||
      !hasRefreshToken
    ) {
      return Promise.reject(error);
    }

    original._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const access_token = await refreshPromise;
      original.headers.Authorization = `Bearer ${access_token}`;
      return api(original);
    } catch (refreshError) {
      logoutAndRedirect();
      return Promise.reject(refreshError);
    }
  }
);

export default api;

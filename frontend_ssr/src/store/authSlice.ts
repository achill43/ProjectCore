import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface User {
  id: number;
  phone_number: string;
  is_active: boolean;
}

export interface Session {
  access_token: string;
  refresh_token: string;
}

export interface StoredAuth {
  user: User | null;
  session: Session | null;
}

interface AuthState extends StoredAuth {
  /**
   * The session lives in localStorage, which the server cannot see. The store
   * therefore starts signed out on both sides (so the server HTML and the
   * first client render match) and is filled from storage right after mount.
   * Until then this flag is false, and screens that depend on who is signed in
   * should wait instead of briefly showing the signed-out state.
   */
  hydrated: boolean;
}

export const AUTH_STORAGE_KEY = "auth";

export const readStoredAuth = (): StoredAuth | null => {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const stored = window.localStorage.getItem(AUTH_STORAGE_KEY);
    return stored ? (JSON.parse(stored) as StoredAuth) : null;
  } catch {
    // ignore corrupted or blocked storage
    return null;
  }
};

const initialState: AuthState = { user: null, session: null, hydrated: false };

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    hydrateAuth(state, action: PayloadAction<StoredAuth | null>) {
      state.user = action.payload?.user ?? null;
      state.session = action.payload?.session ?? null;
      state.hydrated = true;
    },
    setAuthData(state, action: PayloadAction<{ user: User; session: Session }>) {
      state.user = action.payload.user;
      state.session = action.payload.session;
      state.hydrated = true;
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(action.payload));
    },
    clearAuthData(state) {
      state.user = null;
      state.session = null;
      localStorage.removeItem(AUTH_STORAGE_KEY);
    },
  },
});

export const { hydrateAuth, setAuthData, clearAuthData } = authSlice.actions;
export default authSlice.reducer;

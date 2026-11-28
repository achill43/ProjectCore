import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./authSlice";

// One store per browser tab. It is also created once on the server, but there
// nothing is ever dispatched into it (auth is restored from localStorage only
// in the browser), so no user's data can leak between server requests.
const store = configureStore({
  reducer: {
    auth: authReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;

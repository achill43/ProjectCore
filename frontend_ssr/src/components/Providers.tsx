"use client";

import React, { useEffect } from "react";
import { Provider } from "react-redux";
import store from "../store";
import { hydrateAuth, readStoredAuth } from "../store/authSlice";

// Everything the whole app needs on the client: the Redux store, the session
// restored from localStorage, and Bootstrap's JS for data-bs-* widgets.
const Providers: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    store.dispatch(hydrateAuth(readStoredAuth()));
    // Bootstrap's bundle touches `document` as soon as it loads, so it can only
    // be imported in the browser. Without it accordions, dropdowns and tabs
    // render but ignore clicks. The bundle includes Popper for menus/tooltips.
    void import("bootstrap/dist/js/bootstrap.bundle.min.js");
  }, []);

  return <Provider store={store}>{children}</Provider>;
};

export default Providers;

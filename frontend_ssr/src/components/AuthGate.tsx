"use client";

import React from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../store";

// Holds back pages whose content depends on the signed-in user until the
// session has been read from localStorage. Without it they would first render
// as signed out (the server cannot know the session) and then flip.
const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const hydrated = useSelector((state: RootState) => state.auth.hydrated);

  if (!hydrated) {
    return (
      <div className="d-flex justify-content-center my-5">
        <div className="spinner-border text-secondary" role="status">
          <span className="visually-hidden">Завантаження...</span>
        </div>
      </div>
    );
  }
  return <>{children}</>;
};

export default AuthGate;

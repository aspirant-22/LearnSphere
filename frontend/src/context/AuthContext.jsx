/**
 * @AUTHOR: Garima Mittal
 * @FILE: AuthContext.jsx
 * @RESPONSIBILITY: Manages authenticated user state, JWT persistence, login, registration, and logout actions across LearnSphere.
 * @DEPENDENCIES: react, apiClient
 */

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import apiClient, { AUTH_TOKEN_STORAGE_KEY } from "../services/apiClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isInitializingSession, setIsInitializingSession] = useState(true);

  const restoreUserSession = useCallback(async () => {
    const storedToken = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!storedToken) {
      setCurrentUser(null);
      setIsInitializingSession(false);
      return;
    }

    try {
      const response = await apiClient.get("/auth/me");
      setCurrentUser(response.data.user);
    } catch (_sessionError) {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      setCurrentUser(null);
    } finally {
      setIsInitializingSession(false);
    }
  }, []);

  useEffect(() => {
    restoreUserSession();
  }, [restoreUserSession]);

  const signInWithCredentials = async (credentials) => {
    const response = await apiClient.post("/auth/login", credentials);
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, response.data.token);
    setCurrentUser(response.data.user);
    return response.data.user;
  };

  const registerNewAccount = async (registrationPayload) => {
    const response = await apiClient.post("/auth/register", registrationPayload);
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, response.data.token);
    setCurrentUser(response.data.user);
    return response.data.user;
  };

  const signOutCurrentUser = async () => {
    try {
      await apiClient.post("/auth/logout");
    } catch (_logoutError) {
      // Clear local session even if the backend request fails or token already expired.
    } finally {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      setCurrentUser(null);
    }
  };

  const authContextValue = {
    currentUser,
    isAuthenticated: Boolean(currentUser),
    isInitializingSession,
    signInWithCredentials,
    registerNewAccount,
    signOutCurrentUser,
  };

  return <AuthContext.Provider value={authContextValue}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return context;
}

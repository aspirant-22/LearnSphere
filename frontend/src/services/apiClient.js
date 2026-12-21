/**
 * @AUTHOR: Garima Mittal
 * @FILE: apiClient.js
 * @RESPONSIBILITY: Configures a shared Axios HTTP client with automatic JWT attachment and 401 session handling.
 * @DEPENDENCIES: axios
 */

import axios from "axios";

const AUTH_TOKEN_STORAGE_KEY = "learnsphere_access_token";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000,
});

apiClient.interceptors.request.use((requestConfig) => {
  const storedToken = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  if (storedToken) {
    requestConfig.headers.Authorization = `Bearer ${storedToken}`;
  }
  return requestConfig;
});

apiClient.interceptors.response.use(
  (response) => response,
  (responseError) => {
    const isUnauthorized = responseError?.response?.status === 401;
    const requestUrl = responseError?.config?.url || "";
    const isCredentialEndpoint =
      requestUrl.includes("/auth/login") || requestUrl.includes("/auth/register");

    // Clear stale tokens on protected-route 401 responses without looping on login failures.
    if (isUnauthorized && !isCredentialEndpoint) {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }

    return Promise.reject(responseError);
  }
);

export { AUTH_TOKEN_STORAGE_KEY };
export default apiClient;

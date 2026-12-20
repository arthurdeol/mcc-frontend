import axios from "axios";

const url = "https://mccapi.up.railway.app";

const api = axios.create({
  baseURL: url,
});

/** The admin's login token, saved by the login page (localStorage "user"). */
export function adminToken() {
  try {
    return JSON.parse(localStorage.getItem("user"))?.token || null;
  } catch {
    return null;
  }
}

/** Headers proving the admin is logged in (empty when not logged in). */
export function authHeaders() {
  const token = adminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Writes (create, edit, delete) carry the admin's token. Reads don't need it:
// they are public, and an extra header would make every read slower (CORS preflight).
api.interceptors.request.use((config) => {
  const method = (config.method || "get").toLowerCase();
  if (method !== "get" && method !== "head") {
    Object.assign(config.headers, authHeaders());
  }
  return config;
});

// Login expired or invalid on an admin write: back to the login page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && adminToken()) {
      localStorage.removeItem("user");
      window.location.assign("/login-admin");
    }
    return Promise.reject(error);
  }
);

export default api;

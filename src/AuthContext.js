import { createContext, useContext, useState } from "react";

const AuthContext = createContext();

const STORAGE_KEY = "user";

/** When the login token expires (ms), read from the token itself; null if unreadable. */
export function tokenExpiresAt(token) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload));
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * The admin login saved on this device (what POST /Account/login returned), if it is still
 * valid. Keeps the admin logged in across reloads until the token expires (7 days).
 */
export function savedSession(now = Date.now()) {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const expiresAt = session?.token ? tokenExpiresAt(session.token) : null;
    if (expiresAt && expiresAt > now) return session;
  } catch {
    // unreadable: treated as logged out
  }
  localStorage.removeItem(STORAGE_KEY);
  return null;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => savedSession());

  /** Saves what POST /Account/login returned ({ userName, email, token, ... }). */
  const login = (session) => {
    if (!session?.token) return false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    setUser(session);
    return true;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

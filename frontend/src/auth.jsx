import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api("/api/auth/me").then(setUser).catch(() => setToken(null)).finally(() => setLoading(false));
  }, []);

  const handle = (res) => { setToken(res.access_token); setUser(res.user); return res.user; };
  const value = {
    user, loading,
    login: (email, password) => api("/api/auth/login", { method: "POST", body: { email, password } }).then(handle),
    register: (name, email, password) => api("/api/auth/register", { method: "POST", body: { name, email, password } }).then(handle),
    logout: () => { setToken(null); setUser(null); },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);

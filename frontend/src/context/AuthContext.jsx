import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const stored = localStorage.getItem("civic_user");
    const token = localStorage.getItem("civic_token");
    if (stored && token) {
      try {
        const parsed = JSON.parse(stored);
        setUser({ ...parsed, token });
      } catch (_e) {
        localStorage.removeItem("civic_user");
        localStorage.removeItem("civic_token");
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || "Login failed");
    }
    const payload = { ...data.user, token: data.token };
    localStorage.setItem("civic_token", data.token);
    localStorage.setItem("civic_user", JSON.stringify(data.user));
    setUser(payload);
    navigate("/dashboard");
  };

  const register = async ({ fullName, email, password }) => {
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, email, password, role: "Citizen" })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || "Registration failed");
    }
    const payload = { ...data.user, token: data.token };
    localStorage.setItem("civic_token", data.token);
    localStorage.setItem("civic_user", JSON.stringify(data.user));
    setUser(payload);
    navigate("/dashboard");
  };

  const logout = () => {
    localStorage.removeItem("civic_token");
    localStorage.removeItem("civic_user");
    setUser(null);
    navigate("/");
  };

  const value = useMemo(() => ({ user, loading, login, logout, register }), [user, loading]);
  return <AuthContext.Provider value={value}>{!loading && children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

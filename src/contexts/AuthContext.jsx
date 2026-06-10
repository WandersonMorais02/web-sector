import { createContext, useContext, useEffect, useState } from "react";

import { api } from "../services/api";

const AuthContext = createContext({});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  async function login(data) {
    const response = await api.post("/auth/login", data);

    localStorage.setItem("sectorAccessToken", response.data.accessToken);
    localStorage.setItem("sectorRefreshToken", response.data.refreshToken);

    setUser(response.data.user);
  }

  function logout() {
    localStorage.removeItem("sectorAccessToken");
    localStorage.removeItem("sectorRefreshToken");
    setUser(null);
  }

  async function loadUser() {
    try {
      const response = await api.get("/auth/me");
      setUser(response.data);
    } catch {
      logout();
    }
  }

  useEffect(() => {
    const token = localStorage.getItem("sectorAccessToken");

    if (token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadUser();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        authenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}

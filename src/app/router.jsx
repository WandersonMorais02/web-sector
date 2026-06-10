import { createBrowserRouter, Navigate } from "react-router-dom";

import { useAuth } from "../contexts/AuthContext";

import { AuthLayout } from "../layouts/AuthLayout";
import { KdsLayout } from "../layouts/KdsLayout";

import { LoginPage } from "../pages/auth/LoginPage";
import { KdsPage } from "../pages/kds/KdsPage";

// eslint-disable-next-line react-refresh/only-export-components
function PrivateRoute({ children }) {
  const { authenticated } = useAuth();

  if (!authenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

// eslint-disable-next-line react-refresh/only-export-components
function PublicRoute({ children }) {
  const { authenticated } = useAuth();

  if (authenticated) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <PublicRoute>
        <AuthLayout />
      </PublicRoute>
    ),
    children: [
      {
        index: true,
        element: <LoginPage />,
      },
    ],
  },
  {
    path: "/",
    element: (
      <PrivateRoute>
        <KdsLayout />
      </PrivateRoute>
    ),
    children: [
      {
        index: true,
        element: <KdsPage />,
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);

import { Toaster } from "react-hot-toast";

import { AuthProvider } from "../contexts/AuthContext";

export function Providers({ children }) {
  return (
    <AuthProvider>
      {children}
      <Toaster position="top-center" />
    </AuthProvider>
  );
}

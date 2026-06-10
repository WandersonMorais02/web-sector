import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { LogOut, MonitorCheck } from "lucide-react";

import { useAuth } from "../contexts/AuthContext";
import { socket } from "../services/socket";

function getSectorCode(user) {
  if (user?.role === "KITCHEN") return "KITCHEN";
  if (user?.role === "PIZZA") return "PIZZA";
  if (user?.role === "BAR") return "BAR";

  return user?.role;
}

export function KdsLayout() {
  const { user, logout } = useAuth();

  const sectorCode = getSectorCode(user);

  useEffect(() => {
    if (!user || !sectorCode) return;

    socket.connect();
    socket.emit("join-sector", sectorCode);

    return () => {
      socket.emit("leave-sector", sectorCode);
      socket.disconnect();
    };
  }, [user, sectorCode]);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/95 px-4 py-4 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
              <MonitorCheck size={22} />
            </div>

            <div>
              <strong className="block text-lg">
                Painel de Produção
              </strong>
              <span className="text-xs text-slate-400">
                {user?.name} · {sectorCode}
              </span>
            </div>
          </div>

          <button
            onClick={logout}
            className="rounded-2xl bg-white/10 p-3 text-slate-200 active:scale-[0.98]"
            aria-label="Sair"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="p-4">
        <Outlet />
      </main>
    </div>
  );
}

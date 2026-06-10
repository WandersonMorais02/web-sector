import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle,
  Clock,
  Flame,
  Maximize,
  RefreshCcw,
  Timer,
} from "lucide-react";
import toast from "react-hot-toast";

import { api } from "../../services/api";
import { socket } from "../../services/socket";
import { useAuth } from "../../contexts/AuthContext";

function getSectorCode(user) {
  if (user?.role === "KITCHEN") return "KITCHEN";
  if (user?.role === "PIZZA") return "PIZZA";
  if (user?.role === "BAR") return "BAR";

  return user?.role;
}

function getElapsedMinutes(date) {
  if (!date) return 0;

  const diff = Date.now() - new Date(date).getTime();

  return Math.max(Math.floor(diff / 60000), 0);
}

function getRemainingMinutes(deadlineAt) {
  if (!deadlineAt) return null;

  const diff = new Date(deadlineAt).getTime() - Date.now();

  return Math.ceil(diff / 60000);
}

function playDing() {
  const audio = new Audio("/sounds/ding.mp3");
  audio.volume = 0.8;
  audio.play().catch(() => {});
}
const statusConfig = {
  PENDING: {
    title: "Pendentes",
    icon: Clock,
    className: "border-yellow-500/30 bg-yellow-500/10",
  },
  PREPARING: {
    title: "Em preparo",
    icon: Flame,
    className: "border-blue-500/30 bg-blue-500/10",
  },
  READY: {
    title: "Prontos",
    icon: CheckCircle,
    className: "border-green-500/30 bg-green-500/10",
  },
};

export function KdsPage() {
  const { user } = useAuth();

  const sectorCode = getSectorCode(user);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [clockTick, setClockTick] = useState(0);

  const previousPendingCountRef = useRef(0);
  const firstLoadRef = useRef(true);

  async function loadOrders() {
    try {
      setLoading(true);

      const [openResponse, preparingResponse, readyResponse] =
        await Promise.all([
          api.get("/orders", {
            params: {
              limit: 100,
              status: "OPEN",
            },
          }),
          api.get("/orders", {
            params: {
              limit: 100,
              status: "IN_PREPARATION",
            },
          }),
          api.get("/orders", {
            params: {
              limit: 100,
              status: "READY",
            },
          }),
        ]);

      const openOrders =
        openResponse.data.data || openResponse.data || [];

      const preparingOrders =
        preparingResponse.data.data || preparingResponse.data || [];

      const readyOrders =
        readyResponse.data.data || readyResponse.data || [];

      setOrders([...openOrders, ...preparingOrders, ...readyOrders]);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Erro ao carregar itens do setor"
      );
    } finally {
      setLoading(false);
    }
  }

  async function updateItemStatus(orderId, itemId, status) {
    try {
      await api.patch(`/orders/${orderId}/items/${itemId}/status`, {
        status,
      });

      toast.success(
        status === "PREPARING"
          ? "Item em preparo"
          : "Item marcado como pronto"
      );

      loadOrders();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Erro ao atualizar item"
      );
    }
  }

    async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      toast.error("Não foi possível ativar tela cheia");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadOrders();
  }, []);

  useEffect(() => {
    const timerInterval = setInterval(() => {
      setClockTick((value) => value + 1);
    }, 30000);

    const refreshInterval = setInterval(() => {
      loadOrders();
    }, 30000);

    return () => {
      clearInterval(timerInterval);
      clearInterval(refreshInterval);
    };
  }, []);

  useEffect(() => {
    function refresh() {
      loadOrders();
    }

    socket.on("kds:order:confirmed", refresh);
    socket.on("kds:item-status-changed", refresh);
    socket.on("kds:sector:update", refresh);
    socket.on("order:updated", refresh);
    socket.on("order:confirmed", refresh);
    socket.on("order:item-status-changed", refresh);

    return () => {
      socket.off("kds:order:confirmed", refresh);
      socket.off("kds:item-status-changed", refresh);
      socket.off("kds:sector:update", refresh);
      socket.off("order:updated", refresh);
      socket.off("order:confirmed", refresh);
      socket.off("order:item-status-changed", refresh);
    };
  }, []);

  const sectorItems = useMemo(() => {
    const items = orders.flatMap((order) => {
      return order.items
        .filter((item) => item.sector?.code === sectorCode)
        .filter((item) =>
          ["PENDING", "PREPARING", "READY"].includes(item.status)
        )
        .map((item) => ({
          ...item,
          orderId: order.id,
          orderCode: order.code,
          tableName: order.table?.name || "Mesa",
          customerName: order.customer?.name || null,
          createdAt: item.createdAt || order.confirmedAt || order.createdAt,
        }));
    });

    return items.sort((a, b) => {
      const dateA = a.deadlineAt
        ? new Date(a.deadlineAt).getTime()
        : Number.MAX_SAFE_INTEGER;

      const dateB = b.deadlineAt
        ? new Date(b.deadlineAt).getTime()
        : Number.MAX_SAFE_INTEGER;

      return dateA - dateB;
    });
  }, [orders, sectorCode, clockTick]);

  const groupedItems = {
    PENDING: sectorItems.filter((item) => item.status === "PENDING"),
    PREPARING: sectorItems.filter((item) => item.status === "PREPARING"),
    READY: sectorItems.filter((item) => item.status === "READY"),
  };

  useEffect(() => {
    const pendingCount = groupedItems.PENDING.length;

    if (!firstLoadRef.current && pendingCount > previousPendingCountRef.current) {
      playDing();
    }

    firstLoadRef.current = false;
    previousPendingCountRef.current = pendingCount;
  }, [groupedItems.PENDING.length]);

  function getTimerInfo(item) {
    const elapsedMinutes = getElapsedMinutes(
      item.startedAt || item.createdAt
    );

    const remainingMinutes = getRemainingMinutes(item.deadlineAt);

    const isLate =
      remainingMinutes !== null && remainingMinutes < 0;

    return {
      elapsedMinutes,
      remainingMinutes,
      isLate,
    };
  }

  function renderTimer(item) {
    const { elapsedMinutes, remainingMinutes, isLate } =
      getTimerInfo(item);

    return (
      <div
        className={
          isLate
            ? "flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700"
            : "flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600"
        }
      >
        <Timer size={14} />

        {remainingMinutes === null ? (
          <span>{elapsedMinutes} min</span>
        ) : isLate ? (
          <span>Atrasado {Math.abs(remainingMinutes)} min</span>
        ) : (
          <span>{remainingMinutes} min</span>
        )}
      </div>
    );
  }

    function renderColumn(status) {
    const config = statusConfig[status];
    const Icon = config.icon;
    const items = groupedItems[status];

    return (
      <section
        className={`rounded-3xl border p-4 ${config.className}`}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon size={22} />
            <h2 className="text-lg font-bold">{config.title}</h2>
          </div>

          <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">
            {items.length}
          </span>
        </div>

        <div className="space-y-3">
          {items.length === 0 ? (
            <div className="rounded-2xl bg-white/5 p-4 text-sm text-slate-400">
              Nenhum item.
            </div>
          ) : (
            items.map((item) => {
              const { isLate } = getTimerInfo(item);

              return (
                <article
                  key={`${item.orderId}-${item.id}`}
                  className={
                    isLate
                      ? "rounded-3xl border-2 border-red-500 bg-white p-4 text-slate-900 shadow-xl"
                      : "rounded-3xl bg-white p-4 text-slate-900 shadow-xl"
                  }
                >
                  {isLate && (
                    <div className="mb-3 rounded-2xl bg-red-600 px-4 py-2 text-center text-xs font-black uppercase tracking-wide text-white">
                      🔴 Atrasado
                    </div>
                  )}

                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <strong className="block text-lg">
                        {item.quantity}x {item.name}
                      </strong>

                      <p className="text-sm text-slate-500">
                        {item.tableName} · {item.orderCode}
                      </p>

                      {item.customerName && (
                        <p className="text-xs text-slate-400">
                          Cliente: {item.customerName}
                        </p>
                      )}
                    </div>

                    {renderTimer(item)}
                  </div>

                  {item.notes && (
                    <div className="mb-3 rounded-2xl bg-yellow-50 p-3 text-sm text-yellow-800">
                      Obs: {item.notes}
                    </div>
                  )}

                  {status === "PENDING" && (
                    <button
                      onClick={() =>
                        updateItemStatus(
                          item.orderId,
                          item.id,
                          "PREPARING"
                        )
                      }
                      className="w-full rounded-2xl bg-blue-600 px-4 py-4 font-bold text-white active:scale-[0.98]"
                    >
                      Preparar
                    </button>
                  )}

                  {status === "PREPARING" && (
                    <button
                      onClick={() =>
                        updateItemStatus(
                          item.orderId,
                          item.id,
                          "READY"
                        )
                      }
                      className="w-full rounded-2xl bg-green-600 px-4 py-4 font-bold text-white active:scale-[0.98]"
                    >
                      Pronto
                    </button>
                  )}

                  {status === "READY" && (
                    <div className="rounded-2xl bg-green-50 px-4 py-3 text-center text-sm font-semibold text-green-700">
                      Aguardando retirada
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>
    );
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">
            {sectorCode}
          </h1>

          <p className="text-sm text-slate-400">
            Itens do seu setor em tempo real.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={toggleFullscreen}
            className="rounded-2xl bg-white/10 p-3 text-white active:scale-[0.98]"
            aria-label="Tela cheia"
          >
            <Maximize size={20} />
          </button>

          <button
            onClick={loadOrders}
            className="rounded-2xl bg-white/10 p-3 text-white active:scale-[0.98]"
            aria-label="Atualizar"
          >
            <RefreshCcw size={20} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl bg-white/10 p-5 text-sm text-slate-300">
          Carregando itens...
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-3">
          {renderColumn("PENDING")}
          {renderColumn("PREPARING")}
          {renderColumn("READY")}
        </div>
      )}
    </div>
  );
}

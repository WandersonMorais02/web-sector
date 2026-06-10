import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import { useAuth } from "../../contexts/AuthContext";

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setLoading(true);

      await login(form);

      toast.success("Login realizado");
      navigate("/");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Erro ao fazer login"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="flex min-h-screen items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-2xl"
      >
        <h1 className="text-2xl font-bold">Setor de Produção</h1>

        <p className="mt-2 text-sm text-slate-500">
          Acesse para visualizar itens e marcar como prontos.
        </p>

        <div className="mt-8 space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">
              E-mail
            </span>

            <input
              type="email"
              value={form.email}
              onChange={(event) =>
                setForm({
                  ...form,
                  email: event.target.value,
                })
              }
              className="w-full rounded-2xl border border-slate-300 px-4 py-4 text-base outline-none focus:border-slate-900"
              placeholder="cozinha@email.com"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium">
              Senha
            </span>

            <input
              type="password"
              value={form.password}
              onChange={(event) =>
                setForm({
                  ...form,
                  password: event.target.value,
                })
              }
              className="w-full rounded-2xl border border-slate-300 px-4 py-4 text-base outline-none focus:border-slate-900"
              placeholder="••••••••"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded-2xl bg-slate-900 px-4 py-4 text-base font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </section>
  );
}

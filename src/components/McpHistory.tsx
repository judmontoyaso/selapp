"use client";
import { useEffect, useState } from "react";
import { History, RefreshCw } from "lucide-react";

type EventRow = {
  id: number;
  occurredAt: string;
  label: string;
  category: string;
  outcome: string;
  keyId: string;
};
type Alias = { id: string; name: string };
const options = [
  ["all", "Toda la actividad"],
  ["connection", "Conexiones"],
  ["read", "Lecturas"],
  ["write", "Escrituras"],
  ["delete", "Eliminaciones"],
  ["denied", "Sin permiso"],
  ["error", "Errores"],
];
const field =
  "min-w-0 max-w-full rounded-xl bg-background text-foreground text-sm border border-border px-3 py-2";
export default function McpHistory() {
  const [filter, setFilter] = useState("all");
  const [key, setKey] = useState("");
  const [keys, setKeys] = useState<Alias[]>([]);
  const [rows, setRows] = useState<EventRow[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [page, setPage] = useState({ before: 0 });
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const cancel = new AbortController();
    setBusy(true);
    setFailed(false);
    if (!page.before) {
      setRows([]);
      setNext(null);
    }
    const params = new URLSearchParams({ filter, key });
    if (page.before) params.set("before", String(page.before));
    fetch("/api/mcp/history?" + params, {
      signal: cancel.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data = await response.json();
        if (cancel.signal.aborted) return;
        setKeys(data.keys);
        setRows((old) =>
          page.before ? [...old, ...data.events] : data.events,
        );
        setNext(data.next);
      })
      .catch(() => {
        if (!cancel.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!cancel.signal.aborted) setBusy(false);
      });
    return () => cancel.abort();
  }, [filter, key, page]);

  return (
    <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div className="flex justify-between gap-2 items-center">
        <h2 className="font-semibold flex items-center gap-2">
          <History size={20} />
          Historial de conexiones MCP
        </h2>
        <button
          aria-label="Actualizar historial"
          disabled={busy}
          className="p-2 rounded-full hover:bg-muted"
          onClick={() => setPage({ before: 0 })}
        >
          <RefreshCw size={18} />
        </button>
      </div>
      <p className="text-sm text-muted-foreground">
        Últimos 500 eventos autenticados, en tu hora local. Cada inicio indica
        una conexión o reconexión. Los nombres de las claves son los actuales.
        No guardamos consultas, notas ni respuestas en el historial.
      </p>
      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Filtrar por actividad"
          className={field}
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage({ before: 0 });
          }}
        >
          {options.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar por clave"
          className={field}
          value={key}
          onChange={(e) => {
            setKey(e.target.value);
            setPage({ before: 0 });
          }}
        >
          <option value="">Todas las claves</option>
          {keys.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name}
            </option>
          ))}
        </select>
      </div>
      <ol className="divide-y divide-border">
        {rows.map((r) => (
          <li
            key={r.id}
            className="py-3 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="min-w-0 break-words">
              <p className="font-medium text-sm">{r.label}</p>
              <p className="text-xs text-muted-foreground mt-1">
                <time dateTime={r.occurredAt}>
                  {new Date(r.occurredAt).toLocaleString("es-CO", {
                    dateStyle: "medium",
                    timeStyle: "medium",
                  })}
                </time>{" "}
                ·{" "}
                {keys.find((k) => k.id === r.keyId)?.name ?? "Clave eliminada"}
              </p>
            </div>
            <span
              className={
                "text-xs font-semibold rounded-full px-3 py-1 " +
                (r.outcome === "ok"
                  ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                  : "bg-red-500/10 text-red-800 dark:text-red-300")
              }
            >
              {r.outcome === "ok"
                ? "Correcto"
                : r.outcome === "denied"
                  ? "Sin permiso"
                  : "Error"}
            </span>
          </li>
        ))}
      </ol>
      {failed ? (
        <p role="alert">
          No pudimos consultar el historial.{" "}
          <button className="underline" onClick={() => setPage({ ...page })}>
            Reintentar
          </button>
        </p>
      ) : busy ? (
        <p role="status">Cargando actividad…</p>
      ) : !rows.length ? (
        <p className="text-sm text-muted-foreground">
          {key || filter !== "all"
            ? "Sin coincidencias con estos filtros."
            : "Aún no hay actividad registrada. El historial comienza al activar esta función."}
        </p>
      ) : next ? (
        <button
          className="text-sm font-semibold text-primary underline"
          onClick={() => setPage({ before: next })}
        >
          Ver actividad anterior
        </button>
      ) : null}
    </section>
  );
}

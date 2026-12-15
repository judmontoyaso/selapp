"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { calendar } from "@/components/SermonExtras";
import Link from "next/link";
import { toast } from "sonner";
import { BookOpen, NotebookPen } from "lucide-react";

type Reflection = {
  step: string;
  done: boolean;
  due: string | null;
  text: string;
  tags: string[];
};
type Row = {
  id: string;
  title: string;
  church: string | null;
  pastor: string;
  date: string;
  series: string | null;
  reflection: Reflection | null;
};
const field =
  "w-full rounded-xl border border-border bg-background p-3 text-foreground text-sm focus:ring-2 focus:ring-primary/30";
export default function Reflections() {
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("Cargando tus sermones…");
  const reduced = useReducedMotion();
  const [series, setSeries] = useState("");
  const [pending, setPending] = useState(false);
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<{
    id: string;
    text: string;
    tags: string;
    step: string;
    done: boolean;
    due: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const ac = new AbortController();
    fetch("/api/reflections", { cache: "no-store", signal: ac.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const data = await res.json();
        setRows(data);
        setStatus(
          data.length
            ? ""
            : "Crea tu primer sermón para empezar a reflexionar.",
        );
      })
      .catch(() => {
        if (!ac.signal.aborted)
          setStatus("No pudimos cargar los sermones. Vuelve a intentarlo.");
      });
    return () => ac.abort();
  }, []);
  const topics = Array.from(
    new Set(rows.flatMap((r) => r.reflection?.tags ?? [])),
  ).sort();
  const group = (r: Row) =>
    [r.series, r.pastor, r.church].filter(Boolean).join(" · ");
  const groups = Array.from(
    new Set(rows.filter((r) => r.series).map(group)),
  ).sort();
  const shown = rows.filter((r) =>
    draft
      ? draft.id === r.id
      : (!pending || (r.reflection?.step && !r.reflection.done)) &&
        (!series || group(r) === series) &&
        (!filter || r.reflection?.tags.includes(filter)) &&
        [
          r.title,
          r.pastor,
          r.church,
          r.series,
          r.reflection?.step,
          r.reflection?.text,
          ...(r.reflection?.tags ?? []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
  );
  async function save() {
    if (!draft || busy) return;
    const tags = Array.from(
      new Set(
        draft.tags
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
      ),
    );
    if (tags.length > 20 || tags.some((t) => t.length > 50))
      return void toast.error("Usa hasta 20 temas de 50 caracteres cada uno.");
    setBusy(true);
    try {
      const res = await fetch("/api/reflections", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sermonId: draft.id,
          text: draft.text,
          tags,
          step: draft.step,
          done: draft.done,
          due: draft.due || null,
        }),
      });
      if (!res.ok) throw Error();
      const saved = await res.json();
      setRows((prev) =>
        prev.map((r) => (r.id === draft.id ? { ...r, reflection: saved } : r)),
      );
      setPending(false);
      setSeries("");
      setFilter("");
      setQuery("");
      setDraft(null);
      toast.success("Reflexión guardada");
    } catch {
      toast.error("No pudimos guardar. Tu texto sigue aquí para reintentar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-3xl px-4 pt-10 pb-32 space-y-5 text-foreground">
      <h1 className="font-serif text-4xl font-semibold">Reflexión</h1>
      <p className="text-muted-foreground">
        Vuelve a una prédica y escribe qué quieres llevar a la práctica. Tus
        reflexiones y temas quedan fuera del enlace compartido.
      </p>
      {!draft && (
        <div className="flex flex-wrap gap-2">
          <select
            className={field}
            aria-label="Filtrar por serie"
            value={series}
            onChange={(e) => setSeries(e.target.value)}
          >
            <option value="">Todas las series</option>
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <button
            className="rounded-full px-4 py-2 text-sm bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            aria-pressed={pending}
            onClick={() => setPending(!pending)}
          >
            Pasos pendientes ·{" "}
            {
              rows.filter((r) => r.reflection?.step && !r.reflection.done)
                .length
            }
          </button>
        </div>
      )}
      {!draft && (
        <>
          <input
            type="search"
            aria-label="Buscar sermones y reflexiones"
            className={field}
            placeholder="Busca un sermón, predicador o tema…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            {["", ...topics].map((t) => (
              <button
                key={t}
                aria-pressed={t === filter}
                onClick={() => setFilter(t)}
                className={
                  "rounded-full px-4 py-2 text-sm " +
                  (t === filter
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground")
                }
              >
                {t || "Todos"}
              </button>
            ))}
          </div>
        </>
      )}
      {status ? (
        <p>{status}</p>
      ) : (
        shown.length === 0 && <p>No hay sermones con estos filtros.</p>
      )}
      {shown.map((r) => (
        <motion.article
          layout={!reduced}
          initial={reduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="bg-card rounded-2xl border border-border p-5 space-y-4 break-words"
          key={r.id}
        >
          <p className="text-xs text-muted-foreground">
            {[
              new Date(r.date).toLocaleDateString("es-CO", {
                dateStyle: "medium",
              }),
              r.church,
              r.pastor,
              r.series,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <h2 className="text-2xl font-serif font-semibold">{r.title}</h2>
          <Link
            className="inline-flex items-center gap-2 text-sm text-primary underline"
            href={"/sermons/" + r.id}
            target="_blank"
            rel="noopener"
          >
            <BookOpen size={16} />
            Releer prédica
          </Link>
          {draft ? (
            <div className="space-y-3">
              <label className="block text-sm font-semibold">
                ¿Qué me enseñó esta prédica y cómo lo aplicaré?
                <textarea
                  className={field + " mt-2 font-normal"}
                  autoFocus
                  rows={6}
                  maxLength={10000}
                  value={draft.text}
                  disabled={busy}
                  onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                />
              </label>
              <label className="block text-sm">
                Temas separados por comas
                <input
                  className={field + " mt-2"}
                  placeholder="Fe, familia, oración"
                  value={draft.tags}
                  disabled={busy}
                  onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
                />
              </label>
              <section className="bg-muted/60 p-4 rounded-2xl space-y-3">
                <label className="text-sm font-semibold">
                  Un paso esta semana
                  <input
                    className={field + " mt-2 font-normal"}
                    maxLength={240}
                    value={draft.step}
                    onChange={(e) =>
                      setDraft({ ...draft, step: e.target.value, done: false })
                    }
                    placeholder="¿Qué acción concreta quieres realizar?"
                  />
                </label>
                {draft.step.trim() && (
                  <>
                    <label className="block text-sm">
                      Fecha de seguimiento
                      <input
                        className={field}
                        type="date"
                        min="2000-01-01"
                        max="2099-12-31"
                        value={draft.due}
                        onChange={(e) =>
                          setDraft({ ...draft, due: e.target.value })
                        }
                      />
                    </label>
                    <label className="flex gap-2 items-center text-sm">
                      <input
                        type="checkbox"
                        checked={draft.done}
                        onChange={(e) =>
                          setDraft({ ...draft, done: e.target.checked })
                        }
                      />
                      Paso completado
                    </label>
                  </>
                )}
              </section>
              <button
                disabled={busy}
                className="rounded-xl bg-primary text-primary-foreground px-4 py-2"
                onClick={save}
              >
                {busy ? "Guardando…" : "Guardar reflexión"}
              </button>
              <button
                className="ml-4 text-sm"
                disabled={busy}
                onClick={() => setDraft(null)}
              >
                Cancelar
              </button>
            </div>
          ) : (
            <>
              {r.reflection?.step && (
                <div className="p-4 bg-muted/60 rounded-2xl space-y-2">
                  <h3 className="font-semibold text-sm text-primary">
                    {r.reflection.done
                      ? "✓ Paso completado"
                      : "Un paso esta semana"}
                  </h3>
                  <p>{r.reflection.step}</p>
                  {r.reflection.due && (
                    <p className="text-sm">{r.reflection.due}</p>
                  )}
                  {r.reflection.due && !r.reflection.done && (
                    <button
                      className="text-sm underline"
                      onClick={() => calendar(r.id, r.reflection!.due!)}
                    >
                      Agregar al calendario · 9:00
                    </button>
                  )}
                </div>
              )}
              {r.reflection?.text && (
                <p className="whitespace-pre-wrap border-l-2 border-primary/40 pl-4">
                  {r.reflection.text}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {r.reflection?.tags.map((t) => (
                  <button
                    className="bg-muted rounded-full px-3 py-1 text-xs"
                    key={t}
                    onClick={() => setFilter(t)}
                  >
                    #{t}
                  </button>
                ))}
              </div>
              <button
                className="inline-flex gap-2 items-center text-primary font-semibold text-sm"
                onClick={() =>
                  setDraft({
                    id: r.id,
                    step: r.reflection?.step ?? "",
                    done: r.reflection?.done ?? false,
                    due: r.reflection?.due ?? "",
                    text: r.reflection?.text ?? "",
                    tags: r.reflection?.tags.join(", ") ?? "",
                  })
                }
              >
                <NotebookPen size={17} />
                {r.reflection?.step ||
                r.reflection?.text ||
                r.reflection?.tags.length
                  ? "Editar reflexión"
                  : "Escribir reflexión"}
              </button>
            </>
          )}
        </motion.article>
      ))}
    </main>
  );
}

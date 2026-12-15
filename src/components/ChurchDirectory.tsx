"use client";

import { useEffect, useRef, useState } from "react";
import { Church as ChurchIcon, Plus, Mic2, Star, Check, X } from "lucide-react";
import { toast } from "sonner";
import { Change, Church, cleanLabel, keyOf } from "@/lib/churches";

const field =
  "w-full min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60";
const action =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary text-primary-foreground px-3 py-2 text-sm font-semibold disabled:opacity-50";
type Pair = { church: string; pastor: string };

function useDirectory(onReady?: (rows: Church[]) => void) {
  const [rows, setRows] = useState<Church[]>([]);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const ready = useRef(onReady);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/churches", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const { churches } = await response.json();
        if (!controller.signal.aborted) {
          setRows(churches);
          ready.current?.(churches);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, []);
  async function change(update: Change) {
    if (busy || failed) return;
    setBusy(true);
    try {
      const response = await fetch("/api/churches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });
      if (!response.ok) throw Error();
      const { churches } = await response.json();
      setRows(churches);
      return churches as Church[];
    } catch {
      toast.error("No pudimos guardar el cambio. Vuelve a intentarlo.");
    } finally {
      setBusy(false);
    }
  }
  return { rows, busy, failed, change };
}

function AddName({
  kind,
  busy,
  save,
}: {
  kind: "iglesia" | "predicador";
  busy: boolean;
  save: (name: string) => Promise<boolean>;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const label = kind === "iglesia" ? "Agregar iglesia" : "Agregar predicador";
  async function confirm() {
    const clean = cleanLabel(name);
    if (!clean || busy) return;
    if (await save(clean)) {
      setAdding(false);
      setName("");
    }
  }
  if (!adding)
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => setAdding(true)}
        className="inline-flex items-center gap-1 text-sm font-medium text-primary py-1.5 disabled:opacity-50"
      >
        <Plus size={15} />
        {label}
      </button>
    );
  return (
    <div className="flex gap-1 items-center mt-2">
      <input
        className={field}
        autoFocus
        aria-label={label}
        value={name}
        maxLength={100}
        placeholder={
          kind === "iglesia" ? "Nombre de la iglesia" : "Nombre del predicador"
        }
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void confirm();
          }
        }}
      />
      <button
        type="button"
        aria-label="Guardar nombre"
        className={action}
        disabled={!name.trim() || busy}
        onClick={confirm}
      >
        <Check size={18} />
      </button>
      <button
        type="button"
        aria-label="Cancelar nombre"
        className="p-2"
        disabled={busy}
        onClick={() => {
          setAdding(false);
          setName("");
        }}
      >
        <X size={18} />
      </button>
    </div>
  );
}

export function SermonDirectoryFields({
  value,
  onChange,
  create = false,
}: {
  value: Pair;
  onChange: (pair: Pair) => void;
  create?: boolean;
}) {
  const { rows, busy, failed, change } = useDirectory((list) => {
    if (!create || value.church || value.pastor) return;
    const first = list.find((c) => c.isDefault);
    if (first) onChange({ church: first.name, pastor: first.preferred ?? "" });
  });
  const current = rows.find((c) => c.name === value.church);
  const [manual, setManual] = useState(false);
  const free =
    manual ||
    !current ||
    !!(value.pastor && !current.preachers.includes(value.pastor));
  function choose(c?: Church) {
    setManual(false);
    onChange({ church: c?.name ?? "", pastor: c?.preferred ?? "" });
  }
  return (
    <div className="space-y-3 text-foreground">
      <div>
        <label className="block text-sm font-medium">
          Iglesia
          <select
            className={field + " mt-1"}
            disabled={busy}
            value={value.church}
            onChange={(e) =>
              choose(rows.find((c) => c.name === e.target.value))
            }
          >
            <option value="">{busy ? "Cargando…" : "Sin iglesia"}</option>
            {!current && value.church && <option>{value.church}</option>}
            {rows.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
                {c.isDefault ? " · Predeterminada" : ""}
              </option>
            ))}
          </select>
        </label>
        {failed ? (
          <p className="text-sm mt-1">
            Directorio no disponible. Puedes escribir el predicador.
          </p>
        ) : (
          <AddName
            kind="iglesia"
            busy={busy}
            save={async (name) => {
              const next = await change({ action: "church", church: name });
              if (next) choose(next.find((c) => keyOf(c.name) === keyOf(name)));
              return !!next;
            }}
          />
        )}
      </div>
      <div>
        <label className="block text-sm font-medium">
          Predicador
          {free ? (
            <input
              className={field + " mt-1"}
              required
              disabled={busy}
              placeholder="Nombre del predicador"
              value={value.pastor}
              onChange={(e) =>
                onChange({ church: value.church, pastor: e.target.value })
              }
            />
          ) : (
            <select
              required
              disabled={busy}
              className={field + " mt-1"}
              value={value.pastor}
              onChange={(e) =>
                onChange({ church: value.church, pastor: e.target.value })
              }
            >
              <option value="">Selecciona un predicador</option>
              {current?.preachers.map((p) => (
                <option key={p} value={p}>
                  {p}
                  {p === current.preferred ? " · Habitual" : ""}
                </option>
              ))}
            </select>
          )}
        </label>
        {current && (
          <div className="space-y-1">
            <AddName
              key={current.name}
              kind="predicador"
              busy={busy}
              save={async (preacher) => {
                const next = await change({
                  action: "preacher",
                  church: current.name,
                  preacher,
                });
                const saved = next
                  ?.find((c) => c.name === current.name)
                  ?.preachers.find((p) => keyOf(p) === keyOf(preacher));
                if (saved) {
                  setManual(false);
                  onChange({ church: current.name, pastor: saved });
                }
                return !!saved;
              }}
            />
            <button
              type="button"
              disabled={busy}
              className="block text-xs underline text-muted-foreground"
              onClick={() => {
                setManual(!free);
                onChange({
                  church: current.name,
                  pastor: free ? (current.preferred ?? "") : "",
                });
              }}
            >
              {free ? "Elegir de la lista" : "Escribir invitado sin guardarlo"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ChurchDirectory() {
  const { rows, busy, failed, change } = useDirectory();
  const main = rows.find((c) => c.isDefault);
  if (failed)
    return (
      <p role="alert">
        No pudimos abrir tu directorio. Comprueba tu sesión y vuelve a cargar la
        página.
      </p>
    );
  return (
    <div className="space-y-5">
      <section className="bg-card border border-border rounded-2xl p-5 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <Star className="text-primary" size={18} />
          Para nuevos sermones
        </h2>
        <label className="block text-sm">
          Iglesia predeterminada
          <select
            className={field + " mt-2"}
            disabled={busy}
            value={main?.name ?? ""}
            onChange={(e) =>
              change({ action: "defaultChurch", church: e.target.value })
            }
          >
            <option value="">Sin iglesia predeterminada</option>
            {rows.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
        </label>
        {main?.preferred && (
          <p className="text-sm text-muted-foreground">
            Predicador habitual · {main.preferred}
          </p>
        )}
        <AddName
          kind="iglesia"
          busy={busy}
          save={async (church) =>
            !!(await change({ action: "church", church }))
          }
        />
      </section>
      {busy && !rows.length ? (
        <p>Cargando directorio…</p>
      ) : (
        !rows.length && (
          <p className="text-muted-foreground text-sm">
            Agrega tu primera iglesia para crear su lista de predicadores.
          </p>
        )
      )}
      {rows.map((c) => (
        <section
          key={c.name}
          className="bg-card rounded-2xl border border-border p-5 space-y-3"
        >
          <h2 className="flex items-center gap-2 font-serif text-xl font-semibold break-all">
            <ChurchIcon className="text-primary shrink-0" size={20} />
            {c.name}
          </h2>
          <label className="block text-sm">
            Predicador habitual
            <select
              className={field + " mt-2"}
              disabled={busy || !c.preachers.length}
              value={c.preferred ?? ""}
              onChange={(e) =>
                change({
                  action: "defaultPreacher",
                  church: c.name,
                  preacher: e.target.value,
                })
              }
            >
              <option value="">Elegir en cada sermón</option>
              {c.preachers.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          {c.preachers.map((p) => (
            <div
              key={p}
              className="flex items-center gap-2 text-sm border-t border-border pt-3 break-all"
            >
              <Mic2 size={15} className="text-muted-foreground shrink-0" />
              {p}
              {c.preferred === p && (
                <Star
                  aria-label="Habitual"
                  size={15}
                  className="text-primary"
                />
              )}
            </div>
          ))}
          <AddName
            kind="predicador"
            busy={busy}
            save={async (preacher) =>
              !!(await change({ action: "preacher", church: c.name, preacher }))
            }
          />
        </section>
      ))}
    </div>
  );
}

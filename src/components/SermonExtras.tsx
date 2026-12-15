"use client";
import { useEffect, useState, useRef } from "react";
import { Download, X, Layers } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";

type Series = { pastor: string; church?: string | null; series: string };
const normal = (v?: string | null) => (v || "").trim().toLowerCase();
export function SeriesField({
  value,
  onChange,
}: {
  value: Series;
  onChange: (s: string) => void;
}) {
  const [all, setAll] = useState<Series[]>([]);
  useEffect(() => {
    const ac = new AbortController();
    fetch("/api/series", { cache: "no-store", signal: ac.signal })
      .then(async (res) => {
        if (res.ok) setAll(await res.json());
      })
      .catch(() => {});
    return () => ac.abort();
  }, []);
  const matches = all.filter(
    (r) =>
      normal(r.pastor) === normal(value.pastor) &&
      normal(r.church) === normal(value.church),
  );
  return (
    <div className="space-y-2 text-foreground">
      <label className="block text-sm font-medium">
        Serie (opcional)
        <input
          className="w-full mt-2 rounded-xl border border-border bg-background p-3"
          placeholder="Nombre de la serie"
          maxLength={100}
          value={value.series}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <div className="flex gap-2 flex-wrap">
        {matches.map((r) => (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            key={r.series}
            aria-pressed={r.series === value.series}
            onClick={() => onChange(r.series === value.series ? "" : r.series)}
          >
            <Layers size={14} />
            {r.series}
          </button>
        ))}
      </div>
    </div>
  );
}
function download(name: string, blob: Blob) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function calendar(id: string, due: string) {
  const date = due.replaceAll("-", "");
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const data = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Selapp//ES",
    "BEGIN:VEVENT",
    "UID:" + id.replace(/[^a-zA-Z0-9-]/g, "") + "@selapp",
    "DTSTAMP:" + stamp,
    "DTSTART:" + date + "T090000",
    "DTEND:" + date + "T091500",
    "SUMMARY:Selapp · Un paso esta semana",
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Revisa tu compromiso en Selapp",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  download(
    "Selapp.ics",
    new Blob([data], { type: "text/calendar;charset=utf-8" }),
  );
}
function plain(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html.replace(
    /<br\s*\/?>|<\/(?:p|li|div|h[1-6])>/gi,
    "\n",
  );
  template.content
    .querySelectorAll("script,style,img,iframe")
    .forEach((el) => el.remove());
  return (template.content.textContent || "").trim();
}
const escapeMd = (s: string) => s.replace(/([\\`*_[\]<>#~|])/g, "\\$1");
export function ExportMessages({
  sermon: s,
}: {
  sermon: {
    title: string;
    church?: string | null;
    series?: string | null;
    pastor: string;
    date: string;
    messages: { content: string }[];
  };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [messages, setMessages] = useState<string[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const reduced = useReducedMotion();
  function open() {
    const list = s.messages.map((m) => plain(m.content)).filter(Boolean);
    if (!list.length) {
      toast.info("No hay mensajes de texto para exportar.");
      return;
    }
    setMessages(list);
    setPicked(list.map((_, i) => i));
    dialog.current?.showModal();
  }
  async function save(pdf: boolean) {
    setBusy(true);
    try {
      const byline = [
        s.church,
        s.pastor,
        s.series,
        new Date(s.date).toLocaleDateString("es-CO", { dateStyle: "medium" }),
      ]
        .filter(Boolean)
        .join(" · ");
      const rows = messages.filter((_, i) => picked.includes(i));
      if (!pdf) {
        const md = [
          "# " + escapeMd(s.title),
          escapeMd(byline),
          ...rows.map((t, i) => "## Mensaje " + (i + 1) + "\n\n" + escapeMd(t)),
        ].join("\n\n");
        download(
          "Selapp.md",
          new Blob([md], { type: "text/markdown;charset=utf-8" }),
        );
      } else {
        const { jsPDF } = await import("jspdf");
        const doc = new jsPDF();
        const font = await fetch("/fonts/Inter.ttf");
        if (!font.ok) throw Error();
        const bytes = new Uint8Array(await font.arrayBuffer());
        let binary = "";
        for (let i = 0; i < bytes.length; i += 8192)
          binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
        doc.addFileToVFS("Inter.ttf", btoa(binary));
        doc.addFont("Inter.ttf", "Inter", "normal");
        doc.setFont("Inter");
        let y = 24;
        function write(text: string, size: number) {
          doc.setFontSize(size);
          doc.setTextColor(size === 11 ? "#20201E" : "#8C5B08");
          for (const line of doc.splitTextToSize(text, 168)) {
            if (y > 273) {
              doc.addPage();
              y = 24;
            }
            doc.text(line, 21, y);
            y += size * 0.5;
          }
          y += 4;
        }
        write("SELAPP", 10);
        write(s.title, 22);
        write(byline, 10);
        rows.forEach((t, i) => {
          write("MENSAJE " + (i + 1), 9);
          write(t, 11);
        });
        download("Selapp.pdf", doc.output("blob"));
      }
      dialog.current?.close();
    } catch {
      toast.error("No se pudo exportar. Vuelve a intentarlo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        aria-label="Exportar mensajes"
        title="Exportar mensajes"
        onClick={open}
        className="rounded-xl border border-white/10 bg-white/10 p-2.5"
      >
        <Download size={19} />
      </button>
      <dialog
        ref={dialog}
        className="m-auto rounded-3xl bg-card text-foreground w-[min(92vw,32rem)] p-0 backdrop:bg-black/50"
      >
        <motion.div
          key={messages.length}
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-5 space-y-4 text-left"
        >
          <div className="flex justify-between">
            <h2 className="text-xl font-semibold">Exportar mensajes</h2>
            <button onClick={() => dialog.current?.close()} aria-label="Cerrar">
              <X />
            </button>
          </div>
          <p className="text-sm text-muted-foreground">
            Solo texto. Se excluyen imágenes, reflexiones y compromisos.
          </p>
          <button
            onClick={() =>
              setPicked(
                picked.length === messages.length
                  ? []
                  : messages.map((_, i) => i),
              )
            }
            className="text-primary text-sm"
          >
            {picked.length === messages.length
              ? "Quitar selección"
              : "Seleccionar todos"}
          </button>
          <div className="max-h-[40dvh] overflow-auto divide-y divide-border">
            {messages.map((m, i) => (
              <label
                key={i}
                className="flex items-start py-3 gap-3 text-sm whitespace-pre-wrap break-words"
              >
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={picked.includes(i)}
                  onChange={(e) =>
                    setPicked(
                      e.target.checked
                        ? [...picked, i]
                        : picked.filter((n) => n !== i),
                    )
                  }
                />
                <span className="min-w-0">{m}</span>
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            {["PDF", "Markdown"].map((label, i) => (
              <button
                key={label}
                disabled={busy || !picked.length}
                className="flex-1 py-3 bg-primary text-primary-foreground rounded-xl disabled:opacity-40"
                onClick={() => save(i === 0)}
              >
                {label} · {picked.length}
              </button>
            ))}
          </div>
        </motion.div>
      </dialog>
    </>
  );
}

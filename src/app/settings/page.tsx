import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { KeyRound, Church, ChevronRight } from "lucide-react";

export default function Settings() {
  return (
    <main className="max-w-2xl mx-auto pt-10 px-4 pb-28 space-y-5 text-foreground">
      <h1 className="font-serif text-3xl font-semibold">Configuración</h1>
      <div className="flex justify-between items-center rounded-2xl border border-border p-5 bg-card">
        Apariencia <ThemeToggle />
      </div>
      <Link
        href="/churches"
        className="flex items-center gap-3 rounded-2xl border border-border p-5 bg-card"
      >
        <Church />
        <span className="flex-1">Iglesias y predicadores</span>
        <ChevronRight />
      </Link>
      <Link
        href="/mcp"
        className="flex items-center gap-3 rounded-2xl border border-border p-5 bg-card"
      >
        <KeyRound />
        <div className="flex-1">
          Conexión MCP
          <p className="text-muted-foreground text-sm">
            Claves, permisos e historial de actividad
          </p>
        </div>
        <ChevronRight />
      </Link>
    </main>
  );
}

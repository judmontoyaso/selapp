import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth-options";

const labels: Record<string, string> = {
  initialize: "Inicio de conexión MCP",
  stream: "Apertura del canal de eventos",
  info: "Consulta del servidor",
  "tools/list": "Consulta de herramientas",
  "resources/list": "Consulta de recursos",
  "resources/read": "Consulta de recurso",
  "sermons://recent": "Lectura de sermones recientes",
  "sermons://insights": "Lectura de estadísticas",
  "verses://favorites": "Lectura de favoritos",
  list_sermons: "Consulta de sermones",
  get_sermon: "Lectura de un sermón",
  get_sermon_insights: "Consulta de estadísticas",
  search_sermon_notes: "Búsqueda en las notas",
  create_sermon: "Creación de un sermón",
  add_sermon_note: "Nueva nota en un sermón",
  update_sermon: "Edición de un sermón",
  delete_sermon: "Eliminación de un sermón",
  list_favorite_verses: "Consulta de favoritos",
  search_bible_verse: "Búsqueda de un versículo",
  add_favorite_verse: "Versículo añadido a favoritos",
  delete_favorite_verse: "Eliminación de un favorito",
  unknown: "Solicitud no reconocida",
};

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  const user = email
    ? await prisma.user.findUnique({ where: { email }, select: { id: true } })
    : null;
  if (!user)
    return NextResponse.json({ error: "Inicia sesión" }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const before = Number(q.get("before") ?? 2147483647);
  const filter = q.get("filter") || "all";
  const key = q.get("key") || "";
  if (
    !Number.isInteger(before) ||
    before < 1 ||
    before > 2147483647 ||
    ![
      "all",
      "connection",
      "read",
      "write",
      "delete",
      "denied",
      "error",
      "other",
    ].includes(filter)
  )
    return NextResponse.json({ error: "Filtro inválido" }, { status: 400 });
  const userId = user.id;
  const [events, ids, aliases] = await Promise.all([
    prisma.mcpActivity.findMany({
      where: {
        userId,
        id: { lt: before },
        ...(key ? { keyId: key === "legacy" ? null : key } : {}),
        ...(filter === "all"
          ? {}
          : filter === "denied" || filter === "error"
            ? { outcome: filter }
            : { category: filter }),
      },
      orderBy: { id: "desc" },
      take: 26,
      select: {
        id: true,
        occurredAt: true,
        action: true,
        outcome: true,
        category: true,
        keyId: true,
      },
    }),
    prisma.mcpActivity.findMany({
      where: { userId },
      distinct: ["keyId"],
      select: { keyId: true },
    }),
    prisma.apiKey.findMany({
      where: { userId },
      select: { id: true, name: true },
    }),
  ]);
  const names = new Map(aliases.map((a) => [a.id, a.name]));
  const keys = ids.map(({ keyId }) => ({
    id: keyId ?? "legacy",
    name: keyId
      ? (names.get(keyId) ?? "Clave eliminada") + " · " + keyId.slice(-5)
      : "Conexión heredada",
  }));
  return NextResponse.json(
    {
      keys,
      events: events
        .slice(0, 25)
        .map((e) => ({
          ...e,
          keyId: e.keyId ?? "legacy",
          label: labels[e.action] ?? labels.unknown,
        })),
      next: events.length > 25 ? events[24].id : null,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

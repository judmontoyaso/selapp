import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { stripHtml, extractReferences, BOOK_NAME_WORDS } from "@/lib/verse-extract";
import { wordFrequencies } from "@/lib/word-stats";
import {
  autoLinkBibleVerses,
  BIBLE_VERSIONS,
  getPassage,
  parseReferenceToUSFM,
  resolveVersion,
} from "@/lib/youversion";
import { ensureApiKeyTable } from "@/lib/api-key-db";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key, x-mcp-key, x-user-email, Accept",
};

type McpPermissionScope = "read" | "write" | "delete";

// Mapa de permisos requeridos por cada herramienta MCP
const TOOL_PERMISSION_MAP: Record<string, McpPermissionScope> = {
  list_sermons: "read",
  get_sermon: "read",
  get_sermon_insights: "read",
  search_sermon_notes: "read",
  create_sermon: "write",
  add_sermon_note: "write",
  update_sermon: "write",
  delete_sermon: "delete",
  list_favorite_verses: "read",
  search_bible_verse: "read",
  add_favorite_verse: "write",
  delete_favorite_verse: "delete",
};

// Definición de herramientas (Tools) del MCP de Selapp (Sermones y Versículos Favoritos)
const MCP_TOOLS = [
  {
    name: "list_sermons",
    description: "Lista los sermones registrados con búsqueda por título, pastor o contenido de las notas, y paginación.",
    inputSchema: {
      type: "object",
      properties: {
        search: {
          type: "string",
          description: "Término de búsqueda opcional (busca en título, pastor y notas).",
        },
        pastor: {
          type: "string",
          description: "Filtrar por nombre de pastor específico.",
        },
        page: {
          type: "number",
          description: "Número de página (por defecto 1).",
        },
        limit: {
          type: "number",
          description: "Límite de resultados por página (por defecto 20, máximo 50).",
        },
      },
    },
  },
  {
    name: "get_sermon",
    description: "Obtiene el detalle completo de un sermón específico incluyendo todas sus notas/mensajes en orden cronológico.",
    inputSchema: {
      type: "object",
      properties: {
        sermonId: {
          type: "string",
          description: "ID del sermón a consultar.",
        },
      },
      required: ["sermonId"],
    },
  },
  {
    name: "create_sermon",
    description: "Crea una nueva prédica/sermón en Selapp. Opcionalmente recibe una lista de notas iniciales.",
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Título del sermón o mensaje.",
        },
        pastor: {
          type: "string",
          description: "Nombre del pastor o predicador.",
        },
        date: {
          type: "string",
          description: "Fecha del sermón en formato YYYY-MM-DD o ISO 8601 (por defecto hoy).",
        },
        initialNotes: {
          type: "array",
          items: { type: "string" },
          description: "Notas iniciales o puntos clave a agregar inmediatamente al sermón.",
        },
      },
      required: ["title", "pastor"],
    },
  },
  {
    name: "add_sermon_note",
    description: "Agrega una nueva nota o apunte a un sermón existente. Si incluye citas bíblicas (ej. Juan 3:16), se vinculan automáticamente.",
    inputSchema: {
      type: "object",
      properties: {
        sermonId: {
          type: "string",
          description: "ID del sermón al que se añadirá la nota.",
        },
        content: {
          type: "string",
          description: "Texto o contenido de la nota de predicación.",
        },
      },
      required: ["sermonId", "content"],
    },
  },
  {
    name: "update_sermon",
    description: "Actualiza el título, pastor o fecha de un sermón existente.",
    inputSchema: {
      type: "object",
      properties: {
        sermonId: {
          type: "string",
          description: "ID del sermón a actualizar.",
        },
        title: {
          type: "string",
          description: "Nuevo título.",
        },
        pastor: {
          type: "string",
          description: "Nuevo nombre del pastor.",
        },
        date: {
          type: "string",
          description: "Nueva fecha en formato YYYY-MM-DD o ISO 8601.",
        },
      },
      required: ["sermonId"],
    },
  },
  {
    name: "delete_sermon",
    description: "Elimina un sermón y todas sus notas asociadas permanentemente.",
    inputSchema: {
      type: "object",
      properties: {
        sermonId: {
          type: "string",
          description: "ID del sermón a eliminar.",
        },
      },
      required: ["sermonId"],
    },
  },
  {
    name: "get_sermon_insights",
    description: "Obtiene estadísticas y análisis de sermones: total de prédicas, notas, libros bíblicos más citados, versículos frecuentes y nube de palabras clave (excluyendo versiones bíblicas y stopwords).",
    inputSchema: {
      type: "object",
      properties: {
        sermonId: {
          type: "string",
          description: "ID opcional del sermón. Si se omite, calcula las estadísticas globales de todos los sermones.",
        },
      },
    },
  },
  {
    name: "search_sermon_notes",
    description: "Busca palabras o temas en todas las notas de sermones y devuelve los fragmentos relevantes con el sermón asociado.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Texto o palabra clave a buscar en las notas.",
        },
        limit: {
          type: "number",
          description: "Cantidad máxima de resultados (por defecto 20).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "list_favorite_verses",
    description: "Lista los versículos bíblicos favoritos guardados por el usuario, con opción de búsqueda por referencia, texto o tema.",
    inputSchema: {
      type: "object",
      properties: {
        search: {
          type: "string",
          description: "Filtro opcional para buscar en la referencia (ej. Juan 3:16), texto o tema del versículo.",
        },
        tema: {
          type: "string",
          description: "Filtrar por tema específico (ej. Fe, Esperanza, Sabiduría).",
        },
        limit: {
          type: "number",
          description: "Cantidad máxima de versículos a devolver (por defecto 50, máximo 100).",
        },
      },
    },
  },
  {
    name: "search_bible_verse",
    description: "Busca y obtiene el texto de cualquier pasaje o versículo bíblico por cita en español (ej. 'Juan 3:16', 'Salmos 23:1-4') y versión bíblica (nvi, ntv, rva, nbla, lbla).",
    inputSchema: {
      type: "object",
      properties: {
        reference: {
          type: "string",
          description: "Cita bíblica en español (ej. 'Juan 3:16', 'Romanos 8:28', 'Salmos 23:1-3').",
        },
        version: {
          type: "string",
          description: "Versión bíblica: 'nvi' (por defecto), 'ntv', 'rva', 'nbla', 'lbla'.",
        },
      },
      required: ["reference"],
    },
  },
  {
    name: "add_favorite_verse",
    description: "Guarda un versículo bíblico en la lista de favoritos del usuario. Si solo se envía la cita bíblica (ej. 'Filipenses 4:13'), consulta automáticamente su texto y código USFM.",
    inputSchema: {
      type: "object",
      properties: {
        reference: {
          type: "string",
          description: "Cita bíblica en español (ej. 'Juan 3:16', 'Salmos 23:1').",
        },
        tema: {
          type: "string",
          description: "Tema o categoría opcional para clasificar el versículo (ej. 'Fe', 'Promesas', 'Paz').",
        },
        version: {
          type: "string",
          description: "Versión bíblica para consultar el texto si no se provee ('nvi' por defecto, 'ntv', 'rva', 'nbla', 'lbla').",
        },
        texto: {
          type: "string",
          description: "Texto del versículo. Si se omite, se obtiene automáticamente desde la Biblia según la cita.",
        },
        usfm: {
          type: "string",
          description: "Código USFM opcional (ej. 'JHN.3.16'). Si se omite, se calcula automáticamente desde la referencia.",
        },
      },
      required: ["reference"],
    },
  },
  {
    name: "delete_favorite_verse",
    description: "Elimina un versículo de la lista de favoritos del usuario usando su ID, código USFM (ej. 'JHN.3.16') o cita bíblica (ej. 'Juan 3:16').",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description: "ID numérico del versículo favorito a eliminar.",
        },
        usfm: {
          type: "string",
          description: "Código USFM del versículo favorito (ej. 'JHN.3.16').",
        },
        reference: {
          type: "string",
          description: "Cita bíblica en español (ej. 'Juan 3:16') para identificar el favorito a eliminar.",
        },
      },
    },
  },
];

// Definición de recursos (Resources) del MCP
const MCP_RESOURCES = [
  {
    uri: "sermons://recent",
    name: "Sermones Recientes",
    description: "Lista con resumen de los últimos 10 sermones y sus notas más recientes.",
    mimeType: "application/json",
  },
  {
    uri: "sermons://insights",
    name: "Estadísticas Globales de Sermones",
    description: "Estadísticas acumuladas: libros y versículos más citados, y palabras frecuentes.",
    mimeType: "application/json",
  },
  {
    uri: "verses://favorites",
    name: "Versículos Favoritos",
    description: "Lista completa de los versículos bíblicos favoritos guardados por el usuario.",
    mimeType: "application/json",
  },
];

interface AuthenticatedMcpUser {
  id: string;
  email: string;
  name?: string | null;
  keyId?: string;
  keyName: string;
  permissions: string[];
}

// Extrae el token de autenticación desde Header Authorization, x-api-key o Query Params
function extractToken(req: Request): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.substring(7).trim();
    if (token) return token;
  }

  const apiKeyHeader = req.headers.get("x-api-key") || req.headers.get("x-mcp-key");
  if (apiKeyHeader && apiKeyHeader.trim()) {
    return apiKeyHeader.trim();
  }

  const url = new URL(req.url);
  const queryKey =
    url.searchParams.get("apiKey") ||
    url.searchParams.get("key") ||
    url.searchParams.get("token");
  if (queryKey && queryKey.trim()) {
    return queryKey.trim();
  }

  return null;
}

// Resuelve un usuario de respaldo para la clave maestra de entorno (retrocompatibilidad)
async function resolveLegacyEnvUser(req: Request): Promise<AuthenticatedMcpUser | null> {
  const url = new URL(req.url);
  const fullPerms = ["read", "write", "delete"];

  const queryEmail = url.searchParams.get("email") || url.searchParams.get("userEmail");
  if (queryEmail) {
    const user = await prisma.user.findUnique({
      where: { email: queryEmail.trim() },
      select: { id: true, email: true, name: true },
    });
    if (user) return { ...user, keyName: "Env Master Key", permissions: fullPerms };
  }

  const headerEmail = req.headers.get("x-user-email");
  if (headerEmail) {
    const user = await prisma.user.findUnique({
      where: { email: headerEmail.trim() },
      select: { id: true, email: true, name: true },
    });
    if (user) return { ...user, keyName: "Env Master Key", permissions: fullPerms };
  }

  const envEmail = process.env.MCP_USER_EMAIL;
  if (envEmail) {
    const user = await prisma.user.findUnique({
      where: { email: envEmail.trim() },
      select: { id: true, email: true, name: true },
    });
    if (user) return { ...user, keyName: "Env Master Key", permissions: fullPerms };
  }

  const firstUser = await prisma.user.findFirst({
    select: { id: true, email: true, name: true },
    orderBy: { email: "asc" },
  });
  return firstUser ? { ...firstUser, keyName: "Env Master Key", permissions: fullPerms } : null;
}

// Autentica la petición validando primero la API Key dinámica por usuario en BD y sus permisos
async function authenticateAndResolveUser(req: Request): Promise<AuthenticatedMcpUser | null> {
  const token = extractToken(req);

  if (token) {
    await ensureApiKeyTable();
    // 1. Validar API Key dinámica por usuario en la tabla ApiKey
    const apiKeyRecord = await prisma.apiKey.findUnique({
      where: { key: token },
      include: {
        user: {
          select: { id: true, email: true, name: true },
        },
      },
    });

    if (apiKeyRecord && apiKeyRecord.isActive && apiKeyRecord.user) {
      // Actualizar timestamp de último uso sin bloquear la respuesta
      prisma.apiKey
        .update({
          where: { id: apiKeyRecord.id },
          data: { lastUsedAt: new Date() },
        })
        .catch(() => {});

      const permissions =
        Array.isArray(apiKeyRecord.permissions) && apiKeyRecord.permissions.length > 0
          ? apiKeyRecord.permissions
          : ["read", "write"];

      return {
        id: apiKeyRecord.user.id,
        email: apiKeyRecord.user.email,
        name: apiKeyRecord.user.name,
        keyId: apiKeyRecord.id,
        keyName: apiKeyRecord.name,
        permissions,
      };
    }

    // 2. Retrocompatibilidad opcional con variable de entorno global MCP_API_KEY
    const configuredEnvKey = process.env.MCP_API_KEY || process.env.SELAPP_MCP_KEY;
    if (configuredEnvKey && configuredEnvKey.trim() !== "" && token === configuredEnvKey.trim()) {
      return resolveLegacyEnvUser(req);
    }
  }

  return null;
}

function getAllowedToolsForPermissions(permissions: string[]) {
  return MCP_TOOLS.filter((tool) => {
    const requiredPerm = TOOL_PERMISSION_MAP[tool.name] || "read";
    return permissions.includes(requiredPerm);
  });
}

// Ejecutor de Tools
async function executeTool(name: string, args: Record<string, any>, userId: string) {
  switch (name) {
    case "list_sermons": {
      const page = Math.max(1, Number(args.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 20));
      const skip = (page - 1) * limit;
      const search = (args.search as string)?.trim() || "";
      const pastor = (args.pastor as string)?.trim() || "";

      const whereClause: Prisma.sermonsWhereInput = {
        userId,
        ...(pastor ? { pastor: { contains: pastor, mode: "insensitive" } } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: "insensitive" } },
                { pastor: { contains: search, mode: "insensitive" } },
                {
                  messages: {
                    some: {
                      content: { contains: search, mode: "insensitive" },
                    },
                  },
                },
              ],
            }
          : {}),
      };

      const [total, sermons] = await Promise.all([
        prisma.sermons.count({ where: whereClause }),
        prisma.sermons.findMany({
          where: whereClause,
          orderBy: { date: "desc" },
          skip,
          take: limit,
          include: {
            _count: { select: { messages: true } },
          },
        }),
      ]);

      return {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        sermons: sermons.map((s) => ({
          id: s.id,
          title: s.title,
          pastor: s.pastor,
          date: s.date.toISOString().split("T")[0],
          notesCount: s._count.messages,
          createdAt: s.createdAt,
        })),
      };
    }

    case "get_sermon": {
      const sermonId = String(args.sermonId || "");
      if (!sermonId) throw new Error("sermonId es requerido");

      const sermon = await prisma.sermons.findUnique({
        where: { id: sermonId },
        include: {
          messages: {
            orderBy: { order: "asc" },
            include: { images: true },
          },
        },
      });

      if (!sermon || sermon.userId !== userId) {
        throw new Error(`Sermón con id ${sermonId} no encontrado o sin permisos`);
      }

      return {
        id: sermon.id,
        title: sermon.title,
        pastor: sermon.pastor,
        date: sermon.date.toISOString().split("T")[0],
        createdAt: sermon.createdAt,
        updatedAt: sermon.updatedAt,
        notes: sermon.messages.map((m) => ({
          id: m.id,
          order: m.order,
          content: m.content,
          plainText: stripHtml(m.content),
          createdAt: m.createdAt,
          images: m.images.map((img) => ({ url: img.url, fileName: img.fileName })),
        })),
      };
    }

    case "create_sermon": {
      const title = String(args.title || "").trim();
      const pastor = String(args.pastor || "").trim();
      if (!title || !pastor) throw new Error("title y pastor son obligatorios");

      const sermonDate = args.date ? new Date(args.date) : new Date();

      const sermon = await prisma.sermons.create({
        data: {
          title,
          pastor,
          date: isNaN(sermonDate.getTime()) ? new Date() : sermonDate,
          userId,
        },
      });

      const initialNotes: string[] = Array.isArray(args.initialNotes) ? args.initialNotes : [];
      const createdNotes = [];

      for (let i = 0; i < initialNotes.length; i++) {
        const text = initialNotes[i];
        if (!text || text.trim() === "") continue;
        const linkedContent = await autoLinkBibleVerses(text);
        const msg = await prisma.messages.create({
          data: {
            sermonId: sermon.id,
            content: linkedContent,
            order: i,
          },
        });
        createdNotes.push({ id: msg.id, order: msg.order, content: msg.content });
      }

      return {
        id: sermon.id,
        title: sermon.title,
        pastor: sermon.pastor,
        date: sermon.date.toISOString().split("T")[0],
        notesAdded: createdNotes.length,
        notes: createdNotes,
      };
    }

    case "add_sermon_note": {
      const sermonId = String(args.sermonId || "");
      const content = String(args.content || "").trim();
      if (!sermonId || !content) throw new Error("sermonId y content son requeridos");

      const sermon = await prisma.sermons.findUnique({
        where: { id: sermonId },
        select: { id: true, userId: true },
      });
      if (!sermon || sermon.userId !== userId) {
        throw new Error(`Sermón ${sermonId} no encontrado o no pertenece al usuario`);
      }

      const linkedContent = await autoLinkBibleVerses(content);
      const messageCount = await prisma.messages.count({ where: { sermonId } });

      const msg = await prisma.messages.create({
        data: {
          sermonId,
          content: linkedContent,
          order: messageCount,
        },
      });

      return {
        id: msg.id,
        sermonId: msg.sermonId,
        order: msg.order,
        content: msg.content,
        plainText: stripHtml(msg.content),
        createdAt: msg.createdAt,
      };
    }

    case "update_sermon": {
      const sermonId = String(args.sermonId || "");
      if (!sermonId) throw new Error("sermonId es requerido");

      const existing = await prisma.sermons.findUnique({
        where: { id: sermonId },
        select: { id: true, userId: true },
      });
      if (!existing || existing.userId !== userId) {
        throw new Error(`Sermón ${sermonId} no encontrado`);
      }

      const updateData: Prisma.sermonsUpdateInput = {};
      if (args.title) updateData.title = String(args.title).trim();
      if (args.pastor) updateData.pastor = String(args.pastor).trim();
      if (args.date) {
        const d = new Date(args.date);
        if (!isNaN(d.getTime())) updateData.date = d;
      }

      const updated = await prisma.sermons.update({
        where: { id: sermonId },
        data: updateData,
      });

      return {
        id: updated.id,
        title: updated.title,
        pastor: updated.pastor,
        date: updated.date.toISOString().split("T")[0],
      };
    }

    case "delete_sermon": {
      const sermonId = String(args.sermonId || "");
      if (!sermonId) throw new Error("sermonId es requerido");

      const existing = await prisma.sermons.findUnique({
        where: { id: sermonId },
        select: { id: true, userId: true },
      });
      if (!existing || existing.userId !== userId) {
        throw new Error(`Sermón ${sermonId} no encontrado`);
      }

      await prisma.sermons.delete({ where: { id: sermonId } });
      return { success: true, deletedSermonId: sermonId };
    }

    case "get_sermon_insights": {
      const sermonId = args.sermonId ? String(args.sermonId) : undefined;

      const sermons = await prisma.sermons.findMany({
        where: {
          userId,
          ...(sermonId ? { id: sermonId } : {}),
        },
        orderBy: { date: "desc" },
        include: {
          messages: { select: { content: true } },
        },
      });

      if (sermonId && sermons.length === 0) {
        throw new Error(`Sermón ${sermonId} no encontrado`);
      }

      let fullText = "";
      let totalNotes = 0;
      const verseCounts = new Map<string, { reference: string; usfm: string; count: number }>();
      const bookCounts = new Map<string, { book: string; code: string; count: number }>();

      for (const sermon of sermons) {
        for (const message of sermon.messages) {
          totalNotes++;
          const text = stripHtml(message.content);
          fullText += text + "\n";

          for (const ref of extractReferences(text)) {
            const existing = verseCounts.get(ref.usfm);
            if (existing) existing.count++;
            else verseCounts.set(ref.usfm, { reference: ref.reference, usfm: ref.usfm, count: 1 });

            const book = bookCounts.get(ref.book);
            if (book) book.count++;
            else bookCounts.set(ref.book, { book: ref.bookName, code: ref.book, count: 1 });
          }
        }
      }

      const topVerses = [...verseCounts.values()]
        .sort((a, b) => b.count - a.count || a.reference.localeCompare(b.reference))
        .slice(0, 15);

      const topBooks = [...bookCounts.values()]
        .sort((a, b) => b.count - a.count || a.book.localeCompare(b.book))
        .slice(0, 10);

      const words = wordFrequencies(fullText, 40, BOOK_NAME_WORDS);

      return {
        scope: sermonId ? "single_sermon" : "all_sermons",
        totalSermons: sermons.length,
        totalNotes,
        topBooks,
        topVerses,
        topKeywords: words,
      };
    }

    case "search_sermon_notes": {
      const query = String(args.query || "").trim();
      if (!query) throw new Error("query es requerido");
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 20));

      const messages = await prisma.messages.findMany({
        where: {
          sermons: { userId },
          content: { contains: query, mode: "insensitive" },
        },
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          sermons: {
            select: { id: true, title: true, pastor: true, date: true },
          },
        },
      });

      return {
        query,
        count: messages.length,
        results: messages.map((m) => ({
          noteId: m.id,
          sermonId: m.sermons.id,
          sermonTitle: m.sermons.title,
          pastor: m.sermons.pastor,
          date: m.sermons.date.toISOString().split("T")[0],
          order: m.order,
          plainText: stripHtml(m.content),
          content: m.content,
        })),
      };
    }

    case "list_favorite_verses": {
      const search = (args.search as string)?.trim() || "";
      const tema = (args.tema as string)?.trim() || "";
      const limit = Math.min(100, Math.max(1, Number(args.limit) || 50));

      const whereClause: Prisma.versiculos_favoritosWhereInput = {
        user_id: userId,
        ...(tema ? { tema: { contains: tema, mode: "insensitive" } } : {}),
        ...(search
          ? {
              OR: [
                { referencia: { contains: search, mode: "insensitive" } },
                { texto: { contains: search, mode: "insensitive" } },
                { tema: { contains: search, mode: "insensitive" } },
                { usfm: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      };

      const [total, favoritos] = await Promise.all([
        prisma.versiculos_favoritos.count({ where: whereClause }),
        prisma.versiculos_favoritos.findMany({
          where: whereClause,
          orderBy: { creado_en: "desc" },
          take: limit,
        }),
      ]);

      return {
        total,
        returned: favoritos.length,
        favorites: favoritos.map((f) => {
          const versionInfo = Object.values(BIBLE_VERSIONS).find((v) => v.id === f.bible_id);
          return {
            id: f.id.toString(),
            referencia: f.referencia,
            usfm: f.usfm,
            bible_id: f.bible_id,
            version: versionInfo?.abbreviation || "NVI",
            texto: f.texto,
            tema: f.tema,
            creado_en: f.creado_en,
          };
        }),
      };
    }

    case "search_bible_verse": {
      const referenceInput = String(args.reference || "").trim();
      if (!referenceInput) throw new Error("El parámetro 'reference' es requerido (ej. 'Juan 3:16').");

      const bible = resolveVersion(args.version ? String(args.version) : undefined);
      const usfm = parseReferenceToUSFM(referenceInput);
      if (!usfm) {
        throw new Error(
          `No se reconoció la cita bíblica '${referenceInput}'. Usa formato en español como 'Juan 3:16' o 'Salmos 23:1-3'.`
        );
      }

      const passage = await getPassage(usfm, "text", bible.key);
      const existingFav = await prisma.versiculos_favoritos.findUnique({
        where: { user_id_usfm: { user_id: userId, usfm } },
      });

      return {
        reference: passage.reference || referenceInput,
        usfm,
        text: passage.content,
        bible_id: bible.id,
        version: bible.key,
        abbreviation: bible.abbreviation,
        translation: bible.name,
        isFavorite: !!existingFav,
        favoriteId: existingFav ? existingFav.id.toString() : null,
      };
    }

    case "add_favorite_verse": {
      const referenceInput = String(args.reference || "").trim();
      if (!referenceInput) throw new Error("El parámetro 'reference' es requerido (ej. 'Juan 3:16').");

      const bible = resolveVersion(args.version ? String(args.version) : undefined);
      const usfmInput = args.usfm ? String(args.usfm).trim().toUpperCase() : null;
      const usfm = usfmInput || parseReferenceToUSFM(referenceInput);

      if (!usfm) {
        throw new Error(
          `No se pudo determinar el código USFM para '${referenceInput}'. Asegúrate de indicar una cita válida (ej. 'Filipenses 4:13') o proveer el parámetro 'usfm'.`
        );
      }

      let finalReference = referenceInput;
      let finalTexto = args.texto ? String(args.texto).trim() : "";

      if (!finalTexto) {
        const passage = await getPassage(usfm, "text", bible.key);
        finalTexto = passage.content;
        if (passage.reference) {
          finalReference = passage.reference;
        }
      }

      const tema = args.tema ? String(args.tema).trim() : null;

      const existing = await prisma.versiculos_favoritos.findUnique({
        where: { user_id_usfm: { user_id: userId, usfm } },
      });

      if (existing) {
        const updated =
          tema && tema !== existing.tema
            ? await prisma.versiculos_favoritos.update({
                where: { id: existing.id },
                data: { tema },
              })
            : existing;

        return {
          duplicate: true,
          message: "El versículo ya se encontraba en tu lista de favoritos.",
          favorite: {
            id: updated.id.toString(),
            referencia: updated.referencia,
            usfm: updated.usfm,
            bible_id: updated.bible_id,
            texto: updated.texto,
            tema: updated.tema,
            creado_en: updated.creado_en,
          },
        };
      }

      const created = await prisma.versiculos_favoritos.create({
        data: {
          user_id: userId,
          referencia: finalReference,
          usfm,
          bible_id: bible.id,
          texto: finalTexto,
          tema,
        },
      });

      return {
        duplicate: false,
        message: "Versículo guardado en favoritos exitosamente.",
        favorite: {
          id: created.id.toString(),
          referencia: created.referencia,
          usfm: created.usfm,
          bible_id: created.bible_id,
          version: bible.abbreviation,
          texto: created.texto,
          tema: created.tema,
          creado_en: created.creado_en,
        },
      };
    }

    case "delete_favorite_verse": {
      const idArg = args.id !== undefined && args.id !== null ? String(args.id).trim() : "";
      const usfmArg = args.usfm ? String(args.usfm).trim().toUpperCase() : "";
      const refArg = args.reference ? String(args.reference).trim() : "";

      if (!idArg && !usfmArg && !refArg) {
        throw new Error(
          "Debes proporcionar al menos 'id', 'usfm' (ej. 'JHN.3.16') o 'reference' (ej. 'Juan 3:16') para eliminar un favorito."
        );
      }

      let target = null;

      if (idArg && /^\d+$/.test(idArg)) {
        target = await prisma.versiculos_favoritos.findUnique({
          where: { id: BigInt(idArg) },
        });
      }

      if (!target && (usfmArg || refArg)) {
        const resolvedUsfm = usfmArg || parseReferenceToUSFM(refArg) || "";
        if (resolvedUsfm) {
          target = await prisma.versiculos_favoritos.findUnique({
            where: { user_id_usfm: { user_id: userId, usfm: resolvedUsfm } },
          });
        }
      }

      if (!target && refArg) {
        target = await prisma.versiculos_favoritos.findFirst({
          where: {
            user_id: userId,
            referencia: { equals: refArg, mode: "insensitive" },
          },
        });
      }

      if (!target || target.user_id !== userId) {
        throw new Error("Versículo favorito no encontrado en la cuenta del usuario.");
      }

      await prisma.versiculos_favoritos.delete({
        where: { id: target.id },
      });

      return {
        success: true,
        deletedFavorite: {
          id: target.id.toString(),
          referencia: target.referencia,
          usfm: target.usfm,
        },
      };
    }

    default:
      throw new Error(`Herramienta desconocida: ${name}`);
  }
}

// Procesa un mensaje JSON-RPC respetando los permisos de la clave MCP
async function handleJsonRpc(
  req: Request,
  body: any,
  user: AuthenticatedMcpUser,
) {
  const occurredAt = new Date();
  const response = await dispatchRpc(req, body ?? {}, user);
  const method = body?.method;
  if (method === "ping" || method === "notifications/initialized")
    return response;
  let action = "unknown",
    category = "other";
  let denied = false;
  if (method === "tools/call") {
    const tool = body?.params?.name;
    if (
      typeof tool === "string" &&
      Object.prototype.hasOwnProperty.call(TOOL_PERMISSION_MAP, tool)
    ) {
      action = tool;
      category = TOOL_PERMISSION_MAP[tool];
      denied = !user.permissions.includes(category);
    }
  } else if (method === "resources/read") {
    const resource = MCP_RESOURCES.find((r) => r.uri === body?.params?.uri);
    action = resource?.uri ?? "resources/read";
    category = "read";
    denied = !user.permissions.includes("read");
  } else if (["initialize", "tools/list", "resources/list"].includes(method)) {
    action = method;
    category = method === "initialize" ? "connection" : "read";
  }
  const failed =
    response?.error ||
    (response?.result as { isError?: boolean } | undefined)?.isError;
  const outcome = failed
    ? denied && body?.jsonrpc === "2.0"
      ? "denied"
      : "error"
    : "ok";
  await recordActivity(user, { action, category, outcome, occurredAt });
  return response;
}

async function recordActivity(
  user: AuthenticatedMcpUser,
  event: {
    action: string;
    category: string;
    outcome: string;
    occurredAt: Date;
  },
) {
  // Only server-defined codes. Never persist request/response data or error details.
  try {
    const userId = user.id;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      await tx.mcpActivity.create({
        data: { userId, keyId: user.keyId ?? null, ...event },
      });
      const cutoff = await tx.mcpActivity.findFirst({
        where: { userId },
        orderBy: { id: "desc" },
        skip: 500,
        select: { id: true },
      });
      if (cutoff)
        await tx.mcpActivity.deleteMany({
          where: { userId, id: { lte: cutoff.id } },
        });
    });
  } catch {
    // An executed mutation must never be repeated because logging failed.
    console.warn("No se pudo registrar la actividad MCP.");
  }
}

async function dispatchRpc(req: Request, body: any, authUser: AuthenticatedMcpUser) {
  const { jsonrpc, id, method, params } = body;
  const { id: userId, permissions, keyName } = authUser;

  if (jsonrpc !== "2.0") {
    return {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code: -32600, message: "Invalid Request: jsonrpc version must be 2.0" },
    };
  }

  try {
    switch (method) {
      case "initialize":
        return {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: "2024-11-05",
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
            },
            serverInfo: {
              name: "selapp-mcp",
              version: "1.3.0",
            },
            instructions: `Servidor MCP de Selapp (Sermones y Versículos Favoritos) autenticado para ${authUser.email} (Permisos activos: ${permissions.join(", ")}).`,
          },
        };

      case "notifications/initialized":
        return null;

      case "ping":
        return { jsonrpc: "2.0", id, result: {} };

      case "tools/list": {
        const allowedTools = getAllowedToolsForPermissions(permissions);
        return {
          jsonrpc: "2.0",
          id,
          result: {
            tools: allowedTools,
          },
        };
      }

      case "tools/call": {
        const { name, arguments: toolArgs } = params || {};
        if (!name) {
          return {
            jsonrpc: "2.0",
            id,
            error: { code: -32602, message: "Parámetro 'name' es requerido para tools/call" },
          };
        }

        const requiredPerm = TOOL_PERMISSION_MAP[name];
        if (!requiredPerm) {
          return {
            jsonrpc: "2.0",
            id,
            error: { code: -32601, message: `Herramienta desconocida: ${name}` },
          };
        }

        if (!permissions.includes(requiredPerm)) {
          return {
            jsonrpc: "2.0",
            id,
            result: {
              content: [
                {
                  type: "text",
                  text: `Permiso denegado: Tu clave MCP ('${keyName}') solo tiene permisos [${permissions.join(", ")}] y no está autorizada para ejecutar '${name}' (requiere permiso '${requiredPerm}'). Puedes activar este permiso desde Selapp en /mcp.`,
                },
              ],
              isError: true,
            },
          };
        }

        const toolResult = await executeTool(name, toolArgs || {}, userId);

        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [
              {
                type: "text",
                text: typeof toolResult === "string" ? toolResult : JSON.stringify(toolResult, null, 2),
              },
            ],
            isError: false,
          },
        };
      }

      case "resources/list":
        return {
          jsonrpc: "2.0",
          id,
          result: {
            resources: permissions.includes("read") ? MCP_RESOURCES : [],
          },
        };

      case "resources/read": {
        if (!permissions.includes("read")) {
          return {
            jsonrpc: "2.0",
            id,
            error: { code: -32000, message: "Permiso de lectura ('read') requerido." },
          };
        }

        const uri = params?.uri;
        if (uri === "sermons://recent") {
          const recent = await executeTool("list_sermons", { limit: 10 }, userId);
          return {
            jsonrpc: "2.0",
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: "application/json",
                  text: JSON.stringify(recent, null, 2),
                },
              ],
            },
          };
        }
        if (uri === "sermons://insights") {
          const insights = await executeTool("get_sermon_insights", {}, userId);
          return {
            jsonrpc: "2.0",
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: "application/json",
                  text: JSON.stringify(insights, null, 2),
                },
              ],
            },
          };
        }
        if (uri === "verses://favorites") {
          const favorites = await executeTool("list_favorite_verses", { limit: 100 }, userId);
          return {
            jsonrpc: "2.0",
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: "application/json",
                  text: JSON.stringify(favorites, null, 2),
                },
              ],
            },
          };
        }

        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Recurso no encontrado: ${uri}` },
        };
      }

      default:
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Método desconocido: ${method}` },
        };
    }
  } catch (err: any) {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        content: [
          {
            type: "text",
            text: `Error ejecutando herramienta: ${err.message || String(err)}`,
          },
        ],
        isError: true,
      },
    };
  }
}

// OPTIONS: Preflight CORS para Claude.ai y navegadores
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

// POST: Maneja peticiones JSON-RPC directas o flujo HTTP del MCP
export async function POST(request: Request) {
  const user = await authenticateAndResolveUser(request);

  if (!user) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32000,
          message:
            "No autorizado. Genera tu API Key personal en Selapp (/mcp) y envíala en la URL (?apiKey=sel_live_...) o en el header Authorization: Bearer <API_KEY>.",
        },
      },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  try {
    const body = await request.json();

    // Soporte para lotes de mensajes JSON-RPC
    if (Array.isArray(body)) {
      const results = [];
      for (const item of body) {
        const res = await handleJsonRpc(request, item, user);
        if (res !== null) results.push(res);
      }
      return NextResponse.json(results, { headers: CORS_HEADERS });
    }

    const response = await handleJsonRpc(request, body, user);
    if (response === null) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    return NextResponse.json(response, { headers: CORS_HEADERS });
  } catch (error: any) {
    console.error("Error processing MCP JSON-RPC:", error);
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: `Parse error: ${error.message || String(error)}` },
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}

// GET: Soporta SSE (Server-Sent Events) estándar para clientes MCP que usan transporte SSE,
// o devuelve status/documentación si es consultado vía navegador/REST.
export async function GET(request: Request) {
  const user = await authenticateAndResolveUser(request);

  if (!user) {
    return NextResponse.json(
      {
        error: "No autorizado",
        message:
          "Genera tu clave personal en Selapp (/mcp) y usa tu enlace dinámico (/api/mcp?apiKey=sel_live_...) o el header Authorization: Bearer <API_KEY>.",
      },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  const accept = request.headers.get("accept") || "";
  const streamRequested=accept.includes("text/event-stream");
  await recordActivity(user,{action:streamRequested?"stream":"info",category:streamRequested?"connection":"read",outcome:"ok",occurredAt:new Date()});

  // Si el cliente solicita SSE
  if (accept.includes("text/event-stream")) {
    const url = new URL(request.url);
    const postEndpoint = `${url.pathname}${url.search}`;

    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(`event: endpoint\ndata: ${postEndpoint}\n\n`));
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        ...CORS_HEADERS,
      },
    });
  }

  const allowedTools = getAllowedToolsForPermissions(user.permissions);

  // Respuesta informativa si se abre en navegador o inspecciona por GET
  return NextResponse.json(
    {
      status: "online",
      server: "selapp-mcp",
      version: "1.3.0",
      description: "Servidor MCP multi-usuario con control de permisos granulares para Selapp (Sermones y Versículos Favoritos)",
      authenticatedUser: {
        email: user.email,
        name: user.name || undefined,
        keyName: user.keyName,
        permissions: user.permissions,
      },
      endpoint: "/api/mcp",
      supportedTransports: ["HTTP JSON-RPC 2.0 (POST)", "Server-Sent Events (GET)"],
      allowedToolsCount: allowedTools.length,
      allowedTools: allowedTools.map((t) => t.name),
      resources: user.permissions.includes("read") ? MCP_RESOURCES.map((r) => r.uri) : [],
    },
    { headers: CORS_HEADERS }
  );
}

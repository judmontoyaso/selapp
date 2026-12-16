import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { BIBLE_VERSIONS, validCode, versionById } from "@/lib/youversion";
import { resolvePassage } from "@/lib/passage-provider";

export const dynamic = "force-dynamic";
const backup = [
    { book: "Juan", chapter: 3, verse: "16", bookCode: "JHN", tema: "Amor de Dios" },
    { book: "Salmos", chapter: 23, verse: "1", bookCode: "PSA", tema: "Confianza" },
    { book: "Filipenses", chapter: 4, verse: "13", bookCode: "PHP", tema: "Fortaleza" },
    { book: "Proverbios", chapter: 3, verse: "5-6", bookCode: "PRO", tema: "Confianza en Dios" },
    { book: "Romanos", chapter: 8, verse: "28", bookCode: "ROM", tema: "Propósito de Dios" },
    { book: "Mateo", chapter: 11, verse: "28", bookCode: "MAT", tema: "Descanso en Cristo" },
    { book: "Isaías", chapter: 41, verse: "10", bookCode: "ISA", tema: "No temas" }
  ];

function dayKey(date: Date) {
  return new Date(date.getTime() - 5 * 3600000).toISOString().slice(0,10);
}

async function daily(now: Date) {
  const key = dayKey(now);
  const index = Math.floor(Date.parse(key) / 86400000);
  try {
    const item = await prisma.versiculos_diarios.findFirst({
      where: { creado_en: { lte: now } }, orderBy: { creado_en: "desc" },
      select: { usfm: true, referencia: true, tema: true, bible_id: true, creado_en: true },
    });
    const version = item && versionById(item.bible_id);
    if (item && version && dayKey(item.creado_en) === key && validCode(item.usfm)) {
      return { ...await resolvePassage(version, item.usfm, item.referencia, item.tema),
        source: "n8n", date: item.creado_en.toISOString() };
    }
    const where = { libro: { not: null }, codigo_libro: { not: null }, capitulo: { not: null }, versiculo: { not: null } };
    const total = await prisma.bible_verses.count({ where });
    if (total) {
      const row = await prisma.bible_verses.findFirst({ where, skip: index % total,
        orderBy: [{ codigo_libro: "asc" }, { capitulo: "asc" }, { versiculo: "asc" }],
        select: { codigo_libro:true, libro:true, capitulo:true, versiculo:true, tema:true } });
      if (row) {
        const code = [row.codigo_libro, row.capitulo, row.versiculo].join(".");
        if (validCode(code)) return { ...await resolvePassage(BIBLE_VERSIONS.nvi, code,
          row.libro + " " + row.capitulo + ":" + row.versiculo, row.tema ?? undefined),
          book: row.libro, chapter: row.capitulo, verse: row.versiculo, date: now.toISOString(), source: "generated" };
      }
    }
  } catch { /* Si falla la agenda, utilizar una referencia estable durante el día. */ }
  const { bookCode, book, chapter, verse, tema } = backup[index % backup.length];
  return { ...await resolvePassage(BIBLE_VERSIONS.nvi, [bookCode, chapter, verse].join("."),
    book + " " + chapter + ":" + verse, tema), book, chapter, verse, source: "generated", date: now.toISOString() };
}

export async function GET() {
  return NextResponse.json(await daily(new Date()), {headers: {"Cache-Control": "private, no-store"}});
}

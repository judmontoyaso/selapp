import { verseResponse } from "@/lib/verse-response";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveVersion } from "@/lib/youversion";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get("version")?.toLowerCase();
  const bible = resolveVersion(key);
  if (key && key !== bible.key) return NextResponse.json({ error: "Versión desconocida" }, { status: 400 });

  try {
    const allVerses = await prisma.bible_verses.findMany({
      where: {
        codigo_libro: { not: null },
        capitulo: { not: null },
        versiculo: { not: null },
      },
    });

    if (allVerses.length === 0) {
      return NextResponse.json({ error: "No hay versículos disponibles" }, { status: 404 });
    }

    const randomVerse = allVerses[Math.floor(Math.random() * allVerses.length)];

    const reference = `${randomVerse.libro} ${randomVerse.capitulo}:${randomVerse.versiculo}`;
    const bookCode = randomVerse.codigo_libro || "GEN";
    const usfm = `${bookCode}.${randomVerse.capitulo}.${randomVerse.versiculo}`;

    return await verseResponse(bible, usfm, reference, randomVerse.tema ?? undefined);
  } catch (error) {
    console.error("Error getting random verse:", error);
    return NextResponse.json({ error: "Error al obtener versículo" }, { status: 500 });
  }
}

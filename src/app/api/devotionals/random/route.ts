import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verseResponse } from '@/lib/verse-response';
import { BIBLE_VERSIONS } from '@/lib/youversion';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const bookParam = searchParams.get('book');
    const chapterParam = searchParams.get('chapter');
    const verseParam = searchParams.get('verse');

    let randomVerse;

    // Si se especifican parámetros concretos, buscar ese versículo
    if (bookParam && chapterParam && verseParam) {
      randomVerse = await prisma.bible_verses.findFirst({
        where: {
          libro: bookParam,
          capitulo: parseInt(chapterParam),
          versiculo: verseParam
        }
      });

      if (!randomVerse) {
        return NextResponse.json(
          { error: 'Versículo no encontrado en la base de datos' },
          { status: 404 }
        );
      }
    } else {
      // Versículo aleatorio de la base de datos
      const allVerses = await prisma.bible_verses.findMany({
        where: {
          codigo_libro: { not: null },
          capitulo: { not: null },
          versiculo: { not: null }
        }
      }) as any[];

      if (allVerses.length === 0) {
        return NextResponse.json({ error: 'No hay versículos disponibles' }, { status: 404 });
      }

      randomVerse = allVerses[Math.floor(Math.random() * allVerses.length)];
    }

    const reference = `${randomVerse.libro} ${randomVerse.capitulo}:${randomVerse.versiculo}`;
    const bookCode = randomVerse.codigo_libro || 'GEN';
    const passageId = `${bookCode}.${randomVerse.capitulo}.${randomVerse.versiculo}`;

    return await verseResponse(BIBLE_VERSIONS.nvi, passageId, reference, randomVerse.tema);
  } catch {
    return NextResponse.json({error:"No se pudo consultar la cita"}, {status: 503});
  }
}

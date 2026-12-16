import { NextResponse } from "next/server";
import { BibleVersion, getPassage, NVI_CREDIT, readingUrl } from "./youversion";

export async function verseResponse(bible: BibleVersion, usfm: string, reference: string, tema?: string) {
  const headers = { "Cache-Control": "private, no-store" };
  const credits: Record<string, string> = {
    nvi: NVI_CREDIT,
    lbla: "1986, 1995, 1997 by The Lockman Foundation",
    nbla: "1986, 1995, 1997, 2005 by The Lockman Foundation",
  };
  const source = readingUrl(usfm, bible);
  const metadata = { reference, usfm, tema, bible_id: bible.id, version: bible.key,
    abbreviation: bible.abbreviation, translation: bible.name, source };
  if (bible.key === "ntv") {
    return NextResponse.json({ ...metadata, external_url: source }, { headers });
  }
  try {
    const passage = await getPassage(usfm, "text", bible.key);
    if (passage.content?.trim()) {
      return NextResponse.json({ ...metadata, reference: passage.reference || reference,
        text: passage.content, copyright: credits[bible.key] }, { headers });
    }
  } catch { /* No exponer respuestas del proveedor. */ }
  return NextResponse.json({ error: "Pasaje no disponible en esa versión" }, { status: 404, headers });
}

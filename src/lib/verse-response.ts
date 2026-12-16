import { NextResponse } from "next/server";
import { BibleVersion, validCode } from "./youversion";
import { resolvePassage } from "./passage-provider";

export async function verseResponse(bible: BibleVersion, usfm: string, reference: string, tema?: string) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!validCode(usfm)) return NextResponse.json({ error: "Referencia no válida" }, { status: 400, headers });
  return NextResponse.json(await resolvePassage(bible, usfm, reference, tema), { headers });
}

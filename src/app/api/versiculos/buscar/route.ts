import { verseResponse } from "@/lib/verse-response";
import { NextResponse } from "next/server";
import { parseReferenceToUSFM, resolveVersion } from "@/lib/youversion";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const key = searchParams.get("version")?.toLowerCase();
  const bible = resolveVersion(key);
  if (key && key !== bible.key) return NextResponse.json({ error: "Versión desconocida" }, { status: 400 });

  if (!q) {
    return NextResponse.json({ error: "Parámetro q requerido" }, { status: 400 });
  }

  const usfm = parseReferenceToUSFM(q.trim());
  if (!usfm) {
    return NextResponse.json(
      { error: "Referencia bíblica no reconocida. Ejemplo: Juan 3:16, Salmos 23:1" },
      { status: 400 }
    );
  }

  return verseResponse(bible, usfm, q.trim());
}

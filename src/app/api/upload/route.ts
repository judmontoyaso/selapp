import { NextResponse } from "next/server";

// No leer el multipart ni inicializar el cliente privilegiado durante la beta.
export async function POST() {
  return NextResponse.json(
    { error: "Las fotos están en pausa durante la beta. Guarda la nota sin adjuntos.", code: "PHOTOS_PAUSED" },
    { status: 403, headers: { "Cache-Control": "no-store" } }
  );
}

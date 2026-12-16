import { authorizeOwner } from "@/lib/sermon-owner";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { autoLinkBibleVerses } from "@/lib/youversion";

// POST: Crear nuevo mensaje en un sermón
// Use a loose type for the context parameter to avoid strict RouteContext typing issues
export async function POST(request: Request, context: any) {
  const params = await context.params;
  const owner = await authorizeOwner(params.id);
  if (owner instanceof NextResponse) return owner;
  let clientId: string | undefined;
  try {
    const body = await request.json();
    const { content, imageUrls } = body;
    if (body.id !== undefined) {
      if (typeof body.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.id)) {
        return NextResponse.json({ error: "Identificador inválido" }, { status: 400 });
      }
      clientId = body.id;
      const existing = await prisma.messages.findFirst({
        where: { id: body.id, sermonId: params.id }, include: { images: true }
      });
      if (existing) return NextResponse.json(existing);
    }

    if (imageUrls?.length) {
      return NextResponse.json({ error: "Las fotos están en pausa. Conserva tu nota y envíala sin adjuntos." }, { status: 403 });
    }
    if (typeof content === "string" && (content.length > 100000 || /data\s*:\s*image\//i.test(content) || /<img\b/i.test(content))) {
      return NextResponse.json({ error: "Guarda la nota sin imágenes y con un máximo de 100.000 caracteres." }, { status: 400 });
    }
    if (typeof content !== "string" || content.trim() === "") {
      return NextResponse.json(
        { error: "El contenido del mensaje es requerido" },
        { status: 400 }
      );
    }

    // Auto-detectar versículos bíblicos y anexarlos
    const processedContent = await autoLinkBibleVerses(content);

    // Obtener el número de mensajes actuales para calcular el orden
    const messageCount = await prisma.messages.count({
      where: {
        sermonId: params.id,
      },
    });

    // Crear el mensaje
    const message = await prisma.messages.create({
      data: {
        ...(clientId && { id: clientId }),
        sermonId: params.id,
        content: processedContent,
        order: messageCount,
      },
      include: {
        images: true,
      },
    });

    return NextResponse.json(message);
  } catch (error) {
    if (clientId && (error as { code?: string }).code === "P2002") {
      const existing = await prisma.messages.findFirst({
        where: { id: clientId, sermonId: params.id }, include: { images: true }
      });
      if (existing) return NextResponse.json(existing);
    }
    return NextResponse.json(
      { error: "Error al crear mensaje" },
      { status: 500 }
    );
  }
}

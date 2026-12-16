import { authorizeOwner } from "@/lib/sermon-owner";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { autoLinkBibleVerses } from "@/lib/youversion";

// PUT: Actualizar mensaje
export async function PUT(
  request: Request,
  context: any
) {
  const params = await context.params;
  const owner = await authorizeOwner(params.id);
  if (owner instanceof NextResponse) return owner;
  
  try {
    const body = await request.json();
    const { content } = body;

    if (typeof content === "string" && (content.length > 100000 || /data\s*:\s*image\//i.test(content) || /<img\b/i.test(content))) {
      return NextResponse.json({ error: "Guarda la nota sin imágenes y con un máximo de 100.000 caracteres." }, { status: 400 });
    }
    if (typeof content !== "string" || content.trim() === "") {
      return NextResponse.json(
        { error: "El contenido es requerido" },
        { status: 400 }
      );
    }

    // Auto-detectar versículos bíblicos y anexarlos
    const processedContent = await autoLinkBibleVerses(content);

    const message = await prisma.messages.update({
      where: {
        id: params.messageId, sermonId: params.id,
      },
      data: {
        content: processedContent,
      },
      include: {
        images: true,
      },
    });

    return NextResponse.json(message);
  } catch (error) {
    console.error("Error updating message:", error);
    return NextResponse.json(
      { error: "Error al actualizar mensaje" },
      { status: 500 }
    );
  }
}

// DELETE: Eliminar mensaje
export async function DELETE(
  request: Request,
  context: any
) {
  const params = await context.params;
  const owner = await authorizeOwner(params.id);
  if (owner instanceof NextResponse) return owner;
  
  try {
    await prisma.messages.delete({
      where: {
        id: params.messageId, sermonId: params.id,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting message:", error);
    return NextResponse.json(
      { error: "Error al eliminar mensaje" },
      { status: 500 }
    );
  }
}

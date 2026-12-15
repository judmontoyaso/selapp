import { cleanLabel } from "@/lib/churches";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { authorizeOwner } from "@/lib/sermon-owner";

// GET: Obtener un sermón específico con todos sus mensajes
// Use a loose type for the context parameter to avoid strict RouteContext typing issues
export async function GET(request: Request, context: any) {
  const params = await context.params;
  try {
    const auth = await authorizeOwner(params.id);
    if (auth instanceof NextResponse) return auth;

    const sermon = await prisma.sermons.findUnique({
      where: {
        id: params.id,
      },
      include: {
        messages: {
          orderBy: {
            order: "asc",
          },
          include: {
            images: true,
          },
        },
      },
    });

    return NextResponse.json(sermon);
  } catch (error) {
    console.error("Error fetching sermon:", error);
    return NextResponse.json(
      { error: "Error al obtener sermón" },
      { status: 500 }
    );
  }
}

// PUT: Actualizar sermón
export async function PUT(request: Request, context: any) {
  const params = await context.params;
  try {
    const auth = await authorizeOwner(params.id);
    if (auth instanceof NextResponse) return auth;

    const body = await request.json();
    const { title, pastor, date } = body;
    if ("pastor" in body && (typeof pastor !== "string" || !pastor.trim())) {
      return NextResponse.json({error:"Indica el predicador"}, {status:400});
    }
    const series=body.series==null||body.series===""?null:cleanLabel(body.series);
    if(body.series!=null&&body.series!==""&&!series)return NextResponse.json({error:"Serie inválida"},{status:400});
    const church = body.church == null ? null : cleanLabel(body.church);
    if (body.church != null && !church) return NextResponse.json({error:"Iglesia inválida"}, {status:400});

    const sermon = await prisma.sermons.update({
      where: {
        id: params.id,
      },
      data: {
        ...("series" in body && {series}),
        ...("church" in body && { church }),
        ...(title && { title }),
        ...(pastor && { pastor: pastor.trim() }),
        ...(date && { date: new Date(date) }),
      },
    });

    return NextResponse.json(sermon);
  } catch (error) {
    console.error("Error updating sermon:", error);
    return NextResponse.json(
      { error: "Error al actualizar sermón" },
      { status: 500 }
    );
  }
}

// PATCH: Actualizar sermón (alternativa a PUT)
export async function PATCH(request: Request, context: any) {
  return PUT(request, context);
}

// DELETE: Eliminar sermón
export async function DELETE(request: Request, context: any) {
  const params = await context.params;
  try {
    const auth = await authorizeOwner(params.id);
    if (auth instanceof NextResponse) return auth;

    await prisma.sermons.delete({
      where: {
        id: params.id,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting sermon:", error);
    return NextResponse.json(
      { error: "Error al eliminar sermón" },
      { status: 500 }
    );
  }
}

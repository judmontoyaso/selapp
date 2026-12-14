import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";

// Verifica sesión y que el sermón pertenezca al usuario autenticado.
// Devuelve el userId o una respuesta de error lista para retornar.
export async function authorizeOwner(sermonId: string): Promise<{ userId: string } | NextResponse> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email, id: (session.user as {id?:string}).id },
    select: { id: true },
  });
  if (!user) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }

  const sermon = await prisma.sermons.findUnique({
    where: { id: sermonId },
    select: { userId: true },
  });
  if (!sermon || sermon.userId !== user.id) {
    // 404 también cuando no es el dueño para no revelar que el id existe
    return NextResponse.json({ error: "Sermón no encontrado" }, { status: 404 });
  }

  return { userId: user.id };
}

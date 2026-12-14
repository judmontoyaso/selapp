import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const id = (session?.user as { id?: string } | undefined)?.id;
    if (!id || !session?.user?.email) {
      return NextResponse.json({ error: "Inicia sesión de nuevo." }, { status: 401 });
    }
    const body = await request.json().catch(() => null);
    if (body?.confirm !== true || typeof body.password !== "string" || !body.password) {
      return NextResponse.json({ error: "Confirma la eliminación." }, { status: 400 });
    }
    const user = await prisma.user.findUnique({
      where: { id, email: session.user.email },
      select: { password: true, email: true },
    });
    if (!user?.password || !(await bcrypt.compare(body.password, user.password))) {
      return NextResponse.json({ error: "Revisa tu contraseña." }, { status: 403 });
    }

    // Prisma cascades from User to sermons, messages, image records and personal data.
    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({ where: { email: user.email } }),
      prisma.verificationToken.deleteMany({ where: { identifier: user.email } }),
      prisma.user.delete({ where: { id, email: user.email, password: user.password } }),
    ]);
    return NextResponse.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "No se pudo eliminar la cuenta." }, { status: 500 });
  }
}

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
export async function GET() {
  const email = (await getServerSession(authOptions))?.user?.email;
  const user = email
    ? await prisma.user.findUnique({ where: { email }, select: { id: true } })
    : null;
  if (!user)
    return NextResponse.json({ error: "Inicia sesión" }, { status: 401 });
  const rows = await prisma.sermons.findMany({
    where: { userId: user.id, series: { not: null } },
    select: { pastor: true, series: true, church: true },
    distinct: ["church", "pastor", "series"],
    orderBy: { series: "asc" },
  });
  return NextResponse.json(rows, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

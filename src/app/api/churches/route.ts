import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { cleanLabel, keyOf } from "@/lib/churches";

const select = {
  name: true,
  preachers: true,
  preferred: true,
  isDefault: true,
} as const;
async function owner() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;
  return prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
}
const unauthorized = () =>
  NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
const invalid = () =>
  NextResponse.json(
    { error: "Revisa la iglesia y el predicador seleccionados." },
    { status: 400 },
  );

export async function GET() {
  const user = await owner();
  if (!user) return unauthorized();
  const churches = await prisma.church.findMany({
    where: { userId: user.id },
    select,
    orderBy: { name: "asc" },
  });
  return NextResponse.json(
    { churches },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const user = await owner();
  if (!user) return unauthorized();
  const body = await request.json().catch(() => null);
  const name = cleanLabel(body?.church);
  const speaker = cleanLabel(body?.preacher);
  const action = body?.action;
  if (
    !["church", "preacher", "defaultChurch", "defaultPreacher"].includes(
      action,
    ) ||
    (!name && !(action === "defaultChurch" && body.church === "")) ||
    (!speaker &&
      (action === "preacher" ||
        (action === "defaultPreacher" && body.preacher !== "")))
  )
    return invalid();

  const userId = user.id;
  const where = { userId_key: { userId, key: keyOf(name) } };
  // Serialize updates per account, including simultaneous Android and web edits.
  const churches = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const current = await tx.church.findUnique({ where });
    if (action === "church") {
      if (!current)
        await tx.church.create({ data: { userId, key: keyOf(name), name } });
    } else if (action === "defaultChurch") {
      if (name && !current) return null;
      await tx.church.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
      if (current) await tx.church.update({ where, data: { isDefault: true } });
    } else {
      if (!current) return null;
      const found = current.preachers.find((p) => keyOf(p) === keyOf(speaker));
      if (action === "preacher") {
        if (!found)
          await tx.church.update({
            where,
            data: { preachers: { push: speaker } },
          });
      } else {
        if (speaker && !found) return null;
        await tx.church.update({ where, data: { preferred: found ?? null } });
      }
    }
    return tx.church.findMany({
      where: { userId },
      select,
      orderBy: { name: "asc" },
    });
  });
  return churches ? NextResponse.json({ churches }) : invalid();
}

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

async function owner() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;
  return prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
}
const denied = () =>
  NextResponse.json({ error: "Inicia sesión" }, { status: 401 });
export async function GET() {
  const user = await owner();
  if (!user) return denied();
  const rows = await prisma.sermons.findMany({
    where: { userId: user.id },
    orderBy: { date: "desc" },
    select: {
      id: true,
      title: true,
      date: true,
      church: true,
      series: true,
      pastor: true,
      reflection: true,
    },
  });
  return NextResponse.json(rows, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function PUT(req: Request) {
  const user = await owner();
  if (!user) return denied();
  const body = await req.json().catch(() => null);
  if (
    typeof body?.sermonId !== "string" ||
    typeof body.text !== "string" ||
    body.text.length > 10000 ||
    !Array.isArray(body.tags) ||
    body.tags.length > 20 ||
    body.tags.some((t: unknown) => typeof t !== "string" || t.length > 50)
  ) {
    return NextResponse.json(
      { error: "Revisa la reflexión y los temas" },
      { status: 400 },
    );
  }
  const sermonId: string = body.sermonId;
  const tags = Array.from(
    new Set<string>(
      body.tags.map((t: string) => t.trim().toLowerCase()).filter(Boolean),
    ),
  );
  const text = body.text.trim();
  const editingStep = "step" in body;
  const step = typeof body.step === "string" ? body.step.trim() : "";
  const due = step ? (body.due ?? null) : null;
  const done = Boolean(step && body.done === true);
  if (
    editingStep &&
    (typeof body.step !== "string" ||
      step.length > 240 ||
      (body.done !== undefined && typeof body.done !== "boolean") ||
      (due !== null &&
        (typeof due !== "string" ||
          !/^20\d{2}-\d{2}-\d{2}$/.test(due) ||
          !Number.isFinite(Date.parse(due)) ||
          new Date(due).toISOString().slice(0, 10) !== due)))
  ) {
    return NextResponse.json(
      { error: "Revisa el paso y su fecha" },
      { status: 400 },
    );
  }
  const found = await prisma.$transaction(async (tx) => {
    const sermon = await tx.sermons.findUnique({
      where: { id: sermonId, userId: user.id },
      select: { id: true },
    });
    if (!sermon) return false;
    const previous = editingStep
      ? null
      : await tx.sermonReflection.findUnique({ where: { sermonId } });
    if (!text && !tags.length && !step && !previous?.step) {
      await tx.sermonReflection.deleteMany({ where: { sermonId } });
      return { sermonId, text, tags, step: "", done: false, due: null };
    }
    return tx.sermonReflection.upsert({
      where: { sermonId },
      create: { sermonId, text, tags, step, done, due },
      update: { text, tags, ...(editingStep ? { step, done, due } : {}) },
    });
  });
  if (!found)
    return NextResponse.json(
      { error: "Sermón no disponible" },
      { status: 404 },
    );
  return NextResponse.json(found);
}

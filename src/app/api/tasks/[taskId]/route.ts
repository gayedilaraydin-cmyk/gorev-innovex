import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseTaskInput, resolveActor } from '@/lib/task-input';
import { serializeTask, TASK_INCLUDE } from '@/lib/tasks';

interface RouteParams {
  params: Promise<{ taskId: string }>;
}

export async function PATCH(request: Request, { params }: RouteParams) {
  if (!(await resolveActor(request))) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 });
  const { taskId } = await params;
  const existing = await prisma.task.findUnique({ where: { id: taskId } });
  if (!existing) return NextResponse.json({ error: 'Görev bulunamadı.' }, { status: 404 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = await parseTaskInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const task = await prisma.task.update({ where: { id: taskId }, data: parsed.data, include: TASK_INCLUDE });
  return NextResponse.json({ task: serializeTask(task) });
}

export async function DELETE(request: Request, { params }: RouteParams) {
  if (!(await resolveActor(request))) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 });
  const { taskId } = await params;
  const existing = await prisma.task.findUnique({ where: { id: taskId } });
  if (!existing) return NextResponse.json({ error: 'Görev bulunamadı.' }, { status: 404 });
  await prisma.task.delete({ where: { id: taskId } });
  return new NextResponse(null, { status: 204 });
}

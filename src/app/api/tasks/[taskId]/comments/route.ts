import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveActor } from '@/lib/task-input';
import { serializeComment } from '@/lib/tasks';

export async function POST(request: Request, { params }: { params: Promise<{ taskId: string }> }) {
  const actor = await resolveActor(request);
  if (!actor) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 });

  const { taskId } = await params;
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) return NextResponse.json({ error: 'Görev bulunamadı.' }, { status: 404 });

  const body = (await request.json().catch(() => null)) as { body?: unknown } | null;
  const commentBody = typeof body?.body === 'string' ? body.body.trim() : '';
  if (!commentBody || commentBody.length > 2000) {
    return NextResponse.json({ error: 'Geçerli bir yorum metni gerekli.' }, { status: 400 });
  }

  const comment = await prisma.comment.create({
    data: { taskId, body: commentBody, authorId: actor.memberId },
    include: { author: true },
  });
  return NextResponse.json({ comment: serializeComment(comment) }, { status: 201 });
}

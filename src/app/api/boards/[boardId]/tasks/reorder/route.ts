import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isApiTaskStatus, STATUS_FROM_API, type ApiTaskStatus } from '@/lib/tasks';

interface RouteParams {
  params: Promise<{ boardId: string }>;
}

interface ReorderUpdate {
  taskId: string;
  status: ApiTaskStatus;
  order: number;
}

function isReorderUpdate(value: unknown): value is ReorderUpdate {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.taskId === 'string' &&
    isApiTaskStatus(v.status) &&
    typeof v.order === 'number' &&
    Number.isInteger(v.order)
  );
}

// Kartları sürükleyip bırakınca sütun içi manuel sırayı (ve gerekirse
// statüyü) tek seferde günceller — sahip görevlerini istediği sıraya
// koyabilsin diye.
export async function POST(request: Request, { params }: RouteParams) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 });
  }

  const { boardId } = await params;
  const body = (await request.json().catch(() => null)) as { updates?: unknown } | null;
  const updates = Array.isArray(body?.updates) ? body.updates : null;
  if (!updates || updates.length === 0 || !updates.every(isReorderUpdate)) {
    return NextResponse.json({ error: 'Geçersiz sıralama verisi.' }, { status: 400 });
  }

  const taskIds = updates.map((u) => u.taskId);
  const existing = await prisma.task.findMany({
    where: { id: { in: taskIds }, boardId },
    select: { id: true },
  });
  if (existing.length !== taskIds.length) {
    return NextResponse.json({ error: 'Bazı görevler bulunamadı.' }, { status: 404 });
  }

  await prisma.$transaction(
    updates.map((u) =>
      prisma.task.update({
        where: { id: u.taskId },
        data: { status: STATUS_FROM_API[u.status], order: u.order },
      }),
    ),
  );

  return new NextResponse(null, { status: 204 });
}

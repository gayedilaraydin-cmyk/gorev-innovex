import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseTaskInput, resolveActor } from '@/lib/task-input';
import { serializeTask, TASK_INCLUDE } from '@/lib/tasks';
import { loadWorkspaceTasks } from '@/lib/workspace';

// Kişi bazlı ana ekranın veri kaynağı. Oturumla (panel) ya da API
// anahtarıyla (Claude) erişilebilir.
export async function GET(request: Request) {
  if (!(await resolveActor(request))) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 });
  const tasks = await loadWorkspaceTasks();
  return NextResponse.json({ tasks });
}

// Görev/toplantı oluşturma. Claude için alanlar isimle de verilebilir:
// { "title": "...", "assignee": "Hakan", "reviewer": "Gaye", "board": "Aph",
//   "plannedFor": "2026-12-05", "dueDate": "2026-12-10", "kind": "meeting",
//   "plannedAt": "2026-12-05T14:00:00+03:00", "priority": "urgent" }
export async function POST(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.title !== 'string' || !body.title.trim()) {
    return NextResponse.json({ error: 'Geçerli bir görev başlığı gerekli.' }, { status: 400 });
  }
  const parsed = await parseTaskInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const data = parsed.data;
  // Kişi belirtilmediyse görev, oluşturanın kendisine atanır.
  if (data.assigneeId === undefined) data.assigneeId = actor.memberId;

  const task = await prisma.task.create({
    data: {
      ...data,
      title: data.title as string,
      source: actor.viaApiKey ? 'AI' : 'MANUAL',
      createdById: actor.memberId,
    },
    include: TASK_INCLUDE,
  });

  return NextResponse.json({ task: serializeTask(task) }, { status: 201 });
}

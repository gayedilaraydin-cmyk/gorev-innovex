import type { Prisma } from '@prisma/client';
import { getSessionMemberId, isAuthenticated, isValidApiKey } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isApiTaskPriority, isApiTaskStatus, PRIORITY_FROM_API, STATUS_FROM_API } from '@/lib/tasks';

export interface RequestActor {
  viaSession: boolean;
  viaApiKey: boolean;
  memberId: string | null;
}

// Panelden (oturum) ya da Claude'dan (API anahtarı) gelen isteği tanır.
// API anahtarıyla gelen istekler "Claude" kişisi adına sayılır.
export async function resolveActor(request: Request): Promise<RequestActor | null> {
  const viaSession = await isAuthenticated();
  const viaApiKey = !viaSession && isValidApiKey(request.headers.get('authorization'));
  if (!viaSession && !viaApiKey) return null;
  const memberId = viaSession ? await getSessionMemberId() : await claudeMemberId();
  return { viaSession, viaApiKey, memberId };
}

async function claudeMemberId(): Promise<string | null> {
  const claude = await prisma.member.findFirst({ where: { isBot: true }, orderBy: { createdAt: 'asc' } });
  return claude?.id ?? null;
}

// Kişi referansı: id ya da isim (büyük/küçük harf duyarsız). Claude'un
// "Hakan'a ata" diyebilmesi için isimle de çalışır.
async function resolveMemberRef(value: unknown): Promise<string | null | undefined> {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const byId = await prisma.member.findUnique({ where: { id: value } });
  if (byId) return byId.id;
  const byName = await prisma.member.findFirst({ where: { name: { equals: value.trim(), mode: 'insensitive' } } });
  return byName ? byName.id : undefined;
}

async function resolveBoardRef(value: unknown): Promise<string | null | undefined> {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const byId = await prisma.board.findUnique({ where: { id: value } });
  if (byId) return byId.id;
  const byName = await prisma.board.findFirst({ where: { name: { equals: value.trim(), mode: 'insensitive' } } });
  return byName ? byName.id : undefined;
}

// "YYYY-MM-DD" -> o günün UTC gece yarısı (tüm gün); tam ISO -> olduğu gibi.
function parseDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00.000Z`) : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

// Düz değerli alanlar — hem create hem update'e doğrudan verilebilir.
export type TaskFields = Partial<Prisma.TaskUncheckedCreateInput>;

export type TaskInputResult =
  | { ok: true; data: TaskFields }
  | { ok: false; error: string };

// Hem oluşturma hem güncelleme için ortak doğrulama. Gönderilmeyen alanlar
// dokunulmadan bırakılır.
export async function parseTaskInput(body: Record<string, unknown> | null): Promise<TaskInputResult> {
  const data: TaskFields = {};
  if (!body) return { ok: true, data };

  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 200) return { ok: false, error: 'Geçerli bir görev başlığı gerekli.' };
    data.title = title;
  }
  if (body.description !== undefined) {
    data.description = typeof body.description === 'string' && body.description.trim() ? body.description.trim() : null;
  }
  if (body.status !== undefined) {
    if (!isApiTaskStatus(body.status)) return { ok: false, error: 'Geçersiz durum.' };
    data.status = STATUS_FROM_API[body.status];
  }
  if (body.priority !== undefined) {
    if (body.priority !== null && body.priority !== '' && !isApiTaskPriority(body.priority)) {
      return { ok: false, error: 'Geçersiz öncelik.' };
    }
    data.priority = isApiTaskPriority(body.priority) ? PRIORITY_FROM_API[body.priority] : null;
  }
  if (body.kind !== undefined) {
    if (body.kind !== 'task' && body.kind !== 'meeting') return { ok: false, error: 'Geçersiz tür.' };
    data.kind = body.kind === 'meeting' ? 'MEETING' : 'TASK';
  }
  if (body.color !== undefined) {
    if (body.color !== null && body.color !== '' && !(typeof body.color === 'string' && HEX_COLOR.test(body.color))) {
      return { ok: false, error: 'Geçersiz renk.' };
    }
    data.color = typeof body.color === 'string' && body.color ? body.color : null;
  }
  if (body.flagged !== undefined) data.flagged = body.flagged === true;
  if (body.plannedAllDay !== undefined) data.plannedAllDay = body.plannedAllDay !== false;

  // `plannedFor` (Claude için okunaklı takma ad) ya da `plannedAt`.
  const plannedRaw = body.plannedAt !== undefined ? body.plannedAt : body.plannedFor;
  const planned = parseDate(plannedRaw);
  if (plannedRaw !== undefined && planned === undefined) return { ok: false, error: 'Geçersiz plan tarihi.' };
  if (planned !== undefined) {
    data.plannedAt = planned;
    if (body.plannedAllDay === undefined && typeof plannedRaw === 'string') {
      data.plannedAllDay = /^\d{4}-\d{2}-\d{2}$/.test(plannedRaw);
    }
  }
  const due = parseDate(body.dueDate);
  if (body.dueDate !== undefined && due === undefined) return { ok: false, error: 'Geçersiz son tarih.' };
  if (due !== undefined) data.dueDate = due;

  const assignee = await resolveMemberRef(body.assigneeId ?? body.assignee);
  if ((body.assigneeId ?? body.assignee) !== undefined && assignee === undefined) {
    return { ok: false, error: 'Atanacak kişi bulunamadı.' };
  }
  if (assignee !== undefined) data.assigneeId = assignee;

  const reviewer = await resolveMemberRef(body.reviewerId ?? body.reviewer);
  if ((body.reviewerId ?? body.reviewer) !== undefined && reviewer === undefined) {
    return { ok: false, error: 'Kontrol edecek kişi bulunamadı.' };
  }
  if (reviewer !== undefined) data.reviewerId = reviewer;

  const board = await resolveBoardRef(body.boardId ?? body.board);
  if ((body.boardId ?? body.board) !== undefined && board === undefined) {
    return { ok: false, error: 'Marka bulunamadı.' };
  }
  if (board !== undefined) data.boardId = board;

  return { ok: true, data };
}

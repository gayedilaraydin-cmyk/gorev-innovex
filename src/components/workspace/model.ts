import type { ApiMember, ApiTask } from '@/lib/tasks';
import { isUrgentPriority } from '@/lib/ui-labels';
import { dueKey, effectiveKey, plannedKey, timeOf } from '@/components/workspace/dates';

export const ALL = 'all';

export type View = 'today' | 'upcoming' | 'review' | 'claude' | 'all' | 'done' | `day:${string}`;

export interface BoardOption {
  id: string;
  name: string;
}

export const TASK_COLORS = ['#ef3350', '#f59e0b', '#16a34a', '#0d9488', '#2563eb', '#7c3aed', '#db2777', '#6b7280'];

export function isOpen(task: ApiTask): boolean {
  return task.status !== 'done' && task.status !== 'cancelled';
}

export function isUrgent(task: ApiTask): boolean {
  return task.priority !== null && isUrgentPriority(task.priority);
}

// Bir görev seçili kişinin ekranında görünür mü?
export function isRelated(task: ApiTask, scope: string): boolean {
  if (scope === ALL) return true;
  return (
    task.assigneeId === scope || task.reviewerId === scope || (!task.assigneeId && task.createdById === scope)
  );
}

export function isOverdue(task: ApiTask, today: string): boolean {
  if (!isOpen(task)) return false;
  const due = dueKey(task);
  return due !== null && due < today;
}

// Saatli toplantılar önce (saat sırasıyla), sonra işaretli, acil, kalanlar.
export function compareTasks(a: ApiTask, b: ApiTask): number {
  const ta = timeOf(a);
  const tb = timeOf(b);
  if (ta && tb) return ta.localeCompare(tb);
  if (ta) return -1;
  if (tb) return 1;
  if (a.flagged !== b.flagged) return a.flagged ? -1 : 1;
  if (isUrgent(a) !== isUrgent(b)) return isUrgent(a) ? -1 : 1;
  return a.createdAt.localeCompare(b.createdAt);
}

export interface TaskGroup {
  key: string;
  label: string;
  tone?: 'danger' | 'muted';
  tasks: ApiTask[];
  // Grup başlığı zaten günü söylüyorsa satırda tekrar gösterme.
  dayKey?: string;
  collapsed?: boolean;
}

export function claudeId(members: ApiMember[]): string | null {
  return members.find((m) => m.isBot)?.id ?? null;
}

export function inToday(task: ApiTask, today: string): boolean {
  const p = plannedKey(task);
  const d = dueKey(task);
  return (p !== null && p <= today) || (d !== null && d <= today) || (p === null && d === null && task.flagged);
}

export function isLate(task: ApiTask, today: string): boolean {
  const p = plannedKey(task);
  const d = dueKey(task);
  return (d !== null && d < today) || (p !== null && p < today && (d === null || d < today));
}

export function inUpcoming(task: ApiTask, today: string): boolean {
  const k = effectiveKey(task);
  return k !== null && k > today && !inToday(task, today);
}

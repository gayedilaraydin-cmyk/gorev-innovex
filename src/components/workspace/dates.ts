import type { ApiTask } from '@/lib/tasks';

// Gün anahtarları tarayıcının yerel saatine göre "YYYY-MM-DD".

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

export function keyOfDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dateOfKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey(): string {
  return keyOfDate(new Date());
}

export function addDays(key: string, n: number): string {
  const d = dateOfKey(key);
  d.setDate(d.getDate() + n);
  return keyOfDate(d);
}

// Haftanın pazartesisi.
export function weekStart(key: string): string {
  const d = dateOfKey(key);
  const offset = (d.getDay() + 6) % 7;
  return addDays(key, -offset);
}

export function plannedKey(task: ApiTask): string | null {
  if (!task.plannedAt) return null;
  return task.plannedAllDay ? task.plannedAt.slice(0, 10) : keyOfDate(new Date(task.plannedAt));
}

export function dueKey(task: ApiTask): string | null {
  return task.dueDate ? task.dueDate.slice(0, 10) : null;
}

// Görevin takvimde/gruplamada kullanılacak günü: plan günü, yoksa son tarih.
export function effectiveKey(task: ApiTask): string | null {
  return plannedKey(task) ?? dueKey(task);
}

export function timeOf(task: ApiTask): string | null {
  if (!task.plannedAt || task.plannedAllDay) return null;
  const d = new Date(task.plannedAt);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const WEEKDAY = new Intl.DateTimeFormat('tr-TR', { weekday: 'long' });
const WEEKDAY_SHORT = new Intl.DateTimeFormat('tr-TR', { weekday: 'short' });
const DAY_MONTH = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' });
const MONTH_YEAR = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' });

export function shortDay(key: string): string {
  return WEEKDAY_SHORT.format(dateOfKey(key));
}

export function dayMonth(key: string): string {
  return DAY_MONTH.format(dateOfKey(key));
}

export function monthYear(key: string): string {
  return MONTH_YEAR.format(dateOfKey(key));
}

// "Bugün", "Yarın", "Dün" ya da "Cuma, 5 Ara".
export function relativeDayLabel(key: string, today = todayKey()): string {
  if (key === today) return 'Bugün';
  if (key === addDays(today, 1)) return 'Yarın';
  if (key === addDays(today, -1)) return 'Dün';
  const label = `${WEEKDAY.format(dateOfKey(key))}, ${DAY_MONTH.format(dateOfKey(key))}`;
  return label.charAt(0).toLocaleUpperCase('tr-TR') + label.slice(1);
}

export function shortRelative(key: string, today = todayKey()): string {
  if (key === today) return 'Bugün';
  if (key === addDays(today, 1)) return 'Yarın';
  if (key === addDays(today, -1)) return 'Dün';
  return DAY_MONTH.format(dateOfKey(key));
}

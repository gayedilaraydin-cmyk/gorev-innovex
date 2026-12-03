'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { ApiTask } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import { addDays, dateOfKey, dueKey, monthYear, plannedKey, shortDay, timeOf, weekStart } from '@/components/workspace/dates';
import { compareTasks, isOpen } from '@/components/workspace/model';

interface WeekCalendarProps {
  tasks: ApiTask[];
  today: string;
  selectedDay: string | null;
  onSelectDay: (key: string) => void;
  onOpenTask: (id: string) => void;
}

const MAX_ITEMS = 4;

export function WeekCalendar({ tasks, today, selectedDay, onSelectDay, onOpenTask }: WeekCalendarProps) {
  const [offset, setOffset] = useState(0);
  const start = addDays(weekStart(today), offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  const byDay = useMemo(() => {
    const map = new Map<string, { task: ApiTask; deadline: boolean }[]>();
    for (const task of tasks) {
      const p = plannedKey(task);
      const d = dueKey(task);
      if (p) map.set(p, [...(map.get(p) ?? []), { task, deadline: false }]);
      if (d && d !== p) map.set(d, [...(map.get(d) ?? []), { task, deadline: true }]);
    }
    for (const list of map.values()) list.sort((a, b) => compareTasks(a.task, b.task));
    return map;
  }, [tasks]);

  return (
    <div className="rounded-xl border border-border bg-surface shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h3 className="font-display text-sm font-semibold capitalize text-ink-900">{monthYear(addDays(start, 3))}</h3>
        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="icon" onClick={() => setOffset((o) => o - 1)} aria-label="Önceki hafta">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setOffset(0)} className="px-2.5">
            Bu hafta
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setOffset((o) => o + 1)} aria-label="Sonraki hafta">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <ul className="divide-y divide-border">
        {days.map((key) => {
          const items = byDay.get(key) ?? [];
          const isToday = key === today;
          const selected = key === selectedDay;
          return (
            <li key={key}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelectDay(key)}
                onKeyDown={(e) => e.key === 'Enter' && onSelectDay(key)}
                className={cn(
                  'flex cursor-pointer gap-3 px-4 py-2.5 hover:bg-surface-2',
                  selected && 'bg-accent-soft/60 hover:bg-accent-soft',
                )}
              >
                <div className="w-9 shrink-0 text-center">
                  <div className={cn('text-[10px] uppercase tracking-wide', isToday ? 'text-accent' : 'text-ink-400')}>
                    {shortDay(key)}
                  </div>
                  <div
                    className={cn(
                      'mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold',
                      isToday ? 'bg-accent text-accent-ink' : 'text-ink-900',
                    )}
                  >
                    {dateOfKey(key).getDate()}
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-1 py-0.5">
                  {items.length === 0 && <p className="pt-1.5 text-xs text-ink-400/70">—</p>}
                  {items.slice(0, MAX_ITEMS).map(({ task, deadline }) => {
                    const time = timeOf(task);
                    return (
                      <button
                        key={`${task.id}-${deadline}`}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenTask(task.id);
                        }}
                        className={cn(
                          'flex w-full items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-left text-xs hover:bg-surface',
                          !isOpen(task) && 'text-ink-400 line-through',
                          task.kind === 'meeting' ? 'bg-pending-soft text-pending' : 'text-ink-700',
                        )}
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: task.color ?? (task.kind === 'meeting' ? 'var(--pending)' : 'var(--ink-400)') }}
                        />
                        {time && <span className="font-semibold">{time}</span>}
                        {deadline && <span className="font-medium text-danger">Son gün:</span>}
                        <span className="truncate">{task.title}</span>
                      </button>
                    );
                  })}
                  {items.length > MAX_ITEMS && (
                    <p className="px-1.5 text-[11px] text-ink-400">+{items.length - MAX_ITEMS} daha</p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

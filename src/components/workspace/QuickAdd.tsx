'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckSquare, Loader2, Plus, Video } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { ApiMember } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type { BoardOption } from '@/components/workspace/model';

export interface QuickAddInput {
  title: string;
  kind: 'task' | 'meeting';
  assigneeId: string | null;
  boardId: string | null;
  plannedAt: string | null;
  plannedAllDay: boolean;
  priority: 'urgent' | null;
}

interface QuickAddProps {
  members: ApiMember[];
  boards: BoardOption[];
  defaultAssigneeId: string | null;
  defaultDay: string;
  onAdd: (input: QuickAddInput) => Promise<void>;
}

const pill =
  'h-8 rounded-full border border-border bg-surface px-3 text-xs text-ink-700 hover:bg-surface-2 focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]/40';

export function QuickAdd({ members, boards, defaultAssigneeId, defaultDay, onAdd }: QuickAddProps) {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'task' | 'meeting'>('task');
  const [assigneeId, setAssigneeId] = useState(defaultAssigneeId ?? '');
  const [boardId, setBoardId] = useState('');
  const [day, setDay] = useState(defaultDay);
  const [time, setTime] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => setAssigneeId(defaultAssigneeId ?? ''), [defaultAssigneeId]);
  useEffect(() => setDay(defaultDay), [defaultDay]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const timed = Boolean(day && time);
      await onAdd({
        title: title.trim(),
        kind,
        assigneeId: assigneeId || null,
        boardId: boardId || null,
        plannedAt: !day ? null : timed ? new Date(`${day}T${time}`).toISOString() : day,
        plannedAllDay: !timed,
        priority: urgent ? 'urgent' : null,
      });
      setTitle('');
      setTime('');
      setUrgent(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-surface p-2 shadow-[var(--shadow-card)] focus-within:border-accent/50"
    >
      <div className="flex items-center gap-2 px-1.5">
        {kind === 'meeting' ? <Video className="h-4 w-4 text-pending" /> : <Plus className="h-4 w-4 text-ink-400" />}
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={kind === 'meeting' ? 'Toplantı ekle…' : 'Görev ekle… (Enter)'}
          className="h-10 min-w-0 flex-1 bg-transparent text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none"
        />
        <Button type="submit" variant="primary" size="sm" disabled={saving || !title.trim()}>
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Ekle'}
        </Button>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 border-t border-border px-1 pt-2">
        <div className="flex items-center rounded-full bg-surface-2 p-0.5">
          <button
            type="button"
            onClick={() => setKind('task')}
            className={cn('inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs', kind === 'task' ? 'bg-surface font-medium text-ink-900 shadow-sm' : 'text-ink-600')}
          >
            <CheckSquare className="h-3.5 w-3.5" /> Görev
          </button>
          <button
            type="button"
            onClick={() => setKind('meeting')}
            className={cn('inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs', kind === 'meeting' ? 'bg-surface font-medium text-ink-900 shadow-sm' : 'text-ink-600')}
          >
            <Video className="h-3.5 w-3.5" /> Toplantı
          </button>
        </div>
        <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={pill} aria-label="Kime">
          <option value="">Atanmamış</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <select value={boardId} onChange={(e) => setBoardId(e.target.value)} className={pill} aria-label="Marka">
          <option value="">Markasız</option>
          {boards.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={pill} aria-label="Gün" />
        {(kind === 'meeting' || time) && (
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={pill} aria-label="Saat" />
        )}
        <button
          type="button"
          onClick={() => setUrgent((u) => !u)}
          className={cn(pill, 'inline-flex items-center gap-1', urgent && 'border-danger bg-danger-soft text-danger')}
        >
          <AlertCircle className="h-3.5 w-3.5" /> Acil
        </button>
      </div>
    </form>
  );
}

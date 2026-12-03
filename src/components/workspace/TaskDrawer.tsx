'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { CheckSquare, Loader2, Send, Sparkles, Star, Trash2, Video, X } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import type { ApiMember, ApiTask, ApiTaskPriority, ApiTaskStatus } from '@/lib/tasks';
import { PRIORITY_LABEL, PRIORITY_ORDER, STATUS_LABEL, STATUS_ORDER, formatDateTime } from '@/lib/ui-labels';
import { cn } from '@/lib/utils';
import { dueKey, plannedKey, timeOf } from '@/components/workspace/dates';
import { TASK_COLORS, type BoardOption } from '@/components/workspace/model';

export type TaskPatch = Record<string, unknown>;

interface TaskDrawerProps {
  task: ApiTask;
  members: ApiMember[];
  boards: BoardOption[];
  onClose: () => void;
  onPatch: (patch: TaskPatch) => void;
  onDelete: () => void;
  onAddComment: (body: string) => Promise<void>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] items-center gap-3">
      <span className="text-xs font-medium text-ink-600">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function TaskDrawer({ task, members, boards, onClose, onPatch, onDelete, onAddComment }: TaskDrawerProps) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [planDate, setPlanDate] = useState(plannedKey(task) ?? '');
  const [planTime, setPlanTime] = useState(timeOf(task) ?? '');
  const [commentBody, setCommentBody] = useState('');
  const [posting, setPosting] = useState(false);

  // Başka biri (ya da yenileme) görevi değiştirirse alanları eşitle.
  useEffect(() => setTitle(task.title), [task.title]);
  useEffect(() => setDescription(task.description ?? ''), [task.description]);
  useEffect(() => {
    setPlanDate(plannedKey(task) ?? '');
    setPlanTime(timeOf(task) ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.plannedAt, task.plannedAllDay]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const creator = task.createdById ? members.find((m) => m.id === task.createdById) : undefined;
  const meeting = task.kind === 'meeting';

  function savePlan(date: string, time: string) {
    if (!date) {
      onPatch({ plannedAt: null, plannedAllDay: true });
    } else if (time) {
      onPatch({ plannedAt: new Date(`${date}T${time}`).toISOString(), plannedAllDay: false });
    } else {
      onPatch({ plannedAt: date, plannedAllDay: true });
    }
  }

  async function handleComment(event: { preventDefault(): void }) {
    event.preventDefault();
    if (!commentBody.trim()) return;
    setPosting(true);
    try {
      await onAddComment(commentBody.trim());
      setCommentBody('');
    } finally {
      setPosting(false);
    }
  }

  const memberOptions = members.map((m) => (
    <option key={m.id} value={m.id}>
      {m.name}
    </option>
  ));

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-ink-900/25" onClick={onClose} aria-hidden="true" />
      <aside className="relative flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-[var(--shadow-raised)]">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-1 rounded-full bg-surface-2 p-0.5">
            <button
              type="button"
              onClick={() => onPatch({ kind: 'task' })}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
                !meeting ? 'bg-surface text-ink-900 shadow-sm' : 'text-ink-600',
              )}
            >
              <CheckSquare className="h-3.5 w-3.5" /> Görev
            </button>
            <button
              type="button"
              onClick={() => onPatch({ kind: 'meeting' })}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
                meeting ? 'bg-surface text-ink-900 shadow-sm' : 'text-ink-600',
              )}
            >
              <Video className="h-3.5 w-3.5" /> Toplantı
            </button>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onPatch({ flagged: !task.flagged })}
              aria-label="İşaretle"
              className={task.flagged ? 'text-[#f59e0b]' : ''}
            >
              <Star className="h-4 w-4" fill={task.flagged ? 'currentColor' : 'none'} />
            </Button>
            <Button
              variant="danger-ghost"
              size="icon"
              onClick={() => {
                if (window.confirm('Bu görev silinsin mi?')) onDelete();
              }}
              aria-label="Sil"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Kapat">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="space-y-4 px-4 py-4">
            <Textarea
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => title.trim() && title.trim() !== task.title && onPatch({ title: title.trim() })}
              rows={2}
              className="resize-none border-transparent px-1 font-display text-lg font-semibold hover:border-border"
            />

            <div className="space-y-2.5">
              <Field label="Durum">
                <Select
                  size="sm"
                  value={task.status}
                  onChange={(e) => onPatch({ status: e.target.value as ApiTaskStatus })}
                >
                  {STATUS_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Atanan">
                <Select size="sm" value={task.assigneeId ?? ''} onChange={(e) => onPatch({ assigneeId: e.target.value || null })}>
                  <option value="">Atanmamış</option>
                  {memberOptions}
                </Select>
              </Field>
              <Field label="Kontrol eden">
                <Select size="sm" value={task.reviewerId ?? ''} onChange={(e) => onPatch({ reviewerId: e.target.value || null })}>
                  <option value="">Yok</option>
                  {memberOptions}
                </Select>
              </Field>
              <Field label="Marka">
                <Select size="sm" value={task.boardId ?? ''} onChange={(e) => onPatch({ boardId: e.target.value || null })}>
                  <option value="">Markasız</option>
                  {boards.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={meeting ? 'Tarih / saat' : 'Yapılacak gün'}>
                <div className="flex gap-2">
                  <Input
                    type="date"
                    value={planDate}
                    onChange={(e) => {
                      setPlanDate(e.target.value);
                      savePlan(e.target.value, planTime);
                    }}
                    className="h-8 text-xs"
                  />
                  <Input
                    type="time"
                    value={planTime}
                    disabled={!planDate}
                    onChange={(e) => {
                      setPlanTime(e.target.value);
                      savePlan(planDate, e.target.value);
                    }}
                    className="h-8 w-28 text-xs"
                  />
                </div>
              </Field>
              <Field label="Son tarih">
                <Input
                  type="date"
                  value={dueKey(task) ?? ''}
                  onChange={(e) => onPatch({ dueDate: e.target.value || null })}
                  className="h-8 text-xs"
                />
              </Field>
              <Field label="Aciliyet">
                <Select
                  size="sm"
                  value={task.priority ?? ''}
                  onChange={(e) => onPatch({ priority: (e.target.value as ApiTaskPriority) || null })}
                >
                  <option value="">Normal</option>
                  {PRIORITY_ORDER.map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_LABEL[p]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Renk">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onPatch({ color: null })}
                    aria-label="Renk yok"
                    className={cn(
                      'h-5 w-5 rounded-full border border-dashed border-ink-400',
                      !task.color && 'ring-2 ring-ink-400 ring-offset-2 ring-offset-surface',
                    )}
                  />
                  {TASK_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onPatch({ color: c })}
                      aria-label={`Renk ${c}`}
                      className={cn(
                        'h-5 w-5 rounded-full',
                        task.color === c && 'ring-2 ring-offset-2 ring-offset-surface',
                      )}
                      style={{ background: c, ['--tw-ring-color' as string]: c }}
                    />
                  ))}
                </div>
              </Field>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-600">
                {meeting ? 'Gündem / notlar' : 'Açıklama'}
              </label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={() => description.trim() !== (task.description ?? '') && onPatch({ description: description })}
                rows={4}
                placeholder="Detay ekle…"
              />
            </div>

            <div className="border-t border-border pt-4">
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-ink-400">
                Yorumlar {task.comments.length > 0 && `(${task.comments.length})`}
              </h3>
              {task.comments.length === 0 ? (
                <p className="text-sm text-ink-400">Henüz yorum yok.</p>
              ) : (
                <ul className="space-y-3">
                  {task.comments.map((c) => {
                    const author = c.authorId ? members.find((m) => m.id === c.authorId) : undefined;
                    return (
                      <li key={c.id} className="flex gap-2.5">
                        {author ? (
                          <Avatar name={author.name} color={author.color} size="sm" />
                        ) : (
                          <span className="h-6 w-6 shrink-0 rounded-full bg-surface-2" />
                        )}
                        <div className="min-w-0 flex-1 rounded-lg bg-surface-2 px-3 py-2">
                          <p className="text-[11px] text-ink-400">
                            <span className="font-medium text-ink-700">{c.authorName ?? 'innoveX'}</span> ·{' '}
                            {formatDateTime(c.createdAt)}
                          </p>
                          <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed text-ink-900">{c.body}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <p className="flex items-center gap-1.5 text-[11px] text-ink-400">
              {task.source === 'ai' && <Sparkles className="h-3 w-3 text-[#d97706]" />}
              {creator ? `${creator.name} oluşturdu` : 'Oluşturuldu'} · {formatDateTime(task.createdAt)}
            </p>
          </div>
        </div>

        <form onSubmit={handleComment} className="border-t border-border p-3">
          <div className="flex items-end gap-2">
            <Textarea
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleComment(e);
              }}
              placeholder="Yorum yaz…"
              rows={1}
              className="min-h-[38px] py-2"
            />
            <Button type="submit" variant="primary" size="icon" disabled={posting || !commentBody.trim()} aria-label="Yorum gönder">
              {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </form>
      </aside>
    </div>
  );
}

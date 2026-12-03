'use client';

import { AlertCircle, Check, MessageCircle, Sparkles, Star, Users, Video } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import type { ApiMember, ApiTask } from '@/lib/tasks';
import { STATUS_LABEL } from '@/lib/ui-labels';
import { cn } from '@/lib/utils';
import { dueKey, plannedKey, shortRelative, timeOf } from '@/components/workspace/dates';
import { isOpen, isUrgent } from '@/components/workspace/model';

interface TaskRowProps {
  task: ApiTask;
  members: Map<string, ApiMember>;
  scope: string;
  today: string;
  hideDayKey?: string;
  onOpen: () => void;
  onToggleDone: () => void;
  onToggleFlag: () => void;
}

export function TaskRow({ task, members, scope, today, hideDayKey, onOpen, onToggleDone, onToggleFlag }: TaskRowProps) {
  const open = isOpen(task);
  const done = task.status === 'done';
  const assignee = task.assigneeId ? members.get(task.assigneeId) : undefined;
  const reviewer = task.reviewerId ? members.get(task.reviewerId) : undefined;
  const time = timeOf(task);
  const planned = plannedKey(task);
  const due = dueKey(task);
  const overdue = open && due !== null && due < today;
  const meeting = task.kind === 'meeting';
  const showStatus = task.status !== 'todo' && task.status !== 'done';

  return (
    <div
      className={cn(
        'group relative flex items-start gap-3 rounded-lg py-2.5 pl-3.5 pr-2.5 hover:bg-surface-2',
        !open && 'opacity-60',
      )}
    >
      {task.color && (
        <span
          className="absolute bottom-2 left-0 top-2 w-[3px] rounded-full"
          style={{ background: task.color }}
          aria-hidden="true"
        />
      )}

      <button
        type="button"
        onClick={onToggleDone}
        aria-label={done ? 'Tamamlanmadı olarak işaretle' : 'Tamamlandı olarak işaretle'}
        className={cn(
          'mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px]',
          done ? 'border-success bg-success text-white' : 'border-ink-400/60 hover:border-success',
          isUrgent(task) && !done && 'border-danger',
        )}
      >
        {done && <Check className="h-3 w-3" strokeWidth={3} />}
      </button>

      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          {meeting && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-pending-soft px-1.5 py-0.5 text-[11px] font-semibold text-pending">
              <Video className="h-3 w-3" />
              {time ?? 'Toplantı'}
            </span>
          )}
          <span className={cn('line-clamp-2 text-sm text-ink-900', done && 'text-ink-400 line-through')}>
            {task.title}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-ink-400">
          {task.boardName && (
            <span className="rounded bg-surface-2 px-1.5 py-0.5 font-medium text-ink-600 group-hover:bg-surface">
              {task.boardName}
            </span>
          )}
          {showStatus && <span className="text-ink-600">{STATUS_LABEL[task.status]}</span>}
          {planned && planned !== hideDayKey && <span>Plan: {shortRelative(planned, today)}</span>}
          {due && (
            <span className={cn(overdue && 'font-medium text-danger')}>
              Son: {shortRelative(due, today)}
            </span>
          )}
          {reviewer && (
            <span className={cn('inline-flex items-center gap-1', reviewer.id === scope && 'font-medium text-pending')}>
              <Users className="h-3 w-3" />
              Kontrol: {reviewer.name}
            </span>
          )}
          {task.comments.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3 w-3" />
              {task.comments.length}
            </span>
          )}
          {task.source === 'ai' && (
            <span className="inline-flex items-center gap-1 text-[#d97706]">
              <Sparkles className="h-3 w-3" />
              Claude
            </span>
          )}
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
        {isUrgent(task) && open && <AlertCircle className="h-4 w-4 text-danger" aria-label="Acil" />}
        <button
          type="button"
          onClick={onToggleFlag}
          aria-label={task.flagged ? 'İşareti kaldır' : 'İşaretle'}
          className={cn(
            'rounded p-0.5',
            task.flagged ? 'text-[#f59e0b]' : 'text-ink-400 opacity-0 hover:text-[#f59e0b] group-hover:opacity-100',
          )}
        >
          <Star className="h-4 w-4" fill={task.flagged ? 'currentColor' : 'none'} />
        </button>
        {assignee && (assignee.id !== scope || reviewer?.id === scope) && (
          <Avatar name={assignee.name} color={assignee.color} size="xs" />
        )}
      </div>
    </div>
  );
}

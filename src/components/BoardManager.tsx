'use client';

import { useEffect, useState } from 'react';
import { AppHeader } from '@/components/AppHeader';
import { AddTaskForm } from '@/components/AddTaskForm';
import { BoardStatsSummary } from '@/components/BoardStatsSummary';
import { CopyLinkButton } from '@/components/CopyLinkButton';
import { TaskBoard, type TaskEditInput, type TaskReorderUpdate } from '@/components/TaskBoard';
import { ViewerPresenceBadge } from '@/components/ViewerPresenceBadge';
import { summarizeTasks } from '@/lib/stats';
import type { ApiComment, ApiTask, ApiTaskDepartment, ApiTaskPriority } from '@/lib/tasks';

interface BoardManagerProps {
  boardId: string;
  boardName: string;
  slug: string;
  initialTasks: ApiTask[];
}

export function BoardManager({ boardId, boardName, slug, initialTasks }: BoardManagerProps) {
  const [tasks, setTasks] = useState(initialTasks);
  const [error, setError] = useState<string | null>(null);
  const [publicLink, setPublicLink] = useState(`/b/${slug}`);

  useEffect(() => {
    setPublicLink(`${window.location.origin}/b/${slug}`);
  }, [slug]);

  async function handleAdd(input: {
    title: string;
    description?: string;
    dueDate?: string;
    priority?: ApiTaskPriority;
    departments?: ApiTaskDepartment[];
  }) {
    const res = await fetch(`/api/boards/${boardId}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      setError('Görev eklenemedi.');
      return;
    }
    const { task } = (await res.json()) as { task: ApiTask };
    setTasks((prev) => [task, ...prev]);
  }

  async function handleReorder(updates: TaskReorderUpdate[]) {
    const previous = tasks;
    const updateById = new Map(updates.map((u) => [u.taskId, u]));
    setTasks((prev) =>
      prev.map((t) => {
        const update = updateById.get(t.id);
        return update ? { ...t, status: update.status, order: update.order } : t;
      }),
    );
    const res = await fetch(`/api/boards/${boardId}/tasks/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates }),
    });
    if (!res.ok) {
      setTasks(previous);
      setError('Sıralama güncellenemedi.');
    }
  }

  async function handleEdit(taskId: string, input: TaskEditInput) {
    const previous = tasks;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              title: input.title,
              description: input.description,
              dueDate: input.dueDate,
              priority: input.priority,
              departments: input.departments,
            }
          : t,
      ),
    );
    const res = await fetch(`/api/boards/${boardId}/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      setTasks(previous);
      setError('Görev güncellenemedi.');
    }
  }

  async function handleAddComment(taskId: string, body: string) {
    const res = await fetch(`/api/boards/${boardId}/tasks/${taskId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    });
    if (!res.ok) {
      setError('Yorum eklenemedi.');
      return;
    }
    const { comment } = (await res.json()) as { comment: ApiComment };
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, comments: [...t.comments, comment] } : t)),
    );
  }

  async function handleDelete(taskId: string) {
    const previous = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    const res = await fetch(`/api/boards/${boardId}/tasks/${taskId}`, { method: 'DELETE' });
    if (!res.ok) {
      setTasks(previous);
      setError('Görev silinemedi.');
    }
  }

  return (
    <div className="min-h-screen bg-bg">
      <AppHeader backHref="/markalar" backLabel="Markalar" right={<ViewerPresenceBadge boardId={boardId} />} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-xl font-semibold text-ink-900">{boardName}</h1>
          <div className="flex items-center gap-2">
            <code className="max-w-[260px] truncate rounded-lg bg-surface-2 px-3 py-2 font-[family-name:var(--font-mono-link)] text-xs text-ink-700">
              {publicLink}
            </code>
            <CopyLinkButton value={publicLink} />
          </div>
        </header>

        <div className="mb-6">
          <BoardStatsSummary stats={summarizeTasks(tasks)} />
        </div>

        {error && (
          <p className="mb-4 rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>
        )}

        <div className="mb-6">
          <AddTaskForm onSubmit={handleAdd} />
        </div>

        <TaskBoard
          tasks={tasks}
          editable
          onReorder={handleReorder}
          onDelete={handleDelete}
          onEdit={handleEdit}
          onAddComment={handleAddComment}
        />
      </main>
    </div>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, ChevronRight, Inbox, LayoutGrid, LogOut, X } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/ui/Button';
import type { ApiComment, ApiMember, ApiTask } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import { effectiveKey, keyOfDate, plannedKey, dueKey, relativeDayLabel, todayKey } from '@/components/workspace/dates';
import {
  ALL,
  claudeId as findClaudeId,
  compareTasks,
  inToday,
  inUpcoming,
  isLate,
  isOpen,
  isRelated,
  type BoardOption,
  type TaskGroup,
  type View,
} from '@/components/workspace/model';
import { QuickAdd, type QuickAddInput } from '@/components/workspace/QuickAdd';
import { TaskDrawer, type TaskPatch } from '@/components/workspace/TaskDrawer';
import { TaskRow } from '@/components/workspace/TaskRow';
import { WeekCalendar } from '@/components/workspace/WeekCalendar';

interface WorkspaceProps {
  me: ApiMember;
  members: ApiMember[];
  boards: BoardOption[];
  initialTasks: ApiTask[];
}

const SCOPE_STORAGE_KEY = 'gorev.scope';

export function Workspace({ me, members, boards, initialTasks }: WorkspaceProps) {
  const router = useRouter();
  const [tasks, setTasks] = useState(initialTasks);
  const [scope, setScope] = useState<string>(me.id);
  const [view, setView] = useState<View>('today');
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({ doneToday: true });
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(todayKey());
  // "Bugün" ve saatler tarayıcının saat dilimine göre hesaplanır; sunucu
  // (Vercel, UTC) ile fark olmasın diye liste yalnızca tarayıcıda çizilir.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setToday(todayKey());
    setMounted(true);
  }, []);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  // Başlıktaki kişi sırası: önce "Ben", sonra diğerleri, en sonda Claude.
  const orderedMembers = useMemo(
    () => [...members].sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id) || Number(a.isBot) - Number(b.isBot)),
    [members, me.id],
  );
  const claudeId = findClaudeId(members);
  const scopeMember = scope === ALL ? null : memberMap.get(scope) ?? null;

  // Seçilen kişiyi tarayıcıda hatırla (kişi başına küçük kolaylık).
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(`${SCOPE_STORAGE_KEY}.${me.id}`);
      if (saved && (saved === ALL || members.some((m) => m.id === saved))) setScope(saved);
    } catch {
      /* depolama kapalı olabilir */
    }
  }, [me.id, members]);

  function changeScope(next: string) {
    setScope(next);
    try {
      window.localStorage.setItem(`${SCOPE_STORAGE_KEY}.${me.id}`, next);
    } catch {
      /* yok say */
    }
  }

  // Sekmeye geri dönüldüğünde ve dakikada bir başkalarının değişikliklerini çek.
  const refresh = useCallback(async () => {
    setToday(todayKey());
    try {
      const res = await fetch('/api/tasks', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { tasks: ApiTask[] };
      setTasks(data.tasks);
    } catch {
      /* ağ hatası — bir sonraki denemede */
    }
  }, [router]);

  useEffect(() => {
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    const id = window.setInterval(onFocus, 60_000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(id);
    };
  }, [refresh]);

  const related = useMemo(() => tasks.filter((t) => isRelated(t, scope)), [tasks, scope]);

  const counts = useMemo(() => {
    const open = related.filter(isOpen);
    return {
      today: open.filter((t) => inToday(t, today)).length,
      upcoming: open.filter((t) => inUpcoming(t, today)).length,
      review: tasks.filter((t) => isOpen(t) && t.reviewerId && (scope === ALL || t.reviewerId === scope)).length,
      claude: tasks.filter((t) => isOpen(t) && (t.assigneeId === claudeId || (t.source === 'ai' && isRelated(t, scope)))).length,
      all: open.length,
    };
  }, [related, tasks, today, scope, claudeId]);

  const groups: TaskGroup[] = useMemo(() => {
    const sort = (list: ApiTask[]) => [...list].sort(compareTasks);
    const open = related.filter(isOpen);

    function byDay(list: ApiTask[]): TaskGroup[] {
      const map = new Map<string, ApiTask[]>();
      const none: ApiTask[] = [];
      for (const t of list) {
        const k = effectiveKey(t);
        if (k) map.set(k, [...(map.get(k) ?? []), t]);
        else none.push(t);
      }
      const out: TaskGroup[] = [...map.keys()].sort().map((k) => ({
        key: k,
        label: relativeDayLabel(k, today),
        tasks: sort(map.get(k)!),
        dayKey: k,
        tone: k < today ? ('danger' as const) : undefined,
      }));
      if (none.length) out.push({ key: 'none', label: 'Tarihsiz', tasks: sort(none), tone: 'muted' });
      return out;
    }

    if (view === 'today') {
      const list = open.filter((t) => inToday(t, today));
      const late = list.filter((t) => isLate(t, today));
      const now = list.filter((t) => !isLate(t, today));
      const doneToday = related.filter(
        (t) => t.status === 'done' && keyOfDate(new Date(t.updatedAt)) === today,
      );
      const out: TaskGroup[] = [];
      if (late.length) out.push({ key: 'late', label: 'Gecikenler', tone: 'danger', tasks: sort(late) });
      out.push({ key: 'today', label: relativeDayLabel(today, today), tasks: sort(now), dayKey: today });
      if (doneToday.length) out.push({ key: 'doneToday', label: 'Bugün tamamlananlar', tone: 'muted', tasks: doneToday });
      return out;
    }
    if (view === 'upcoming') return byDay(open.filter((t) => inUpcoming(t, today)));
    if (view === 'review') {
      return byDay(tasks.filter((t) => isOpen(t) && t.reviewerId && (scope === ALL || t.reviewerId === scope)));
    }
    if (view === 'claude') {
      return byDay(tasks.filter((t) => isOpen(t) && (t.assigneeId === claudeId || (t.source === 'ai' && isRelated(t, scope)))));
    }
    if (view === 'all') return byDay(open);
    if (view === 'done') {
      const done = related
        .filter((t) => !isOpen(t))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return [{ key: 'done', label: 'Son 30 gün', tasks: done }];
    }
    const day = view.slice(4);
    const list = related.filter((t) => plannedKey(t) === day || dueKey(t) === day);
    return [{ key: day, label: relativeDayLabel(day, today), tasks: sort(list), dayKey: day }];
  }, [view, related, tasks, today, scope, claudeId]);

  const selectedDay = view.startsWith('day:') ? view.slice(4) : null;
  const openTask = openTaskId ? tasks.find((t) => t.id === openTaskId) ?? null : null;

  // ---- Sunucu işlemleri (iyimser güncelleme) ----

  function replaceTask(task: ApiTask) {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
  }

  async function patchTask(id: string, patch: TaskPatch) {
    const previous = tasks;
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const next = applyLocalPatch(t, patch);
        if ('boardId' in patch) next.boardName = boards.find((b) => b.id === patch.boardId)?.name ?? null;
        return next;
      }),
    );
    try {
      const res = await fetch(`/api/tasks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error();
      const { task } = (await res.json()) as { task: ApiTask };
      replaceTask(task);
    } catch {
      setTasks(previous);
      setError('Değişiklik kaydedilemedi.');
    }
  }

  async function deleteTask(id: string) {
    const previous = tasks;
    setOpenTaskId(null);
    setTasks((prev) => prev.filter((t) => t.id !== id));
    try {
      const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
    } catch {
      setTasks(previous);
      setError('Görev silinemedi.');
    }
  }

  async function addTask(input: QuickAddInput) {
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      setError('Görev eklenemedi.');
      return;
    }
    const { task } = (await res.json()) as { task: ApiTask };
    setTasks((prev) => [...prev, task]);
  }

  async function addComment(id: string, body: string) {
    const res = await fetch(`/api/tasks/${id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    });
    if (!res.ok) {
      setError('Yorum eklenemedi.');
      return;
    }
    const { comment } = (await res.json()) as { comment: ApiComment };
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, comments: [...t.comments, comment] } : t)));
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const tabs: { id: View; label: string; count?: number }[] = [
    { id: 'today', label: 'Bugün', count: counts.today },
    { id: 'upcoming', label: 'Yaklaşan', count: counts.upcoming },
    { id: 'review', label: 'Kontrol', count: counts.review },
    { id: 'claude', label: 'Claude', count: counts.claude },
    { id: 'all', label: 'Tümü', count: counts.all },
    { id: 'done', label: 'Tamamlanan' },
  ];

  const quickAddDay = selectedDay ?? (view === 'today' ? today : '');

  if (!mounted) return <div className="min-h-screen bg-bg" />;

  return (
    <div className="min-h-screen bg-bg">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <BrandMark height={20} className="shrink-0" />
            <nav className="flex min-w-0 items-center gap-1 overflow-x-auto border-l border-border pl-3 [scrollbar-width:none]" aria-label="Kimin ekranı">
              {orderedMembers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => changeScope(m.id)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-xs font-medium',
                    scope === m.id ? 'bg-surface-2 text-ink-900 ring-1 ring-border' : 'text-ink-600 hover:bg-surface-2',
                  )}
                >
                  <Avatar name={m.name} color={m.color} size="xs" />
                  {m.id === me.id ? 'Ben' : m.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => changeScope(ALL)}
                className={cn(
                  'shrink-0 rounded-full px-2.5 py-1 text-xs font-medium',
                  scope === ALL ? 'bg-surface-2 text-ink-900 ring-1 ring-border' : 'text-ink-600 hover:bg-surface-2',
                )}
              >
                Herkes
              </button>
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Link href="/markalar">
              <Button variant="ghost" size="sm">
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Markalar</span>
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={handleLogout} aria-label="Çıkış">
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-w-0 space-y-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-ink-900">
              {scopeMember ? (scopeMember.id === me.id ? `Merhaba ${me.name}` : `${scopeMember.name}'in ekranı`) : 'Ekibin tamamı'}
            </h1>
            <p className="text-sm text-ink-400">{relativeDayLabel(today, '')}</p>
          </div>

          <QuickAdd
            members={members}
            boards={boards}
            defaultAssigneeId={scopeMember?.id ?? me.id}
            defaultDay={quickAddDay}
            onAdd={addTask}
          />

          {error && (
            <p className="flex items-center justify-between rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {error}
              <button type="button" onClick={() => setError(null)} aria-label="Kapat">
                <X className="h-4 w-4" />
              </button>
            </p>
          )}

          <div className="flex items-center gap-1 overflow-x-auto border-b border-border [scrollbar-width:none]">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={cn(
                  '-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm',
                  view === tab.id
                    ? 'border-accent font-medium text-ink-900'
                    : 'border-transparent text-ink-600 hover:text-ink-900',
                )}
              >
                {tab.label}
                {tab.count !== undefined && tab.count > 0 && (
                  <span className={cn('rounded-full px-1.5 text-[11px]', view === tab.id ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-ink-600')}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
            {selectedDay && (
              <span className="-mb-px inline-flex shrink-0 items-center gap-1 border-b-2 border-accent px-3 py-2 text-sm font-medium text-ink-900">
                {relativeDayLabel(selectedDay, today)}
                <button type="button" onClick={() => setView('today')} aria-label="Gün filtresini kaldır" className="text-ink-400 hover:text-ink-900">
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
          </div>

          <div className="space-y-5">
            {groups.every((g) => g.tasks.length === 0) ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-14 text-center">
                <Inbox className="h-7 w-7 text-ink-400" />
                <p className="text-sm text-ink-600">Burada iş yok.</p>
              </div>
            ) : (
              groups
                .filter((g) => g.tasks.length > 0)
                .map((group) => {
                  const isCollapsed = collapsed[group.key] ?? group.collapsed ?? false;
                  return (
                    <div key={group.key}>
                      <button
                        type="button"
                        onClick={() => setCollapsed((c) => ({ ...c, [group.key]: !isCollapsed }))}
                        className={cn(
                          'mb-1 flex items-center gap-1.5 px-1 text-xs font-semibold uppercase tracking-wide',
                          group.tone === 'danger' ? 'text-danger' : group.tone === 'muted' ? 'text-ink-400' : 'text-ink-600',
                        )}
                      >
                        {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        {group.label}
                        <span className="font-normal text-ink-400">{group.tasks.length}</span>
                      </button>
                      {!isCollapsed && (
                        <div className="rounded-xl border border-border bg-surface p-1 shadow-[var(--shadow-card)]">
                          {group.tasks.map((task) => (
                            <TaskRow
                              key={task.id}
                              task={task}
                              members={memberMap}
                              scope={scope}
                              today={today}
                              hideDayKey={group.dayKey}
                              onOpen={() => setOpenTaskId(task.id)}
                              onToggleDone={() => patchTask(task.id, { status: task.status === 'done' ? 'todo' : 'done' })}
                              onToggleFlag={() => patchTask(task.id, { flagged: !task.flagged })}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <WeekCalendar
            tasks={related}
            today={today}
            selectedDay={selectedDay}
            onSelectDay={(key) => setView(key === selectedDay ? 'today' : `day:${key}`)}
            onOpenTask={setOpenTaskId}
          />
          <p className="px-1 text-[11px] leading-relaxed text-ink-400">
            Takvimde bir güne tıklayınca o günün işleri listelenir; yeni görev de o güne eklenir.
          </p>
        </aside>
      </main>

      {openTask && (
        <TaskDrawer
          key={openTask.id}
          task={openTask}
          members={members}
          boards={boards}
          onClose={() => setOpenTaskId(null)}
          onPatch={(patch) => patchTask(openTask.id, patch)}
          onDelete={() => deleteTask(openTask.id)}
          onAddComment={(body) => addComment(openTask.id, body)}
        />
      )}
    </div>
  );
}

// Sunucu cevabı gelene kadar ekranda anında görünmesi için basit yerel uygulama.
function applyLocalPatch(task: ApiTask, patch: TaskPatch): ApiTask {
  const next = { ...task } as ApiTask & Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    if (k in next) (next as Record<string, unknown>)[k] = v;
  }
  if (typeof patch.plannedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(patch.plannedAt)) {
    next.plannedAt = `${patch.plannedAt}T00:00:00.000Z`;
  }
  if (typeof patch.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(patch.dueDate)) {
    next.dueDate = `${patch.dueDate}T00:00:00.000Z`;
  }
  return next;
}

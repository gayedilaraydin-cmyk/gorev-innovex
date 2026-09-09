import Link from 'next/link';
import { Calendar, CheckCircle2, Flag } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import type { ApiTaskPriority } from '@/lib/tasks';
import { PRIORITY_LABEL, formatDate, isUrgentPriority } from '@/lib/ui-labels';

export interface PendingTask {
  id: string;
  title: string;
  boardId: string;
  boardName: string;
  dueDate: string | null;
  priority: ApiTaskPriority | null;
}

export function PendingTasksPanel({ tasks }: { tasks: PendingTask[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Bekleyen Görevler (Yapılacaklar)</CardTitle>
        <Badge tone={tasks.length > 0 ? 'accent' : 'neutral'}>{tasks.length}</Badge>
      </CardHeader>
      <CardContent className="p-0">
        {tasks.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <CheckCircle2 className="h-6 w-6 text-success" />
            <p className="text-sm text-ink-600">Bekleyen görev yok, her şey güncel.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {tasks.map((task) => (
              <li key={task.id}>
                <Link
                  href={`/panolar/${task.boardId}`}
                  className="flex flex-wrap items-center gap-2 px-5 py-3 transition-colors hover:bg-surface-2"
                >
                  <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink-900">{task.title}</p>
                  <Badge tone="neutral">{task.boardName}</Badge>
                  {task.priority && (
                    <Badge tone={isUrgentPriority(task.priority) ? 'danger' : 'neutral'}>
                      <Flag className="h-3 w-3" />
                      {PRIORITY_LABEL[task.priority]}
                    </Badge>
                  )}
                  {task.dueDate && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-ink-400">
                      <Calendar className="h-3 w-3" />
                      {formatDate(task.dueDate)}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

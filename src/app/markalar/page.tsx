import { redirect } from 'next/navigation';
import { isAuthenticated } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { OwnerDashboard } from '@/components/OwnerDashboard';
import type { PendingTask } from '@/components/PendingTasksPanel';
import { PRIORITY_TO_API, serializeTask } from '@/lib/tasks';
import { dailyCompletionSeries, summarizeTasks } from '@/lib/stats';

export default async function BrandsPage() {
  if (!(await isAuthenticated())) redirect('/login');

  const [boards, allTasks, todoTasks] = await Promise.all([
    prisma.board.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { tasks: true } } },
    }),
    prisma.task.findMany(),
    prisma.task.findMany({
      where: { status: 'TODO', boardId: { not: null } },
      orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
      include: { board: { select: { id: true, name: true } } },
    }),
  ]);

  const serializedTasks = allTasks.map(serializeTask);

  const pendingTasks: PendingTask[] = todoTasks.map((task) => ({
    id: task.id,
    title: task.title,
    boardId: task.board!.id,
    boardName: task.board!.name,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    priority: task.priority ? PRIORITY_TO_API[task.priority] : null,
  }));

  return (
    <OwnerDashboard
      initialBoards={boards.map((board) => ({
        id: board.id,
        name: board.name,
        slug: board.slug,
        createdAt: board.createdAt.toISOString(),
        taskCount: board._count.tasks,
      }))}
      stats={summarizeTasks(serializedTasks)}
      series={dailyCompletionSeries(serializedTasks)}
      pendingTasks={pendingTasks}
    />
  );
}

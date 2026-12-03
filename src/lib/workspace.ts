import { prisma } from '@/lib/prisma';
import { serializeTask, TASK_INCLUDE, type ApiTask } from '@/lib/tasks';

const ARCHIVE_AFTER_DAYS = 30;

// Ana ekranda gösterilecek görevler: açık olanların hepsi + son 30 günde
// tamamlanan/iptal edilenler. Marka panolarındaki "Toplantı Notları"
// kartları kişisel listeyi kalabalıklaştırmasın diye hariç.
export async function loadWorkspaceTasks(): Promise<ApiTask[]> {
  const since = new Date(Date.now() - ARCHIVE_AFTER_DAYS * 24 * 60 * 60 * 1000);
  const tasks = await prisma.task.findMany({
    where: {
      status: { not: 'MEETING_NOTES' },
      OR: [{ status: { notIn: ['DONE', 'CANCELLED'] } }, { updatedAt: { gte: since } }],
    },
    orderBy: [{ plannedAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
    include: TASK_INCLUDE,
  });
  return tasks.map(serializeTask);
}

import { redirect } from 'next/navigation';
import { getSessionMemberId, isAuthenticated } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { serializeMember } from '@/lib/tasks';
import { loadWorkspaceTasks } from '@/lib/workspace';
import { Workspace } from '@/components/workspace/Workspace';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  if (!(await isAuthenticated())) redirect('/login');
  const memberId = await getSessionMemberId();
  const me = memberId ? await prisma.member.findUnique({ where: { id: memberId } }) : null;
  // Kişi seçmeden önce açılmış eski oturumlar: kişi seçimine gönder.
  if (!me) redirect('/login');

  const [members, boards, tasks] = await Promise.all([
    prisma.member.findMany({ orderBy: [{ isBot: 'asc' }, { name: 'asc' }] }),
    prisma.board.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    loadWorkspaceTasks(),
  ]);

  return <Workspace me={serializeMember(me)} members={members.map(serializeMember)} boards={boards} initialTasks={tasks} />;
}

import { prisma } from '@/lib/prisma';
import { LoginForm } from '@/components/LoginForm';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const members = await prisma.member.findMany({
    where: { isBot: false },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, color: true },
  });
  return <LoginForm members={members} />;
}

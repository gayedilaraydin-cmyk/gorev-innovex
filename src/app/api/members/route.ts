import { NextResponse } from 'next/server';
import { resolveActor } from '@/lib/task-input';
import { prisma } from '@/lib/prisma';
import { serializeMember } from '@/lib/tasks';

export async function GET(request: Request) {
  if (!(await resolveActor(request))) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 });
  const members = await prisma.member.findMany({ orderBy: [{ isBot: 'asc' }, { name: 'asc' }] });
  return NextResponse.json({ members: members.map(serializeMember) });
}

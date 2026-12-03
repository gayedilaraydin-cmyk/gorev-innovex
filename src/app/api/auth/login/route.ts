import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { COOKIE_NAME, checkOwnerPassword, createSessionToken, SESSION_COOKIE_MAX_AGE_SECONDS } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// Giriş: kişi seçilir + ekip parolası girilir. Parola şimdilik herkes için
// ortak (OWNER_PASSWORD); kişi seçimi kimin ekranının açılacağını belirler.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { password?: unknown; memberId?: unknown } | null;
  const password = typeof body?.password === 'string' ? body.password : '';
  const memberId = typeof body?.memberId === 'string' ? body.memberId : '';

  if (!password || !checkOwnerPassword(password)) {
    return NextResponse.json({ error: 'Parola hatalı.' }, { status: 401 });
  }

  const member = memberId ? await prisma.member.findUnique({ where: { id: memberId } }) : null;
  if (!member || member.isBot) {
    return NextResponse.json({ error: 'Lütfen adını seç.' }, { status: 400 });
  }

  const store = await cookies();
  store.set(COOKIE_NAME, createSessionToken(member.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_COOKIE_MAX_AGE_SECONDS,
  });

  return NextResponse.json({ ok: true });
}

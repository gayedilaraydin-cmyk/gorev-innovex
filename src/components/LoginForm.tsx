'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { cn } from '@/lib/utils';

interface LoginMember {
  id: string;
  name: string;
  color: string;
}

export function LoginForm({ members }: { members: LoginMember[] }) {
  const router = useRouter();
  const [memberId, setMemberId] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!memberId) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, memberId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? 'Giriş yapılamadı.');
        return;
      }
      router.push('/');
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg px-4">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[32rem] w-[32rem] -translate-x-1/2 rounded-full opacity-[0.08] blur-3xl"
        style={{ background: 'var(--accent)' }}
        aria-hidden="true"
      />

      <Card className="relative w-full max-w-sm shadow-[var(--shadow-raised)]">
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-5 py-7">
            <div className="space-y-2 text-center">
              <BrandMark height={24} className="mx-auto" />
              <p className="pt-1 text-sm text-ink-600">Sen kimsin?</p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMemberId(m.id)}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-sm font-medium',
                    memberId === m.id
                      ? 'border-accent bg-accent-soft text-ink-900'
                      : 'border-border text-ink-700 hover:bg-surface-2',
                  )}
                >
                  <Avatar name={m.name} color={m.color} size="md" />
                  {m.name}
                </button>
              ))}
            </div>

            {error && <p className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}

            {memberId && (
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ekip parolası"
                autoFocus
                required
              />
            )}

            <Button
              type="submit"
              variant="primary"
              disabled={submitting || !password || !memberId}
              className="w-full justify-center"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Giriş Yap
            </Button>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}

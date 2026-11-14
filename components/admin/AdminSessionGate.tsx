'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export function AdminSessionGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const ac = new AbortController();

    (async () => {
      try {
        const res = await fetch('/api/auth/me', { signal: ac.signal, cache: 'no-store' });
        if (!res.ok) {
          try {
            await fetch('/api/auth/logout', { method: 'POST' });
          } catch {
            // ignore
          }
          if (typeof window !== 'undefined') {
            localStorage.removeItem('flowles_token');
          }
          const next = pathname || '/admin';
          router.replace(`/login?next=${encodeURIComponent(next)}`);
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (data?.user?.role !== 'admin') {
          try {
            await fetch('/api/auth/logout', { method: 'POST' });
          } catch {
            // ignore
          }
          if (typeof window !== 'undefined') {
            localStorage.removeItem('flowles_token');
          }
          router.replace('/tools');
          return;
        }
        if (!ac.signal.aborted) setReady(true);
      } catch {
        if (ac.signal.aborted) return;
        try {
          await fetch('/api/auth/logout', { method: 'POST' });
        } catch {
          // ignore
        }
        try {
          localStorage.removeItem('flowles_token');
        } catch {
          // ignore
        }
        router.replace(`/login?next=${encodeURIComponent(pathname || '/admin')}`);
      }
    })();

    return () => ac.abort();
  }, [pathname, router]);

  if (!ready) {
    return (
      <div className="flex-1 flex items-center justify-center h-full w-full text-neutral-400 dark:text-neutral-500">
        <Loader2 size={20} className="animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}

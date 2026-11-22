import type { AuthUser } from '@/lib/auth/session';

/**
 * Load the signed-in user in the browser. A rejected session (401; the server already cleared its
 * cookies) goes to the login page instead of leaving a half-loaded UI. Other failures return null.
 */
export async function loadCurrentUser(): Promise<AuthUser | null> {
  try {
    const res = await fetch('/api/auth/me', { cache: 'no-store' });
    if (res.status === 401) {
      window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return null;
    }
    if (!res.ok) return null;
    const data = await res.json();
    return data?.user ?? null;
  } catch {
    return null;
  }
}

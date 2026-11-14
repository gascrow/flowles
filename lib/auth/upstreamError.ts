/** Map FastAPI / Next proxy error bodies to a single UI string. */
export function upstreamError(
  data: unknown,
  fallback: string
): string {
  if (!data || typeof data !== 'object') return fallback;
  const body = data as { detail?: unknown; error?: unknown };

  if (typeof body.detail === 'string' && body.detail.trim()) {
    return body.detail.trim();
  }

  if (Array.isArray(body.detail)) {
    const parts = body.detail
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object' && 'msg' in item) {
          const msg = (item as { msg?: unknown }).msg;
          return typeof msg === 'string' ? msg.trim() : '';
        }
        return '';
      })
      .filter(Boolean);
    if (parts.length) return parts.join('; ');
  }

  if (typeof body.error === 'string' && body.error.trim()) {
    return body.error.trim();
  }

  return fallback;
}

import { getFlowlessBaseUrl } from './flowlessConfig';
import { SopPrivacyError } from './sopPrivacy';

export async function indexProtectedSop(
  knowledgeId: string, text: string, filename: string, token: string,
): Promise<void> {
  const base = getFlowlessBaseUrl().replace(/\/$/, '');
  const headers = { Authorization: 'Bearer ' + token };
  const path = '/api/v1/knowledge/' + encodeURIComponent(knowledgeId);
  const target = await fetch(base + path, {
    headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8_000),
  });
  const knowledge = await target.json().catch(() => null);
  if (!target.ok || knowledge?.write_access !== true || knowledge?.meta?.source === 'external') {
    throw new SopPrivacyError(403, 'Akses tulis ke Knowledge tersebut tidak tersedia.');
  }

  // Convert form-feed page breaks (from PDF extraction) to Markdown page markers so the
  // backend's Markdown splitter can chunk by page.
  const markdown = text.replace(/\f/g, '\n\n---\n\n').trimEnd();
  const upload = new FormData();
  upload.set('file', new Blob([markdown], { type: 'text/markdown' }), filename.replace(/\.[^.]+$/, '.md'));
  const response = await fetch(base + '/api/v1/files/?process=true&process_in_background=false', {
    method: 'POST', headers, body: upload, redirect: 'error', signal: AbortSignal.timeout(60_000),
  });
  const file = await response.json().catch(() => null);
  if (!response.ok || typeof file?.id !== 'string') {
    throw new SopPrivacyError(502, 'Knowledge gagal memproses teks SOP yang disamarkan.');
  }

  const connected = await fetch(base + path + '/file/add', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: file.id }), redirect: 'error', signal: AbortSignal.timeout(60_000),
  }).catch(() => null);
  if (connected?.ok) {
    const collection = await connected.json().catch(() => null);
    if (Array.isArray(collection?.files) && collection.files.some((item: { id?: unknown } | null) => item?.id === file.id)) {
      return;
    }
  }

  // If the request timed out, the backend may still complete it. Keep the approved file in that case.
  if (connected && connected.status >= 400 && connected.status < 500) {
    await fetch(base + '/api/v1/files/' + encodeURIComponent(file.id), {
      method: 'DELETE', headers, redirect: 'error', signal: AbortSignal.timeout(8_000),
    }).catch(() => undefined);
  }
  throw new SopPrivacyError(502, 'Knowledge belum mengonfirmasi pengindeksan. Periksa koleksi sebelum mencoba lagi.');
}

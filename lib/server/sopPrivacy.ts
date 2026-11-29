import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createSopRedactor } from './sopRedaction';

// About 1000 pages of SOP text; the spaCy step reads it in paragraph batches.
const MAX_CHARACTERS = 3_000_000;
const MAX_OUTPUT_BYTES = 6 * MAX_CHARACTERS;
/** NER time grows with length: 30 s base plus 15 s per 100k characters, capped below the route limit. */
const deadlineMs = (chars: number) => Math.min(240_000, 30_000 + Math.ceil(chars / 100_000) * 15_000);

/** Set FLOWLESS_ALLOW_LOCAL_NO_NER=true to degrade to regex-only redaction when spaCy is unavailable.
 *  Keeps cloud deployments fail-closed; unblocks Ollama-only offline users. */
const ALLOW_LOCAL_NO_NER = process.env.FLOWLESS_ALLOW_LOCAL_NO_NER === 'true';

export class SopPrivacyError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

/** The local detector has no provider, network lookup, or raw-text fallback. */
export async function protectSopText(text: string, signal?: AbortSignal): Promise<string> {
  if (text.length > MAX_CHARACTERS) {
    throw new SopPrivacyError(413, 'Teks SOP terlalu panjang untuk diperiksa. Bagi dokumen menjadi beberapa bagian.');
  }
  if (!text.trim()) return text;
  const input = JSON.stringify({ text: createSopRedactor().text(text) });
  const deadline = AbortSignal.timeout(deadlineMs(text.length));
  const unavailable = () =>
    new SopPrivacyError(503, 'Pemeriksaan data sensitif lokal gagal. Dokumen belum diteruskan.');

  return await new Promise<string>((done, reject) => {
    const localPython = resolve('.data/sop-venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
    const child = spawn(
      process.env.FLOWLESS_SOP_PYTHON || (existsSync(localPython) ? localPython : process.platform === 'win32' ? 'python' : 'python3'),
      [resolve('backend/sop_privacy.py')],
      {
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
        signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
        env: {
          NODE_ENV: process.env.NODE_ENV,
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          FLOWLESS_SOP_NER_MODEL: process.env.FLOWLESS_SOP_NER_MODEL,
        },
      },
    );
    const chunks: Buffer[] = [];
    let size = 0;
    child.stdout.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_OUTPUT_BYTES) child.kill();
      else chunks.push(chunk);
    });
    child.on('error', () => {
      if (ALLOW_LOCAL_NO_NER) return done(createSopRedactor().text(text));
      reject(unavailable());
    });
    child.stdin.on('error', () => {
      if (ALLOW_LOCAL_NO_NER) return done(createSopRedactor().text(text));
      reject(unavailable());
    });
    child.on('close', (code) => {
      if (code !== 0 || size > MAX_OUTPUT_BYTES) {
        if (ALLOW_LOCAL_NO_NER) return done(createSopRedactor().text(text));
        return reject(unavailable());
      }
      try {
        const result: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))?.text;
        if (typeof result !== 'string' || !result.trim()) {
          if (ALLOW_LOCAL_NO_NER) return done(createSopRedactor().text(text));
          return reject(unavailable());
        }
        done(result);
      } catch {
        if (ALLOW_LOCAL_NO_NER) return done(createSopRedactor().text(text));
        reject(unavailable());
      }
    });
    child.stdin.end(input, 'utf8');
  });
}

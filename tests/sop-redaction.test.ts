import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { test } from 'node:test';
import { createSopRedactor } from '../lib/server/sopRedaction';
import { indexProtectedSop } from '../lib/server/sopKnowledge';
import { protectSopText } from '../lib/server/sopPrivacy';

test('masks configured identifiers in SOP text and filenames while keeping process roles', () => {
  const { text, filename } = createSopRedactor(JSON.stringify({
    'PT Contoh': 'Vendor A',
    'PT Contoh Logistik': 'Vendor B',
    'contoh.test': 'vendor-a.invalid',
  }));

  assert.equal(
    text('Tim Pengadaan: PT CONTOH dan PT Contoh\nLogistik. Hubungi kontak@contoh.test. PT Contohan.'),
    'Tim Pengadaan: Vendor A dan Vendor B. Hubungi kontak@vendor-a.invalid. PT Contohan.',
  );
  assert.equal(filename('SOP_PT-Contoh Logistik.pdf'), 'SOP_Vendor B.pdf');
  assert.equal(text(text('PT Contoh')), 'Vendor A');
});

test('leaves text unchanged without configuration and rejects invalid configuration', () => {
  assert.equal(createSopRedactor('').text('SOP cuti'), 'SOP cuti');
  for (const invalid of ['{', '[]', '{"Contoh":1}', '{"Contoh":" "}', '{"Contoh":"Vendor Contoh"}']) {
    assert.throws(() => createSopRedactor(invalid), /^Error: Konfigurasi FLOWLESS_SOP_REDACTIONS tidak valid\.$/);
  }
});

test('rejects SOP when the local redaction worker is unavailable', async (t) => {
  const saved = process.env.FLOWLESS_SOP_PYTHON;
  t.after(() => {
    if (saved === undefined) delete process.env.FLOWLESS_SOP_PYTHON;
    else process.env.FLOWLESS_SOP_PYTHON = saved;
  });
  process.env.FLOWLESS_SOP_PYTHON = './missing-sop-python-test-executable';
  await assert.rejects(protectSopText('Tim Pengadaan menghubungi PT Contoh.'), {
    status: 503, message: 'Pemeriksaan data sensitif lokal gagal. Dokumen belum diteruskan.',
  });
});

test('sends only the protected text to Knowledge after verifying write access', async (t) => {
  const paths: string[] = [];
  let allowed = false;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    paths.push(path);
    if (path === '/api/v1/knowledge/test-collection') {
      return Response.json({ write_access: allowed });
    }
    if (path === '/api/v1/files/') {
      const file = (init.body as FormData).get('file');
      assert.ok(file instanceof Blob);
      // Knowledge receives the masked text as Markdown, so headings and tables keep their structure.
      assert.equal((file as File).name, 'SOP-test.md');
      assert.equal(await file.text(), 'Tim Pengadaan menghubungi Perusahaan 1.');
      return Response.json({ id: 'protected-file' });
    }
    assert.deepEqual(JSON.parse(String(init.body)), { file_id: 'protected-file' });
    return Response.json({ files: [{ id: 'protected-file' }] });
  });
  const publish = () => indexProtectedSop('test-collection', 'Tim Pengadaan menghubungi Perusahaan 1.', 'SOP-test.txt', 'test-token');
  await assert.rejects(publish(), { status: 403 });
  assert.deepEqual(paths, ['/api/v1/knowledge/test-collection']);
  allowed = true;
  await publish();
  assert.deepEqual(paths.slice(1), ['/api/v1/knowledge/test-collection', '/api/v1/files/', '/api/v1/knowledge/test-collection/file/add']);
});

test('both model endpoints receive redacted context and ignore an unapproved cloud model', async (t) => {
  const env = {
    FLOWLESS_BASE_URL: 'https://flowles.example',
    FLOWLESS_API_TOKEN: 'test-token',
    FLOWLESS_MODEL_ID: 'test-model',
    FLOWLESS_SOP_REDACTIONS: '{"PT Contoh":"Vendor A"}',
  };
  for (const [key, value] of Object.entries(env)) {
    const original = process.env[key];
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
    process.env[key] = value;
  }
  t.mock.method(fs, 'readFile', async () => { throw new Error('No saved model settings in this test.'); });
  t.mock.method(fs, 'mkdir', async () => { throw new Error('Disable telemetry writes in this test.'); });
  const requests: { url: string; model: string; messages: unknown }[] = [];
  let checkedCatalog = false;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/api/models')) {
      checkedCatalog = true;
      return Response.json({ data: [{ id: 'unapproved:cloud', owned_by: 'openai' }] });
    }
    const { model, messages } = JSON.parse(String(init.body));
    requests.push({ url, model, messages });
    return requests.length === 1
      ? new Response(null, { status: 404 })
      : Response.json({ choices: [{ message: { content: 'ok' } }] });
  });

  const { createFlowlessLlm } = await import('../lib/server/llm');
  const llm = await createFlowlessLlm({ preferredModel: 'unapproved:cloud' });
  assert.ok(llm);
  assert.equal(await llm.call([
    { role: 'system', content: 'Referensi: PT Contoh menyetujui.' },
    { role: 'user', content: 'Tim Pengadaan menghubungi PT Contoh.' },
  ]), 'ok');

  const messages = [
    { role: 'system', content: 'Referensi: Vendor A menyetujui.' },
    { role: 'user', content: 'Tim Pengadaan menghubungi Vendor A.' },
  ];
  assert.deepEqual(requests, [
    { url: 'https://flowles.example/api/chat/completions', model: 'test-model', messages },
    { url: 'https://flowles.example/openai/chat/completions', model: 'test-model', messages },
  ]);
  assert.equal(checkedCatalog, true);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchReferenceSops, findReferenceSop, REFERENCE_SOPS } from '../lib/discover/library';
import { buildExtractionPrompt } from '../lib/ai/prompt';
import { validServiceUrl, maskKey, providerOf } from '../lib/server/aiConnections';

test('discover: keyword search finds the right SOP first, affix-aware', () => {
  assert.equal(searchReferenceSops('perizinan')[0].sop.id, 'gov-izin-usaha');
  assert.equal(searchReferenceSops('cuti')[0].sop.id, 'co-cuti');
  assert.equal(searchReferenceSops('disposisi surat')[0].sop.id, 'gov-surat-masuk');
  // "memverifikasi" in a query still matches "verifikasi" in the library.
  assert.ok(searchReferenceSops('memverifikasi data penerima').some((h) => h.sop.id === 'gov-bansos'));
});

test('discover: unknown words give no results; empty query lists everything, own org type first', () => {
  assert.equal(searchReferenceSops('xyzabc qwerty').length, 0);
  const all = searchReferenceSops('', 'perusahaan');
  assert.equal(all.length, REFERENCE_SOPS.length);
  assert.equal(all[0].sop.orgType, 'perusahaan');
});

test('discover: org type breaks ties toward the user organisation', () => {
  const gov = searchReferenceSops('pengadaan barang', 'pemerintah')[0].sop;
  const co = searchReferenceSops('pengadaan barang', 'perusahaan')[0].sop;
  assert.equal(gov.orgType, 'pemerintah');
  assert.equal(co.orgType, 'perusahaan');
});

test('discover: only known ids resolve (no free text from the client)', () => {
  assert.equal(findReferenceSop('gov-pengaduan')?.title, 'Penanganan Pengaduan Masyarakat');
  assert.equal(findReferenceSop('../../etc/passwd'), undefined);
  assert.equal(findReferenceSop(42), undefined);
});

test('prompt: a reference SOP is included as style guidance, with the no-copy rule', () => {
  const ref = findReferenceSop('gov-izin-usaha')!;
  const prompt = buildExtractionPrompt('Petugas memeriksa berkas.', 'pemerintah', { title: ref.title, text: ref.text });
  assert.match(prompt, /SOP REFERENSI/);
  assert.match(prompt, /JANGAN menyalin langkah/);
  assert.match(prompt, /Penerbitan Izin Usaha Mikro/);
  assert.doesNotMatch(buildExtractionPrompt('Petugas memeriksa berkas.'), /SOP REFERENSI/);
});

test('connections: URL validation, key masking, provider detection', () => {
  assert.equal(validServiceUrl('https://api.example.com/v1/', false), 'https://api.example.com/v1');
  assert.equal(validServiceUrl('http://api.example.com', false), null, 'cloud must be https');
  assert.equal(validServiceUrl('http://localhost:11434', true), 'http://localhost:11434');
  assert.equal(validServiceUrl('javascript:alert(1)', true), null);
  assert.equal(validServiceUrl(42, true), null);
  assert.equal(maskKey('AIzaSyExampleKey1234'), '••••1234');
  assert.equal(maskKey(undefined), null);
  assert.equal(providerOf('https://generativelanguage.googleapis.com/v1beta/openai'), 'gemini');
  assert.equal(providerOf('https://api.lain.com/v1'), 'custom');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeAttachment,
  describeAttachment,
  combineAttachmentText,
  attachmentCard,
  cardsFromStored,
  previewOf,
  MAX_COMBINED_CHARS,
} from '../lib/chat/attachments';
import { toStoredChat, fromStoredChat } from '../lib/chat/history';

const SOP = 'SOP Cuti\n1. Pegawai mengajukan cuti.\n2. Kepala Bagian menyetujui cuti.\n3. Petugas mencatat cuti.';

test('attachments: an upload becomes a card with type, pages, words, size and a preview', () => {
  const a = makeAttachment({ id: 'u1', filename: 'SOP-Cuti.PDF', content: `  ${SOP}  `, size: 250_880, pages: 2 })!;
  assert.equal(a.kind, 'pdf');
  assert.equal(a.pages, 2);
  assert.equal(a.words, 15);
  assert.equal(a.text, SOP);
  assert.match(a.preview, /^SOP Cuti\n1\. Pegawai mengajukan cuti\./);
  assert.equal(describeAttachment(a), 'PDF · 2 halaman · 15 kata · 245 KB');
  assert.equal(makeAttachment({ filename: 'kosong.pdf', content: '   ' }), null);
  assert.equal(makeAttachment({ content: SOP }), null);
});

test('attachments: preview keeps the first lines only', () => {
  const long = Array.from({ length: 20 }, (_, i) => `${i + 1}. Langkah ke-${i + 1} dikerjakan oleh petugas.`).join('\n');
  const preview = previewOf(long);
  assert.equal(preview.split('\n').length, 5);
  assert.ok(previewOf('x'.repeat(1000)).endsWith('…'));
});

test('attachments: several files are combined with their names; very long text is cut', () => {
  const a = makeAttachment({ filename: 'a.pdf', content: SOP })!;
  const b = makeAttachment({ filename: 'b.docx', content: 'Lampiran: formulir cuti.' })!;
  assert.equal(combineAttachmentText([a]).text, SOP);
  const both = combineAttachmentText([a, b]);
  assert.match(both.text, /^=== a\.pdf ===\nSOP Cuti/);
  assert.match(both.text, /=== b\.docx ===\nLampiran: formulir cuti\.$/);
  const huge = makeAttachment({ filename: 'besar.txt', content: 'a '.repeat(MAX_COMBINED_CHARS) })!;
  const cut = combineAttachmentText([huge]);
  assert.equal(cut.truncated, true);
  assert.equal(cut.text.length, MAX_COMBINED_CHARS);
});

test('attachments: chat history keeps the card but not the full text', () => {
  const a = makeAttachment({ id: 'u1', filename: 'SOP-Cuti.pdf', content: SOP, size: 1000, pages: 1 })!;
  assert.ok(!('text' in attachmentCard(a)));
  const stored = toStoredChat([{ id: 'm1', sender: 'user', content: '', timestamp: '10:00', attachments: [a] }]);
  assert.equal(stored[0].attachments?.[0].name, 'SOP-Cuti.pdf');
  assert.equal((stored[0].attachments?.[0] as { text?: string }).text, undefined, 'full text is not stored');
  const restored = fromStoredChat(JSON.parse(JSON.stringify(stored)));
  assert.equal(restored[0].content, '');
  assert.equal(restored[0].attachments?.[0].pages, 1);
  assert.equal(restored[0].attachments?.[0].text, undefined);
  assert.deepEqual(cardsFromStored([{ name: 1 }, 'x', null]), []);
});

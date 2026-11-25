import type { ProcessElement, SOPProcessExtraction } from '../types/process';

/**
 * SOP document in the PermenPAN-RB No. 35/2012 format (SOP Administrasi Pemerintahan):
 * an identity page, a procedure table (activity, one column per performer, quality standards) and,
 * added by Flowles, the BPMN diagram. The procedure rows come from the process; the identity and the
 * quality-standard cells are edited by the user.
 */

export interface SopIdentity {
  instansi: string;
  unitKerja: string;
  /** data:image/... URL of the institution logo. */
  logoDataUrl?: string;
  namaSop: string;
  nomorSop: string;
  tanggalPembuatan: string;
  tanggalRevisi: string;
  tanggalEfektif: string;
  disahkanJabatan: string;
  disahkanNama: string;
  disahkanNip: string;
  dasarHukum: string;
  kualifikasiPelaksana: string;
  keterkaitan: string;
  peralatan: string;
  peringatan: string;
  pencatatan: string;
  /** Global (ISO 9001 style) template fields. */
  tujuan: string;
  ruangLingkup: string;
  definisi: string;
  referensi: string;
  disiapkanOleh: string;
  versi: string;
}

/** Document templates: Indonesian government SOP AP, or a general/industry (ISO 9001 style) SOP. */
export type SopTemplate = 'permenpan' | 'global';

export interface SopRow {
  /** Element the row comes from. */
  elementId: string;
  no: number;
  kind: 'kegiatan' | 'keputusan';
  kegiatan: string;
  pelaksana: string;
  kelengkapan: string;
  waktu: string;
  output: string;
  keterangan: string;
}

export const EMPTY_IDENTITY: SopIdentity = {
  instansi: '',
  unitKerja: '',
  namaSop: '',
  nomorSop: '',
  tanggalPembuatan: '',
  tanggalRevisi: '',
  tanggalEfektif: '',
  disahkanJabatan: '',
  disahkanNama: '',
  disahkanNip: '',
  dasarHukum: '',
  kualifikasiPelaksana: '',
  keterkaitan: '',
  peralatan: '',
  peringatan: '',
  pencatatan: '',
  tujuan: '',
  ruangLingkup: '',
  definisi: '',
  referensi: '',
  disiapkanOleh: '',
  versi: '1.0',
};

const isTask = (e?: ProcessElement) => !!e && e.type.endsWith('Task');
const isDecision = (e: ProcessElement | undefined, outCount: number) => !!e && e.type === 'exclusiveGateway' && outCount > 1;

/**
 * Procedure rows in reading order: by the longest path from the start (like the diagram, left to
 * right), the main branch before the default ("else") branch. Decisions say where each answer leads.
 */
export function buildSopRows(process: SOPProcessExtraction): SopRow[] {
  const byId = new Map(process.elements.map((e) => [e.id, e]));
  const out = (id: string) => process.flows.filter((f) => f.sourceRef === id);

  // Back edges (loops) via DFS from the start, so ranks are well defined.
  const back = new Set<string>();
  const state = new Map<string, 1 | 2>();
  const dfs = (id: string) => {
    state.set(id, 1);
    for (const f of out(id)) {
      const s = state.get(f.targetRef);
      if (s === 1) back.add(f.id);
      else if (!s) dfs(f.targetRef);
    }
    state.set(id, 2);
  };
  const starts = process.elements.filter((e) => e.type === 'startEvent');
  [...starts, ...process.elements].forEach((e) => !state.has(e.id) && dfs(e.id));

  // Longest-path rank and a branch weight (default branches sort after main ones).
  const rank = new Map<string, number>();
  const weight = new Map<string, number>();
  const visit = (id: string, r: number, w: number) => {
    if ((rank.get(id) ?? -1) >= r) return;
    rank.set(id, r);
    weight.set(id, Math.min(weight.get(id) ?? Infinity, w));
    for (const f of out(id)) {
      if (back.has(f.id)) continue;
      visit(f.targetRef, r + 1, w + (f.isDefault ? 1 : 0));
    }
  };
  starts.forEach((s) => visit(s.id, 0, 0));

  const included = process.elements.filter((e) => isTask(e) || isDecision(e, out(e.id).length));
  included.sort(
    (a, b) =>
      (weight.get(a.id) ?? 99) - (weight.get(b.id) ?? 99) ||
      (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999) ||
      process.elements.indexOf(a) - process.elements.indexOf(b)
  );
  const number = new Map(included.map((e, i) => [e.id, i + 1]));

  /** Where a branch leads: the next row, or the end event it reaches. */
  const destination = (targetId: string, seen = new Set<string>()): string => {
    if (seen.has(targetId)) return 'langkah sebelumnya';
    seen.add(targetId);
    if (number.has(targetId)) return `langkah ${number.get(targetId)}`;
    const t = byId.get(targetId);
    if (!t) return '-';
    if (t.type === 'endEvent') return `selesai (${t.name})`;
    const next = out(targetId);
    return next.length ? destination(next[0].targetRef, seen) : '-';
  };

  return included.map((e) => {
    const outputMatch = (e.description || '').match(/Output:\s*(.+)$/i);
    if (e.type === 'exclusiveGateway') {
      const branches = out(e.id).map((f) => `${f.condition || (f.isDefault ? 'Lainnya' : 'Ya')}: ${destination(f.targetRef)}`);
      return {
        elementId: e.id,
        no: number.get(e.id)!,
        kind: 'keputusan' as const,
        kegiatan: e.name || 'Keputusan',
        pelaksana: e.actor || '',
        kelengkapan: '',
        waktu: e.slaDuration || '',
        output: '',
        keterangan: branches.join('; '),
      };
    }
    return {
      elementId: e.id,
      no: number.get(e.id)!,
      kind: 'kegiatan' as const,
      kegiatan: e.name,
      pelaksana: e.actor || '',
      kelengkapan: '',
      waktu: e.slaDuration || '',
      output: outputMatch ? outputMatch[1].trim() : '',
      keterangan: '',
    };
  });
}

/** Performer columns, in order of first appearance in the procedure. */
export function pelaksanaColumns(rows: SopRow[]): string[] {
  return Array.from(new Set(rows.map((r) => r.pelaksana.trim()).filter(Boolean)));
}

const esc = (s: string) =>
  (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Multi-line text as a list when it has several lines, else a paragraph. */
const block = (s: string) => {
  const lines = (s || '').split('\n').map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
  if (lines.length === 0) return '<span class="muted">-</span>';
  if (lines.length === 1) return esc(lines[0]);
  return `<ol>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ol>`;
};

const safeImage = (url?: string) => (url && /^data:image\/(png|jpe?g|svg\+xml|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(url) ? url : '');

/**
 * Standalone, print-ready HTML of the SOP document (A4; the procedure page is landscape).
 * Every user value is escaped. `diagramSvg` is the BPMN diagram as exported by bpmn-js.
 */
export function renderSopHtml(
  identity: SopIdentity,
  rows: SopRow[],
  diagramSvg?: string,
  template: SopTemplate = 'permenpan'
): string {
  if (template === 'global') return renderGlobalSopHtml(identity, rows, diagramSvg);
  const cols = pelaksanaColumns(rows);
  const logo = safeImage(identity.logoDataUrl);
  const svgImg = diagramSvg
    ? `data:image/svg+xml;base64,${typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(diagramSvg))) : Buffer.from(diagramSvg).toString('base64')}`
    : '';

  const identityRow = (label: string, value: string) => `<tr><th>${label}</th><td>${esc(value) || '<span class="muted">-</span>'}</td></tr>`;
  const symbol = (r: SopRow, col: string) =>
    r.pelaksana.trim() === col ? `<span class="sym ${r.kind === 'keputusan' ? 'dec' : 'act'}"></span>` : '';

  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><title>${esc(identity.namaSop || 'SOP')}</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  @page landscape { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: "Times New Roman", Times, serif; font-size: 11pt; color: #000; margin: 0; background: #e5e5e5; }
  .page { background: #fff; width: 210mm; min-height: 297mm; margin: 0 auto 12px; padding: 14mm; }
  .page.land { width: 297mm; min-height: 210mm; padding: 12mm; page: landscape; }
  @media print { body { background: #fff; } .page { margin: 0; width: auto; min-height: 0; padding: 0; break-after: page; } .page:last-child { break-after: auto; } }
  table { width: 100%; border-collapse: collapse; }
  td, th { border: 1px solid #000; padding: 4px 6px; vertical-align: top; text-align: left; }
  .head td { vertical-align: middle; }
  .brand { width: 42%; text-align: center; }
  .brand img { max-height: 70px; max-width: 120px; display: block; margin: 0 auto 6px; }
  .brand .inst { font-weight: bold; text-transform: uppercase; font-size: 12pt; }
  .brand .unit { font-size: 10.5pt; margin-top: 2px; }
  .ident th { width: 38%; font-weight: normal; }
  .ident td { font-weight: bold; }
  .grid th { background: #f2f2f2; width: 50%; }
  .grid td { height: 70px; }
  ol { margin: 0; padding-left: 16px; } li { margin: 1px 0; }
  .muted { color: #777; }
  h2 { font-size: 12pt; text-align: center; margin: 0 0 8px; text-transform: uppercase; }
  .proc th { background: #f2f2f2; text-align: center; vertical-align: middle; font-size: 10pt; }
  .proc td { font-size: 10pt; }
  .proc td.c { text-align: center; vertical-align: middle; }
  .sym { display: inline-block; width: 26px; height: 16px; border: 1.5px solid #000; }
  .sym.dec { width: 18px; height: 18px; transform: rotate(45deg); }
  .diagram img { width: 100%; height: auto; border: 1px solid #ccc; }
  .caption { font-size: 9.5pt; text-align: center; margin-top: 6px; }
  .legend { font-size: 9pt; margin-top: 6px; }
  .legend .sym { vertical-align: middle; margin: 0 4px 0 8px; transform-origin: center; }
</style></head><body>
<section class="page">
  <table class="head">
    <tr>
      <td class="brand" rowspan="1">
        ${logo ? `<img src="${logo}" alt="Logo instansi">` : ''}
        <div class="inst">${esc(identity.instansi) || '<span class="muted">Nama Instansi</span>'}</div>
        <div class="unit">${esc(identity.unitKerja)}</div>
      </td>
      <td style="padding:0">
        <table class="ident">
          ${identityRow('Nomor SOP', identity.nomorSop)}
          ${identityRow('Tanggal Pembuatan', identity.tanggalPembuatan)}
          ${identityRow('Tanggal Revisi', identity.tanggalRevisi)}
          ${identityRow('Tanggal Efektif', identity.tanggalEfektif)}
          <tr><th>Disahkan oleh</th><td>${esc(identity.disahkanJabatan) || '<span class="muted">-</span>'}<br><br><br>${esc(identity.disahkanNama)}${identity.disahkanNip ? `<br><span style="font-weight:normal">NIP. ${esc(identity.disahkanNip)}</span>` : ''}</td></tr>
          ${identityRow('Nama SOP', identity.namaSop)}
        </table>
      </td>
    </tr>
  </table>
  <table class="grid" style="margin-top:8px">
    <tr><th>Dasar Hukum</th><th>Kualifikasi Pelaksana</th></tr>
    <tr><td>${block(identity.dasarHukum)}</td><td>${block(identity.kualifikasiPelaksana)}</td></tr>
    <tr><th>Keterkaitan</th><th>Peralatan / Perlengkapan</th></tr>
    <tr><td>${block(identity.keterkaitan)}</td><td>${block(identity.peralatan)}</td></tr>
    <tr><th>Peringatan</th><th>Pencatatan dan Pendataan</th></tr>
    <tr><td>${block(identity.peringatan)}</td><td>${block(identity.pencatatan)}</td></tr>
  </table>
</section>
<section class="page land">
  <h2>Prosedur: ${esc(identity.namaSop)}</h2>
  <table class="proc">
    <thead>
      <tr>
        <th rowspan="2" style="width:28px">No</th>
        <th rowspan="2">Kegiatan</th>
        <th colspan="${Math.max(1, cols.length)}">Pelaksana</th>
        <th colspan="3">Mutu Baku</th>
        <th rowspan="2">Keterangan</th>
      </tr>
      <tr>
        ${cols.length ? cols.map((c) => `<th>${esc(c)}</th>`).join('') : '<th>-</th>'}
        <th>Kelengkapan</th><th>Waktu</th><th>Output</th>
      </tr>
    </thead>
    <tbody>
      ${rows
        .map(
          (r) => `<tr>
        <td class="c">${r.no}</td>
        <td>${esc(r.kegiatan)}</td>
        ${cols.length ? cols.map((c) => `<td class="c">${symbol(r, c)}</td>`).join('') : '<td></td>'}
        <td>${esc(r.kelengkapan)}</td><td>${esc(r.waktu)}</td><td>${esc(r.output)}</td>
        <td>${esc(r.keterangan)}</td>
      </tr>`
        )
        .join('')}
    </tbody>
  </table>
  <div class="legend">Simbol: <span class="sym act"></span> kegiatan <span class="sym dec"></span> keputusan</div>
</section>
${
  svgImg
    ? `<section class="page land diagram">
  <h2>Diagram Alur BPMN 2.0</h2>
  <img src="${svgImg}" alt="Diagram BPMN">
  <div class="caption">Diagram BPMN 2.0 (ISO/IEC 19510) yang dihasilkan Flowles dari naskah SOP ini.</div>
</section>`
    : ''
}
</body></html>`;
}

function svgDataUrl(svg?: string): string {
  if (!svg) return '';
  const b64 = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(svg))) : Buffer.from(svg).toString('base64');
  return `data:image/svg+xml;base64,${b64}`;
}

/** Responsibilities per role, derived from the procedure: which steps each role performs. */
export function responsibilities(rows: SopRow[]): Array<{ role: string; steps: string[] }> {
  return pelaksanaColumns(rows).map((role) => ({
    role,
    steps: rows.filter((r) => r.pelaksana.trim() === role).map((r) => `${r.no}. ${r.kegiatan}`),
  }));
}

/** General / industry SOP in an ISO 9001 style document layout. */
export function renderGlobalSopHtml(identity: SopIdentity, rows: SopRow[], diagramSvg?: string): string {
  const logo = safeImage(identity.logoDataUrl);
  const svgImg = svgDataUrl(diagramSvg);
  const dash = '<span class="muted">-</span>';
  const v = (s: string) => esc(s) || dash;
  const header = `<table class="hdr">
    <tr>
      <td class="logo" rowspan="3">${logo ? `<img src="${logo}" alt="Logo">` : ''}</td>
      <td class="org" rowspan="3"><div class="inst">${esc(identity.instansi) || '<span class="muted">Nama Organisasi</span>'}</div><div class="unit">${esc(identity.unitKerja)}</div><div class="kind">STANDARD OPERATING PROCEDURE</div><div class="title">${esc(identity.namaSop)}</div></td>
      <th>No. Dokumen</th><td>${v(identity.nomorSop)}</td>
    </tr>
    <tr><th>Revisi / Versi</th><td>${v(identity.versi)}</td></tr>
    <tr><th>Tanggal Efektif</th><td>${v(identity.tanggalEfektif)}</td></tr>
  </table>`;

  const section = (n: number, title: string, body: string) => `<h3>${n}. ${title}</h3><div class="body">${body}</div>`;
  const resp = responsibilities(rows)
    .map((r) => `<tr><td><b>${esc(r.role)}</b></td><td>${r.steps.map((s) => esc(s)).join('<br>')}</td></tr>`)
    .join('');

  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><title>${esc(identity.namaSop || 'SOP')}</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 10pt; color: #111; margin: 0; background: #e5e5e5; }
  .page { background: #fff; width: 210mm; min-height: 297mm; margin: 0 auto 12px; padding: 14mm; }
  @media print { body { background: #fff; } .page { margin: 0; width: auto; min-height: 0; padding: 0; break-after: page; } .page:last-child { break-after: auto; } }
  table { width: 100%; border-collapse: collapse; }
  td, th { border: 1px solid #333; padding: 4px 6px; vertical-align: top; text-align: left; }
  .hdr th { width: 22%; background: #f3f4f6; font-weight: 600; font-size: 9pt; }
  .hdr td { font-size: 9pt; }
  .hdr .logo { width: 70px; text-align: center; vertical-align: middle; }
  .hdr .logo img { max-width: 60px; max-height: 60px; }
  .hdr .org { text-align: center; vertical-align: middle; }
  .org .inst { font-weight: 700; font-size: 11pt; text-transform: uppercase; }
  .org .unit { font-size: 9pt; color: #444; }
  .org .kind { font-size: 8.5pt; letter-spacing: .08em; color: #555; margin-top: 6px; }
  .org .title { font-weight: 700; font-size: 11pt; margin-top: 2px; }
  h3 { font-size: 10.5pt; margin: 14px 0 4px; border-bottom: 1px solid #333; padding-bottom: 2px; }
  .body { margin-left: 2px; }
  ol { margin: 0; padding-left: 16px; } li { margin: 1px 0; }
  .muted { color: #777; }
  .proc th { background: #f3f4f6; font-size: 9pt; text-align: center; }
  .proc td { font-size: 9pt; }
  .proc td.c { text-align: center; }
  .diagram img { width: 100%; height: auto; border: 1px solid #ccc; margin-top: 4px; }
  .sign td { border: 1px solid #333; height: 70px; text-align: center; vertical-align: bottom; font-size: 9pt; }
  .sign th { background: #f3f4f6; text-align: center; font-size: 9pt; }
</style></head><body>
<section class="page">
  ${header}
  ${section(1, 'Tujuan', block(identity.tujuan))}
  ${section(2, 'Ruang Lingkup', block(identity.ruangLingkup))}
  ${section(3, 'Definisi', block(identity.definisi))}
  ${section(4, 'Tanggung Jawab', resp ? `<table><tr><th style="width:30%">Peran</th><th>Langkah yang menjadi tanggung jawab</th></tr>${resp}</table>` : dash)}
  ${section(
    5,
    'Prosedur',
    `<table class="proc"><thead><tr><th style="width:28px">No</th><th>Langkah</th><th>Penanggung Jawab</th><th>Waktu</th><th>Output / Rekaman</th><th>Keterangan</th></tr></thead><tbody>${rows
      .map(
        (r) =>
          `<tr><td class="c">${r.no}</td><td>${r.kind === 'keputusan' ? '<i>Keputusan:</i> ' : ''}${esc(r.kegiatan)}</td><td>${esc(r.pelaksana)}</td><td>${esc(r.waktu)}</td><td>${esc(r.output)}</td><td>${esc(r.keterangan)}</td></tr>`
      )
      .join('')}</tbody></table>`
  )}
</section>
<section class="page">
  ${header}
  ${svgImg ? section(6, 'Diagram Alur (BPMN 2.0)', `<div class="diagram"><img src="${svgImg}" alt="Diagram BPMN"></div>`) : section(6, 'Diagram Alur (BPMN 2.0)', dash)}
  ${section(7, 'Catatan dan Rekaman', block(identity.pencatatan))}
  ${section(8, 'Referensi', block([identity.dasarHukum, identity.referensi].filter(Boolean).join('\n')))}
  ${section(
    9,
    'Riwayat Revisi',
    `<table><tr><th style="width:15%">Versi</th><th style="width:25%">Tanggal</th><th>Keterangan</th></tr><tr><td>${v(identity.versi)}</td><td>${v(identity.tanggalRevisi || identity.tanggalPembuatan)}</td><td>${identity.tanggalRevisi ? 'Revisi dokumen' : 'Penerbitan pertama'}</td></tr></table>`
  )}
  <table class="sign" style="margin-top:16px"><tr><th>Disiapkan oleh</th><th>Disetujui oleh</th></tr>
    <tr><td>${esc(identity.disiapkanOleh) || '&nbsp;'}</td><td>${esc(identity.disahkanNama) || '&nbsp;'}${identity.disahkanJabatan ? `<br>${esc(identity.disahkanJabatan)}` : ''}</td></tr>
  </table>
</section>
</body></html>`;
}

import type { OrgType } from '../persona';
import { wordsMatch } from '../ai/trace';

/**
 * Reference SOP library for "Discover SOP": example procedures a user can start from, or use as a
 * reference so the AI follows the structure and the job titles of a similar SOP. All entries are
 * fictional examples written for Flowles (no real institution or company data).
 */
export interface ReferenceSop {
  id: string;
  title: string;
  orgType: OrgType;
  sector: string;
  keywords: string[];
  summary: string;
  actors: string[];
  text: string;
}

export const REFERENCE_SOPS: ReferenceSop[] = [
  {
    id: 'gov-izin-usaha',
    title: 'Penerbitan Izin Usaha Mikro',
    orgType: 'pemerintah',
    sector: 'Perizinan',
    keywords: ['izin', 'perizinan', 'usaha', 'umkm', 'dpmptsp', 'loket', 'berkas', 'tanda tangan elektronik'],
    summary: 'Permohonan di loket, pemeriksaan kelengkapan, verifikasi teknis, paraf, tanda tangan elektronik, dan penyerahan izin.',
    actors: ['Pemohon', 'Petugas Loket', 'Kepala Seksi Perizinan', 'Kepala Bidang', 'Kepala Dinas'],
    text: `SOP Penerbitan Izin Usaha Mikro
1. Pemohon mengajukan permohonan izin beserta berkas persyaratan melalui loket DPMPTSP.
2. Petugas Loket memeriksa kelengkapan berkas paling lama 30 menit.
3. Jika berkas tidak lengkap, Petugas Loket mengembalikan berkas kepada Pemohon untuk dilengkapi.
4. Jika berkas lengkap, Kepala Seksi Perizinan melakukan verifikasi teknis paling lama 2 hari kerja.
5. Kepala Bidang memaraf draf surat izin.
6. Kepala Dinas menandatangani surat izin secara elektronik.
7. Petugas Loket menyerahkan surat izin kepada Pemohon.`,
  },
  {
    id: 'gov-pengaduan',
    title: 'Penanganan Pengaduan Masyarakat',
    orgType: 'pemerintah',
    sector: 'Layanan Publik',
    keywords: ['pengaduan', 'aduan', 'keluhan', 'masyarakat', 'lapor', 'disposisi', 'tindak lanjut'],
    summary: 'Pengaduan lewat aplikasi, telaah kewenangan, penunjukan unit kerja, tindak lanjut 14 hari, jawaban ke pelapor.',
    actors: ['Masyarakat', 'Admin Pengaduan', 'Kepala Bagian', 'Unit Kerja'],
    text: `SOP Penanganan Pengaduan Masyarakat
Masyarakat menyampaikan pengaduan melalui aplikasi. Admin Pengaduan menelaah pengaduan dalam 1 hari kerja.
Bila pengaduan bukan kewenangan instansi, Admin Pengaduan meneruskannya ke instansi yang berwenang dan memberi tahu pelapor.
Bila merupakan kewenangan instansi, Kepala Bagian menunjuk unit kerja penanggung jawab.
Unit Kerja menindaklanjuti pengaduan paling lama 14 hari dan melaporkan hasilnya.
Admin Pengaduan menyampaikan jawaban kepada pelapor melalui aplikasi.`,
  },
  {
    id: 'gov-bansos',
    title: 'Penyaluran Bantuan Sosial Tunai',
    orgType: 'pemerintah',
    sector: 'Sosial',
    keywords: ['bantuan', 'bansos', 'sosial', 'penerima', 'desa', 'verifikasi data', 'penyaluran'],
    summary: 'Usulan desa, padanan data kependudukan, penetapan penerima, persiapan dana paralel, penyaluran, teguran bila terlambat.',
    actors: ['Operator Desa', 'Verifikator Dinas Sosial', 'Kepala Bidang Perlindungan Sosial', 'Bendahara', 'Petugas Pendamping'],
    text: `SOP Penyaluran Bantuan Sosial Tunai
1. Operator Desa mengusulkan data calon penerima bantuan ke Dinas Sosial.
2. Verifikator Dinas Sosial memadankan data dengan data kependudukan.
3. Apabila data tidak padan, usulan dikembalikan ke Operator Desa untuk diperbaiki.
4. Apabila data padan, Kepala Bidang Perlindungan Sosial menetapkan daftar penerima.
5. Bersamaan dengan itu, Bendahara menyiapkan dana dan Petugas Pendamping menjadwalkan penyaluran.
6. Petugas Pendamping menyalurkan bantuan kepada penerima dan membuat berita acara.
7. Apabila berita acara belum diterima Dinas Sosial dalam 7 hari, Kepala Bidang mengirim teguran kepada Petugas Pendamping.`,
  },
  {
    id: 'gov-dokumen-kependudukan',
    title: 'Pengurusan Dokumen Kependudukan (format tabel)',
    orgType: 'pemerintah',
    sector: 'Kependudukan',
    keywords: ['kependudukan', 'ktp', 'kk', 'dukcapil', 'dokumen', 'tabel', 'permenpan'],
    summary: 'Matriks SOP AP: pengajuan berkas, verifikasi fisik, pemeriksaan data, validasi dan tanda tangan digital.',
    actors: ['Pemohon', 'Petugas Loket', 'Kepala Seksi', 'Kepala Dinas'],
    text: `SOP Pengurusan Dokumen Kependudukan
| No | Kegiatan | Pelaksana | Waktu | Output |
|---|---|---|---|---|
| 1 | Mengajukan berkas permohonan | Pemohon | 15 menit | Berkas Permohonan |
| 2 | Verifikasi kelengkapan berkas fisik | Petugas Loket | 30 menit | Tanda Terima Berkas |
| 3 | Jika berkas tidak lengkap, kembalikan kepada pemohon | Petugas Loket | 10 menit | Berkas Dikembalikan |
| 4 | Periksa kesesuaian data kependudukan | Kepala Seksi | 1 jam | Draf Dokumen |
| 5 | Validasi dan tanda tangan digital | Kepala Dinas | 1 hari | Dokumen Resmi Terbit |`,
  },
  {
    id: 'gov-surat-masuk',
    title: 'Pengelolaan Surat Masuk dan Disposisi',
    orgType: 'pemerintah',
    sector: 'Tata Usaha',
    keywords: ['surat', 'surat masuk', 'disposisi', 'tata usaha', 'arsip', 'persuratan', 'naskah dinas'],
    summary: 'Pencatatan agenda, disposisi pimpinan, tindak lanjut unit, laporan, dan pengarsipan.',
    actors: ['Staf Tata Usaha', 'Sekretaris', 'Kepala Dinas', 'Kepala Bidang'],
    text: `SOP Pengelolaan Surat Masuk dan Disposisi
1. Staf Tata Usaha menerima dan mencatat surat masuk pada buku agenda dalam 1 jam.
2. Sekretaris menelaah surat dan meneruskannya kepada Kepala Dinas.
3. Kepala Dinas memberikan disposisi kepada Kepala Bidang terkait.
4. Jika surat bersifat segera, Kepala Bidang menindaklanjuti paling lama 1 hari kerja; jika tidak, paling lama 3 hari kerja.
5. Kepala Bidang melaporkan hasil tindak lanjut kepada Kepala Dinas.
6. Staf Tata Usaha mengarsipkan surat beserta lembar disposisi.`,
  },
  {
    id: 'gov-pengadaan-langsung',
    title: 'Pengadaan Langsung Barang (format tabel)',
    orgType: 'pemerintah',
    sector: 'Pengadaan',
    keywords: ['pengadaan', 'barang', 'ppk', 'pejabat pengadaan', 'survei harga', 'negosiasi', 'surat pesanan'],
    summary: 'Penyusunan kebutuhan, survei harga, negosiasi, revisi anggaran bila melebihi pagu, surat pesanan, pemeriksaan barang.',
    actors: ['Pejabat Pembuat Komitmen', 'Pejabat Pengadaan', 'Tim Pemeriksa'],
    text: `SOP Pengadaan Langsung Barang
| No | Kegiatan | Pelaksana | Mutu Baku Waktu | Output |
|---|---|---|---|---|
| 1 | Menyusun kebutuhan barang | Pejabat Pembuat Komitmen | 1 hari | Dokumen Kebutuhan |
| 2 | Melakukan survei harga ke minimal 2 penyedia | Pejabat Pengadaan | 2 hari | Daftar Harga |
| 3 | Menegosiasikan harga dengan penyedia terpilih | Pejabat Pengadaan | 1 hari | Berita Acara Negosiasi |
| 4 | Apabila harga melebihi pagu, mengajukan revisi anggaran | Pejabat Pembuat Komitmen | 3 hari | Revisi Anggaran |
| 5 | Menerbitkan surat pesanan | Pejabat Pembuat Komitmen | 1 hari | Surat Pesanan |
| 6 | Memeriksa barang yang diterima | Tim Pemeriksa | 1 hari | Berita Acara Pemeriksaan |`,
  },
  {
    id: 'co-pengadaan',
    title: 'Pengadaan Barang Operasional',
    orgType: 'perusahaan',
    sector: 'Procurement',
    keywords: ['pengadaan', 'procurement', 'purchase order', 'po', 'vendor', 'approval', 'persetujuan', 'gudang'],
    summary: 'Permintaan barang, tinjauan manajer, persetujuan direktur di atas 10 juta, PO ke vendor, penerimaan, pembayaran.',
    actors: ['Staf', 'Manajer Divisi', 'Direktur Keuangan', 'Procurement', 'Gudang', 'Finance'],
    text: `SOP Pengadaan Barang Operasional
Staf mengisi formulir permintaan barang di sistem. Manajer Divisi meninjau permintaan.
Bila ditolak, staf menerima notifikasi penolakan dan proses selesai.
Bila disetujui dan nilai di atas 10 juta rupiah, Direktur Keuangan harus memberi persetujuan tambahan.
Setelah disetujui, bagian Procurement membuat purchase order dan mengirimkannya ke vendor.
Gudang menerima barang dan mencatat penerimaan di sistem. Finance membayar tagihan vendor.`,
  },
  {
    id: 'co-reimburse',
    title: 'Reimbursement Perjalanan Dinas',
    orgType: 'perusahaan',
    sector: 'Keuangan',
    keywords: ['reimburse', 'reimbursement', 'klaim', 'perjalanan dinas', 'biaya', 'finance', 'transfer'],
    summary: 'Unggah bukti, persetujuan atasan, verifikasi finance, persetujuan direktur di atas 5 juta, transfer dan email.',
    actors: ['Karyawan', 'Atasan', 'Finance', 'Direktur'],
    text: `SOP Reimbursement Perjalanan Dinas
1. Karyawan mengunggah bukti pengeluaran paling lambat 5 hari setelah perjalanan.
2. Atasan langsung menyetujui laporan perjalanan.
3. Finance memverifikasi kesesuaian bukti dengan kebijakan perusahaan.
4. Jika ada bukti yang tidak sesuai, Finance meminta karyawan memperbaiki laporan.
5. Jika total di atas 5 juta rupiah, laporan memerlukan persetujuan Direktur.
6. Finance mentransfer dana ke rekening karyawan dan sistem mengirim email konfirmasi.`,
  },
  {
    id: 'co-onboarding',
    title: 'Onboarding Karyawan Baru',
    orgType: 'perusahaan',
    sector: 'SDM',
    keywords: ['onboarding', 'karyawan baru', 'hrd', 'kontrak', 'laptop', 'akun', 'orientasi', 'rekrutmen'],
    summary: 'Surat penawaran, kontrak, persiapan laptop/akun dan meja secara paralel, orientasi hari pertama.',
    actors: ['HRD', 'Tim IT', 'General Affair', 'Atasan'],
    text: `SOP Onboarding Karyawan Baru
HRD mengirim surat penawaran kepada kandidat. Jika kandidat menolak, HRD menutup lowongan atau memilih kandidat cadangan.
Jika kandidat menerima, HRD menyiapkan kontrak kerja. Pada saat yang sama, tim IT menyiapkan laptop dan akun email,
dan General Affair menyiapkan meja kerja serta kartu akses.
Pada hari pertama, HRD memberikan orientasi perusahaan dan atasan memperkenalkan tim.`,
  },
  {
    id: 'co-cuti',
    title: 'Pengajuan Cuti Karyawan',
    orgType: 'perusahaan',
    sector: 'SDM',
    keywords: ['cuti', 'izin', 'absensi', 'supervisor', 'hr', 'sisa cuti', 'approval'],
    summary: 'Formulir cuti, cek sisa cuti, persetujuan supervisor, persetujuan manajer bila lebih dari 3 hari, input absensi.',
    actors: ['Karyawan', 'Supervisor', 'Manajer', 'HR'],
    text: `SOP Pengajuan Cuti Karyawan
1. Karyawan mengisi formulir cuti di aplikasi HR.
2. Supervisor memeriksa sisa cuti; jika sisa cuti habis, pengajuan ditolak.
3. Jika masih ada sisa cuti, Supervisor menyetujui pengajuan.
4. Jika cuti lebih dari 3 hari, Manajer juga harus menyetujui; bila belum ditanggapi dalam 2 hari, sistem mengirim pengingat kepada Manajer.
5. HR menginput cuti ke sistem absensi dan sistem mengirim email konfirmasi kepada Karyawan.`,
  },
  {
    id: 'co-servis-lapangan',
    title: 'Servis Lapangan (Field Service)',
    orgType: 'perusahaan',
    sector: 'Operasional',
    keywords: ['servis', 'field service', 'teknisi', 'tiket', 'customer service', 'sparepart', 'perbaikan'],
    summary: 'Laporan pelanggan, tiket CS, penugasan teknisi, perbaikan di lokasi atau tunggu sparepart, tanda tangan pelanggan.',
    actors: ['Pelanggan', 'Customer Service', 'Koordinator Teknisi', 'Teknisi', 'Gudang'],
    text: `SOP Servis Lapangan
1. Pelanggan melaporkan kerusakan kepada Customer Service dan Customer Service membuat tiket.
2. Koordinator Teknisi menugaskan teknisi yang tersedia.
3. Teknisi datang ke lokasi dan memeriksa kerusakan.
4. Jika dapat diperbaiki di tempat, Teknisi langsung memperbaikinya; jika membutuhkan sparepart, Teknisi meminta sparepart ke Gudang dan menunggu pengiriman.
5. Setelah selesai, Teknisi memotret hasil perbaikan dan Pelanggan menandatangani berita acara di aplikasi.
6. Customer Service menutup tiket.`,
  },
  {
    id: 'co-komplain',
    title: 'Penanganan Komplain Pelanggan',
    orgType: 'perusahaan',
    sector: 'Layanan Pelanggan',
    keywords: ['komplain', 'keluhan', 'pelanggan', 'customer service', 'refund', 'retur', 'e-commerce'],
    summary: 'Komplain masuk, klasifikasi, investigasi, keputusan refund atau penggantian, konfirmasi ke pelanggan dengan SLA.',
    actors: ['Pelanggan', 'Customer Service', 'Supervisor CS', 'Tim Gudang', 'Finance'],
    text: `SOP Penanganan Komplain Pelanggan
1. Pelanggan menyampaikan komplain melalui chat atau email.
2. Customer Service mencatat komplain dan mengklasifikasikannya paling lama 2 jam.
3. Customer Service menginvestigasi pesanan bersama Tim Gudang.
4. Jika komplain valid, Supervisor CS memutuskan refund atau penggantian barang; jika tidak valid, Customer Service menjelaskan alasan penolakan kepada pelanggan.
5. Untuk refund, Finance mengembalikan dana paling lama 3 hari kerja; untuk penggantian, Tim Gudang mengirim barang pengganti.
6. Customer Service mengonfirmasi penyelesaian kepada pelanggan dan menutup komplain.`,
  },
];

const tokens = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

export interface SearchHit {
  sop: ReferenceSop;
  score: number;
}

/**
 * Keyword search over the library: title and keywords weigh most, then summary, actors and text.
 * Matching is affix-aware ("verifikasi" finds "memverifikasi"). An empty query lists everything for
 * the chosen organisation type first.
 */
export function searchReferenceSops(query: string, orgType?: OrgType | null, library = REFERENCE_SOPS): SearchHit[] {
  const q = tokens(query);
  const scored = library.map((sop) => {
    if (q.length === 0) return { sop, score: sop.orgType === orgType ? 1 : 0.5 };
    const fields: Array<[string[], number]> = [
      [tokens(sop.title), 4],
      [tokens(sop.keywords.join(' ')), 4],
      [tokens(`${sop.sector} ${sop.summary}`), 2],
      [tokens(sop.actors.join(' ')), 1.5],
      [tokens(sop.text), 1],
    ];
    let score = 0;
    let matched = 0;
    for (const w of q) {
      let best = 0;
      for (const [ws, weight] of fields) if (ws.some((x) => wordsMatch(w, x))) best = Math.max(best, weight);
      if (best > 0) matched++;
      score += best;
    }
    // Every query word should match somewhere; partial matches rank lower.
    score *= matched / q.length;
    if (orgType && sop.orgType === orgType) score *= 1.15;
    return { sop, score };
  });
  return scored
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score || a.sop.title.localeCompare(b.sop.title));
}

export function findReferenceSop(id: unknown): ReferenceSop | undefined {
  return typeof id === 'string' ? REFERENCE_SOPS.find((s) => s.id === id) : undefined;
}

/**
 * Benchmark SOPs: fictional, no personal or client data. Four kinds, matching Flowles' users:
 * government narrative, government table (PermenPAN-RB), corporate narrative, and messy informal
 * text (the "SOP tercecer di WhatsApp" problem from the JAVAN brief).
 *
 * `expected` is a small hand-written ground truth used to score semantic accuracy:
 * - actors: roles that must appear as lanes (matched loosely, case-insensitive substring),
 * - decisions: minimum number of exclusive decisions the SOP describes,
 * - parallel: the SOP describes work happening at the same time,
 * - timer: the SOP describes a deadline with escalation or a waiting period.
 */
export interface BenchmarkSop {
  name: string;
  kind: 'pemerintah-narasi' | 'pemerintah-tabel' | 'korporat' | 'informal';
  text: string;
  expected: { actors: string[]; decisions: number; parallel?: boolean; timer?: boolean };
}

export const BENCHMARK_SOPS: BenchmarkSop[] = [
  {
    name: 'izin-usaha-mikro',
    kind: 'pemerintah-narasi',
    text: `SOP Penerbitan Izin Usaha Mikro
1. Pemohon mengajukan permohonan izin beserta berkas persyaratan melalui loket DPMPTSP.
2. Petugas Loket memeriksa kelengkapan berkas paling lama 30 menit.
3. Jika berkas tidak lengkap, Petugas Loket mengembalikan berkas kepada Pemohon untuk dilengkapi.
4. Jika berkas lengkap, Kepala Seksi Perizinan melakukan verifikasi teknis paling lama 2 hari kerja.
5. Kepala Bidang memaraf draf surat izin.
6. Kepala Dinas menandatangani surat izin secara elektronik.
7. Petugas Loket menyerahkan surat izin kepada Pemohon.`,
    expected: { actors: ['Pemohon', 'Petugas Loket', 'Kepala Seksi', 'Kepala Bidang', 'Kepala Dinas'], decisions: 1 },
  },
  {
    name: 'bantuan-sosial',
    kind: 'pemerintah-narasi',
    text: `SOP Penyaluran Bantuan Sosial Tunai
1. Operator Desa mengusulkan data calon penerima bantuan ke Dinas Sosial.
2. Verifikator Dinas Sosial memadankan data dengan data kependudukan.
3. Apabila data tidak padan, usulan dikembalikan ke Operator Desa untuk diperbaiki.
4. Apabila data padan, Kepala Bidang Perlindungan Sosial menetapkan daftar penerima.
5. Bersamaan dengan itu, Bendahara menyiapkan dana dan Petugas Pendamping menjadwalkan penyaluran.
6. Petugas Pendamping menyalurkan bantuan kepada penerima dan membuat berita acara.
7. Apabila berita acara belum diterima Dinas Sosial dalam 7 hari, Kepala Bidang mengirim teguran kepada Petugas Pendamping.`,
    expected: {
      actors: ['Operator Desa', 'Verifikator', 'Kepala Bidang', 'Bendahara', 'Petugas Pendamping'],
      decisions: 1,
      parallel: true,
      timer: true,
    },
  },
  {
    name: 'pengaduan-masyarakat',
    kind: 'pemerintah-narasi',
    text: `SOP Penanganan Pengaduan Masyarakat
Masyarakat menyampaikan pengaduan melalui aplikasi. Admin Pengaduan menelaah pengaduan dalam 1 hari kerja.
Bila pengaduan bukan kewenangan instansi, Admin Pengaduan meneruskannya ke instansi yang berwenang dan memberi tahu pelapor.
Bila merupakan kewenangan instansi, Kepala Bagian menunjuk unit kerja penanggung jawab.
Unit Kerja menindaklanjuti pengaduan paling lama 14 hari dan melaporkan hasilnya.
Admin Pengaduan menyampaikan jawaban kepada pelapor melalui aplikasi.`,
    expected: { actors: ['Masyarakat', 'Admin Pengaduan', 'Kepala Bagian', 'Unit Kerja'], decisions: 1 },
  },
  {
    name: 'dokumen-kependudukan',
    kind: 'pemerintah-tabel',
    text: `SOP Pengurusan Dokumen Kependudukan
| No | Kegiatan | Pelaksana | Waktu | Output |
|---|---|---|---|---|
| 1 | Mengajukan berkas permohonan | Pemohon | 15 menit | Berkas Permohonan |
| 2 | Verifikasi kelengkapan berkas fisik | Petugas Loket | 30 menit | Tanda Terima Berkas |
| 3 | Jika berkas tidak lengkap, kembalikan kepada pemohon | Petugas Loket | 10 menit | Berkas Dikembalikan |
| 4 | Periksa kesesuaian data kependudukan | Kepala Seksi | 1 jam | Draf Dokumen |
| 5 | Validasi dan tanda tangan digital | Kepala Dinas | 1 hari | Dokumen Resmi Terbit |`,
    expected: { actors: ['Pemohon', 'Petugas Loket', 'Kepala Seksi', 'Kepala Dinas'], decisions: 1 },
  },
  {
    name: 'pengadaan-langsung',
    kind: 'pemerintah-tabel',
    text: `SOP Pengadaan Langsung Barang
| No | Kegiatan | Pelaksana | Mutu Baku Waktu | Output |
|---|---|---|---|---|
| 1 | Menyusun kebutuhan barang | Pejabat Pembuat Komitmen | 1 hari | Dokumen Kebutuhan |
| 2 | Melakukan survei harga ke minimal 2 penyedia | Pejabat Pengadaan | 2 hari | Daftar Harga |
| 3 | Menegosiasikan harga dengan penyedia terpilih | Pejabat Pengadaan | 1 hari | Berita Acara Negosiasi |
| 4 | Apabila harga melebihi pagu, mengajukan revisi anggaran | Pejabat Pembuat Komitmen | 3 hari | Revisi Anggaran |
| 5 | Menerbitkan surat pesanan | Pejabat Pembuat Komitmen | 1 hari | Surat Pesanan |
| 6 | Memeriksa barang yang diterima | Tim Pemeriksa | 1 hari | Berita Acara Pemeriksaan |`,
    expected: { actors: ['Pejabat Pembuat Komitmen', 'Pejabat Pengadaan', 'Tim Pemeriksa'], decisions: 1 },
  },
  {
    name: 'pengadaan-korporat',
    kind: 'korporat',
    text: `SOP Pengadaan Barang Operasional
Staf mengisi formulir permintaan barang di sistem. Manajer Divisi meninjau permintaan.
Bila ditolak, staf menerima notifikasi penolakan dan proses selesai.
Bila disetujui dan nilai di atas 10 juta rupiah, Direktur Keuangan harus memberi persetujuan tambahan.
Setelah disetujui, bagian Procurement membuat purchase order dan mengirimkannya ke vendor.
Gudang menerima barang dan mencatat penerimaan di sistem. Finance membayar tagihan vendor.`,
    expected: { actors: ['Staf', 'Manajer', 'Direktur Keuangan', 'Procurement', 'Gudang', 'Finance'], decisions: 2 },
  },
  {
    name: 'reimburse-perjalanan',
    kind: 'korporat',
    text: `SOP Reimbursement Perjalanan Dinas
1. Karyawan mengunggah bukti pengeluaran paling lambat 5 hari setelah perjalanan.
2. Atasan langsung menyetujui laporan perjalanan.
3. Finance memverifikasi kesesuaian bukti dengan kebijakan perusahaan.
4. Jika ada bukti yang tidak sesuai, Finance meminta karyawan memperbaiki laporan.
5. Jika total di atas 5 juta rupiah, laporan memerlukan persetujuan Direktur.
6. Finance mentransfer dana ke rekening karyawan dan sistem mengirim email konfirmasi.`,
    expected: { actors: ['Karyawan', 'Atasan', 'Finance', 'Direktur'], decisions: 2 },
  },
  {
    name: 'onboarding-karyawan',
    kind: 'korporat',
    text: `SOP Onboarding Karyawan Baru
HRD mengirim surat penawaran kepada kandidat. Jika kandidat menolak, HRD menutup lowongan atau memilih kandidat cadangan.
Jika kandidat menerima, HRD menyiapkan kontrak kerja. Pada saat yang sama, tim IT menyiapkan laptop dan akun email,
dan General Affair menyiapkan meja kerja serta kartu akses.
Pada hari pertama, HRD memberikan orientasi perusahaan dan atasan memperkenalkan tim.`,
    expected: { actors: ['HRD', 'IT', 'General Affair', 'Atasan'], decisions: 1, parallel: true },
  },
  {
    name: 'cuti-via-whatsapp',
    kind: 'informal',
    text: `[grup WA tim operasional]
Admin: biar ga bingung ya, kalau mau cuti isi form di aplikasi HR dulu
Admin: nanti supervisor yang cek, kalau sisa cuti abis langsung ditolak aja
Supervisor: kalau masih ada sisa aku approve, tapi kalau cutinya lebih dari 3 hari harus manajer juga yang approve
Admin: setelah approve HR yang input ke sistem absensi, terus karyawannya dapet email otomatis
Manajer: kalau 2 hari aku belum respon tolong diingetin ya`,
    expected: { actors: ['Karyawan', 'Supervisor', 'Manajer', 'HR'], decisions: 2, timer: true },
  },
  {
    name: 'servis-lapangan',
    kind: 'informal',
    text: `catatan prosedur servis lapangan (draft): pelanggan telpon CS buat lapor kerusakan terus CS bikin tiket, koordinator teknisi assign teknisi yang lagi kosong, teknisi datang ke lokasi dan cek, kalau bisa diperbaiki ditempat langsung dikerjain kalau butuh sparepart teknisi request ke gudang dan nunggu kirim, abis beres teknisi foto hasil dan pelanggan tanda tangan di aplikasi, terakhir CS tutup tiket`,
    expected: { actors: ['Pelanggan', 'CS', 'Koordinator', 'Teknisi', 'Gudang'], decisions: 1 },
  },
];

/** SOP narratives for the real-LLM benchmark (fictional, no personal or client data). */
export const LLM_SOPS: Array<{ name: string; text: string }> = [
  {
    name: 'izin-usaha-pemerintah',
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
    name: 'pengadaan-korporat',
    text: `SOP Pengadaan Barang Operasional
Staf mengisi formulir permintaan barang di sistem. Manajer Divisi meninjau permintaan.
Bila ditolak, staf menerima notifikasi penolakan dan proses selesai.
Bila disetujui dan nilai di atas 10 juta rupiah, Direktur Keuangan harus memberi persetujuan tambahan.
Setelah disetujui, bagian Procurement membuat purchase order dan mengirimkannya ke vendor.
Gudang menerima barang dan mencatat penerimaan di sistem. Finance membayar tagihan vendor.`,
  },
];

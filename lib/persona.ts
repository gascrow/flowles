'use client';

import { useEffect, useState } from 'react';

/**
 * Organisation type chosen at first use. It tailors the starter SOPs, the AI prompt (official
 * positions vs company roles) and the default SOP document template. Stored per browser.
 */
export type OrgType = 'pemerintah' | 'perusahaan';

const KEY = 'flowles.orgType';
const EVENT = 'flowles:orgType';

export function readOrgType(): OrgType | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'pemerintah' || v === 'perusahaan' ? v : null;
  } catch {
    return null;
  }
}

export function writeOrgType(value: OrgType) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // blocked storage: the choice applies to this page view only
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: value }));
}

/** Current organisation type, updated when it changes anywhere in the app. `ready` is false before mount. */
export function useOrgType(): { orgType: OrgType | null; ready: boolean; setOrgType: (v: OrgType) => void } {
  const [orgType, setState] = useState<OrgType | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setState(readOrgType());
    setReady(true);
    const onChange = (e: Event) => setState((e as CustomEvent<OrgType>).detail);
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  return {
    orgType,
    ready,
    setOrgType: (v: OrgType) => {
      setState(v);
      writeOrgType(v);
    },
  };
}

export const ORG_LABEL: Record<OrgType, string> = {
  pemerintah: 'Instansi Pemerintah',
  perusahaan: 'Perusahaan / Organisasi',
};

/** Starter SOPs for the chat panel, per organisation type (fictional, no real data). */
export const STARTER_SOPS: Record<OrgType, Array<{ title: string; desc: string; prompt: string }>> = {
  pemerintah: [
    {
      title: '🏛️ Penerbitan Izin Usaha',
      desc: 'Alur perizinan dengan Pemohon, Petugas Loket, Kepala Seksi, Kepala Dinas',
      prompt: `SOP Penerbitan Izin Usaha Terpadu
1. Pemohon mengajukan berkas permohonan izin ke loket pelayanan.
2. Petugas Loket memeriksa kelengkapan administrasi berkas paling lama 30 menit.
3. Jika dokumen lengkap, berkas diteruskan ke Kepala Seksi untuk verifikasi teknis; jika tidak, berkas dikembalikan ke pemohon untuk revisi.
4. Kepala Seksi melakukan evaluasi teknis paling lama 2 hari kerja dan menerbitkan rekomendasi persetujuan.
5. Kepala Dinas menandatangani secara elektronik surat izin usaha.
6. Petugas Loket menyerahkan sertifikat izin usaha kepada Pemohon.`,
    },
    {
      title: '📊 Matriks SOP AP (format tabel)',
      desc: 'Tabel PermenPAN-RB dengan Kegiatan, Pelaksana, Waktu, dan Output',
      prompt: `SOP Pengurusan Dokumen Kependudukan
| No | Kegiatan | Pelaksana | Waktu | Output |
|---|---|---|---|---|
| 1 | Mengajukan berkas permohonan | Pemohon | 15 menit | Berkas Permohonan |
| 2 | Verifikasi kelengkapan berkas fisik | Petugas Loket | 30 menit | Tanda Terima Berkas |
| 3 | Periksa kesesuaian data kependudukan | Kepala Seksi | 1 jam | Draft Dokumen Valid |
| 4 | Validasi & tanda tangan digital | Kepala Dinas | 1 hari | Dokumen Resmi Terbit |`,
    },
    {
      title: '📣 Penanganan Pengaduan Masyarakat',
      desc: 'Pengaduan lewat aplikasi, disposisi ke unit kerja, jawaban ke pelapor',
      prompt: `SOP Penanganan Pengaduan Masyarakat
Masyarakat menyampaikan pengaduan melalui aplikasi. Admin Pengaduan menelaah pengaduan dalam 1 hari kerja.
Bila pengaduan bukan kewenangan instansi, Admin Pengaduan meneruskannya ke instansi yang berwenang dan memberi tahu pelapor.
Bila merupakan kewenangan instansi, Kepala Bagian menunjuk unit kerja penanggung jawab.
Unit Kerja menindaklanjuti pengaduan paling lama 14 hari dan melaporkan hasilnya.
Admin Pengaduan menyampaikan jawaban kepada pelapor melalui aplikasi.`,
    },
  ],
  perusahaan: [
    {
      title: '💼 Pengadaan Barang',
      desc: 'Permintaan barang dengan persetujuan manajer dan direktur keuangan',
      prompt: `SOP Pengadaan Barang Operasional
Staf mengisi formulir permintaan barang di sistem. Manajer Divisi meninjau permintaan.
Bila ditolak, staf menerima notifikasi penolakan dan proses selesai.
Bila disetujui dan nilai di atas 10 juta rupiah, Direktur Keuangan harus memberi persetujuan tambahan.
Setelah disetujui, bagian Procurement membuat purchase order dan mengirimkannya ke vendor.
Gudang menerima barang dan mencatat penerimaan di sistem. Finance membayar tagihan vendor.`,
    },
    {
      title: '💬 Cuti dari chat grup',
      desc: 'Prosedur yang hanya ada di grup WhatsApp tim',
      prompt: `[grup WA tim operasional]
Admin: biar ga bingung ya, kalau mau cuti isi form di aplikasi HR dulu
Admin: nanti supervisor yang cek, kalau sisa cuti abis langsung ditolak aja
Supervisor: kalau masih ada sisa aku approve, tapi kalau cutinya lebih dari 3 hari harus manajer juga yang approve
Admin: setelah approve HR yang input ke sistem absensi, terus karyawannya dapet email otomatis
Manajer: kalau 2 hari aku belum respon tolong diingetin ya`,
    },
    {
      title: '👋 Onboarding Karyawan Baru',
      desc: 'Kontrak, laptop & akun, meja kerja disiapkan bersamaan',
      prompt: `SOP Onboarding Karyawan Baru
HRD mengirim surat penawaran kepada kandidat. Jika kandidat menolak, HRD menutup lowongan atau memilih kandidat cadangan.
Jika kandidat menerima, HRD menyiapkan kontrak kerja. Pada saat yang sama, tim IT menyiapkan laptop dan akun email,
dan General Affair menyiapkan meja kerja serta kartu akses.
Pada hari pertama, HRD memberikan orientasi perusahaan dan atasan memperkenalkan tim.`,
    },
  ],
};

/** Short presets (one-line prompts) for the dashboard, per organisation type. */
export const DASHBOARD_PRESETS: Record<OrgType, Array<{ id: string; title: string; prompt: string }>> = {
  pemerintah: [
    { id: 'g1', title: 'Penerbitan Izin', prompt: 'SOP penerbitan izin usaha di DPMPTSP dengan verifikasi berkas, verifikasi teknis, dan tanda tangan elektronik Kepala Dinas' },
    { id: 'g2', title: 'Pengaduan Masyarakat', prompt: 'SOP penanganan pengaduan masyarakat melalui aplikasi dengan disposisi ke unit kerja dan batas waktu tindak lanjut 14 hari' },
    { id: 'g3', title: 'Penyaluran Bantuan Sosial', prompt: 'SOP penyaluran bantuan sosial dari usulan desa, verifikasi data, penetapan penerima, hingga berita acara penyaluran' },
    { id: 'g4', title: 'Surat Masuk & Disposisi', prompt: 'SOP pengelolaan surat masuk: pencatatan oleh staf tata usaha, disposisi pimpinan, tindak lanjut unit, dan pengarsipan' },
  ],
  perusahaan: [
    { id: 'c1', title: 'Persetujuan Pengadaan', prompt: 'Alur persetujuan pengadaan barang dengan 3 level approval' },
    { id: 'c2', title: 'Komplain Pelanggan', prompt: 'Penanganan komplain pelanggan e-commerce via customer service' },
    { id: 'c3', title: 'Reimbursement', prompt: 'Reimbursement biaya perjalanan dinas dengan verifikasi finance dan persetujuan direktur di atas 5 juta' },
    { id: 'c4', title: 'Onboarding Karyawan', prompt: 'Alur onboarding karyawan baru & setup perangkat IT' },
  ],
};

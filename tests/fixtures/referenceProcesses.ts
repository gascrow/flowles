import type { SOPProcessExtraction } from '../../lib/types/process';
import { BENCHMARK_SOPS } from './benchmarkSops';

/**
 * Reference ("gold") BPMN models for two benchmark SOPs, modelled by hand by an analyst (not by the
 * LLM). Used to (1) give the team a diagram to time when they recreate it manually and (2) estimate
 * manual modelling effort from the element count. Exported as .bpmn by scripts/export-reference.ts.
 */
const sop = (name: string) => BENCHMARK_SOPS.find((s) => s.name === name)!.text;

export const REFERENCE_PROCESSES: Array<{ sop: string; process: SOPProcessExtraction }> = [
  {
    sop: 'izin-usaha-mikro',
    process: {
      processName: 'Penerbitan Izin Usaha Mikro',
      sopNarrative: sop('izin-usaha-mikro'),
      elements: [
        { id: 'Start_Permohonan', type: 'startEvent', name: 'Permohonan Izin Diajukan', actor: 'Pemohon', sourceText: 'Pemohon mengajukan permohonan izin' },
        { id: 'Task_Ajukan', type: 'userTask', name: 'Ajukan Permohonan dan Berkas', actor: 'Pemohon', sourceText: 'Pemohon mengajukan permohonan izin beserta berkas persyaratan melalui loket DPMPTSP' },
        { id: 'Task_Periksa', type: 'userTask', name: 'Periksa Kelengkapan Berkas', actor: 'Petugas Loket', slaDuration: '30 menit', sourceText: 'Petugas Loket memeriksa kelengkapan berkas paling lama 30 menit' },
        { id: 'Gateway_Lengkap', type: 'exclusiveGateway', name: 'Berkas lengkap?', actor: 'Petugas Loket', sourceText: 'Jika berkas lengkap' },
        { id: 'Task_Kembalikan', type: 'userTask', name: 'Kembalikan Berkas ke Pemohon', actor: 'Petugas Loket', sourceText: 'Petugas Loket mengembalikan berkas kepada Pemohon untuk dilengkapi' },
        { id: 'Task_Lengkapi', type: 'userTask', name: 'Lengkapi Berkas Persyaratan', actor: 'Pemohon', sourceText: 'mengembalikan berkas kepada Pemohon untuk dilengkapi' },
        { id: 'Task_Verifikasi', type: 'userTask', name: 'Verifikasi Teknis Permohonan', actor: 'Kepala Seksi Perizinan', slaDuration: '2 hari kerja', sourceText: 'Kepala Seksi Perizinan melakukan verifikasi teknis paling lama 2 hari kerja' },
        { id: 'Task_Paraf', type: 'userTask', name: 'Paraf Draf Surat Izin', actor: 'Kepala Bidang', sourceText: 'Kepala Bidang memaraf draf surat izin' },
        { id: 'Task_TandaTangan', type: 'userTask', name: 'Tanda Tangani Surat Izin Elektronik', actor: 'Kepala Dinas', sourceText: 'Kepala Dinas menandatangani surat izin secara elektronik' },
        { id: 'Task_Serahkan', type: 'userTask', name: 'Serahkan Surat Izin', actor: 'Petugas Loket', sourceText: 'Petugas Loket menyerahkan surat izin kepada Pemohon' },
        { id: 'End_IzinDiterima', type: 'endEvent', name: 'Surat Izin Diterima Pemohon', actor: 'Petugas Loket', sourceText: 'menyerahkan surat izin kepada Pemohon' },
      ],
      flows: [
        { id: 'Flow_1', sourceRef: 'Start_Permohonan', targetRef: 'Task_Ajukan' },
        { id: 'Flow_2', sourceRef: 'Task_Ajukan', targetRef: 'Task_Periksa' },
        { id: 'Flow_3', sourceRef: 'Task_Periksa', targetRef: 'Gateway_Lengkap' },
        { id: 'Flow_4', sourceRef: 'Gateway_Lengkap', targetRef: 'Task_Verifikasi', condition: 'Lengkap' },
        { id: 'Flow_5', sourceRef: 'Gateway_Lengkap', targetRef: 'Task_Kembalikan', condition: 'Tidak lengkap', isDefault: true },
        { id: 'Flow_6', sourceRef: 'Task_Kembalikan', targetRef: 'Task_Lengkapi' },
        { id: 'Flow_7', sourceRef: 'Task_Lengkapi', targetRef: 'Task_Periksa' },
        { id: 'Flow_8', sourceRef: 'Task_Verifikasi', targetRef: 'Task_Paraf' },
        { id: 'Flow_9', sourceRef: 'Task_Paraf', targetRef: 'Task_TandaTangan' },
        { id: 'Flow_10', sourceRef: 'Task_TandaTangan', targetRef: 'Task_Serahkan' },
        { id: 'Flow_11', sourceRef: 'Task_Serahkan', targetRef: 'End_IzinDiterima' },
      ],
    },
  },
  {
    sop: 'pengadaan-korporat',
    process: {
      processName: 'Pengadaan Barang Operasional',
      sopNarrative: sop('pengadaan-korporat'),
      elements: [
        { id: 'Start_Kebutuhan', type: 'startEvent', name: 'Kebutuhan Barang Muncul', actor: 'Staf', sourceText: 'Staf mengisi formulir permintaan barang di sistem' },
        { id: 'Task_Isi', type: 'userTask', name: 'Isi Formulir Permintaan Barang', actor: 'Staf', sourceText: 'Staf mengisi formulir permintaan barang di sistem' },
        { id: 'Task_Tinjau', type: 'userTask', name: 'Tinjau Permintaan Barang', actor: 'Manajer Divisi', sourceText: 'Manajer Divisi meninjau permintaan' },
        { id: 'Gateway_Disetujui', type: 'exclusiveGateway', name: 'Permintaan disetujui?', actor: 'Manajer Divisi', sourceText: 'Bila disetujui' },
        { id: 'Task_Notifikasi', type: 'serviceTask', name: 'Kirim Notifikasi Penolakan', actor: 'Sistem', sourceText: 'Bila ditolak, staf menerima notifikasi penolakan dan proses selesai' },
        { id: 'End_Ditolak', type: 'endEvent', name: 'Permintaan Ditolak', actor: 'Sistem', sourceText: 'proses selesai' },
        { id: 'Gateway_Nilai', type: 'exclusiveGateway', name: 'Nilai di atas 10 juta?', actor: 'Manajer Divisi', sourceText: 'nilai di atas 10 juta rupiah' },
        { id: 'Task_Direktur', type: 'userTask', name: 'Beri Persetujuan Tambahan', actor: 'Direktur Keuangan', sourceText: 'Direktur Keuangan harus memberi persetujuan tambahan' },
        { id: 'Task_BuatPO', type: 'userTask', name: 'Buat Purchase Order', actor: 'Procurement', sourceText: 'bagian Procurement membuat purchase order' },
        { id: 'Task_KirimPO', type: 'serviceTask', name: 'Kirim Purchase Order ke Vendor', actor: 'Procurement', sourceText: 'mengirimkannya ke vendor' },
        { id: 'Task_Terima', type: 'manualTask', name: 'Terima Barang dari Vendor', actor: 'Gudang', sourceText: 'Gudang menerima barang' },
        { id: 'Task_Catat', type: 'userTask', name: 'Catat Penerimaan Barang', actor: 'Gudang', sourceText: 'mencatat penerimaan di sistem' },
        { id: 'Task_Bayar', type: 'userTask', name: 'Bayar Tagihan Vendor', actor: 'Finance', sourceText: 'Finance membayar tagihan vendor' },
        { id: 'End_Dibayar', type: 'endEvent', name: 'Tagihan Vendor Dibayar', actor: 'Finance', sourceText: 'Finance membayar tagihan vendor' },
      ],
      flows: [
        { id: 'Flow_1', sourceRef: 'Start_Kebutuhan', targetRef: 'Task_Isi' },
        { id: 'Flow_2', sourceRef: 'Task_Isi', targetRef: 'Task_Tinjau' },
        { id: 'Flow_3', sourceRef: 'Task_Tinjau', targetRef: 'Gateway_Disetujui' },
        { id: 'Flow_4', sourceRef: 'Gateway_Disetujui', targetRef: 'Gateway_Nilai', condition: 'Disetujui' },
        { id: 'Flow_5', sourceRef: 'Gateway_Disetujui', targetRef: 'Task_Notifikasi', condition: 'Ditolak', isDefault: true },
        { id: 'Flow_6', sourceRef: 'Task_Notifikasi', targetRef: 'End_Ditolak' },
        { id: 'Flow_7', sourceRef: 'Gateway_Nilai', targetRef: 'Task_Direktur', condition: 'Di atas 10 juta' },
        { id: 'Flow_8', sourceRef: 'Gateway_Nilai', targetRef: 'Task_BuatPO', condition: 'Maksimal 10 juta', isDefault: true },
        { id: 'Flow_9', sourceRef: 'Task_Direktur', targetRef: 'Task_BuatPO' },
        { id: 'Flow_10', sourceRef: 'Task_BuatPO', targetRef: 'Task_KirimPO' },
        { id: 'Flow_11', sourceRef: 'Task_KirimPO', targetRef: 'Task_Terima' },
        { id: 'Flow_12', sourceRef: 'Task_Terima', targetRef: 'Task_Catat' },
        { id: 'Flow_13', sourceRef: 'Task_Catat', targetRef: 'Task_Bayar' },
        { id: 'Flow_14', sourceRef: 'Task_Bayar', targetRef: 'End_Dibayar' },
      ],
    },
  },
];

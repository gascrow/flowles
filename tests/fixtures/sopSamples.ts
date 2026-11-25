import type { SOPProcessExtraction } from '../../lib/types/process';

/**
 * Process graphs shaped like typical LLM output for Indonesian SOPs (no personal or client data).
 * They deliberately contain the patterns LLMs produce: loops back into a task, branches merging
 * into one end event, a task with two outgoing flows, and gateway branches without conditions.
 */
export const SAMPLES: Array<{ name: string; process: SOPProcessExtraction }> = [
  {
    name: 'cuti-korporat',
    process: {
      processName: 'Pengajuan Cuti Karyawan',
      elements: [
        { id: 'Start_1', type: 'startEvent', name: 'Kebutuhan Cuti Muncul', actor: 'Karyawan' },
        { id: 'Task_1', type: 'userTask', name: 'Isi Formulir Cuti', actor: 'Karyawan' },
        { id: 'Task_2', type: 'userTask', name: 'Periksa Sisa Cuti', actor: 'HRD', slaDuration: '1 hari' },
        { id: 'GW_1', type: 'exclusiveGateway', name: 'Sisa cuti cukup?', actor: 'HRD' },
        { id: 'Task_3', type: 'userTask', name: 'Tinjau Pengajuan Cuti', actor: 'Manajer', slaDuration: '2 hari' },
        { id: 'GW_2', type: 'exclusiveGateway', name: 'Cuti disetujui?', actor: 'Manajer' },
        { id: 'Task_4', type: 'serviceTask', name: 'Catat Cuti di Sistem', actor: 'Sistem HRIS' },
        { id: 'Task_5', type: 'userTask', name: 'Kirim Notifikasi Penolakan', actor: 'HRD' },
        { id: 'End_1', type: 'endEvent', name: 'Cuti Tercatat', actor: 'Sistem HRIS' },
        { id: 'End_2', type: 'endEvent', name: 'Cuti Ditolak', actor: 'HRD' },
      ],
      flows: [
        { id: 'F1', sourceRef: 'Start_1', targetRef: 'Task_1' },
        { id: 'F2', sourceRef: 'Task_1', targetRef: 'Task_2' },
        { id: 'F3', sourceRef: 'Task_2', targetRef: 'GW_1' },
        { id: 'F4', sourceRef: 'GW_1', targetRef: 'Task_3', condition: 'Ya' },
        { id: 'F5', sourceRef: 'GW_1', targetRef: 'Task_5', condition: 'Tidak' },
        { id: 'F6', sourceRef: 'Task_3', targetRef: 'GW_2' },
        { id: 'F7', sourceRef: 'GW_2', targetRef: 'Task_4', condition: 'Disetujui' },
        { id: 'F8', sourceRef: 'GW_2', targetRef: 'Task_5', condition: 'Ditolak' },
        { id: 'F9', sourceRef: 'Task_4', targetRef: 'End_1' },
        { id: 'F10', sourceRef: 'Task_5', targetRef: 'End_2' },
      ],
    },
  },
  {
    name: 'izin-pemerintah',
    process: {
      processName: 'Penerbitan Izin Usaha',
      elements: [
        { id: 'Start_1', type: 'startEvent', name: 'Permohonan Izin Diterima', actor: 'Pemohon' },
        { id: 'Task_1', type: 'userTask', name: 'Ajukan Berkas Permohonan', actor: 'Pemohon' },
        { id: 'Task_2', type: 'userTask', name: 'Verifikasi Kelengkapan Berkas', actor: 'Petugas Loket', slaDuration: '30 menit' },
        { id: 'GW_1', type: 'exclusiveGateway', name: 'Berkas lengkap?', actor: 'Petugas Loket' },
        { id: 'Task_3', type: 'userTask', name: 'Kembalikan Berkas ke Pemohon', actor: 'Petugas Loket' },
        { id: 'Task_4', type: 'userTask', name: 'Periksa Aspek Teknis', actor: 'Kepala Seksi', slaDuration: '2 hari' },
        { id: 'Task_5', type: 'userTask', name: 'Paraf Draft Izin', actor: 'Kepala Bidang', slaDuration: '1 hari' },
        { id: 'Task_6', type: 'userTask', name: 'Tanda Tangani Izin', actor: 'Kepala Dinas', slaDuration: '1 hari' },
        { id: 'Task_7', type: 'userTask', name: 'Serahkan Izin ke Pemohon', actor: 'Petugas Loket' },
        { id: 'End_1', type: 'endEvent', name: 'Izin Diterbitkan', actor: 'Petugas Loket' },
      ],
      flows: [
        { id: 'F1', sourceRef: 'Start_1', targetRef: 'Task_1' },
        { id: 'F2', sourceRef: 'Task_1', targetRef: 'Task_2' },
        { id: 'F3', sourceRef: 'Task_2', targetRef: 'GW_1' },
        { id: 'F4', sourceRef: 'GW_1', targetRef: 'Task_4', condition: 'Lengkap' },
        { id: 'F5', sourceRef: 'GW_1', targetRef: 'Task_3', condition: 'Tidak lengkap' },
        { id: 'F6', sourceRef: 'Task_3', targetRef: 'Task_1' },
        { id: 'F7', sourceRef: 'Task_4', targetRef: 'Task_5' },
        { id: 'F8', sourceRef: 'Task_5', targetRef: 'Task_6' },
        { id: 'F9', sourceRef: 'Task_6', targetRef: 'Task_7' },
        { id: 'F10', sourceRef: 'Task_7', targetRef: 'End_1' },
      ],
    },
  },
  {
    name: 'reimburse-korporat',
    process: {
      processName: 'Reimbursement Biaya Perjalanan Dinas',
      elements: [
        { id: 'Start_1', type: 'startEvent', name: 'Perjalanan Dinas Selesai', actor: 'Karyawan' },
        { id: 'Task_1', type: 'userTask', name: 'Unggah Bukti Pengeluaran', actor: 'Karyawan' },
        { id: 'Task_2', type: 'userTask', name: 'Verifikasi Bukti', actor: 'Finance' },
        { id: 'Task_3', type: 'userTask', name: 'Setujui Anggaran', actor: 'Manajer' },
        { id: 'GW_1', type: 'exclusiveGateway', name: 'Nominal di atas 5 juta?', actor: 'Finance' },
        { id: 'Task_4', type: 'userTask', name: 'Minta Persetujuan Direktur', actor: 'Direktur' },
        { id: 'Task_5', type: 'serviceTask', name: 'Transfer Dana', actor: 'Sistem Keuangan' },
        { id: 'End_1', type: 'endEvent', name: 'Dana Ditransfer', actor: 'Sistem Keuangan' },
      ],
      flows: [
        { id: 'F1', sourceRef: 'Start_1', targetRef: 'Task_1' },
        // Implicit split: one task, two outgoing flows without a gateway.
        { id: 'F2', sourceRef: 'Task_1', targetRef: 'Task_2' },
        { id: 'F3', sourceRef: 'Task_1', targetRef: 'Task_3' },
        { id: 'F4', sourceRef: 'Task_2', targetRef: 'GW_1' },
        { id: 'F5', sourceRef: 'Task_3', targetRef: 'GW_1' },
        // Gateway branches without conditions.
        { id: 'F6', sourceRef: 'GW_1', targetRef: 'Task_4' },
        { id: 'F7', sourceRef: 'GW_1', targetRef: 'Task_5' },
        { id: 'F8', sourceRef: 'Task_4', targetRef: 'Task_5' },
        { id: 'F9', sourceRef: 'Task_5', targetRef: 'End_1' },
      ],
    },
  },
  {
    name: 'izin-sla-paralel',
    process: {
      processName: 'Penerbitan Izin Mendirikan Bangunan',
      elements: [
        { id: 'Start_1', type: 'startEvent', name: 'Permohonan Diterima', actor: 'Pemohon' },
        { id: 'Task_1', type: 'userTask', name: 'Verifikasi Berkas', actor: 'Petugas Loket', slaDuration: '1 hari' },
        { id: 'Timer_1', type: 'boundaryTimerEvent', name: 'SLA Verifikasi Terlampaui', attachedToRef: 'Task_1', timerDuration: '1 hari', actor: 'Petugas Loket' },
        { id: 'Task_E', type: 'serviceTask', name: 'Kirim Pengingat ke Kepala Seksi', actor: 'Sistem' },
        { id: 'End_E', type: 'endEvent', name: 'Pengingat Terkirim', actor: 'Sistem' },
        { id: 'Par_1', type: 'parallelGateway', name: '', actor: 'Kepala Seksi' },
        { id: 'Task_2', type: 'manualTask', name: 'Survei Lokasi Bangunan', actor: 'Tim Teknis' },
        { id: 'Task_3', type: 'userTask', name: 'Hitung Retribusi', actor: 'Kepala Seksi' },
        { id: 'Wait_1', type: 'intermediateTimerEvent', name: 'Masa Sanggah Berakhir', timerDuration: '7 hari', actor: 'Kepala Seksi' },
        { id: 'Task_4', type: 'userTask', name: 'Tanda Tangani Izin', actor: 'Kepala Dinas' },
        { id: 'GW_1', type: 'exclusiveGateway', name: 'Izin disetujui?', actor: 'Kepala Dinas' },
        { id: 'End_1', type: 'endEvent', name: 'Izin Terbit', actor: 'Kepala Dinas' },
        { id: 'End_2', type: 'endEvent', name: 'Permohonan Ditolak', actor: 'Kepala Dinas' },
      ],
      flows: [
        { id: 'F1', sourceRef: 'Start_1', targetRef: 'Task_1' },
        { id: 'F2', sourceRef: 'Task_1', targetRef: 'Par_1' },
        { id: 'F3', sourceRef: 'Par_1', targetRef: 'Task_2' },
        { id: 'F4', sourceRef: 'Par_1', targetRef: 'Task_3' },
        // Parallel branches merging straight into the next step: needs a parallel join.
        { id: 'F5', sourceRef: 'Task_2', targetRef: 'Wait_1' },
        { id: 'F6', sourceRef: 'Task_3', targetRef: 'Wait_1' },
        { id: 'F7', sourceRef: 'Wait_1', targetRef: 'Task_4' },
        { id: 'F8', sourceRef: 'Task_4', targetRef: 'GW_1' },
        { id: 'F9', sourceRef: 'GW_1', targetRef: 'End_1', condition: 'Disetujui' },
        { id: 'F10', sourceRef: 'GW_1', targetRef: 'End_2', condition: 'Ditolak' },
        { id: 'F11', sourceRef: 'Timer_1', targetRef: 'Task_E' },
        { id: 'F12', sourceRef: 'Task_E', targetRef: 'End_E' },
      ],
    },
  },
];

/** Narrative SOPs for the local (non-LLM) parser. */
export const NARRATIVES: Array<{ name: string; text: string }> = [
  {
    name: 'narasi-cuti',
    text: 'SOP Cuti\nKaryawan mengajukan cuti melalui formulir. HRD memeriksa sisa cuti. Jika disetujui, Manajer menandatangani formulir. HRD mencatat cuti di sistem.',
  },
  {
    name: 'tabel-permenpan',
    text: `SOP Pelayanan Perizinan
| No | Kegiatan | Pelaksana | Waktu | Output |
|---|---|---|---|---|
| 1 | Mengajukan berkas izin | Pemohon | 15 menit | Berkas |
| 2 | Verifikasi kelengkapan berkas | Petugas Loket | 30 menit | Tanda Terima |
| 3 | Evaluasi teknis permohonan | Kepala Seksi | 2 hari | Nota Dinas |
| 4 | Validasi dan terbitkan izin | Kepala Dinas | 1 hari | Sertifikat Izin |`,
  },
];

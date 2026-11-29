import type { SOPProcessExtraction } from '../../lib/types/process';

/**
 * One procedure split from a regional SOP book (cover table, flow page, actor matrix and quality table,
 * each repeating the same five steps), as the PDF extraction and masking produce it. The process is the
 * correct five-step diagram: everything else in the text is cover, labels or repeated tables.
 */
export const BOOK_SOP_CUTI_NARRATIVE = `STANDAR OPERASIONAL PROSEDUR (SOP)
DINAS TANAMAN PANGAN,
PENGAJUAN CUTI
Perusahaan 1 DAN
PETERNAKAN PROVINSI JAMBI
NOMOR DOKUMEN NOMOR REVISI HALAMAN

| SEKRETARIAT | TANGGAL TERBIT DITETAPKAN OLEH KEPALA DTPHP PROV. JAMBI |
| --- | --- |
| SUB BAGIAN UMUM DAN KEPEGAWAIAN | Orang 1. Orang 2 NIP. 00000000 000000 0 000 |
| PENGERTIAN | Pengajuan cuti seluruh pegawai negeri sipil di lingkungan DTPHP Provinsi Jambi , meliputi : 1. Cuti Tahunan 2. Cuti Besar 3. Cuti Sakit 4. Cuti Orang 3 5. Cuti karena alasan penting 6. Cuti diluar tanggungan Negara. |
| TUJUAN | Sebagai petunjuk dalam proses pengajuan cuti Pegawai Negeri Sipil di DTPHP Provinsi Jambi 1. Pasal 5 Ayat (2) Undang – undang Dasar 1945 |
| KEBIJAKAN | 2. Undang – undang Nomor 8 Tahun 1974 , tentang pokok – pokok kepegawaian (lembar Tahun 1974 nomor 55, tambahan lembaran negara nomor 3041) 3. Orang 4 24 Tahun 1976 4. Keputusan Gubernur No. 71/Orang 5/BKD /2009 |
| PROSEDUR | 1. Pegawai mengajukan surat permohonan cuti kepada atasan langsung untuk mendapat persetujuan melalui Kasubbag Umum dan Kepegawaian. 2. Kasubbag Umum dan Kepegawaian menyampaikan surat permohonan cuti kepada Kadis melalui Sekdis 3. Kadis memberikan disposisi kepada Sekdis untuk ditindaklanjuti Kasubbag Umum dan kepegawaian. 4. Kasubbag Umum dan Kepegawaian membuat Surat Izin Cuti dan menyampaikan kepada Kadis melalui Sekdis untuk ditandatangani, Cuti diluar tanggungan negara dan cuti besar diteruskan ke Gubernur melalui Badan Kepegawaian Daerah. 5. Kadis menandatangani Surat Cuti dan mengembalikannya kepada Kasubbag Umum dan Kepegawaian untuk disampaikan kepada pegawai yang bersangkutan dan mengarsipkannya sebagai dokumen |
| PIHAK TERKAIT | 1. Gubernur 2. BKD |
| LAMPIRAN | 1. Diagram Alur Pengajuan Cuti 2. Flow chart 3. Isi Mutu Baku dan Keterangan |

Standar Operasional Prosedur (SOP)

ALUR PENGAJUAN CUTI

AKTIVITAS DOKUMEN

M u l a i Surat Permohonan Cuti

Pegawai mengajukan surat permohonan cuti kepada atasan langsung untuk mendapat persetujuan melalui kepada Surat Permohonan Cuti
Kasubbag Umum dan Kepegawaian.

Surat Permohonan Cuti
+ catatan dari Kasubbag
Kasubbag Umum dan Kepegawaian menyampaikan surat permohonan cuti kepada Kadis melalui Sekdis Umum dan Kepegawaian

Surat Permohonan Cuti
Kadis memberikan disposisi kepada Sekdis untuk ditindaklanjuti + catatan dari Kasubbag Kasubbag Umum dan kepegawaian
Umum dan Kepegawaian

| Kasubbag Umum dan Kepegawaian membuat Surat Izin Cuti dan menyampaikan kepada Kadis melalui Sekdis untuk | Surat Izin Cuti + |
| --- | --- |
| ditandatangani, Cuti diluar tanggungan negara dan cuti besar diteruskan ke Gubernur melalui Badan Kepegawaian Daerah | Surat Permohonan Cuti |

| Kadis menandatangani Surat Cuti dan mengembalikannya kepada Kasubbag Umum dan Kepegawaian untuk disampaikan kepada | Surat Izin Cuti + |
| --- | --- |
| pegawai yang bersangkutan dan mengarsipkannya sebagai dokumen | Surat Permohonan Cuti |

Selesai
Surat Izin Cuti

Standar Operasional Prosedur (SOP)

FLOW CHART PENGAJUAN CUTI

AKTOR PELAKSANA

| NO. | AKTIFITAS | Staf | Subbag Umum & Orang 6 | Sekdis | Kadis | BKD | Keterangan |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Pegawai mengajukan surat permohonan cuti kepada atasan langsung untuk mendapat persetujuan melalui Kasubbag Umum dan Kepegawaian. |  |  |  |  |  |  |
| 2 | Kasubbag Umum dan Kepegawaian menyampaikan surat permohonan cuti kepada Kadis melalui Sekdis |  |  |  |  |  |  |
| 3 | Kadis memberikan disposisi kepada Sekdis untuk ditindaklanjuti Kasubbag Umum dan kepegawaian |  |  |  |  |  |  |
| 4 | Kasubbag Umum dan Kepegawaian membuat Surat Izin Cuti dan menyampaikan kepada Kadis melalui Sekdis untuk ditandatangani, |  |  |  |  |  | Cuti diluar tanggungan negara dan cuti besar diteruskan ke Gubernur melalui Badan Kepegawaian Daerah |
| 5 | Kadis menandatangani Surat Cuti dan mengembalikannya kepada Kasubbag Umum dan Kepegawaian untuk disampaikan kepada pegawai yang bersangkutan dan mengarsipkannya sebagai dokumen |  |  |  |  |  |  |

Standar Operasional Prosedur (SOP)

ISI MUTU BAKU DAN KETERANGAN

MUTU BAKU

| NO | AKTIFITAS | AKTOR | KELENGKAPAN | WAKTU | OUTPUT | KETERANGAN |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Pegawai mengajukan surat permohonan cuti kepada atasan langsung untuk mendapat persetujuan melalui Kasubbag Umum dan Kepegawaian. | Kasubbag Umum dan Kepegawaian PNS | Surat Permohonan Cuti | 30 menit | Surat Permohon an Cuti |  |
| 2 | Kasubbag Umum dan Kepegawaian menyampaikan surat permohonan cuti kepada Kadis melalui Sekdis | Kadis Sekdis Kasubbag Umum dan Kepegawaian | Surat Permohonan Cuti | 30 menit | Surat Permohon an Cuti |  |
| 3 | Kadis memberikan disposisi kepada Sekdis untuk ditindaklanjuti Kasubbag Umum dan Kepegawaian | Kadis Sekdis Kasubbag Umum dan Kepegawaian | Surat Permohonan Cuti didisposisi | 30 menit | Surat Permohon an Cuti didisposisi |  |
| 4 | Kasubbag Umum dan Kepegawaian membuat Surat Izin Cuti dan menyampaikan kepada Kadis melalui Sekdis untuk ditandatangani, | Gubernur BKD Kadis Sekdis Kasubbag Umum dan Kepegawaian | Surat Cuti | 40 menit | Surat Cuti | Cuti diluar tanggungan negara dan cuti besar diteruskan ke Gubernur melalui Badan Kepegawaian Daerah |
| 5 | Kadis menandatangani Surat Cuti dan mengembalikannya kepada Kasubbag Umum dan Kepegawaian | Kasubbag Umum dan Kepegawaian PNS | Surat Cuti di tandatangani | 20 menit | Surat Cuti di tandatang ani |  |

Standar Operasional Prosedur (SOP)`;

const task = (id: string, name: string, actor: string, sourceText: string) => ({ id, type: 'userTask' as const, name, actor, sourceText });

export const BOOK_SOP_CUTI_PROCESS: SOPProcessExtraction = {
  processName: 'Pengajuan Cuti',
  sopNarrative: BOOK_SOP_CUTI_NARRATIVE,
  elements: [
    { id: 'StartEvent_1', type: 'startEvent', name: 'Pengajuan Cuti Dimulai', actor: 'Pegawai', sourceText: 'M u l a i Surat Permohonan Cuti' },
    task('Task_1', 'Ajukan Surat Permohonan Cuti', 'Pegawai', 'Pegawai mengajukan surat permohonan cuti kepada atasan langsung untuk mendapat persetujuan melalui Kasubbag Umum dan Kepegawaian.'),
    task('Task_2', 'Sampaikan Surat Permohonan Cuti', 'Kasubbag Umum dan Kepegawaian', 'Kasubbag Umum dan Kepegawaian menyampaikan surat permohonan cuti kepada Kadis melalui Sekdis'),
    task('Task_3', 'Berikan Disposisi', 'Kadis', 'Kadis memberikan disposisi kepada Sekdis untuk ditindaklanjuti Kasubbag Umum dan kepegawaian'),
    task('Task_4', 'Buat dan Sampaikan Surat Izin Cuti', 'Kasubbag Umum dan Kepegawaian', 'Kasubbag Umum dan Kepegawaian membuat Surat Izin Cuti dan menyampaikan kepada Kadis melalui Sekdis untuk ditandatangani, Cuti diluar tanggungan negara dan cuti besar diteruskan ke Gubernur melalui Badan Kepegawaian Daerah.'),
    task('Task_5', 'Tandatangani Surat Cuti', 'Kadis', 'Kadis menandatangani Surat Cuti dan mengembalikannya kepada Kasubbag Umum dan Kepegawaian untuk disampaikan kepada pegawai yang bersangkutan dan mengarsipkannya sebagai dokumen'),
    { id: 'EndEvent_1', type: 'endEvent', name: 'Pengajuan Cuti Selesai', actor: 'Kasubbag Umum dan Kepegawaian', sourceText: 'Selesai Surat Izin Cuti' },
  ],
  flows: [
    ['StartEvent_1', 'Task_1'], ['Task_1', 'Task_2'], ['Task_2', 'Task_3'], ['Task_3', 'Task_4'], ['Task_4', 'Task_5'], ['Task_5', 'EndEvent_1'],
  ].map(([sourceRef, targetRef], i) => ({ id: `Flow_${i + 1}`, sourceRef, targetRef })),
};

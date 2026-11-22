# Waktu manual vs Flowles

> **Status: estimasi, belum diukur oleh orang.** Angka manual di bawah dihitung dari jumlah elemen diagram referensi dengan asumsi yang ditulis terang-terangan. Ganti dengan hasil pengukuran tim (bagian 3) sebelum dipakai sebagai klaim di pitch.

## 1. Diagram referensi

Dua SOP benchmark dimodelkan secara manual oleh analis, bukan oleh LLM, sebagai acuan:

| SOP | File | Elemen | Alur | Lane | bpmnlint | Skor bpmn.id | Cakupan SOP |
|---|---|---|---|---|---|---|---|
| izin-usaha-mikro (pemerintah) | [`reference/izin-usaha-mikro.bpmn`](reference/izin-usaha-mikro.bpmn) | 12 | 12 | 5 | 0 galat | 100 | 100% |
| pengadaan-korporat (korporat) | [`reference/pengadaan-korporat.bpmn`](reference/pengadaan-korporat.bpmn) | 15 | 15 | 7 | 0 galat | 95 | 100% |

Skor 95 pada pengadaan berasal dari peringatan bpmn.id "lebih dari 6 lane": SOP-nya memang melibatkan 7 pelaksana. Sumber model ada di `tests/fixtures/referenceProcesses.ts`; ekspor ulang dengan `npm run export:reference`. File `.bpmn` bisa dibuka di bpmn.io atau Camunda Modeler.

## 2. Estimasi waktu manual

Asumsi untuk **analis yang sudah paham BPMN**, memakai bpmn.io atau Camunda Modeler:

| Pekerjaan | Asumsi |
|---|---|
| Membaca dan memahami SOP | 10 menit |
| Menggambar dan menamai elemen | 1 menit per elemen |
| Menyambung alur dan memberi label kondisi | 0,5 menit per alur |
| Membuat dan menata lane | 2 menit per lane |
| Memeriksa dan memperbaiki (lint, penamaan, jalur buntu) | 10 menit |
| Membuat executable (ekspresi kondisi, default flow, penanggung jawab, form keputusan) | 3 menit per keputusan + 1 menit per user task |

| SOP | Gambar BPMN | + executable | Total estimasi | Flowles (terukur) |
|---|---|---|---|---|
| izin-usaha-mikro | 10 + 12 + 6 + 10 + 10 = **48 menit** | 3 + 8 = 11 menit | **≈ 59 menit** | **17 detik** (benchmark, `README.md`) |
| pengadaan-korporat | 10 + 15 + 7,5 + 14 + 10 = **56,5 menit** | 6 + 6 = 12 menit | **≈ 68 menit** | **13–19 detik** (uji `benchmark:llm` 22 Nov) |

Untuk **tim non-teknis** yang belum paham notasi BPMN, waktu manual tidak bisa diestimasi dengan wajar; pada praktiknya mereka butuh analis. Panduan JAVAN sendiri menyebut masalah ini: menerjemahkan cerita bisnis menjadi BPMN yang benar "butuh analis berpengalaman dan waktu berhari-hari".

Kalimat pitch yang aman selama angka ini masih estimasi:
*"Diagram setara yang dibuat analis secara manual kami perkirakan butuh sekitar 1 jam per SOP; Flowles menghasilkannya dalam kurang dari 20 detik, sudah lolos bpmnlint dan siap dijalankan engine."*

## 3. Cara memverifikasi (15–20 menit, untuk tim)

Tidak perlu menggambar dari nol tanpa acuan. Cukup satu orang:

1. Buka [bpmn.io](https://demo.bpmn.io) (kosong) dan tampilkan SOP `izin-usaha-mikro` dari `tests/fixtures/benchmarkSops.ts`.
2. Nyalakan stopwatch. Gambar BPMN dari SOP itu sampai merasa selesai. Boleh melirik diagram referensi bila buntu, tapi catat bahwa Anda melakukannya.
3. Catat waktunya di tabel ini, lalu ganti estimasi di bagian 2 dengan angka ini.

| Peserta | Latar | SOP | Waktu menggambar | Melirik referensi? | Catatan |
|---|---|---|---|---|---|
| … | paham BPMN / non-teknis | izin-usaha-mikro | … menit | ya / tidak | … |

Sebutkan jumlah peserta dan bahwa SOP-nya fiktif saat menyampaikan angka ini. Juri lebih menghargai angka kecil yang jujur daripada klaim besar tanpa dasar.

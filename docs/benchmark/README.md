# Benchmark Flowles: sebelum vs sesudah

Model: `models/gemini-3.5-flash` untuk kedua pipeline · tanggal: 2026-11-22 · 10 SOP fiktif (`tests/fixtures/benchmarkSops.ts`)

- **Sebelum**: pipeline Flowles pada commit `83b44f9` (prompt, parser, dan generator XML lama; dibekukan di `scripts/baseline/`).
- **Sesudah**: pipeline saat ini (prompt dengan aturan bpmn.id + JSON schema, loop perbaikan AI, normalisasi, pengayaan executable).

Ulangi dengan: `npm run benchmark:report -- models/gemini-3.5-flash`

## Ringkasan

> **Hasil sementara.** 5 SOP belum punya hasil karena kuota API harian model habis di tengah run, bukan karena pipeline gagal. Ringkasan di bawah hanya menghitung SOP yang selesai. Ulangi SOP tersebut setelah kuota pulih: `npm run benchmark:report -- models/gemini-3.5-flash --failed`

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| Diagram yang bisa dipakai | 6/10 | 5/10 |
| Galat bpmnlint + kesiapan engine (total) | 62 | 0 |
| Diagram tanpa galat (siap dijalankan engine) | 0/10 | 5/10 |
| Skor kualitas bpmn.id (rata-rata) | 96 | 99.2 |
| Cakupan SOP (rata-rata) | 94.8% | 100% |
| Akurasi terhadap ground truth (rata-rata) | 88% | 98% |
| Waktu per SOP (rata-rata, SOP yang selesai) | 14.6 s | 13.9 s |

Sesudah, loop perbaikan AI berjalan pada 0 SOP (temuan yang perlu AI: 0 → 0), dan AI mengajukan 8 pertanyaan klarifikasi untuk hal yang tidak dijelaskan SOP.

## Per SOP

| SOP | Jenis | Galat sebelum | Galat sesudah | Skor | Cakupan | Akurasi | Temuan AI (awal → akhir) | Pertanyaan | Waktu |
|---|---|---|---|---|---|---|---|---|---|
| izin-usaha-mikro | pemerintah-narasi | 9 | 0 | 90 → 99 | 86% → 100% | 90% → 100% | 0 → 0 | 1 | 17.3 s |
| bantuan-sosial | pemerintah-narasi | 15 | 0 | 94 → 99 | 100% → 100% | 50% → 100% | 0 → 0 | 2 | 14.7 s |
| pengaduan-masyarakat | pemerintah-narasi | 8 | 0 | 94 → 98 | 83% → 100% | 88% → 88% | 0 → 0 | 2 | 13 s |
| dokumen-kependudukan | pemerintah-tabel | 8 | 0 | 99 → 100 | 100% → 100% | 100% → 100% | 0 → 0 | 1 | 10.1 s |
| pengadaan-langsung | pemerintah-tabel | 9 | 0 | 100 → 100 | 100% → 100% | 100% → 100% | 0 → 0 | 2 | 14.4 s |
| pengadaan-korporat | korporat | gagal (kuota API harian habis) | gagal (kuota API harian habis) | - → - | - → - | - → - | - → - | 0 | 25.5 s |
| reimburse-perjalanan | korporat | 13 | gagal (kuota API harian habis) | 99 → - | 100% → - | 100% → - | - → - | 0 | 31.8 s |
| onboarding-karyawan | korporat | gagal (kuota API harian habis) | gagal (kuota API harian habis) | - → - | - → - | - → - | - → - | 0 | 25.1 s |
| cuti-via-whatsapp | informal | gagal (kuota API harian habis) | gagal (kuota API harian habis) | - → - | - → - | - → - | - → - | 0 | 25.5 s |
| servis-lapangan | informal | gagal (kuota API harian habis) | gagal (kuota API harian habis) | - → - | - → - | - → - | - → - | 0 | 25.4 s |

## Cara mengukur

- **Galat**: `bpmnlint` aturan `recommended` ditambah pemeriksaan kesiapan engine Flowles (`executable/*`: default flow, ekspresi kondisi, penanggung jawab user task, implementasi service task, format timer) pada XML swimlane.
- **Skor kualitas**: `lib/validation/quality.ts` (aturan katalog bpmn.id dan konvensi penamaan), 0–100.
- **Cakupan SOP**: persentase kalimat langkah SOP yang tergambar di diagram (`lib/ai/trace.ts`).
- **Akurasi**: rata-rata dari (a) pelaksana yang muncul sebagai lane, (b) keputusan yang tergambar, (c) pekerjaan paralel bila SOP menyebutnya, (d) timer/SLA bila SOP menyebutnya, dibanding ground truth di `tests/fixtures/benchmarkSops.ts`.
- Hasil LLM tidak deterministik; angka bisa sedikit berbeda antar-run.

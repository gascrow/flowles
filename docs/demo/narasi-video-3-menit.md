# Narasi video demo Flowles (maksimal 3 menit)

Disusun mengikuti **Panduan Peserta Challenge JAVAN × AlurKerja**:
- tiga masalah: approval berlapis, SOP tercecer, modeling mahal;
- pertanyaan challenge: *memangkas jarak dari cerita proses bisnis menjadi proses yang benar-benar berjalan*;
- syarat minimum: demo end-to-end, BPMN 2.0 XML, bukti angka, video ≤ 3 menit;
- lima aspek penilaian JAVAN.

## Konsep

Panduan menulis bahwa yang dicari adalah *"satu masalah yang dipahami secara mendalam"*, bukan *"banyak fitur, tetapi dangkal"*. Karena itu video **tidak memamerkan fitur satu per satu**, melainkan mengikuti **satu SOP nyata sepanjang hidupnya**:

> SOP Pengajuan Cuti Pegawai di sebuah pemerintah kabupaten: dari dokumen → BPMN yang benar → teruji di engine → patuh aturan → berjalan dan terpantau → tetap sesuai saat peraturan berubah.

Setiap adegan menjawab satu masalah di Panduan dan menyebut aspek penilaiannya secara tersirat.

Total narasi sekitar 300 kata (±100 kata per menit), menyisakan jeda agar layar sempat terbaca.

## Naskah

| Waktu | Layar | Narasi | Aspek penilaian |
|---|---|---|---|
| **0:00–0:15** · Masalah | Tumpukan PDF SOP, chat WhatsApp berisi prosedur, diagram BPMN manual yang penuh galat | "Menurut AlurKerja, 20 sampai 30 persen waktu operasional hilang ke proses manual. SOP tercecer di PDF dan WhatsApp, approval berlapis tanpa kepastian SLA, dan menggambar BPMN yang benar butuh analis berhari-hari." | Relevansi masalah |
| **0:15–0:25** · Solusi | Logo Flowles, lalu User Tools | "Flowles memangkas jarak itu: dari naskah SOP berbahasa Indonesia menjadi proses yang benar-benar berjalan di AlurKerja." | |
| **0:25–0:55** · Modeling mahal | Unggah PDF SOP Cuti → kartu konfirmasi → log proses berjalan → diagram swimlane tergambar → tab **Telusur** (setiap kalimat bertanda centang) → kartu klarifikasi dijawab | "Saya unggah SOP cuti dalam bentuk PDF. Data pribadi disamarkan dulu di server. AI menyusun lane per jabatan, keputusan, dan batas waktu, lalu memeriksa dan memperbaiki hasilnya sendiri. Setiap elemen tertaut ke kalimat SOP asalnya. Bila SOP tidak lengkap, AI bertanya, bukan menebak." | Kedalaman AI |
| **0:55–1:20** · Benar dan siap jalan | Panel **Kualitas** (skor 100, 0 galat bpmnlint) → **Uji di engine** → **Kesiapan deploy: tanpa pengaturan manual** → **Uji semua jalur**: 5 dari 5 skenario, semua cabang dan akhir proses teruji | "Diagram ini BPMN 2.0 standar, lolos bpmnlint tanpa galat. Form setiap langkah diambil dari kalimat SOP, jadi tidak ada pengaturan manual sebelum deploy. Lalu Flowles menjalankan setiap jalur keputusan, termasuk saat batas waktu terlewat, di engine Camunda 7, dasar AlurKerja. Semua sampai selesai." | Kebenaran BPMN |
| **1:20–1:45** · Approval berlapis | Kartu **Persetujuan & SLA**: klik **Pakai SLA** dengan kutipan Pasal 5 → panel **Kepatuhan**: temuan "persetujuan tanpa jalur penolakan" dengan dasar PP 60/2008 (SPIP) → **Usulkan perbaikan** | "Untuk approval berlapis, Flowles menghitung lapis persetujuan dan mengambil batas waktunya dari pasal peraturan. Flowles juga memeriksa pengendalian intern: pengaju tidak boleh menyetujui permintaannya sendiri, dan setiap persetujuan harus bisa menolak. Perbaikan selalu menunggu konfirmasi saya." | Relevansi, kedalaman AI |
| **1:45–2:10** · Setelah berjalan | **Pantau SLA** (label "data simulasi" terlihat): langkah persetujuan merah, terlambat di 83% kasus → **Simulasikan**: rata-rata 4,7 menjadi 4,1 hari | "Setelah berjalan, Flowles membaca riwayat eksekusi. Langkah persetujuan ini terlambat di 83 persen kasus. Sebelum SOP diubah, saya simulasikan dulu: dengan eskalasi, waktu proses turun dari 4,7 menjadi 4,1 hari. Angka ini dari data simulasi untuk demo." | Dampak terukur |
| **2:10–2:30** · SOP tercecer | **Pustaka Referensi → Versi baru**: Pasal 5 berubah dari 2 menjadi 3 hari kerja → SOP terdampak → **Perbarui**; sekilas **Peta SOP** (konflik batas waktu antar-SOP) | "Saat peraturan direvisi, Flowles menemukan langkah yang terdampak di semua SOP dan memperbaruinya sekali klik. Peta SOP menunjukkan konflik dan beban jabatan di seluruh organisasi." | Relevansi masalah |
| **2:30–2:45** · Bukti angka | Tabel hasil terukur | "Dibanding pipeline awal kami: galat engine turun dari 62 ke nol, akurasi 98 persen, dan 23 dari 23 diagram berjalan sampai selesai di Camunda." | Dampak terukur |
| **2:45–3:00** · Siap diadopsi | Admin → **Koneksi AI** (cloud dan Ollama berdampingan, unduh model lokal) → logo | "Semua bisa berjalan on-premise dengan model lokal, dan data SOP tidak keluar dari server instansi. Flowles: dari cerita proses menjadi proses yang benar-benar berjalan." | Kesiapan adopsi |

## Pemetaan ke Panduan

| Panduan | Di video |
|---|---|
| Masalah: modeling mahal | 0:25–1:20 |
| Masalah: approval berlapis | 1:20–2:10 |
| Masalah: SOP tercecer | 0:25 (PDF), 2:10–2:30 |
| Ruang solusi A (teks → BPMN) | Inti video |
| Ruang solusi B dan C (reviewer, process discovery) | Pendukung: Kualitas, Kepatuhan, Pantau SLA |
| Demo end-to-end satu skenario nyata | Satu SOP cuti dari awal sampai akhir |
| Output BPMN 2.0 XML | 0:55 (bpmnlint, Camunda 7) |
| Bukti angka sebelum dan sesudah | 2:30 (62 → 0, 98%, 23/23), 1:45 (4,7 → 4,1 hari, simulasi) |
| On-premise dan aman | 0:25 (penyamaran data pribadi), 2:45 (Ollama) |
| Bahasa Indonesia | Seluruh UI dan SOP |

## Catatan jujur (wajib dijaga dalam narasi)

- Angka 98% berasal dari benchmark model cloud pada 5 SOP uji. Angka 62 → 0 dan 23/23 berasal dari laporan di `docs/benchmark/`. Jangan dibulatkan atau diperluas.
- Angka Pantau SLA dan what-if berasal dari **data simulasi**. Labelnya harus terlihat di layar dan disebut di narasi.
- Peraturan versi revisi (Perbup 3/2026) adalah **dokumen fiktif**. Bila ditanya, sebutkan bahwa dokumen itu dibuat untuk demo.
- Klaim "berhari-hari" untuk modeling manual dikutip dari Panduan. Jangan menyebut angka penghematan waktu milik sendiri sebelum diukur (lihat `docs/benchmark/manual-time.md`).

## Persiapan rekaman

- Rekam per adegan lalu gabungkan. Saat menunggu model, percepat 1,5× dan beri teks kecil "dipercepat".
- **Adegan 0:25 (unggah PDF dan generate)** membutuhkan pemeriksaan data pribadi lokal. Pasang model NER sesuai `docs/keamanan-pipeline-dokumen.md`, atau rekam dengan `FLOWLESS_ALLOW_LOCAL_NO_NER=true npm run dev`. Siapkan juga diagram cuti yang sudah jadi sebagai cadangan.
- Nyalakan Camunda sebelum merekam adegan 0:55 (lihat `fitur-pembeda-alurkerja.md`, bagian Persiapan).
- Untuk adegan 2:10, pakai **salinan** SOP Cuti, karena tombol Perbarui menyimpan perubahan.
- Lebar jendela minimal 1280 px agar label tombol bilah alat kanvas terlihat. Resolusi rekaman 1920×1080.
- Fitur yang tidak masuk video (Panduan jabatan, Impor buku SOP, Dokumen SOP PermenPAN-RB) disimpan untuk sesi tanya jawab atau demo langsung.

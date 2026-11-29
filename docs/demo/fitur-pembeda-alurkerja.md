# Fitur pembeda Flowles untuk AlurKerja

Rangkuman fitur baru di branch `gascrow/feat/verified-workflow`: fungsi, tujuan, cara pakai, dan apa yang ditunjukkan di video demo.

## Posisi: kenapa fitur ini dibuat

Mitra Javan memberi masukan bahwa fitur Flowles mirip dengan yang sudah ada di AlurKerja. Menurut artikel AlurKerja sendiri ([Cara Membuat BPMN dengan AI](https://alurkerja.com/blog/cara-membuat-bpmn-dengan-ai)), asisten **NORA** sudah bisa mengubah deskripsi SOP menjadi draf BPMN, memvalidasi notasinya, lalu men-deploy-nya.

Artikel yang sama menyebut apa yang masih dikerjakan manual setelah draf jadi:

- deskripsi harus ditulis ulang dengan pola tertentu (deskripsi adalah satu-satunya bahan);
- field form, penugasan, dan notifikasi diisi manual sebelum deploy;
- validator hanya memeriksa notasi ("valid secara notasi, tetap perlu dicek pemilik proses");
- SOP panjang harus dipecah sendiri ("satu SOP satu proses");
- tidak ada pemantauan setelah proses berjalan.

**Kalimat posisi untuk video:**

> NORA membuat draf. Flowles memastikan SOP siap deploy tanpa pengaturan manual, teruji di engine, patuh pengendalian intern, terpantau setelah berjalan, dan tetap sesuai saat peraturan berubah, untuk satu SOP maupun ratusan SOP sekaligus.

Hampir semua fitur di bawah dihitung oleh kode, tanpa AI. Akibatnya hasilnya bisa diulang, jalan on-premise, cepat saat demo, dan tidak menghabiskan token.

## Ringkasan

| # | Fitur | Letak | Masalah yang dijawab |
|---|---|---|---|
| 1 | Kesiapan deploy dan form otomatis | Kanvas → Uji di engine | Form, penugasan, dan kondisi masih diisi manual |
| 2 | Uji semua jalur | Kanvas → Uji di engine | Validator hanya memeriksa gambar, bukan perilaku |
| 3 | Pantau SLA | Kanvas → Pantau | Tidak ada pemantauan setelah proses berjalan |
| 4 | Simulasi what-if | Panel Pantau SLA | Perubahan SOP diputuskan tanpa perkiraan dampak |
| 5 | Dampak perubahan peraturan | Dashboard → Pustaka Referensi → Versi baru | Peraturan direvisi, ratusan SOP harus dibaca ulang |
| 6 | Kepatuhan dan pemisahan tugas | Kanvas → Kepatuhan; Admin → Aturan Kepatuhan | Diagram valid tetapi melanggar pengendalian intern |
| 7 | Peta SOP | Dashboard → Peta SOP | Konflik dan beban antar-SOP tidak terlihat |
| 8 | Panduan jabatan | Dashboard → Peta SOP → Panduan jabatan | Pegawai tidak tahu semua tugasnya di semua SOP |
| 9 | Impor buku SOP | Dashboard → Peta SOP → Impor buku SOP | Satu buku berisi puluhan prosedur harus dipecah manual |

---

## 1. Kesiapan deploy dan form otomatis

**Fungsi**
- Field form setiap user task diambil langsung dari kalimat SOP, tanpa AI:
  - "Pegawai mengisi formulir cuti berisi jenis cuti, tanggal mulai, tanggal selesai, dan alasan" menjadi 4 field. "Tanggal mulai" dan "Tanggal selesai" otomatis bertipe tanggal;
  - "melampirkan scan KTP dan surat pengantar" menjadi field berkas.
- Langkah yang tidak mengumpulkan data diberi field *Catatan* sebagai jejak kerja.
- Daftar **Kesiapan deploy** memeriksa apa yang masih harus diatur manual sebelum proses bisa dijalankan: penanggung jawab, form, kondisi cabang, implementasi service task, dan batas waktu (disarankan).

**Tujuan:** menutup celah "lengkapi form, penugasan, dan notifikasi secara manual" yang disebut di artikel NORA. Angka yang bisa disebut: *pengaturan manual sebelum deploy: 0*.

**Cara pakai**
1. Buka sebuah SOP di User Tools.
2. Klik ikon **roket** (Uji di engine) di bilah alat kanvas.
3. Bagian atas dialog menampilkan **Kesiapan deploy**. Klik nama langkah yang belum lengkap untuk menunjuknya di kanvas.
4. Bila ada pengaturan manual tersisa (biasanya pada diagram lama), klik **Lengkapi otomatis dari SOP**. Statusnya berubah menjadi "Tanpa pengaturan manual".

**Untuk video:** tampilkan diagram lama dengan "7 pengaturan manual tersisa", klik *Lengkapi otomatis*, lalu tunjukkan hasilnya menjadi "Tanpa pengaturan manual".

---

## 2. Uji semua jalur

**Fungsi**
- Diagram di-deploy ke engine Camunda 7, lalu satu instance nyata dijalankan untuk **setiap kombinasi jawaban keputusan**. Untuk setiap timer ditambah satu skenario **"batas waktu terlewat"** (jalur eskalasi dan pengingat).
- Hasilnya:
  - jumlah skenario yang selesai;
  - cabang keputusan yang teruji;
  - akhir proses yang tercapai;
  - langkah yang **tidak pernah dilewati**.

**Tujuan:** validator notasi hanya memeriksa gambar, sedangkan uji ini memeriksa perilaku proses saat dijalankan. Contoh nyata: sebelum skenario timer ditambahkan, 6 langkah eskalasi di SOP Resign tidak pernah teruji.

**Cara pakai**
1. Pastikan Camunda berjalan (lihat bagian Persiapan).
2. Klik ikon **roket** di kanvas. Satu instance dijalankan.
3. Klik **Uji semua jalur**.
4. Baca hasilnya. Contoh SOP Resign: *5 dari 5 skenario selesai, 2/2 cabang teruji, 4/4 akhir proses tercapai, 0 langkah tak pernah dilewati*.
5. Klik "Langkah … tidak pernah dilewati" (bila ada) untuk menunjuknya di kanvas.

**Untuk video:** tunjukkan daftar skenario, termasuk "Batas waktu … → terlewat", lalu ketiga angka cakupannya.

---

## 3. Pantau SLA

**Fungsi**
- Membaca data pelaksanaan proses, lalu membandingkan waktu nyata tiap langkah dengan batas waktu di diagram (yang berasal dari pasal peraturan).
- Sumber data:
  - **Dari engine:** riwayat Camunda/AlurKerja untuk proses SOP ini;
  - **Unggah log CSV:** ekspor dari AlurKerja, dengan kolom kasus, langkah, mulai, dan selesai. **Templat CSV** memberi contoh formatnya;
  - **Data simulasi:** untuk demo, diberi label "bukan data nyata".
- Langkah yang terlambat diberi garis merah di kanvas.
- **Usulan perbaikan** dihitung kode: eskalasi, SLA baru, revisi berulang, dan titik hambat. Setiap usulan bisa dikirim ke chat sebagai kartu yang harus dikonfirmasi.

**Tujuan:** menutup siklus *desain → jalan → ukur → perbaiki*. NORA berhenti di deploy. Fitur ini juga menjawab masalah "approval berlapis tanpa kepastian SLA" di Panduan secara terukur.

**Cara pakai**
1. Di kanvas, klik ikon **aktivitas** (Pantau SLA).
2. Pilih sumber data: **Dari engine**, **Unggah log CSV**, atau **Data simulasi**.
3. Baca ringkasannya (jumlah kasus, rata-rata waktu proses, kasus terlambat) dan rincian per langkah.
4. Di **Usulan perbaikan SOP**, klik **Usulkan ke diagram**. Kartu usulan muncul di chat dan baru diterapkan setelah Anda klik "Terapkan ke diagram".

**Untuk video:** pakai *Data simulasi* di SOP Resign. Tunjukkan "Menyetujui Permohonan Resign melewati batas 1 hari di 83% pelaksanaan", garis merah di kanvas, lalu *Usulkan ke diagram*. Sebutkan dengan jelas bahwa angka ini berasal dari data simulasi.

---

## 4. Simulasi what-if

**Fungsi**
- Memperkirakan dampak sebuah perubahan sebelum SOP benar-benar diubah. Pilihan perubahannya:
  - langkah lebih cepat (misalnya didelegasikan ke Plh), dengan persentase yang bisa diatur;
  - selalu dalam batas waktu (eskalasi berjalan efektif);
  - tanpa revisi berulang (syarat kelengkapan dicek sejak awal);
  - langkah digabung atau dihapus.
- Setiap kasus diputar ulang dengan perubahan itu, lalu diambil sampel ulang (bootstrap). Hasilnya berupa rata-rata waktu proses, waktu penyelesaian 90% kasus, dan persentase kasus terlambat, lengkap dengan rentang 90%.

**Tujuan:** keputusan mengubah SOP didasarkan pada perkiraan dari data, bukan tebakan. Angkanya kuat untuk kriteria *dampak terukur*.

**Cara pakai**
1. Muat data di panel Pantau SLA (langkah 3 di atas).
2. Di sebuah usulan, klik **Simulasikan**. Pilihan langkah dan jenis perubahan terisi otomatis. Bisa juga dipilih manual di bagian **Simulasi what-if**.
3. Baca perbandingan sebelum dan sesudah.
4. Klik **Usulkan perubahan ini** untuk mengirimnya ke chat sebagai usulan.

**Untuk video:** contoh SOP Resign: *rata-rata 4,7 hari menjadi 4,1 hari (rentang 3,8–4,5), kasus terlambat 83% menjadi 0%*.

---

## 5. Dampak perubahan peraturan

**Fungsi**
- Membandingkan dua versi peraturan **pasal per pasal**: diubah, baru, atau dihapus. Kata yang dihapus dicoret merah dan kata baru disorot hijau.
- Memeriksa **semua SOP pengguna**, lalu menemukan langkah yang batas waktu atau dasar aturannya berasal dari pasal yang berubah.
- Hasilnya dikelompokkan:
  - **Batas waktu berubah** dan **Aturan baru**: bisa diperbarui sekali klik, per langkah atau semuanya. Kode yang mengganti timer dan baris "Batas waktu" di SOP, lalu menyimpan diagram, tanpa AI;
  - **Perlu ditinjau** dan **Batas waktu dihapus**: disertai kutipan pasal dan tautan "Buka SOP".

**Tujuan:** instansi dengan ratusan SOP tidak perlu membaca ulang semuanya setiap kali Perbup atau Permen direvisi.

**Cara pakai**
1. Dashboard → **Pustaka Referensi**. Pastikan peraturan versi lama sudah ada, misalnya *Perbup Contoh 12/2025 Tata Cara Cuti (fiktif)*.
2. Klik **Versi baru** di samping peraturan itu.
3. Pilih versi revisi dari pustaka, atau klik **Unggah versi baru** (contoh: `docs/demo/peraturan-cuti-contoh-perubahan.txt`).
4. Baca ringkasannya (pasal berubah, SOP terdampak, langkah terdampak) dan daftar SOP terdampak.
5. Klik **Perbarui batas waktu ke …** atau **Perbarui semua batas waktu**.

**Untuk video:** *Pasal 5: 2 (dua) → 3 (tiga) hari kerja*. Di "SOP Pengajuan Cuti Pegawai", langkah "Setujui Permohonan" (Kepala Bagian) diperbarui sekali klik. Tunjukkan juga bagian "Perubahan pasal" dengan coretan dan sorotannya.

> Tombol **Perbarui** benar-benar mengubah dan menyimpan SOP. Untuk latihan, pakai salinan SOP. Versi revisi peraturan yang dipakai di sini fiktif.

---

## 6. Kepatuhan dan pemisahan tugas (SoD)

**Fungsi**
- Memeriksa setiap SOP terhadap prinsip pengendalian intern:

| Pemeriksaan | Tingkat | Dasar |
|---|---|---|
| Pengaju atau penyusun tidak boleh menyetujui hasilnya sendiri | Pelanggaran | PP 60/2008 (SPIP), Pasal 18 |
| Tidak ada jalur ke akhir yang berhasil tanpa melewati persetujuan | Pelanggaran | SPIP |
| Lapis persetujuan ganda oleh jabatan yang sama | Peringatan | SPIP |
| Persetujuan yang tidak bisa menolak atau mengembalikan | Peringatan | SPIP |
| Persetujuan tanpa batas waktu | Peringatan | UU 25/2009, Pasal 21 |

- Admin bisa menambah **aturan organisasi** di **Admin → Aturan Kepatuhan**. Setiap aturan berlaku untuk SOP yang menyebut kata kunci tertentu. Ada tiga jenis:
  - jabatan tertentu wajib menyetujui;
  - minimal jumlah jabatan penyetuju;
  - dua jenis tugas harus dipegang jabatan berbeda.
- Temuan ditandai di kanvas lengkap dengan dasar aturannya. Setiap perbaikan dikirim ke chat sebagai usulan.

**Tujuan:** sebuah diagram bisa valid secara BPMN tetapi tetap membolehkan satu orang mengajukan dan menyetujui permintaannya sendiri. Bagi instansi, ini terkait temuan audit Inspektorat atau BPK.

**Cara pakai (User)**
1. Di kanvas, klik ikon **timbangan** (Kepatuhan).
2. Baca temuannya. Klik sebuah temuan untuk menunjuk langkahnya di kanvas.
3. Klik **Usulkan perbaikan**. Kartu usulan muncul di chat.

**Cara pakai (Admin)**
1. Login admin → **Aturan Kepatuhan**.
2. Klik **Tambah contoh** (3 contoh aturan) atau **Aturan baru**.
3. Isi nama, kata kunci SOP, jenis aturan, dan dasar aturannya, lalu klik **Simpan**.

**Untuk video:** di "SOP Pengajuan Cuti Pegawai", tunjukkan 2 peringatan: "Setujui Permohonan" tidak punya jalur penolakan dan belum punya batas waktu. Lalu tunjukkan halaman admin Aturan Kepatuhan.

---

## 7. Peta SOP

**Fungsi:** melihat semua SOP sekaligus.
- **Konflik batas waktu antar-SOP:** jabatan yang sama untuk langkah yang sama diberi batas waktu berbeda.
- **Beban jabatan:** jumlah SOP, langkah, persetujuan, dan total batas waktu per jabatan.
- **Langkah serupa di beberapa SOP:** kandidat sub-proses bersama yang cukup dirancang di satu tempat.

**Tujuan:** NORA bekerja per diagram, sedangkan Peta SOP melihat organisasi secara keseluruhan. Ini menjawab masalah "SOP tercecer" di tingkat instansi.

**Cara pakai:** Dashboard → **Peta SOP** → tab **Ringkasan**. Klik nama SOP untuk membukanya, atau nama jabatan untuk melihat panduannya.

**Untuk video:** dari 22 SOP: 47 jabatan, 1 konflik ("Mengajukan berkas permohonan" diberi 15 menit, 1 hari, atau tanpa batas di SOP yang berbeda), dan 20 langkah serupa.

---

## 8. Panduan jabatan

**Fungsi:** untuk satu jabatan, Flowles menyusun semua langkahnya di semua SOP: batas waktu, isian, dari siapa diterima, apa yang diputuskan, dan ke siapa diteruskan. Hasilnya bisa diunduh (.md) atau dicetak ke PDF.

**Tujuan:** bahan orientasi pegawai baru dan pegangan kerja, langsung dari SOP resmi dan tanpa ditulis ulang.

**Cara pakai**
1. Dashboard → **Peta SOP** → tab **Panduan jabatan**, atau klik nama jabatan di tabel Beban jabatan.
2. Pilih jabatan.
3. Klik **Unduh .md** atau **Cetak / PDF**.

**Untuk video:** panduan *Kepala Subbagian Umum* (3 SOP), lalu klik *Cetak / PDF*.

---

## 9. Impor buku SOP

**Fungsi**
- Satu dokumen berisi banyak prosedur dipecah per prosedur. Pemecahan didasarkan pada kepala tabel PermenPAN-RB ("Nama SOP: …") atau judul seperti "SOP …" dan "Prosedur 3: …". Kata pengantar tidak ikut.
- Pengguna memeriksa daftarnya, mengubah judul bila perlu, dan memilih mana yang dibuat.
- Setiap prosedur dibuat menjadi diagram sendiri lewat pipeline biasa, lalu disimpan di kategori "Buku SOP".

**Tujuan:** NORA meminta pengguna memecah sendiri ("satu SOP satu proses"). Fitur ini mempercepat migrasi ratusan SOP ke AlurKerja.

**Cara pakai**
1. Dashboard → **Peta SOP** → **Impor buku SOP**.
2. Klik **Pilih dokumen** (contoh: `docs/demo/buku-sop-contoh.txt`, fiktif, 3 prosedur).
3. Periksa daftar prosedurnya, lalu klik **Buat N diagram**. Pembuatan berjalan satu per satu, sekitar 30–90 detik per prosedur.

> **Penting sebelum merekam:** di branch ini, pembuatan diagram dan unggahan PDF/DOCX mewajibkan pemeriksaan data pribadi dengan model NER lokal (spaCy). Tanpa model itu, setiap prosedur gagal dengan pesan "Pemeriksaan data sensitif lokal gagal". Lihat bagian Persiapan.

---

## Persiapan sebelum merekam

### Server yang harus berjalan

```bash
cd backend && ./dev.sh
```

```bash
npm run dev
```

```bash
cd .data/camunda/run && JAVA_HOME=/Library/Java/JavaVirtualMachines/zulu-17.jdk/Contents/Home ./start.sh --webapps --rest
```

Camunda berjalan di `http://localhost:8090` (login Cockpit/Tasklist: `demo` / `demo`). Diperlukan untuk Uji di engine, Uji semua jalur, dan "Dari engine" di Pantau SLA.

### Pembuatan diagram (pemeriksaan data pribadi)

Pilih salah satu:
- **Pasang model NER lokal** sesuai `docs/keamanan-pipeline-dokumen.md`. Ini perlu mengunduh model dari Hugging Face.
- **Untuk demo lokal saja**, jalankan frontend dengan penyamaran berbasis pola teks saja:

```bash
FLOWLESS_ALLOW_LOCAL_NO_NER=true npm run dev
```

Fitur 1–8 tidak membutuhkan pembuatan diagram baru, karena memakai SOP yang sudah ada di akun User.

### Data demo yang sudah tersedia

| Data | Letak |
|---|---|
| SOP Resign (uji engine, Pantau SLA, what-if) | Akun User: "SOP Pengajuan Resign Karyawan" |
| SOP Cuti (dampak peraturan, kepatuhan) | Akun User: "SOP Pengajuan Cuti Pegawai" |
| Peraturan versi lama | Pustaka Referensi: "Perbup Contoh 12/2025 Tata Cara Cuti (fiktif)" |
| Peraturan versi baru | Pustaka Referensi: "Perbup Contoh 3/2026 Perubahan Tata Cara Cuti (fiktif)", atau `docs/demo/peraturan-cuti-contoh-perubahan.txt` |
| Buku SOP | `docs/demo/buku-sop-contoh.txt` |
| Aturan kepatuhan contoh | Admin → Aturan Kepatuhan (3 aturan sudah tersimpan) |

### Catatan jujur untuk narasi

- Angka di Pantau SLA dan what-if pada demo berasal dari **data simulasi**. Panel menampilkan labelnya; sebutkan juga di narasi.
- Peraturan versi revisi dan buku SOP adalah **dokumen fiktif** untuk demo.
- Usulan perbaikan dihitung kode. AI baru dipakai saat usulan dikonfirmasi dan diterapkan ke diagram.

---

## Alur video yang disarankan (±6 menit)

| Waktu | Adegan | Yang ditunjukkan | Narasi singkat |
|---|---|---|---|
| 0:00–0:30 | Pembuka | Judul, kalimat posisi | "NORA membuat draf. Flowles memastikan SOP siap deploy, teruji, patuh, dan terpantau." |
| 0:30–1:15 | Siap deploy | SOP Resign → Uji di engine → Kesiapan deploy → Lengkapi otomatis | "Form diambil dari kalimat SOP. Tidak ada pengaturan manual sebelum deploy." |
| 1:15–2:00 | Uji semua jalur | Uji semua jalur → 5/5 skenario, cabang, akhir proses, skenario batas waktu terlewat | "Bukan hanya gambar yang valid; setiap jalur benar-benar dijalankan di engine." |
| 2:00–2:45 | Kepatuhan | SOP Cuti → Kepatuhan → temuan + dasar SPIP → Usulkan perbaikan; sekilas Admin → Aturan Kepatuhan | "Diagram yang valid belum tentu patuh. Flowles memeriksa pemisahan tugas dan jalur persetujuan." |
| 2:45–3:45 | Pantau SLA dan what-if | SOP Resign → Pantau → Data simulasi → langkah terlambat merah → Simulasikan → 4,7 → 4,1 hari | "Setelah berjalan: mana yang terlambat, apa usulannya, dan berapa dampaknya bila diubah. Data ini simulasi." |
| 3:45–4:45 | Dampak peraturan | Pustaka Referensi → Versi baru → Perbup revisi → pasal berubah → SOP terdampak → Perbarui | "Peraturan direvisi? Flowles menemukan langkah yang terdampak di semua SOP dan memperbaruinya sekali klik." |
| 4:45–5:30 | Peta SOP dan panduan | Peta SOP → konflik, beban jabatan → Panduan jabatan → Cetak | "Seluruh SOP organisasi dalam satu peta, dan panduan kerja per jabatan langsung dari SOP resmi." |
| 5:30–5:50 | Impor buku SOP | Impor buku SOP → 3 prosedur terdeteksi | "Satu buku SOP menjadi banyak diagram, tanpa dipecah manual." |
| 5:50–6:00 | Penutup | Ringkasan sembilan fitur | "Semua ini dihitung kode, jalan on-premise, dan siap untuk AlurKerja." |

**Tips rekaman**
- Gunakan lebar jendela minimal 1280 px, agar label tombol bilah alat kanvas (Uji di engine, Pantau, Kepatuhan, Dokumen) ikut tampil.
- Buka Camunda Cockpit di tab lain bila ingin menunjukkan proses yang ter-deploy.
- Siapkan salinan SOP untuk adegan "Perbarui batas waktu", agar SOP asli tetap rapi untuk pengambilan ulang.

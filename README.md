# Flowles: SOP berbahasa Indonesia → BPMN 2.0 yang valid dan executable

Flowles menerjemahkan naskah SOP (narasi, tabel PermenPAN-RB, atau catatan informal) menjadi diagram **BPMN 2.0 yang lolos bpmnlint dan siap dijalankan di AlurKerja / Camunda 7**, lengkap dengan dokumen SOP resmi. AI menjelaskan asal setiap elemen di naskah SOP, bertanya balik bila SOP tidak lengkap, dan merujuk peraturan yang diunggah pengguna. Setiap langkah AI terlihat di log proses, dan tidak ada diagram yang dibuat atau diubah tanpa konfirmasi pengguna.

Dibuat untuk **ANGEL Innovation Hackathon 2026, Industrial Challenge JAVAN × AlurKerja, ruang solusi A (teks → BPMN)**.

---

## Masalah

Instansi pemerintah dan tim bisnis punya ratusan SOP berupa dokumen teks. Untuk menjalankannya di workflow engine seperti AlurKerja, SOP itu harus digambar ulang sebagai BPMN oleh analis yang paham notasi dan aturan engine. Pekerjaan ini lambat, dan hasilnya sering tidak valid: gateway tanpa kondisi, jalur buntu, atau user task tanpa penanggung jawab.

## Solusi

```
Naskah SOP ──► AI ekstraksi (JSON Schema) ──► Pemeriksaan kualitas bpmn.id ──► AI self-repair (≤ 2 putaran)
   (teks / PDF / DOCX)                                                              │
                                                                                    ▼
Dokumen SOP PermenPAN-RB / ISO ◄── BPMN 2.0 dialek Camunda 7 ◄── Normalisasi + pengayaan executable + layout lane
                                         │
                                         └──► Unduh .bpmn → AlurKerja Studio / Camunda Modeler → deploy
```

Flowles adalah **jembatan pemodelan** menuju AlurKerja. Flowles tidak menjalankan proses dan tidak meniru fitur AlurKerja (task inbox, assignment, notifikasi).

### Menjawab tiga masalah di Panduan Peserta

| Masalah | Jawaban Flowles |
|---|---|
| **Modeling mahal**: cerita bisnis jadi BPMN butuh analis dan berhari-hari | SOP berbahasa Indonesia menjadi BPMN executable dalam hitungan detik: galat engine 62 → 0, akurasi 98%, setiap elemen terlacak ke kalimat SOP, dan AI bertanya balik bila SOP tidak lengkap. |
| **SOP tercecer**: prosedur hidup di WhatsApp, spreadsheet, PDF | Catatan grup chat, PDF, DOCX, dan tabel PermenPAN-RB (sampai 5 berkas sekaligus) menjadi satu proses BPMN dan satu dokumen SOP resmi yang dijaga tetap sinkron. Peraturan instansi dikumpulkan di Pustaka Referensi. |
| **Approval berlapis**: tanpa kepastian SLA dan tanpa jejak | **Analisis Persetujuan & SLA**: jumlah lapis persetujuan dan jabatan, persetujuan tanpa SLA, dan waktu maksimum proses, dihitung kode dari diagram. Batas waktu dicari dari peraturan di Pustaka Referensi (dengan kutipan pasal) dan dipasang sebagai timer pengingat yang executable. Jejaknya dicatat engine AlurKerja saat proses berjalan. |

## Hasil terukur

Pipeline lama Flowles (commit `83b44f9`) dibandingkan dengan pipeline sekarang. Keduanya memakai model yang sama (`gemini-3.5-flash`) pada SOP fiktif pemerintah dan korporat. Laporan lengkap ada di [`docs/benchmark/README.md`](docs/benchmark/README.md).

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| Galat bpmnlint + kesiapan engine | 62 | **0** |
| Diagram siap dijalankan engine | 0 dari 5 | **5 dari 5** |
| Cakupan kalimat SOP di diagram | 94,8% | **100%** |
| Akurasi terhadap ground truth | 88% | **98%** |
| Waktu per SOP | 14,6 s | 13,9 s |
| 12 diagram sampel (generator saja, tanpa LLM) | 92 galat + 16 peringatan | **0 + 0** |

### Dijalankan di engine Camunda 7

Diagram Flowles di-deploy ke **Camunda Platform 7.22** (dasar AlurKerja) dan satu instance dijalankan sampai selesai: user task diselesaikan, service task dikerjakan lewat external task, timer dijalankan. Laporan: [`docs/benchmark/engine-run.md`](docs/benchmark/engine-run.md).

Uji yang sama tersedia di aplikasi: tombol **Uji di engine** (ikon roket di bilah alat kanvas) men-deploy diagram yang terbuka ke Camunda 7 dan menjalankan satu instance sampai selesai, lalu menampilkan setiap task yang dijalankan engine. **Mulai di Tasklist** memulai instance tanpa menyelesaikannya, supaya tugasnya dikerjakan orang di Camunda Tasklist. Setiap SOP di-deploy sebagai definisi proses tersendiri (id proses dari nama SOP, misalnya `Process_SOP_Pengajuan_Resign_Karyawan`). Alamat engine diatur dengan `CAMUNDA_URL` (bawaan `http://localhost:8090/engine-rest`).

| Ukuran | Hasil |
|---|---|
| Diagram ter-deploy tanpa galat | **23 dari 23** (6 sampel + 17 diagram nyata hasil AI) |
| Instance selesai sampai end event | **23 dari 23** |
| Task yang dijalankan engine | 100 user task, 6 service task, 1 timer |

### On-premise dengan model lokal

Pipeline yang sama dijalankan **tanpa layanan AI publik** dengan `qwen2.5:3b` lewat Ollama, di laptop RAM 8 GB. Pada SOP izin usaha mikro, cakupan SOP naik dari 57% ke **100%** dan akurasi dari 40% ke **90%**. Model 3B masih menyisakan 3 galat lint, jadi untuk produksi disarankan model 7B ke atas di server RAM 16 GB. Laporan: [`docs/benchmark/on-premise.md`](docs/benchmark/on-premise.md). Keamanan data: [`docs/SECURITY.md`](docs/SECURITY.md).

Catatan kejujuran:
- Benchmark LLM baru selesai pada 5 dari 10 SOP (semuanya SOP pemerintah), karena kuota harian Gemini gratis habis. Percobaan ulang pada 26 November juga terhenti karena kuota `gemini-3.5-flash` habis dan `gemini-3.5-flash-lite` sedang kelebihan beban (429/503). Ulangi sisanya dengan `npm run benchmark:report -- models/gemini-3.5-flash --failed`.
- Perbandingan dengan pembuatan manual (sekitar 1 jam per SOP oleh analis, dibanding kurang dari 20 detik dengan Flowles) masih **estimasi** dari diagram referensi. Rinciannya di [`docs/benchmark/manual-time.md`](docs/benchmark/manual-time.md).

## Pemetaan ke kriteria penilaian

| Kriteria | Yang dibuktikan Flowles |
|---|---|
| Relevansi masalah | Menjawab tiga masalah di Panduan (tabel di atas). Input SOP apa adanya: narasi, tabel PermenPAN-RB, catatan informal, unggahan PDF/DOCX/TXT. Lane = jabatan. Output dokumen SOP AP PermenPAN-RB No. 35/2012. Persona pemerintah atau perusahaan. |
| Kedalaman AI | Ekstraksi dibatasi JSON Schema, loop self-repair berbasis aturan bpmn.id, keterlacakan setiap elemen ke kalimat SOP, pertanyaan klarifikasi, asisten percakapan yang hanya mengusulkan perubahan (dengan konfirmasi), Pustaka Referensi (RAG) dengan sitasi yang diverifikasi kode, dasar hukum dokumen SOP yang diambil dari peraturan yang diunggah, panel Telusur (asumsi AI dan peringatan naskah tidak sinkron), log proses langsung dari setiap panggilan model. |
| Kebenaran BPMN | bpmnlint `recommended` ditambah pemeriksaan kesiapan engine. Gateway eksplisit, default flow, ekspresi JUEL, `candidateGroups`, form keputusan, timer ISO 8601, `historyTimeToLive`. **23 dari 23 diagram dijalankan sampai selesai di Camunda 7.22.** |
| Dampak terukur | Tabel di atas, ditambah skrip benchmark yang bisa diulang. |
| Kesiapan on-premise | Backend FastAPI sendiri. Model cloud atau Ollama lokal diatur dari **Admin → Koneksi AI**, dan pengguna memilih model yang diizinkan admin langsung dari chat. Output dibatasi JSON Schema agar model kecil tetap patuh. Pencarian Pustaka Referensi berjalan tanpa layanan embedding eksternal. Ada parser lokal bila tidak ada model sama sekali. Diuji offline dengan Ollama, dan keamanan datanya dijelaskan di [`docs/SECURITY.md`](docs/SECURITY.md). |

---

## Coba dalam 5 menit

Prasyarat: Node.js 22 atau lebih baru, Python 3.11 atau lebih baru, dan satu API key Gemini (atau Ollama untuk mode on-premise).

**1. Backend** (port 8080):

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements-slim.txt
.venv/bin/uvicorn flowles.main:app --host 127.0.0.1 --port 8080 --reload
```

**2. Frontend** (port 3000), di terminal kedua:

```bash
cp .env.example .env
npm install
npm run dev
```

**3. Akun dan model:**

1. Buka http://localhost:3000/register. Pengguna pertama menjadi admin.
2. Buka **Admin → Koneksi AI**, klik **Hubungkan layanan** (Flowles membuat token layanannya sendiri; tidak ada token yang disalin ke `.env`).
3. Isi API key cloud dan/atau aktifkan on-premise, lalu pilih model utama (misalnya `models/gemini-3.5-flash`) dan model cadangan. Tombol **Tes** menunjukkan waktu respons tiap model.
4. Buka **User Tools** (`/tools`), pilih contoh SOP atau unggah PDF, lalu klik **Buat diagram** di kartu konfirmasi.

**Lupa password** (`/forgot-password`): pengguna memasukkan email, menerima kode 6 digit (berlaku sekitar 10-20 menit), lalu memasukkan kode dan password baru di halaman yang sama. Isi `SMTP_USERNAME`, `SMTP_PASSWORD` (Gmail App Password), dan `SMTP_FROM` di `.env` (lihat `.env.example`) lalu restart backend. Tanpa SMTP, kode hanya ditulis ke log backend.

Migrasi database backend (tabel riwayat chat dan Pustaka Referensi) berjalan otomatis saat backend dinyalakan. Setelah menarik versi terbaru, restart backend sekali.

Build produksi:

```bash
npm run build
npm run start
```

### Alur demo yang disarankan

Login dengan akun **User** (bukan admin): Dashboard, riwayat chat, dan Pustaka Referensi ada di akun User.

1. **SOP pemerintah**: pilih contoh "Penerbitan Izin Usaha" atau unggah PDF. Asisten menampilkan kartu konfirmasi. Klik **Buat diagram**, lalu perhatikan log proses berjalan langsung (model, pemeriksaan kualitas, self-repair, bpmnlint) dan diagram swimlane digambar dari start ke end.
2. **Keterlacakan**: buka tab **Telusur** di panel Docs. Setiap kalimat SOP bertanda ✓ dengan chip elemen; klik chip untuk memilih elemen di kanvas. Kalimat yang belum tergambar punya tombol **Tambahkan ke diagram**.
3. **AI bertanya balik**: jawab salah satu kartu klarifikasi. Diagram diperbarui dan jawabannya menjadi baris "Klarifikasi" di SOP.
4. **Asisten dan Pustaka Referensi**: unggah peraturan di **Dashboard → Pustaka Referensi**, ketik `@` di chat untuk memilihnya, lalu tanyakan misalnya "berapa lama batas pemeriksaan cuti?". Jawaban mengutip [R1] dengan pasalnya, dan sitasinya diperiksa kode.
5. **Kebenaran BPMN**: klik **Kualitas** di bilah alat kanvas (di sebelah zoom, dengan skor kualitas). Temuan digaris di diagram; terapkan perbaikan standar, kirim sisanya ke AI. bpmnlint menunjukkan 0 galat. Klik **Uji di engine** (ikon roket) bila Camunda 7 berjalan: diagram ter-deploy dan instance selesai sampai end event. Unduh `.bpmn (AlurKerja / Camunda 7)` dari menu ••• di sebelah nama file.
6. **Dokumen SOP**: klik ikon **Dokumen** di bilah alat kanvas, klik **Isi otomatis**, ikuti langkah Identitas → Mutu baku → Pendukung → Periksa sambil garis kelengkapan naik. Dasar hukum terisi dari peraturan di Pustaka Referensi. Unduh PDF format PermenPAN-RB.
7. **Simulasi**: klik ▶ di bilah alat kanvas. Jalankan langkah demi langkah, pilih jawaban di keputusan, lalu tanyakan sesuatu tentang langkah aktif (misalnya dasar aturannya). Tutup dengan ringkasan jalur.
8. **Persetujuan & SLA**: di kartu atas tab Telusur, tunjukkan jumlah lapis persetujuan, persetujuan tanpa SLA, dan waktu maksimum. Klik **Pakai SLA** pada usulan yang mengutip pasal peraturan. Timer pengingat muncul di diagram dan angka waktu maksimum diperbarui.
9. **Kendali pengguna**: setelah jawaban klarifikasi atau perintah di chat, tunjukkan kartu **Perubahan** (apa yang ditambah dan diubah), sorotan hijau dan kuning di kanvas, dan **Bandingkan sebelum/sesudah**. Lalu tombol stop (atau Esc), undo ke titik pesan tertentu, dan **Riwayat** chat.
10. **On-premise**: tunjukkan pemilih model di chat dan **Admin → Koneksi AI**, tempat cloud dan Ollama diatur berdampingan.

### Akun juri

Halaman `/demo` hanya tur tampilan dashboard. Fitur AI di User Tools membutuhkan login:

1. Daftarkan akun di `/register`, lalu setujui di **Admin → User Management** dengan peran User.
2. Pastikan kuota model cukup (Gemini paid tier disarankan) dan model cadangan sudah diisi.
3. Kirim email dan sandi akun itu ke juri lewat kanal resmi panitia.

---

## Fitur

### Lapisan jaminan mutu untuk AlurKerja: terverifikasi, siap deploy, terpantau

AlurKerja sudah punya asisten AI (NORA) yang menyusun draf BPMN dari deskripsi SOP. Flowles tidak bersaing di draf, tetapi menutup apa yang masih dikerjakan manual sesudahnya:

- **Siap deploy tanpa pengaturan manual** (`lib/bpmn/formFields.ts`, `lib/validation/deployReady.ts`):
  - field form diambil dari kalimat SOP, tanpa AI. Contoh: "form berisi jenis cuti, tanggal mulai, … dan alasan" menjadi field bertipe teks atau tanggal, dan "melampirkan scan KTP" menjadi field berkas;
  - setiap user task juga punya penanggung jawab dari lane dan field catatan sebagai jejak kerja;
  - dialog **Uji di engine** menampilkan daftar **Kesiapan deploy** (penanggung jawab, form, kondisi cabang, implementasi service task, batas waktu). Tombol **Lengkapi otomatis dari SOP** mengisi yang bisa diturunkan dari naskah.
- **Uji semua jalur** (`lib/engine/paths.ts`):
  - satu instance nyata dijalankan di Camunda untuk setiap kombinasi jawaban keputusan, ditambah satu skenario "batas waktu terlewat" untuk setiap timer (jalur eskalasi dan pengingat);
  - hasilnya: cabang keputusan yang teruji, akhir proses yang tercapai, dan langkah yang tidak pernah dilewati. Validator notasi hanya memeriksa gambar, sedangkan uji ini memeriksa perilaku proses saat dijalankan.
- **Pantau SLA** (`lib/engine/monitor.ts`, tombol aktivitas di bilah alat kanvas):
  - data pelaksanaan diambil dari riwayat engine atau dari log CSV ekspor AlurKerja (kolom kasus, langkah, mulai, selesai);
  - waktu nyata tiap langkah dibandingkan dengan batas waktu di diagram, yang berasal dari pasal peraturan;
  - langkah yang terlambat ditandai di kanvas;
  - usulan perbaikan dihitung tanpa AI (eskalasi, SLA baru, revisi berulang, titik hambat). Setiap usulan bisa dikirim ke chat sebagai usulan perubahan yang perlu dikonfirmasi;
  - log diproses di browser dan tidak dikirim ke AI. Tombol **Data simulasi** hanya untuk demo dan diberi label jelas.
  - **Simulasi what-if** (`lib/engine/whatif.ts`): sebelum SOP diubah, perkirakan dampaknya dari kasus yang benar-benar terjadi. Pilihannya: langkah dibuat lebih cepat (delegasi), selalu dalam batas waktu (eskalasi efektif), tanpa revisi berulang, atau digabung. Setiap kasus diputar ulang dengan perubahan itu, lalu diambil sampel ulang (bootstrap) sehingga hasilnya berupa rentang. Contoh: "rata-rata 4,7 hari menjadi 4,1 hari (rentang 3,8–4,5), kasus terlambat 83% menjadi 0%";
- **Peta SOP** (`lib/portfolio/portfolio.ts`, menu **Peta SOP** di dashboard): semua SOP dilihat sekaligus.
  - konflik batas waktu antar-SOP: jabatan yang sama untuk langkah yang sama diberi batas waktu berbeda;
  - beban tiap jabatan: jumlah SOP, langkah, persetujuan, dan total batas waktu;
  - langkah serupa yang berulang di beberapa SOP, sebagai kandidat sub-proses bersama;
  - **Panduan jabatan**: semua langkah satu jabatan di semua SOP, lengkap dengan batas waktu, isian, dari siapa diterima, ke siapa diteruskan, dan apa yang diputuskan. Bisa diunduh (.md) atau dicetak ke PDF.
- **Impor buku SOP** (`lib/sop/splitBook.ts`, tombol di Peta SOP): satu dokumen berisi banyak prosedur dipecah per prosedur, berdasarkan kepala tabel PermenPAN-RB "Nama SOP" atau judul "SOP …" dan "Prosedur N: …". Setiap prosedur dibuat menjadi diagram sendiri lewat pipeline biasa. Contoh: `docs/demo/buku-sop-contoh.txt` (fiktif, 3 prosedur).
- **Kepatuhan pengendalian intern** (`lib/validation/compliance.ts`, tombol timbangan di bilah alat kanvas, admin: **Aturan Kepatuhan**):
  - setiap SOP diperiksa terhadap prinsip SPIP (PP 60/2008, Pasal 18: pemisahan fungsi dan otorisasi):
    - pengaju atau penyusun tidak menyetujui hasilnya sendiri;
    - tidak ada lapis persetujuan ganda oleh jabatan yang sama;
    - tidak ada jalur ke akhir yang berhasil tanpa melewati persetujuan;
    - setiap persetujuan bisa menolak;
  - setiap persetujuan juga harus punya batas waktu (UU 25/2009, Pasal 21);
  - admin menambah aturan organisasi berdasarkan kata kunci SOP: jabatan yang wajib menyetujui, jumlah minimal jabatan penyetuju, atau dua jenis tugas yang harus dipegang jabatan berbeda;
  - temuan ditandai di kanvas lengkap dengan dasar aturannya. Setiap perbaikan dikirim ke chat sebagai usulan yang perlu dikonfirmasi. Pemeriksaan dihitung kode, tanpa AI.
- **Dampak perubahan peraturan** (`lib/references/impact.ts`, tombol **Versi baru** di Pustaka Referensi):
  - pilih atau unggah versi revisi sebuah peraturan; Flowles membandingkan pasal per pasal (diubah, baru, dihapus) dan menandai kata yang berubah;
  - Flowles lalu memeriksa semua SOP Anda dan menemukan langkah yang batas waktu atau dasar aturannya berasal dari pasal yang berubah. Contoh: "Setujui Permohonan, Kepala Bagian, Pasal 5: 2 hari kerja menjadi 3 hari kerja";
  - batas waktu yang berubah bisa diperbarui sekali klik, per langkah atau semuanya sekaligus, oleh kode tanpa AI. Timer dan baris "Batas waktu" di SOP diganti dan disimpan. Langkah lain ditandai **Perlu ditinjau** dengan tautan ke SOP-nya;
  - untuk mencoba: unggah `docs/demo/peraturan-cuti-contoh.txt` dan `docs/demo/peraturan-cuti-contoh-perubahan.txt` (keduanya fiktif).

### BPMN yang valid dan executable (`lib/bpmn/`)

1. **Normalisasi** (`normalize.ts`):
   - implicit split dan join diganti gateway eksplisit;
   - gateway yang sekaligus join dan fork dipisah;
   - gateway tanpa fungsi dihapus.
2. **Pengayaan executable** (`executable.ts`):
   - satu default flow per exclusive gateway;
   - ekspresi kondisi JUEL, misalnya `${berkasLengkap == 'lengkap'}`;
   - form field enum pada user task yang menentukan keputusan;
   - durasi berbahasa Indonesia diubah ke ISO 8601 (`2 hari` → `P2D`).
3. **Generator XML** (`xmlGenerator.ts`):
   - layout berlapis dengan routing yang menghindari elemen;
   - satu lane per jabatan;
   - atribut Camunda 7: `candidateGroups`, external task topic, `historyTimeToLive`;
   - timer SLA (boundary event) dan timer tunggu.
4. **Lint** (`lint.ts`): bpmnlint `recommended` ditambah pemeriksaan `executable/*`. Tersedia juga sebagai `POST /api/lint-bpmn`.

### Chat asisten dan alur kerja (`components/chat/`, `app/tools/page.tsx`)

- **Percakapan dulu, generate setelah konfirmasi.** `POST /api/chat-assist` menjawab pertanyaan tentang SOP dan diagram. Bila pengguna ingin membuat atau mengubah diagram, asisten hanya mengusulkan aksi dalam **kartu konfirmasi** (Buat diagram / Terapkan ke diagram). Naskah yang jelas berupa SOP langsung mendapat kartu tanpa memanggil model.
- **Lampiran**: PDF/DOCX/TXT/MD yang diunggah tampil sebagai kartu pratinjau (nama, ukuran, halaman, cuplikan) dan baru diproses setelah dikonfirmasi.
- **Log proses langsung** (`lib/ai/pipelineLog.ts`, NDJSON stream): setiap panggilan model, validasi, temuan kualitas, putaran self-repair, normalisasi, dan bpmnlint muncul saat terjadi, seperti panel terminal. Semua baris adalah kejadian nyata pipeline. Pintasan Ctrl+`.
- **Animasi penggambaran**: diagram baru muncul dari start ke end, elemen demi elemen (efek visual pada diagram yang sudah jadi; bisa dimatikan).
- **Simulasi naratif** (`lib/simulation/narrate.ts`, tombol ▶ di kanvas): panel di samping kanvas menjalankan proses seperti engine. Token berjalan dari start, langkah aktif dan jalur yang dilewati disorot di diagram, cabang paralel menunggu di join-nya, dan di setiap keputusan pengguna memilih jawabannya (ekspresi engine-nya ditampilkan). Narasi setiap langkah (pelaksana, tindakan, SLA dan pengingat, form keputusan, kutipan kalimat SOP) dirangkai kode dan ditampilkan dengan efek mengetik, jadi instan, jalan on-premise, dan tidak mengarang. **Tanya tentang langkah ini** mengirim pertanyaan ke asisten dengan konteks langkah aktif (sitasi peraturan diverifikasi), dan **tandai tidak sesuai** mengubah masukan pengguna menjadi usulan perubahan di chat yang perlu dikonfirmasi. Di akhir tampil ringkasan jalur: jumlah langkah, jabatan, dan waktu maksimum jalur itu.
- **Jejak perubahan** (`lib/bpmn/diff.ts`): setiap revisi AI (jawaban klarifikasi, perintah di chat, aksi dari Telusur) dan setiap SLA yang dipasang dibandingkan dengan versi sebelumnya oleh kode. Kartu hasil di chat menampilkan daftar **ditambah / diubah (misalnya pelaksana Kepala Bagian → Sekretaris Dinas) / dihapus**, yang bisa diklik untuk memilih elemennya. Kanvas menyorot elemen baru (hijau) dan yang diubah (kuning) sampai disembunyikan atau Anda mulai mengedit; legenda di bawah kanvas punya tombol **Bandingkan**, dan sorotan yang sudah disembunyikan bisa ditampilkan lagi dengan ikon riwayat di bilah alat kanvas untuk perubahan terakhir apa pun, termasuk perbaikan standar, ganti nama, dan SLA yang tidak lewat chat. **Bandingkan sebelum/sesudah** menampilkan kedua versi berdampingan di viewer read-only. Ringkasannya juga tercatat di log dan riwayat chat.
- **Kendali pengguna**: tombol stop atau Esc membatalkan panggilan model; salin per pesan atau seluruh chat; undo ke titik pesan tertentu dengan konfirmasi; **Riwayat** chat tersimpan per file di backend.
- **Pemilih model**: pengguna memilih model dari daftar yang diizinkan admin (cloud atau Ollama lokal), atau Otomatis.
- **Pengaturan workspace** (menu akun di foto profil → Pengaturan workspace): log, animasi, swimlane, tampilan bawaan, dan daftar pintasan keyboard (Enter, Esc, Ctrl+S, Ctrl+`, @).

### Analisis Persetujuan & SLA (`lib/validation/approvals.ts`, `lib/references/sla.ts`)

Kartu di atas tab **Telusur** panel Docs, dihitung kode dari diagram setiap kali diagram berubah:

- **Lapis persetujuan**: langkah persetujuan (user task sebelum gateway keputusan, atau bernama setujui/tanda tangani/sahkan) pada jalur terpanjang, beserta jabatannya, misalnya Kepala Subbagian Umum → Kepala Bagian → Sekretaris Daerah.
- **Persetujuan tanpa SLA**: persetujuan yang bisa menunggu tanpa batas waktu.
- **Waktu maksimum proses**: jumlah SLA di jalur paling lambat dari start ke end (loop revisi diabaikan). Bila ada langkah tanpa SLA, angkanya ditulis "≥" dan jumlah langkahnya disebut.
- **SLA dari peraturan**: untuk langkah tanpa batas waktu, kode mencari kalimat di peraturan yang dipilih yang menyebut jabatan dan tindakan yang sama beserta batas waktunya ("paling lama 1 (satu) hari kerja"). Usulan selalu tampil dengan kutipan dan pasalnya. Syarat pengajuan di muka ("paling lambat 3 hari kerja sebelum tanggal cuti") tidak dihitung sebagai SLA. Tidak ada panggilan AI di langkah ini.
- **Pakai SLA / Tetapkan**: Flowles mengisi SLA langkah itu, menambahkan timer non-interrupting yang mengirim pengingat bila batas waktu terlewati (persetujuannya tetap menunggu), dan mencatat baris "Batas waktu: … (Pasal 5 Peraturan …)" di SOP agar tetap terlacak. Diagram tetap lolos bpmnlint.
- Log proses mencatat ringkasannya setiap kali diagram dibuat atau diubah, misalnya "3 lapis persetujuan (3 jabatan), 2 dari 3 persetujuan tanpa SLA, waktu maksimum minimal 1 hari".

### Pustaka Referensi (RAG ringan, `lib/references/`)

- Pengguna mengunggah peraturan atau pedoman instansi di **Dashboard → Pustaka Referensi** (maksimal 50 dokumen, hanya pemiliknya yang bisa membaca).
- Dokumen dipecah per Pasal/BAB, lalu dicari dengan pencocokan kata yang memahami imbuhan bahasa Indonesia dan bobot idf. Tidak butuh layanan embedding, jadi tetap jalan on-premise.
- Bagian yang relevan masuk ke prompt sebagai sumber bernomor [R1], [R2]. Sitasi di jawaban diperiksa kode: sitasi ke sumber yang tidak diberikan dihapus.
- Dokumen yang dipilih juga dipakai saat membuat diagram, dan menjadi **dasar hukum** di dokumen SOP (lihat di bawah).

### Pemeriksaan kualitas dan AI self-repair

- `lib/validation/quality.ts` memeriksa aturan katalog [bpmn.id/rules](https://bpmn.id/rules) dan konvensi penamaan:
  - task = kata kerja + objek;
  - event = objek + kata kerja pasif;
  - gateway = pertanyaan.
- Setiap temuan punya pesan untuk pengguna non-teknis, skor 0–100, dan pihak yang memperbaikinya: `auto`, `ai`, atau `user`.
- `lib/ai/repair.ts` mengirim temuan `ai` kembali ke LLM, paling banyak 2 putaran. Jawaban baru hanya dipakai bila hasilnya lebih baik.
- **Panel Kualitas** (tombol perisai di kanvas) tampil di samping diagram. Setiap temuan digaris merah atau kuning di diagram, dan klik temuan memfokuskan elemennya. Setiap temuan menyebut standar bpmn.id yang dilanggar beserta saran perbaikannya, dikelompokkan menjadi:
  - **Perbaikan standar** (`lib/validation/quickFix.ts`): instan tanpa AI, misalnya nama task tanpa pelaksana ("Staf mengajukan permintaan" → "Ajukan Permintaan"), keputusan sebagai pertanyaan ("Cek stok barang" → "Stok barang?"), label cabang, satu jalur default, langkah pengingat setelah timer, atau **menghubungkan kalimat SOP ke langkah yang sudah tergambar** (misalnya "Staf merevisi permohonan ulang" ↔ "Revisi Permohonan") alih-alih menambah langkah ganda;
  - **Perlu pemahaman proses**: dikirim ke AI dalam **satu** permintaan terarah (JSON Schema, log berjalan). Hasilnya disorot di diagram, tercatat di chat dengan titik undo, dan panel menyebut berapa temuan yang teratasi atau tersisa;
  - **Perlu keputusan Anda**: hal yang bergantung pada isi SOP, dengan isian ganti nama bila relevan.

### Keterlacakan SOP dan pertanyaan klarifikasi

- **Keterlacakan** (`lib/ai/trace.ts`): setiap elemen membawa kutipan kalimat SOP asalnya (`sourceText`). Pencocokan memahami imbuhan bahasa Indonesia ("memeriksa" ↔ "periksa").
- **Cakupan SOP**: persentase kalimat langkah yang sudah tergambar di diagram. Elemen yang tidak ada di SOP ditandai sebagai asumsi AI.
- **Pertanyaan klarifikasi**: AI mengajukan paling banyak 3 pertanyaan dengan pilihan jawaban. Jawaban diproses `POST /api/refine-bpmn`.
- **Panel Docs, tab Edit**: naskah bisa dimulai dari **template** (Tujuan, Pihak yang terlibat, Langkah-langkah). Saat menulis, teks samar menyarankan isi berikutnya: tujuan dan jabatan langsung (tanpa AI), sedangkan **langkah berikutnya** disarankan dari pola umum SOP (ajukan → periksa → keputusan → catat/terbitkan → sampaikan → arsipkan) dengan jabatan yang Anda tulis, **tanpa AI dan tanpa token**. Saran yang lebih kontekstual bisa diminta dari AI dengan tombol **Sarankan dengan AI** (`POST /api/sop-suggest`). Di menu akun → Pengaturan workspace, pilih **Tanpa AI**, **AI saat diminta** (bawaan), atau **AI otomatis**. Tab untuk memakai saran, Esc untuk mengabaikan.
- **Panel Docs, tab Telusur**: kalimat SOP tampil sebagai timeline.
  - status per kalimat SOP: ✓ tergambar (dengan chip elemen) atau ⚠ belum tergambar (dengan tombol **Tambahkan ke diagram**);
  - **Asumsi AI**: elemen yang tidak disebut di SOP. **Terima** mencatatnya ke SOP sebagai klarifikasi, **Hapus** diusulkan lewat chat;
  - **peringatan tidak sinkron**: bila naskah diedit setelah diagram dibuat, panel menyebut kalimat yang berubah dan menawarkan **Perbarui diagram**.

### Dokumen SOP (PermenPAN-RB atau format umum)

Ikon **Dokumen** di bilah alat kanvas (juga "Dokumen SOP (PDF)" di menu ••• nama file) membuka editor dokumen dengan dua template:

- **SOP AP PermenPAN-RB No. 35/2012**:
  - halaman identitas;
  - halaman prosedur lanskap dengan kolom per pelaksana dan mutu baku;
  - diagram.
- **Format umum (gaya ISO 9001)**.

Editor dokumen disusun sebagai 4 langkah (Identitas, Mutu baku, Pendukung, Periksa) dengan garis kelengkapan dokumen. **Isi otomatis** hanya mengisi kolom yang masih kosong, dan kolom yang diisinya diberi tanda "otomatis" sampai Anda memeriksanya. Dasar hukum hanya diterima bila peraturan itu disebut di naskah SOP atau berasal dari **Pustaka Referensi** yang dipilih di chat. Untuk peraturan dari pustaka, judul resminya ("Peraturan … Nomor 7 Tahun 2024 tentang …") dibaca kode dari kepala dokumen yang diunggah, bukan ditulis AI, dan hanya dipakai bila isinya relevan dengan SOP. Pengecekannya dilakukan oleh kode. Tab **Periksa** menjalankan pemeriksaan silang, misalnya batas waktu di SOP yang berbeda dengan SLA di diagram. **Unduh PDF** memakai dialog cetak browser.

### Unggah SOP

`POST /api/upload-sop` membaca PDF, DOCX, TXT, dan MD hingga 10 MB. PDF hasil scan atau PDF campuran diproses dengan Tesseract OCR di server. Pasang Tesseract 5 pada `PATH` proses Next.js dan pastikan `tesseract --list-langs` menampilkan `ind` dan `eng`. Gunakan `TESSDATA_PREFIX` jika paket bahasa dipasang di direktori khusus. Siapkan juga [model penyamaran lokal](docs/keamanan-pipeline-dokumen.md#menyiapkan-model-ner-lokal).

### Personalisasi, Discover SOP, dan SOP referensi

- **Persona** (`lib/persona.ts`): instansi pemerintah atau perusahaan. Persona mengatur contoh SOP, konteks prompt (jabatan resmi atau peran/divisi), dan template dokumen default.
- **Discover SOP & Preset**: pustaka 12 SOP contoh fiktif yang bisa dicari dengan kata kunci. Setiap SOP bisa:
  - dipakai sebagai titik awal;
  - dijadikan **referensi**: AI mengikuti gaya pemecahan langkah, pola keputusan, dan nama jabatannya tanpa menyalin isi.

  Server hanya menerima id dari pustaka, bukan teks bebas dari browser.

### Koneksi AI (admin): cloud dan on-premise

**Admin → Koneksi AI** mengatur semua koneksi model tanpa mengubah `.env` (halaman Settings lama sudah digabung ke sini):

- **Layanan Flowles**: tombol **Hubungkan layanan** membuat token layanan berumur 1 tahun untuk server Next.js, disimpan di server (`.data/`, izin 0600) dan diperbarui otomatis 30 hari sebelum berakhir. Token tidak pernah tampil di layar. `FLOWLESS_API_TOKEN` di `.env` hanya dipakai sampai admin menghubungkan layanan.
- **Cloud**: Gemini, OpenAI, atau penyedia lain yang kompatibel dengan OpenAI. API key tidak pernah dikirim kembali ke browser; yang ditampilkan hanya 4 karakter terakhir.
- **On-premise**: alamat server Ollama, status aktif, dan **pengelolaan model lokal** tanpa terminal: unduh model dengan progres (atau pilih usulan sesuai RAM), muat ke memori atau keluarkan, dan hapus model. Menyalakan program Ollama sendiri tetap lewat layanan sistem server (`systemctl`/`brew services`); halaman menampilkan perintahnya bila server tidak berjalan.
- **Model**: model utama dan hingga 5 model cadangan. Model yang kehabisan kuota dilewati selama satu jam, dan chat menampilkan model mana yang menjawab. Pengguna bisa memilih salah satu model yang diizinkan dari chat; model cloud di luar daftar admin diabaikan server. Sakelar **Izinkan pengguna memilih model lokal** menampilkan semua model yang terpasang di Ollama di pemilih model, dan model yang koneksinya mati ditandai tidak tersedia.

**Dashboard admin → Pemakaian AI** menampilkan setiap panggilan model: token per hari (cloud dan lokal), per model (token, rata-rata waktu respons, gagal), dan per fitur, untuk 7, 14, atau 30 hari. Catatan disimpan di `.data/ai-usage.jsonl` tanpa naskah SOP atau prompt.

Lonceng notifikasi admin menampilkan akun yang menunggu persetujuan dan kejadian AI: kuota habis, model cadangan dipakai, atau semua model gagal.

### Model AI on-premise (Ollama)

```bash
brew install ollama
ollama serve
ollama pull qwen2.5:7b
```

Aktifkan Ollama di **Admin → Koneksi AI**, lalu unduh dan pilih modelnya dari halaman yang sama.

- Output dibatasi JSON Schema (`response_format: json_schema`, diteruskan ke Ollama sebagai `format`).
- Batas waktu tiap panggilan diatur dengan `FLOWLESS_LLM_TIMEOUT_MS` (bawaan 180000).
- `qwen2.5:7b` membutuhkan RAM 16 GB atau lebih.
- `qwen2.5:3b` bisa berjalan di 8 GB tetapi lambat.
- Tanpa model sama sekali, Flowles memakai parser lokal.

---

## Arsitektur dan struktur kode

| Bagian | Isi |
|---|---|
| Frontend | Next.js 14 (app router), bpmn-js, Tailwind |
| Backend | FastAPI (turunan Open WebUI) di `backend/`: akun, persetujuan admin, file diagram dan riwayat chat, Pustaka Referensi, serta koneksi model cloud dan Ollama lewat satu endpoint `/api/chat/completions` |
| Server Next.js | API route di `app/api/` memanggil backend dengan token server; key penyedia tidak pernah sampai ke browser |

```text
app/
  tools/              User Tools: chat, kanvas, docs, dokumen SOP
  dashboard/          Dashboard, Discover SOP & Preset
  admin/              User management, Koneksi AI, pengaturan
  api/                generate-bpmn, refine-bpmn, repair-bpmn, lint-bpmn, chat-assist,
                      models, references, sla-suggest, sop-suggest, diagrams, upload-sop, sop-document/autofill, admin/*
lib/
  ai/                 prompt, JSON schema, self-repair, refine, trace, asisten, log proses, sinkron SOP
  bpmn/               normalize, executable, xmlGenerator, lint, fromCanvas, animasi, fit kanvas
  references/         Pustaka Referensi: pencarian, sitasi, dasar hukum, SLA dari peraturan
  chat/               riwayat chat, lampiran, titik undo
  workspace/          pengaturan workspace
  validation/         quality.ts (aturan bpmn.id, skor, cakupan), approvals.ts (lapis persetujuan, SLA)
  sop/                dokumen SOP PermenPAN-RB / ISO, isi otomatis, pemeriksaan silang
  discover/           pustaka SOP referensi dan pencarian
  server/             klien LLM (fallback, retry, batal), stream NDJSON, konfigurasi model, notifikasi admin
components/           chat, canvas, docs, sop, discover, references, workspace, admin, onboarding, layout
tests/                122 tes node:test (npm test)
scripts/              benchmark-lint, benchmark-llm, benchmark-report, export-reference, baseline/
docs/benchmark/       laporan benchmark, estimasi waktu manual, diagram referensi
backend/              FastAPI
```

## Tes dan benchmark

```bash
npm test                                                   # 163 tes unit dan pipeline
npm run benchmark:lint                                     # 12 diagram sampel, generator lama vs baru
CAMUNDA_URL=http://localhost:8090/engine-rest npm run engine:run -- *.bpmn   # deploy dan jalankan di Camunda 7
npm run benchmark:report -- models/gemini-3.5-flash        # benchmark LLM, sebelum vs sesudah
npm run benchmark:report -- models/gemini-3.5-flash --failed   # ulang SOP yang gagal karena kuota
```

Tes dan benchmark membutuhkan Node.js 22 atau lebih baru, karena `bpmn-moddle` hanya tersedia sebagai ESM.

## Keterbatasan dan rencana

- Benchmark LLM baru 5 dari 10 SOP, dan waktu manual masih estimasi (lihat bagian Hasil terukur).
- OCR dibatasi hingga 20 halaman hasil scan per PDF. Hasil OCR kosong atau berkeyakinan rendah meminta pengguna mengunggah ulang scan yang lebih jelas.
- Free tier Gemini dibatasi 20 permintaan per hari per model. Untuk hari demo, gunakan paid tier atau beberapa model cadangan.
- Model lokal 3B di laptop RAM 8 GB terlalu lambat untuk demo. Gunakan mesin dengan RAM 16 GB atau lebih untuk mode on-premise.
- Pencarian Pustaka Referensi memakai pencocokan kata, bukan embedding. Pertanyaan dengan sinonim yang jauh berbeda dari teks peraturan bisa tidak menemukan pasalnya.
- Animasi penggambaran adalah efek visual pada diagram yang sudah jadi; model tetap menghasilkan seluruh proses dalam satu jawaban.
- Rencana pengembangan:
  - deploy langsung ke engine AlurKerja produksi (saat ini ke Camunda 7 lewat REST, dengan tombol Uji di engine);
  - review diagram oleh tim;
  - unggah SOP dari spreadsheet (XLSX/CSV).

---

## Konfigurasi lanjutan

### Token backend untuk Next.js

Next.js memanggil backend dengan token layanan yang dibuat dari **Admin → Koneksi AI → Hubungkan layanan**. Untuk pemasangan otomatis tanpa UI, token awal bisa diisi di `.env`; setelah admin menghubungkan layanan, pengaturan di halaman admin yang berlaku. Token awal didapat dari respons login:

```bash
curl -X POST http://127.0.0.1:8080/api/v1/auths/signin \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"sandi-anda"}'
```

```bash
FLOWLESS_BASE_URL=http://127.0.0.1:8080
FLOWLESS_API_TOKEN=token_dari_signin
FLOWLESS_MODEL_ID=models/gemini-3.5-flash                 # nilai awal; pilihan di Admin → Koneksi AI didahulukan
FLOWLESS_FALLBACK_MODELS=models/gemini-3-flash-preview    # dipisah koma
```

Variabel lain yang tersedia:

| Variabel | Fungsi |
|---|---|
| `FLOWLESS_LLM_TIMEOUT_MS` | Batas waktu tiap panggilan LLM (model terakhir di daftar) |
| `FLOWLESS_LLM_FALLBACK_AFTER_MS` | Model yang belum menjawab setelah waktu ini (bawaan 60000) dilewati ke model cadangan berikutnya |
| `FLOWLESS_LLM_JSON_SCHEMA=false` | Matikan JSON Schema bila penyedia menolaknya |

Pilihan model dari halaman admin disimpan di `.data/flowless-models.json` (di-gitignore).

### Kunci penyedia lewat environment backend

Sebagai pengganti halaman Koneksi AI, kunci bisa diisi di environment backend **sebelum backend pertama kali dijalankan**:

```bash
ENABLE_OPENAI_API=True
OPENAI_API_BASE_URLS=https://generativelanguage.googleapis.com/v1beta/openai
OPENAI_API_KEYS=KUNCI_GEMINI
```

Setelah database backend dibuat, ubah kunci lewat **Admin → Koneksi AI**, bukan lewat environment.

Untuk panggilan browser langsung ke backend, `CORS_ALLOW_ORIGIN` harus mencakup `http://localhost:3000`. Nilai bawaan di `backend/.env.example` sudah menyertakannya.

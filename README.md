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
| Kesiapan on-premise | Backend FastAPI sendiri. Model cloud atau Ollama lokal diatur dari **Admin → Koneksi AI**, dan pengguna memilih model yang diizinkan admin langsung dari chat. Output dibatasi JSON Schema agar model kecil tetap patuh. Pencarian Pustaka Referensi berjalan tanpa layanan embedding eksternal. Diuji offline dengan Ollama, dan keamanan datanya dijelaskan di [`docs/SECURITY.md`](docs/SECURITY.md). |

---

## Instalasi

Ada dua cara: **Docker Compose** (paling mudah, semua sudah termasuk) atau **manual** untuk pengembangan. Keduanya memakai satu berkas `.env` di root repo, yang dibaca frontend maupun backend.

```bash
cp .env.example .env
```

`.env.example` sudah berisi nilai awal yang langsung jalan untuk pengembangan. Untuk server produksi, ganti `FLOWLES_SECRET_KEY` dengan nilai acak yang panjang.

### Prasyarat

| Kebutuhan | Docker | Manual |
|---|---|---|
| Docker + Docker Compose | wajib | – |
| Node.js 22 atau lebih baru | – | wajib |
| Python 3.11 atau lebih baru | – | wajib |
| Model NER lokal (privasi SOP) | wajib | wajib |
| Tesseract 5 + bahasa `ind` dan `eng` (OCR PDF hasil scan) | sudah termasuk | opsional |
| API key Gemini/OpenAI, atau Ollama | salah satu | salah satu |
| Camunda 7 (fitur **Uji di engine**) | opsional | opsional |

### 1. Siapkan model NER lokal (sekali saja)

Sebelum naskah SOP dikirim ke model AI, nama orang dan nama perusahaan disamarkan dengan model spaCy lokal di `.data/sop-ner`. Tanpa model ini, pembuatan diagram ditolak ("Pemeriksaan data sensitif lokal gagal"). Jalankan dari root repo:

```bash
# Linux / macOS
python3 -m venv .data/sop-venv
.data/sop-venv/bin/pip install 'spacy>=3.8.7,<3.9' huggingface_hub
.data/sop-venv/bin/hf download nerdv2/id_nergrit_indonesian_spacy   --revision 097488cc300bca553aed9ad56eb4a87064f6ec51 --local-dir .data/sop-ner --exclude '*.whl'
```

```powershell
# Windows (PowerShell)
python -m venv .data/sop-venv
.\.data\sop-venv\Scripts\pip.exe install 'spacy>=3.8.7,<3.9' huggingface_hub
.\.data\sop-venv\Scripts\hf.exe download nerdv2/id_nergrit_indonesian_spacy --revision 097488cc300bca553aed9ad56eb4a87064f6ec51 --local-dir .data/sop-ner --exclude '*.whl'
```

Frontend otomatis memakai `.data/sop-venv` dan `.data/sop-ner`. Docker Compose memasang `.data/sop-ner` ke container. Panduan lengkap ada di [`docs/keamanan-pipeline-dokumen.md`](docs/keamanan-pipeline-dokumen.md#menyiapkan-model-ner-lokal).

Khusus pengembangan tanpa model: isi `FLOWLESS_ALLOW_LOCAL_NO_NER=true` di `.env`. Penyamaran hanya memakai pola teks (regex), jadi jangan pakai pengaturan ini dengan model cloud untuk data asli.

### 2a. Jalankan dengan Docker Compose

```bash
docker compose up -d --build
```

- `docker-compose.yml` menjalankan tiga service utama: `frontend` (http://localhost:3000, port diatur dengan `APP_PORT`), `backend` (hanya di jaringan Docker), dan `camunda` (Camunda 7.22 di `127.0.0.1:8090` untuk fitur **Uji di engine** dan **Pantau SLA**).
- Image backend penuh (dengan embedding untuk koleksi Knowledge) cukup besar. Untuk image ringan, isi `USE_SLIM_DOCKER=true` dan `VECTOR_DB=pgvector` di `.env` sebelum build.
- Ollama ikut dijalankan dengan `docker compose --profile ollama up -d --build`. Di **Admin → Koneksi AI**, isi alamatnya `http://ollama:11434`.
- Data tersimpan di volume `backend_data` (database, file) dan `frontend_data` (`.data`: koneksi AI, cache hasil baca SOP, pemakaian).
- Panduan deploy ke VPS Ubuntu tersedia di [`docs/deploy-vps-ubuntu-2604.md`](docs/deploy-vps-ubuntu-2604.md).

### 2b. Jalankan manual (pengembangan)

**Backend** (port 8080), dari folder `backend/`:

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt          # Windows: .venv\Scripts\pip.exe
.venv/bin/uvicorn flowles.main:app --host 127.0.0.1 --port 8080 --reload
```

- `requirements.txt` adalah versi lengkap (termasuk embedding untuk koleksi Knowledge) dan cukup besar.
- Versi ringan: pasang `requirements-slim.txt`, lalu ubah `.env` menjadi `USE_SLIM_DOCKER=true` dan `VECTOR_DB=pgvector`. Tanpa dua pengaturan ini, backend gagal start karena `chromadb` tidak terpasang. Koleksi Knowledge tidak tersedia di mode ringan; Pustaka Referensi tetap jalan.
- Backend membaca `.env` di root repo. Migrasi database (`backend/data/webui.db`) berjalan otomatis setiap backend dinyalakan, jadi setelah menarik versi terbaru cukup restart backend.

**Frontend** (port 3000), di terminal kedua dari root repo:

```bash
npm install
npm run dev
```

Untuk OCR PDF hasil scan, pasang Tesseract 5 di `PATH` dan pastikan `tesseract --list-langs` menampilkan `ind` dan `eng` (atur `TESSDATA_PREFIX` bila data bahasanya di folder lain). Tanpa Tesseract, PDF biasa, DOCX, TXT, dan MD tetap bisa dibaca.

### 3. Akun pertama dan model AI

1. Buka http://localhost:3000/register. **Pengguna pertama menjadi admin**; pendaftar berikutnya menunggu persetujuan admin.
2. Buka **Admin → Koneksi AI** dan klik **Hubungkan layanan**. Flowles membuat token layanannya sendiri, jadi tidak perlu menyalin token ke `.env`.
3. Isi API key cloud dan/atau aktifkan Ollama, lalu pilih model utama (misalnya `models/gemini-3.5-flash`) dan model cadangan. Tombol **Tes** menampilkan waktu respons tiap model.
4. Login sebagai pengguna biasa, buka **Dashboard**, lalu buat file baru atau unggah SOP.

### Opsional

- **Email lupa password**: isi `SMTP_USERNAME`, `SMTP_PASSWORD` (Gmail App Password), dan `SMTP_FROM` di `.env`, lalu restart backend. Tanpa SMTP, kode 6 digit hanya ditulis ke log backend.
- **Camunda 7 untuk Uji di engine**: pada mode Docker Compose, service `camunda` (7.22) sudah otomatis dijalankan. Pada mode pengembangan manual, jalankan engine terpisah misalnya `docker run -d -p 8090:8080 camunda/camunda-bpm-platform:run-7.22.0` (alamat bawaan `http://localhost:8090/engine-rest`, ubah dengan `CAMUNDA_URL`).
- **Nama rahasia tambahan**: `FLOWLESS_SOP_REDACTIONS` di `.env` memetakan nama atau domain tertentu ke alias sebelum naskah dikirim ke AI (contoh ada di `.env.example`).

### Masalah umum

| Gejala | Penyebab dan solusi |
|---|---|
| Backend berhenti dengan `No module named 'chromadb'` | Terpasang `requirements-slim.txt`. Isi `USE_SLIM_DOCKER=true` dan `VECTOR_DB=pgvector` di `.env`, atau pasang `requirements.txt`. |
| Backend berhenti karena `FLOWLES_SECRET_KEY is not set` | `.env` belum dibuat atau `FLOWLES_SECRET_KEY` kosong. Jalankan `cp .env.example .env`. |
| "Pemeriksaan data sensitif lokal gagal" saat membuat diagram | Model NER belum disiapkan (langkah 1). |
| "Model AI belum dikonfigurasi oleh admin" | Admin belum menghubungkan layanan atau memilih model di **Admin → Koneksi AI**. |
| Setelah login, nama tampil "User" lalu diarahkan ke login | Sesi tidak valid lagi (database di-reset atau secret key berganti). Login ulang. |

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

Ringkasan semua fitur. Setiap pemeriksaan bertanda *(tanpa AI)* dihitung kode, jadi hasilnya pasti dan tetap jalan on-premise.

### Dari SOP ke diagram

- **SOP → BPMN 2.0**: naskah narasi, tabel PermenPAN-RB, atau catatan informal diubah menjadi diagram swimlane (satu lane per jabatan) yang lolos bpmnlint dan siap dijalankan di Camunda 7 / AlurKerja.
- **Unggah dokumen**: PDF, DOCX, TXT, dan MD hingga 10 MB (sampai 5 berkas sekaligus). Unggahan PDF berjalan di background server dengan progress bar hingga 1.000 halaman; PDF hasil scan dibaca dengan **RapidOCR** (fallback **Tesseract**), melewati halaman kosong, dan menyimpan cache teks yang sudah disamarkan.
- **Privasi SOP**: nama orang, nama perusahaan, nomor rekening, dan **NIP** di naskah disamarkan di server (NER lokal) sebelum dikirim ke model AI, dengan penyaringan *false mask* untuk akronim, judul kapital, dan instansi publik. Nama jabatan tetap dipertahankan. Detail: [`docs/keamanan-pipeline-dokumen.md`](docs/keamanan-pipeline-dokumen.md).
- **Chat asisten dengan konfirmasi**: asisten menjawab pertanyaan dan mengusulkan perubahan. Diagram baru dibuat atau diubah setelah Anda menekan tombol di kartu konfirmasi.
- **AI self-repair**: temuan kualitas dikirim balik ke model, paling banyak 2 putaran, dan hasil baru hanya dipakai kalau lebih baik.
- **Pertanyaan klarifikasi**: bila SOP kurang jelas, AI bertanya balik (maksimal 3 pertanyaan dengan pilihan jawaban).
- **Log proses langsung**: setiap panggilan model, validasi, perbaikan, dan bpmnlint tampil saat terjadi (Ctrl+`).
- **Impor buku SOP**: satu dokumen buku SOP (header sampul, tabel PermenPAN, judul bernomor/kapital/BAB) dipecah otomatis di background server dengan progres dan estimasi waktu, lalu disimpan menjadi diagram masing-masing ke dalam satu folder.
- **Discover SOP & preset**: 12 SOP contoh yang bisa dipakai sebagai titik awal atau sebagai referensi gaya.
- **Persona**: instansi pemerintah atau perusahaan, yang mengatur contoh, istilah jabatan, dan template dokumen.

### Mengedit dan memeriksa diagram

- **Kanvas BPMN**: zoom, palette elemen, Property Inspector (nama, pelaksana, deskripsi), dan swimlane yang mengikuti edit manual di kanvas.
- **Animasi penggambaran**: diagram baru muncul dari start ke end (bisa dimatikan).
- **Keterlacakan (tab Telusur)**: setiap elemen terhubung ke kalimat SOP asalnya. Cakupan SOP ditampilkan, asumsi AI ditandai, dan ada peringatan bila naskah berubah setelah diagram dibuat.
- **Panel Kualitas** *(tanpa AI untuk pemeriksaannya)*: aturan [bpmn.id](https://bpmn.id/rules) dan konvensi penamaan, skor 0–100, temuan digaris di kanvas, perbaikan standar sekali klik, dan sisanya bisa dikirim ke AI.
- **Persetujuan & SLA** *(tanpa AI)*: lapis persetujuan, persetujuan tanpa batas waktu, dan waktu maksimum proses. Batas waktu bisa diambil dari pasal peraturan, lalu dipasang sebagai timer pengingat.
- **Kepatuhan pengendalian intern** *(tanpa AI)*: pemeriksaan prinsip SPIP (PP 60/2008) dan aturan kepatuhan khusus per pengguna yang dikelola di **Pustaka Referensi**, misalnya pemisahan fungsi dan jabatan yang wajib menyetujui.
- **Jejak perubahan**: setiap revisi menampilkan daftar ditambah, diubah, dan dihapus, dengan sorotan di kanvas dan tampilan **Bandingkan sebelum/sesudah**.
- **Kendali pengguna**: stop/Esc membatalkan AI, undo ke titik pesan tertentu, dan riwayat chat tersimpan per file.
- **Pemilih model**: pilih model yang diizinkan admin (cloud atau Ollama lokal) langsung dari chat.

### Menjalankan dan memantau

- **Simulasi naratif**: token berjalan langkah demi langkah, Anda memilih jawaban di setiap keputusan, dan bisa bertanya tentang langkah yang aktif.
- **Uji di engine**: deploy ke Camunda 7 lalu jalankan satu instance sampai selesai, termasuk uji semua kombinasi jalur dan skenario timer terlewat. Ada daftar **Kesiapan deploy** dan tombol **Lengkapi otomatis dari SOP**.
- **Pantau SLA**: bandingkan waktu nyata (riwayat engine atau CSV ekspor AlurKerja) dengan batas waktu di diagram, tandai langkah yang terlambat, dan jalankan simulasi what-if sebelum SOP diubah.
- **Ekspor**: unduh `.bpmn` (AlurKerja / Camunda 7) dan SVG.

### Dokumen dan referensi

- **Dokumen SOP**: template SOP AP PermenPAN-RB No. 35/2012 atau format umum gaya ISO 9001, disusun dalam 4 langkah, dengan isi otomatis, pemeriksaan silang terhadap diagram, dan unduh PDF.
- **Pustaka Referensi (RAG) & Aturan Kepatuhan**: unggah peraturan atau ambil dari tautan web. Bagian yang relevan dicari dengan BM25 yang digabung dengan koleksi Knowledge backend, dan sitasi [R1] di jawaban AI diperiksa kode. Memuat tab **Aturan Kepatuhan** per pengguna (tersimpan di database) dengan masing-masing aturan mengutip dokumen rujukan.
- **Dampak perubahan peraturan**: bandingkan dua versi peraturan pasal per pasal, temukan SOP yang terdampak, dan perbarui batas waktunya sekali klik.
- **Peta SOP**: analisis lintas SOP per folder, meliputi konflik batas waktu dengan harmonisasi satu klik, grafik beban tiap jabatan (*workload*), waktu layanan (*service time*), matriks serah-terima (*hand-off matrix*), alur SOP dari diagram asli, langkah berulang, serta kartu panduan per jabatan (unduh `.md` atau PDF).

### Dashboard dan akun

- **Dashboard file**: folder tersimpan di server, pilih massal (*bulk select*), pindah folder, berbintang, arsip, trash, duplikat, dialog **"Buat dengan AI"** baru, serta dukungan dark mode penuh. Diagram disimpan di backend dan hanya bisa dibuka pemiliknya.
- **Akun**: daftar, login, lupa password dengan kode 6 digit lewat email, profil (nama dan foto), dan pengaturan workspace.
- **Tur demo** (`/demo`): tur tampilan dashboard tanpa login.

### Admin

- **User Management**: menyetujui pendaftar, mengubah peran, menambah, dan menghapus pengguna.
- **Koneksi AI**: layanan Flowles, API key cloud (Gemini, OpenAI, dan yang kompatibel), server Ollama beserta pengelolaan model lokal, serta model utama dengan hingga 5 model cadangan.
- **Pemakaian AI**: token, waktu respons, dan kegagalan per hari, per model, dan per fitur (tanpa menyimpan isi SOP).
- **Notifikasi**: akun yang menunggu persetujuan, kuota model habis, atau model cadangan dipakai.

### Model AI on-premise (Ollama)

```bash
ollama serve
ollama pull qwen2.5:7b
```

Aktifkan Ollama di **Admin → Koneksi AI**, lalu unduh dan pilih modelnya dari halaman yang sama. `qwen2.5:7b` membutuhkan RAM 16 GB atau lebih; `qwen2.5:3b` jalan di 8 GB tetapi lambat. Batas waktu tiap panggilan diatur dengan `FLOWLESS_LLM_TIMEOUT_MS` (bawaan 180000).

---

## Arsitektur dan struktur kode

| Bagian | Isi |
|---|---|
| Frontend | Next.js 16 (app router), React 19, bpmn-js, Tailwind |
| Backend | FastAPI (turunan Open WebUI) di `backend/`: akun, persetujuan admin, file diagram dan riwayat chat, Pustaka Referensi, serta koneksi model cloud dan Ollama lewat satu endpoint `/api/chat/completions` |
| Server Next.js | API route di `app/api/` memanggil backend dengan token server; key penyedia tidak pernah sampai ke browser |

### Diagram arsitektur sistem

![Diagram arsitektur sistem](docs/architecture.svg)

Alur dokumen: unggahan berjalan sebagai job background → teks diekstrak (pdfjs; halaman scan dibaca OCR RapidOCR dengan fallback Tesseract) → nama, perusahaan, NIP, dan rekening disamarkan oleh NER lokal → `lib/ai` memanggil gateway model di backend (cloud atau Ollama) → hasilnya dinormalisasi, di-lint tanpa AI, dan diperbaiki otomatis → BPMN tampil di kanvas dan bisa diuji di Camunda. OCR dan NER adalah proses lokal yang dipanggil server Next.js, bukan container terpisah. Key penyedia hanya ada di server, tidak pernah sampai ke browser.

```text
app/
  tools/              User Tools: chat, kanvas, docs, dokumen SOP
  dashboard/          Dashboard, Discover SOP & Preset
  admin/              User management, Koneksi AI, pengaturan
  api/                generate-bpmn, refine-bpmn, repair-bpmn, lint-bpmn, chat-assist,
                      models, references, compliance-rules, diagram-folders, book-jobs,
                      engine, sla-suggest, sop-suggest, diagrams, upload-sop, sop-document/autofill, admin/*
lib/
  ai/                 prompt, JSON schema, self-repair, refine, trace, asisten, log proses, sinkron SOP
  bpmn/               normalize, executable, xmlGenerator, lint, fromCanvas, animasi, fit kanvas
  references/         Pustaka Referensi: pencarian, sitasi, dasar hukum, SLA dari peraturan
  portfolio/          Peta SOP: analisis lintas SOP, konflik deadline, beban kerja, hand-off
  chat/               riwayat chat, lampiran, titik undo
  workspace/          pengaturan workspace
  validation/         quality.ts (aturan bpmn.id, skor, cakupan), approvals.ts (lapis persetujuan, SLA)
  sop/                dokumen SOP PermenPAN-RB / ISO, isi otomatis, pemeriksaan silang, splitBook
  discover/           pustaka SOP referensi dan pencarian
  server/             klien LLM (fallback, retry, batal), stream NDJSON, konfigurasi model, job upload/buku, notifikasi admin
components/           chat, canvas, docs, sop, discover, references, portfolio, dashboard, admin, onboarding, layout, ui
tests/                175 tes node:test (npm test)
scripts/              benchmark-lint, benchmark-llm, benchmark-report, export-reference, baseline/
docs/benchmark/       laporan benchmark, estimasi waktu manual, diagram referensi
backend/              FastAPI
```

## Tes dan benchmark

```bash
npm test                                                   # 175 tes unit dan pipeline
npm run benchmark:lint                                     # 12 diagram sampel, generator lama vs baru
CAMUNDA_URL=http://localhost:8090/engine-rest npm run engine:run -- *.bpmn   # deploy dan jalankan di Camunda 7
npm run benchmark:report -- models/gemini-3.5-flash        # benchmark LLM, sebelum vs sesudah
npm run benchmark:report -- models/gemini-3.5-flash --failed   # ulang SOP yang gagal karena kuota
```

Tes dan benchmark membutuhkan Node.js 22 atau lebih baru, karena `bpmn-moddle` hanya tersedia sebagai ESM.

## Keterbatasan dan rencana

- Benchmark LLM baru 5 dari 10 SOP, dan waktu manual masih estimasi (lihat bagian Hasil terukur).
- OCR PDF mendukung hingga 1.000 halaman lewat background job (RapidOCR + fallback Tesseract). Hasil OCR kosong atau berkeyakinan rendah meminta pengguna mengunggah ulang scan yang lebih jelas.
- Free tier Gemini dibatasi 20 permintaan per hari per model. Untuk hari demo, gunakan paid tier atau beberapa model cadangan.
- Model lokal 3B di laptop RAM 8 GB terlalu lambat untuk demo. Gunakan mesin dengan RAM 16 GB atau lebih untuk mode on-premise.
- Tanpa koleksi Knowledge, Pustaka Referensi hanya memakai pencocokan kata (BM25). Pertanyaan dengan sinonim yang jauh berbeda dari teks peraturan bisa tidak menemukan pasalnya.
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

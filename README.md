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

Catatan kejujuran:
- Benchmark LLM baru selesai pada 5 dari 10 SOP, karena kuota harian Gemini gratis habis. Ulangi sisanya dengan `npm run benchmark:report -- models/gemini-3.5-flash --failed`.
- Perbandingan dengan pembuatan manual (sekitar 1 jam per SOP oleh analis, dibanding kurang dari 20 detik dengan Flowles) masih **estimasi** dari diagram referensi. Rinciannya di [`docs/benchmark/manual-time.md`](docs/benchmark/manual-time.md).

## Pemetaan ke kriteria penilaian

| Kriteria | Yang dibuktikan Flowles |
|---|---|
| Relevansi masalah | Input SOP apa adanya: narasi, tabel PermenPAN-RB, catatan informal, unggahan PDF/DOCX/TXT. Lane = jabatan. Output dokumen SOP AP PermenPAN-RB No. 35/2012. Persona pemerintah atau perusahaan. |
| Kedalaman AI | Ekstraksi dibatasi JSON Schema, loop self-repair berbasis aturan bpmn.id, keterlacakan setiap elemen ke kalimat SOP, pertanyaan klarifikasi, asisten percakapan yang hanya mengusulkan perubahan (dengan konfirmasi), Pustaka Referensi (RAG) dengan sitasi yang diverifikasi kode, dasar hukum dokumen SOP yang diambil dari peraturan yang diunggah, panel Telusur (asumsi AI dan peringatan naskah tidak sinkron), log proses langsung dari setiap panggilan model. |
| Kebenaran BPMN | bpmnlint `recommended` ditambah pemeriksaan kesiapan engine. Gateway eksplisit, default flow, ekspresi JUEL, `candidateGroups`, form keputusan, timer ISO 8601, `historyTimeToLive`. |
| Dampak terukur | Tabel di atas, ditambah skrip benchmark yang bisa diulang. |
| Kesiapan on-premise | Backend FastAPI sendiri. Model cloud atau Ollama lokal diatur dari **Admin → Koneksi AI**, dan pengguna memilih model yang diizinkan admin langsung dari chat. Output dibatasi JSON Schema agar model kecil tetap patuh. Pencarian Pustaka Referensi berjalan tanpa layanan embedding eksternal. Ada parser lokal bila tidak ada model sama sekali. |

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
2. Isi API key di **Admin → Koneksi AI**, lalu pilih model utama (misalnya `models/gemini-3.5-flash`) dan model cadangan. Tombol **Tes** menunjukkan waktu respons tiap model.
3. Isi `FLOWLESS_API_TOKEN` di `.env` dengan token admin backend, lalu restart `npm run dev`. Cara mendapatkan token ada di bagian [Konfigurasi lanjutan](#konfigurasi-lanjutan).
4. Buka **User Tools** (`/tools`), pilih contoh SOP atau unggah PDF, lalu klik **Buat diagram** di kartu konfirmasi.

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
5. **Kebenaran BPMN**: buka menu **Periksa Kualitas BPMN**. bpmnlint menunjukkan 0 galat. Unduh `.bpmn (AlurKerja / Camunda 7)`.
6. **Dokumen SOP**: buka **Preview**, klik **Isi otomatis (AI)**, lalu buka tab **Periksa**. Dasar hukum terisi dari peraturan di Pustaka Referensi. Unduh PDF format PermenPAN-RB.
7. **Kendali pengguna**: tunjukkan tombol stop (atau Esc), undo ke titik pesan tertentu, dan **Riwayat** chat.
8. **On-premise**: tunjukkan pemilih model di chat dan **Admin → Koneksi AI**, tempat cloud dan Ollama diatur berdampingan.

### Akun juri

Halaman `/demo` hanya tur tampilan dashboard. Fitur AI di User Tools membutuhkan login:

1. Daftarkan akun di `/register`, lalu setujui di **Admin → User Management** dengan peran User.
2. Pastikan kuota model cukup (Gemini paid tier disarankan) dan model cadangan sudah diisi.
3. Kirim email dan sandi akun itu ke juri lewat kanal resmi panitia.

---

## Fitur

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
- **Kendali pengguna**: tombol stop atau Esc membatalkan panggilan model; salin per pesan atau seluruh chat; undo ke titik pesan tertentu dengan konfirmasi; **Riwayat** chat tersimpan per file di backend.
- **Pemilih model**: pengguna memilih model dari daftar yang diizinkan admin (cloud atau Ollama lokal), atau Otomatis.
- **Pengaturan workspace** (ikon gir): log, animasi, swimlane, tampilan bawaan, dan daftar pintasan keyboard (Enter, Esc, Ctrl+S, Ctrl+`, @).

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

### Keterlacakan SOP dan pertanyaan klarifikasi

- **Keterlacakan** (`lib/ai/trace.ts`): setiap elemen membawa kutipan kalimat SOP asalnya (`sourceText`). Pencocokan memahami imbuhan bahasa Indonesia ("memeriksa" ↔ "periksa").
- **Cakupan SOP**: persentase kalimat langkah yang sudah tergambar di diagram. Elemen yang tidak ada di SOP ditandai sebagai asumsi AI.
- **Pertanyaan klarifikasi**: AI mengajukan paling banyak 3 pertanyaan dengan pilihan jawaban. Jawaban diproses `POST /api/refine-bpmn`.
- **Panel Docs, tab Telusur**:
  - status per kalimat SOP: ✓ tergambar (dengan chip elemen) atau ⚠ belum tergambar (dengan tombol **Tambahkan ke diagram**);
  - **Asumsi AI**: elemen yang tidak disebut di SOP. **Terima** mencatatnya ke SOP sebagai klarifikasi, **Hapus** diusulkan lewat chat;
  - **peringatan tidak sinkron**: bila naskah diedit setelah diagram dibuat, panel menyebut kalimat yang berubah dan menawarkan **Perbarui diagram**.

### Dokumen SOP (PermenPAN-RB atau format umum)

Tombol **Preview** di User Tools membuka editor dokumen dengan dua template:

- **SOP AP PermenPAN-RB No. 35/2012**:
  - halaman identitas;
  - halaman prosedur lanskap dengan kolom per pelaksana dan mutu baku;
  - diagram.
- **Format umum (gaya ISO 9001)**.

**Isi otomatis (AI)** hanya mengisi kolom yang masih kosong. Dasar hukum hanya diterima bila peraturan itu disebut di naskah SOP atau berasal dari **Pustaka Referensi** yang dipilih di chat. Untuk peraturan dari pustaka, judul resminya ("Peraturan … Nomor 7 Tahun 2024 tentang …") dibaca kode dari kepala dokumen yang diunggah, bukan ditulis AI, dan hanya dipakai bila isinya relevan dengan SOP. Pengecekannya dilakukan oleh kode. Tab **Periksa** menjalankan pemeriksaan silang, misalnya batas waktu di SOP yang berbeda dengan SLA di diagram. **Unduh PDF** memakai dialog cetak browser.

### Unggah SOP

`POST /api/upload-sop` membaca PDF (teks), DOCX, TXT, dan MD hingga 10 MB. PDF hasil scan, PDF rusak, dan PDF berpassword mendapat pesan yang jelas. OCR belum didukung.

### Personalisasi, Discover SOP, dan SOP referensi

- **Persona** (`lib/persona.ts`): instansi pemerintah atau perusahaan. Persona mengatur contoh SOP, konteks prompt (jabatan resmi atau peran/divisi), dan template dokumen default.
- **Discover SOP & Preset**: pustaka 12 SOP contoh fiktif yang bisa dicari dengan kata kunci. Setiap SOP bisa:
  - dipakai sebagai titik awal;
  - dijadikan **referensi**: AI mengikuti gaya pemecahan langkah, pola keputusan, dan nama jabatannya tanpa menyalin isi.

  Server hanya menerima id dari pustaka, bukan teks bebas dari browser.

### Koneksi AI (admin): cloud dan on-premise

**Admin → Koneksi AI** mengatur semua koneksi model tanpa mengubah `.env`:

- **Cloud**: Gemini, OpenAI, atau penyedia lain yang kompatibel dengan OpenAI. API key tidak pernah dikirim kembali ke browser; yang ditampilkan hanya 4 karakter terakhir.
- **On-premise**: alamat server Ollama, status aktif, dan daftar model yang terpasang.
- **Model**: model utama dan hingga 5 model cadangan. Model yang kehabisan kuota dilewati selama satu jam, dan chat menampilkan model mana yang menjawab. Pengguna bisa memilih salah satu model yang diizinkan dari chat; model di luar daftar admin diabaikan server.

Lonceng notifikasi admin menampilkan akun yang menunggu persetujuan dan kejadian AI: kuota habis, model cadangan dipakai, atau semua model gagal.

### Model AI on-premise (Ollama)

```bash
brew install ollama
ollama serve
ollama pull qwen2.5:7b
```

Aktifkan Ollama dan pilih modelnya di **Admin → Koneksi AI**.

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
                      models, references, diagrams, upload-sop, sop-document/autofill, admin/*
lib/
  ai/                 prompt, JSON schema, self-repair, refine, trace, asisten, log proses, sinkron SOP
  bpmn/               normalize, executable, xmlGenerator, lint, fromCanvas, animasi, fit kanvas
  references/         Pustaka Referensi: pencarian, sitasi, dasar hukum
  chat/               riwayat chat, lampiran, titik undo
  workspace/          pengaturan workspace
  validation/         quality.ts (aturan bpmn.id, skor, cakupan)
  sop/                dokumen SOP PermenPAN-RB / ISO, isi otomatis, pemeriksaan silang
  discover/           pustaka SOP referensi dan pencarian
  server/             klien LLM (fallback, retry, batal), stream NDJSON, konfigurasi model, notifikasi admin
components/           chat, canvas, docs, sop, discover, references, workspace, admin, onboarding, layout
tests/                100 tes node:test (npm test)
scripts/              benchmark-lint, benchmark-llm, benchmark-report, export-reference, baseline/
docs/benchmark/       laporan benchmark, estimasi waktu manual, diagram referensi
backend/              FastAPI
```

## Tes dan benchmark

```bash
npm test                                                   # 100 tes unit dan pipeline
npm run benchmark:lint                                     # 12 diagram sampel, generator lama vs baru
npm run benchmark:report -- models/gemini-3.5-flash        # benchmark LLM, sebelum vs sesudah
npm run benchmark:report -- models/gemini-3.5-flash --failed   # ulang SOP yang gagal karena kuota
```

Tes dan benchmark membutuhkan Node.js 22 atau lebih baru, karena `bpmn-moddle` hanya tersedia sebagai ESM.

## Keterbatasan dan rencana

- Benchmark LLM baru 5 dari 10 SOP, dan waktu manual masih estimasi (lihat bagian Hasil terukur).
- PDF hasil scan belum dibaca (belum ada OCR).
- Free tier Gemini dibatasi 20 permintaan per hari per model. Untuk hari demo, gunakan paid tier atau beberapa model cadangan.
- Model lokal 3B di laptop RAM 8 GB terlalu lambat untuk demo. Gunakan mesin dengan RAM 16 GB atau lebih untuk mode on-premise.
- Pencarian Pustaka Referensi memakai pencocokan kata, bukan embedding. Pertanyaan dengan sinonim yang jauh berbeda dari teks peraturan bisa tidak menemukan pasalnya.
- Animasi penggambaran adalah efek visual pada diagram yang sudah jadi; model tetap menghasilkan seluruh proses dalam satu jawaban.
- Rencana pengembangan:
  - deploy langsung ke engine AlurKerja;
  - review diagram oleh tim;
  - batas waktu dari peraturan di Pustaka Referensi dipakai sebagai timer SLA;
  - OCR untuk PDF hasil scan.

---

## Konfigurasi lanjutan

### Token backend untuk Next.js

Next.js memanggil backend dengan token admin. Daftarkan atau login pengguna pertama, lalu salin field `token` dari respons:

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
| `FLOWLESS_LLM_TIMEOUT_MS` | Batas waktu tiap panggilan LLM |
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

# Flowles- AI-Powered SOP to Executable BPMN 2.0 Diagram

Aplikasi MVP berbasis web untuk mentransformasikan narasi Standar Operasional Prosedur (SOP) berbahasa Indonesia menjadi diagram visual **BPMN 2.0** interaktif secara instan menggunakan pipeline JSON perantara dan pustaka `bpmn-js`.

---

## Fitur Utama

1. **Split Workspace Layout (Figma Aligned):**
   - **Header Toolbar:** Kontrol status dokumen, judul yang dapat diedit langsung, segmented switcher (`Docs` | `Split` | `Canvas`), tombol `Save` (penyimpanan lokal browser), tombol `Export` (.bpmn XML & SVG), serta tombol `Close` / `Flowles AI`.
   - **BPMN Interactive Canvas:** Didukung modul `bpmn-js` dengan kemampuan zoom, pan, navigasi kanvas, serta indikator zoom level persentase dropdown.
   - **Floating Element Palette:** Palet elemen mengambang di sisi kiri kanvas dengan simbol standar BPMN 2.0 (Start Event, Intermediate Event, End Event, Gateway, User Task, Subprocess, Data Store, Pool/Lane).
   - **AI Assistant Chat Panel:** Panel interaksi percakapan di sisi kanan dengan preset SOP cepat, dukungan unggah berkas teks SOP, dan card input modern.
   - **Docs Mode:** Tampilan naskah dokumen naratif penuh dengan opsi penyuntingan langsung dan salin cepat.

2. **Pipeline Transformasi Antara (JSON -> BPMN 2.0 XML):**
   - Mengikuti skema ketat PRD Bab 6.1 (`SOPProcessExtraction`: `elements`, `flows`, `processName`).
   - Algoritma tata letak horizontal otomatis sekuensial ($\Delta X = 160\text{px}$) dengan penanganan percabangan *Exclusive Gateway* (XOR) ke sumbu Y.
   - Luaran XML memenuhi spesifikasi BPMN 2.0 standar industri dengan Diagram Interchange (`BPMNDiagram`, `BPMNPlane`, `BPMNShape`, dan `BPMNEdge`).

---

## BPMN yang valid dan executable

Setiap diagram melewati tiga tahap sebelum menjadi XML (`lib/bpmn/`):

1. **Normalisasi struktur** (`normalize.ts`): implicit split/join diganti gateway eksplisit, gateway yang sekaligus join dan fork dipisah, gateway tanpa fungsi dihapus.
2. **Pengayaan executable** (`executable.ts`): satu default flow per exclusive gateway, ekspresi kondisi JUEL (`${berkasLengkap == 'lengkap'}`), form field enum di user task yang menentukan keputusan, durasi timer Bahasa Indonesia ke ISO 8601 (`2 hari` → `P2D`).
3. **Generator XML** (`xmlGenerator.ts`): tata letak berlapis dengan lane per jabatan, atribut Camunda 7 (`candidateGroups`, external task topic, `historyTimeToLive`), timer SLA (boundary event) dan timer tunggu.

Elemen yang didukung: start/end event, user/service/manual task, exclusive dan parallel gateway, intermediate timer event, boundary timer event.

### Lint dan benchmark

`lib/bpmn/lint.ts` menjalankan [bpmnlint](https://github.com/bpmn-io/bpmnlint) (aturan `recommended`) ditambah pemeriksaan kesiapan engine (`executable/*`: default flow, ekspresi kondisi, penanggung jawab user task, implementasi service task, format timer). Tersedia juga sebagai endpoint `POST /api/lint-bpmn` dengan body `{ "xml": "..." }`.

```bash
npm run benchmark:lint
```

Hasil pada 12 diagram sampel (`tests/fixtures/sopSamples.ts`, flat + swimlane):

| Generator | Error | Warning |
|---|---|---|
| Versi sebelumnya (commit `83b44f9`) | 92 | 16 |
| Sekarang | 0 | 0 |

Catatan: angka versi sebelumnya diukur pada 10 diagram (sampel timer/paralel belum didukung generator lama).
Tes dan benchmark memerlukan Node.js 22 ke atas (`bpmn-moddle` hanya tersedia sebagai ESM).

### Dokumen SOP (PermenPAN-RB atau format umum) dengan isi otomatis AI

Tombol **Dokumen SOP** di header user tools membuka editor dokumen (`lib/sop/`, `components/sop/SopDocumentModal.tsx`) dengan dua template:

- **SOP AP (PermenPAN-RB No. 35/2012)**: halaman identitas (logo, instansi, nomor dan tanggal, pengesah dengan NIP, dasar hukum, kualifikasi, keterkaitan, peralatan, peringatan, pencatatan), halaman prosedur lanskap (kolom per pelaksana, simbol kegiatan/keputusan, mutu baku), dan diagram BPMN.
- **Format Umum (gaya ISO 9001)**: Tujuan, Ruang Lingkup, Definisi, Tanggung Jawab (disusun otomatis dari diagram), Prosedur, Diagram, Rekaman, Referensi, Riwayat Revisi, dan blok persetujuan.

**Isi otomatis (AI)** (`POST /api/sop-document/autofill`) mengisi kolom yang masih kosong dari naskah SOP tanpa menimpa isian pengguna. Dasar hukum hanya diterima bila peraturan itu disebut di naskah SOP (nomor dan judulnya dicek oleh kode); usulan AI di luar itu dibuang dan ditampilkan sebagai catatan. Tab **Periksa** menjalankan pemeriksaan silang: batas waktu yang disebut SOP tetapi kolom waktunya kosong, waktu yang berbeda dengan SLA di diagram, output/waktu yang belum diisi, dan identitas yang belum lengkap, ditambah catatan ketidaksesuaian dari AI.

Pratinjau sama dengan hasil cetak; **Unduh PDF** membuka dialog cetak browser (pilih "Simpan sebagai PDF").

### Personalisasi: instansi pemerintah atau perusahaan

Saat pertama dipakai, pengguna memilih jenis organisasi (bisa diubah di Pengaturan > Profile). Pilihan ini (`lib/persona.ts`) mengatur contoh SOP di chat dan preset dashboard, konteks prompt AI (jabatan resmi vs peran/divisi), dan template dokumen SOP default.

### Hubungan dengan AlurKerja / Camunda

Flowles adalah lapisan pemodelan: SOP → BPMN 2.0 yang valid dan executable. Flowles tidak menjalankan proses. XML yang diunduh lewat **Unduh .bpmn (AlurKerja / Camunda 7)** memakai dialek Camunda 7 (penanggung jawab dari lane sebagai `candidateGroups`, form keputusan, ekspresi kondisi, timer SLA, `historyTimeToLive`), sehingga bisa diimpor ke Camunda Modeler atau AlurKerja Studio untuk dilengkapi integrasi dan di-deploy.

### Akun juri / demo

Halaman `/demo` hanya tur tampilan dashboard; fitur AI di user tools butuh login. Untuk penilaian, siapkan akun yang sudah disetujui admin:

1. Daftar akun di `/register`, lalu setujui di **Admin → User Management** (ubah peran ke User).
2. Pastikan model AI aktif dan kuotanya cukup (Gemini paid tier disarankan), dan isi `FLOWLESS_FALLBACK_MODELS`.
3. Berikan email dan sandi akun itu kepada juri lewat kanal resmi panitia.

### Benchmark dengan LLM sungguhan

Laporan lengkap: [`docs/benchmark/README.md`](docs/benchmark/README.md). Pipeline Flowles lama (commit `83b44f9`) dan pipeline sekarang dijalankan dengan model yang sama (`gemini-3.5-flash`) pada SOP fiktif pemerintah, tabel PermenPAN, korporat, dan informal. Pada SOP yang sudah selesai: galat bpmnlint + kesiapan engine **62 → 0**, cakupan SOP **94,8% → 100%**, akurasi terhadap ground truth **88% → 98%**. Perbandingan waktu manual vs Flowles: [`docs/benchmark/manual-time.md`](docs/benchmark/manual-time.md) (masih estimasi).

```bash
npm run benchmark:report -- models/gemini-3.5-flash           # semua SOP
npm run benchmark:report -- models/gemini-3.5-flash --failed  # ulang yang gagal (misalnya setelah kuota pulih)
```

Bila model utama kehabisan kuota atau sibuk, Flowles otomatis mencoba model di `FLOWLESS_FALLBACK_MODELS` (dipisah koma), dan chat menampilkan model mana yang menjawab.

### Pemeriksaan kualitas dan AI self-repair

`lib/validation/quality.ts` memeriksa proses dengan aturan katalog [bpmn.id/rules](https://bpmn.id/rules) (start-event-reachable, xor-gateway-has-condition, parallel-gateway-balanced, loop-without-wait-state, boundary-event-*, task-has-incoming/outgoing, lane) dan konvensi penamaan bpmn.id (task = kata kerja + objek, event = objek + kata kerja pasif, gateway = pertanyaan). Setiap temuan punya pesan untuk pengguna non-teknis, saran perbaikan, tautan aturan, skor 0–100, dan siapa yang memperbaikinya: `auto` (normalizer), `ai`, atau `user`.

`lib/ai/repair.ts` menjalankan loop: LLM mengekstrak SOP → temuan `ai` dikirim balik ke LLM → jawaban baru dipakai hanya bila lebih baik (maksimal 2 putaran). Jawaban yang bukan JSON mendapat satu kali coba ulang dengan alasannya. Statistik putaran dikembalikan oleh `POST /api/generate-bpmn` (`selfRepair`, `quality`) dan ditampilkan di chat. Tombol "Perbaiki dengan AI" di modal validasi memanggil `POST /api/repair-bpmn` untuk diagram yang sudah diedit.

Loop ini hanya aktif bila model AI dikonfigurasi (`FLOWLESS_MODEL_ID` atau pengaturan admin); tanpa model, aplikasi memakai parser lokal.

### Keterlacakan SOP dan pertanyaan klarifikasi

- **Keterlacakan** (`lib/ai/trace.ts`): setiap elemen membawa `sourceText`, yaitu kutipan kalimat SOP asalnya. Pencocokan ke SOP memahami imbuhan bahasa Indonesia ("memeriksa" ↔ "periksa"). Pilih elemen di kanvas untuk menyorot kalimat sumbernya di panel Docs; klik kalimat untuk memilih elemennya.
- **Cakupan SOP**: persentase kalimat langkah SOP yang tergambar di diagram, tampil di panel Docs, chat, dan modal kualitas. Kalimat yang belum tergambar menjadi temuan `sop-sentence-not-modeled` untuk AI; elemen yang tidak ada di SOP ditandai sebagai asumsi AI (`element-not-in-sop`).
- **AI bertanya balik**: bila SOP tidak menjelaskan hal penting (jalur penolakan, pelaksana, batas waktu), AI membuat asumsi, mengosongkan `sourceText` elemen itu, dan mengajukan maksimal 3 pertanyaan dengan pilihan jawaban di panel chat. Jawaban dikirim ke `POST /api/refine-bpmn` (`lib/ai/refine.ts`): diagram diperbarui, dan jawabannya ditambahkan ke SOP sebagai baris "Klarifikasi: … Jawaban: …" sehingga elemen baru tetap terlacak.

### Koneksi AI (admin): cloud dan on-premise

Halaman **Admin → Koneksi AI** (`app/admin/ai`) mengatur semua sumber model tanpa menyentuh `.env`:

- **Cloud**: penyedia (Google Gemini, OpenAI, atau OpenAI-compatible lain), API key, aktif/nonaktif. Key disimpan di backend dan tidak pernah dikirim kembali ke browser (hanya 4 karakter terakhir).
- **On-premise**: alamat server Ollama, aktif/nonaktif, dan daftar model yang terpasang.
- **Model yang dipakai**: model utama dan hingga 5 model cadangan berurutan, dengan tombol **Tes** per model (waktu respons atau alasan gagal).

Pilihan model dari halaman ini disimpan di `.data/flowless-models.json` dan didahulukan atas `FLOWLESS_MODEL_ID` / `FLOWLESS_FALLBACK_MODELS`; nilai di `.env` menjadi nilai awal. Token backend tetap dari `FLOWLESS_API_TOKEN`.

Lonceng notifikasi admin menampilkan akun yang menunggu persetujuan, model yang belum dikonfigurasi, serta kejadian AI (kuota habis, model cadangan dipakai, semua model gagal) sejak server dijalankan.

### Discover SOP & Preset

Halaman **Discover SOP & Preset** di dashboard (`lib/discover/`, `components/discover/`) berisi pustaka SOP contoh (fiktif) untuk instansi pemerintah dan perusahaan yang bisa dicari dengan kata kunci (pencarian memahami imbuhan bahasa Indonesia). Dua aksi:

- **Pakai sebagai titik awal**: membuat file dari SOP contoh dan langsung membuat diagramnya.
- **Jadikan referensi**: saat menerjemahkan SOP pengguna, AI mengikuti gaya SOP referensi (pemecahan langkah, pola keputusan, nama jabatan/peran) tanpa menyalin isinya. Referensi aktif juga bisa dipilih atau dilepas dari tombol **Referensi** di panel chat user tools. Server hanya menerima id dari pustaka, bukan teks bebas dari browser.

### Model AI on-premise (Ollama)

Flowles bisa berjalan sepenuhnya di mesin sendiri tanpa API publik. Backend otomatis mendeteksi Ollama di `localhost:11434`.

```bash
brew install ollama
ollama serve
ollama pull qwen2.5:3b
```

Lalu isi `FLOWLESS_MODEL_ID=qwen2.5:3b` di `.env` (atau pilih modelnya di Admin → Settings) dan restart backend serta `npm run dev`.

- Flowles memanggil endpoint gabungan backend `/api/chat/completions`, yang melayani model cloud maupun Ollama.
- Output dibatasi dengan JSON Schema (`lib/ai/schema.ts`, dikirim sebagai `response_format: json_schema`, diteruskan ke Ollama sebagai `format`), sehingga model kecil tetap menghasilkan JSON dengan bentuk yang benar. Matikan dengan `FLOWLESS_LLM_JSON_SCHEMA=false` bila penyedia menolaknya.
- Model lokal lebih lambat: batas waktu per panggilan diatur dengan `FLOWLESS_LLM_TIMEOUT_MS` (bawaan 180000).
- Ukuran model: `qwen2.5:3b` (~1,9 GB) cocok untuk laptop RAM 8 GB; `qwen2.5:7b` (~4,7 GB) lebih akurat untuk RAM 16 GB ke atas.

## Struktur Berkas Proyek

```text
├── app/
│   ├── globals.css                # Asset CSS bpmn-js dan konfigurasi Tailwind
│   ├── layout.tsx                 # Layout root HTML & Metadata
│   └── page.tsx                   # Workspace orchestrator & state manager
├── components/
│   ├── canvas/
│   │   ├── BpmnCanvas.tsx         # Client-side dynamic canvas bpmn-js
│   │   ├── BpmnPalette.tsx        # Floating toolbar palette kiri
│   │   └── RawJsonModal.tsx       # Modal inspeksi JSON schema (PRD 6.1)
│   ├── chat/
│   │   └── ChatPanel.tsx          # Panel chat kanan & input naskah SOP
│   ├── docs/
│   │   └── DocsPanel.tsx          # Panel narasi dokumen SOP penuh
│   └── layout/
│       └── HeaderToolbar.tsx      # Top Navigation Bar & Action buttons
├── lib/
│   ├── bpmn/
│   │   └── xmlGenerator.ts        # Generator BPMN 2.0 XML + Horizontal Auto-Layout
│   ├── mock/
│   │   └── sampleSop.ts           # Preset SOP Bahasa Indonesia & heuristic extractor
│   └── types/
│       └── process.ts             # Definisi skema TypeScript JSON perantara
└── PRD.md                         # Product Requirement Document
```

---

## Menjalankan server pengembangan

Buka dua terminal di root repositori.

**Terminal 1, backend** (port 8080). Perintah ini sama dengan `backend/dev.sh`, plus `--reload`.

```bash
cd backend
uvicorn flowles.main:app --host 127.0.0.1 --port 8080 --reload
```

**Terminal 2, frontend** (port 3000):

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

Build produksi frontend:

```bash
npm run build
npm run start
```

## Memasukkan API key

Kunci Gemini, OpenAI, dan Anthropic disimpan di backend, satu baris per penyedia. Urutan kunci harus sama dengan urutan URL. Indeks yang sama memilih kunci saat frontend mengirim id model.

Panel chat **tidak** menyimpan kunci penyedia di browser. Admin mengisi `FLOWLESS_API_TOKEN` dan `FLOWLESS_MODEL_ID` lewat **badge Server/NLU** di chat (verifikasi admin backend, disimpan server-side di `.data/flowless-runtime.json`) **atau** root `.env` (lihat bagian 2). Root `.env` mengalahkan file runtime. Unggah SOP memakai `POST /api/upload-sop` (same-origin Next), bukan Open WebUI `/api/v1/files`.

Untuk panggilan browser ke backend (jika ada), set `CORS_ALLOW_ORIGIN` agar mencakup `http://localhost:3000` dan `http://127.0.0.1:3000` (default `backend/dev.sh` dan `backend/.env.example` sudah menyertakannya).

### 1. Kunci penyedia di backend

Set variabel ini di environment proses backend **sebelum menjalankan pertama kali**. Nilai awal masuk ke database lewat `DEFAULT_CONFIG`. Perubahan environment berikutnya tidak menimpa baris yang sudah tersimpan.

```bash
ENABLE_OPENAI_API=True
OPENAI_API_BASE_URLS=https://generativelanguage.googleapis.com/v1beta/openai;https://api.openai.com/v1;https://api.anthropic.com/v1
OPENAI_API_KEYS=KUNCI_GEMINI;KUNCI_OPENAI;KUNCI_ANTHROPIC
```

Hapus penyedia yang tidak dipakai, bersama kuncinya. Contoh hanya Gemini:

```bash
OPENAI_API_BASE_URLS=https://generativelanguage.googleapis.com/v1beta/openai
OPENAI_API_KEYS=KUNCI_GEMINI
```

URL Gemini dan OpenAI di atas harus melayani `POST {url}/chat/completions`. URL `api.anthropic.com` dikenali backend untuk daftar model dan permintaan Anthropic native (`x-api-key`). Rute ekstraksi SOP memanggil `/openai/chat/completions`, yang meneruskan ke `{url}/chat/completions`. Untuk Anthropic pada rute itu, isi URL yang kompatibel dengan chat completions, bukan host native Anthropic.

Kalau database backend sudah pernah dibuat, ganti kunci lewat admin:

```bash
curl -X POST http://127.0.0.1:8080/openai/config/update \
  -H "Authorization: Bearer TOKEN_ADMIN" \
  -H "Content-Type: application/json" \
  -d "{\"ENABLE_OPENAI_API\":true,\"OPENAI_API_BASE_URLS\":[\"https://generativelanguage.googleapis.com/v1beta/openai\"],\"OPENAI_API_KEYS\":[\"KUNCI_GEMINI\"],\"OPENAI_API_CONFIGS\":{}}"
```

### 2. Token pengguna dan id model (admin)

Dua cara (env menang jika keduanya terisi):

1. **UI chat:** klik badge Server/NLU → tempel token admin + model id → Simpan. Next memverifikasi lewat `GET /openai/config`, menulis `.data/flowless-runtime.json` (gitignored). Token tidak masuk `localStorage`.
2. **Root `.env`:** salin `.env.example` → `.env`, isi `FLOWLESS_*`, restart `npm run dev`.

Daftarkan pengguna pertama (pengguna pertama menjadi admin), lalu ambil field `token` dari respons:

```bash
curl -X POST http://127.0.0.1:8080/api/v1/auths/signup \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Admin\",\"email\":\"admin@example.com\",\"password\":\"ganti-sandi-ini\"}"
```

Login ulang memakai `POST /api/v1/auths/signin` dengan `email` dan `password` yang sama. Isi `FLOWLESS_API_TOKEN` dengan field `token`.

Ambil id model dari koneksi yang baru diisi:

```bash
curl http://127.0.0.1:8080/openai/models \
  -H "Authorization: Bearer TOKEN_DARI_SIGNIN"
```

Salin salah satu field `id` di dalam `data` ke `FLOWLESS_MODEL_ID`.

```bash
FLOWLESS_BASE_URL=http://127.0.0.1:8080
FLOWLESS_API_TOKEN=token_dari_signin
FLOWLESS_MODEL_ID=id_model_dari_daftar
```

Simpan `.env`, lalu jalankan ulang `npm run dev`.

Di [http://localhost:3000](http://localhost:3000), ketik narasi SOP di panel chat dan kirim. Diagram memakai model pada `FLOWLESS_MODEL_ID`. Backend yang menempelkan kunci penyedia. Jika base URL, token, atau id model kosong, aplikasi memakai parser lokal.

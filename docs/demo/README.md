# Demo Flowles: checklist gladi, naskah video 3 menit, dan persiapan tanya jawab

## 1. Checklist sebelum demo (H-1 dan 30 menit sebelum tampil)

### H-1

- [ ] `git pull` pada branch demo, lalu jalankan `npm install`, `npm test` (68 lulus), dan `npm run build`.
- [ ] Kuota model cukup:
  - [ ] Gemini paid tier, **atau** minimal 3 model di daftar utama + cadangan di **Admin → Koneksi AI**.
  - [ ] Tekan **Tes** pada setiap model. Semuanya harus menjawab.
- [ ] Akun juri sudah dibuat dan disetujui (peran User), lalu login sekali dengan akun itu.
- [ ] Siapkan dua berkas SOP di desktop:
  - [ ] PDF SOP pemerintah (teks, bukan scan);
  - [ ] PDF atau DOCX SOP perusahaan.
- [ ] Rekam satu putaran demo penuh sebagai **video cadangan**, untuk dipakai bila internet atau kuota bermasalah saat tampil.
- [ ] Unduh satu `.bpmn` hasil Flowles dan buka di Camunda Modeler atau bpmn.io sebagai bukti impor. Simpan tangkapan layarnya.

### 30 menit sebelum tampil

- [ ] Backend aktif: `cd backend && .venv/bin/uvicorn flowles.main:app --host 127.0.0.1 --port 8080`.
- [ ] Frontend aktif: `npm run start` (build produksi lebih cepat dan stabil daripada `npm run dev`).
- [ ] Login, pilih persona **Instansi Pemerintah**, dan kosongkan workspace dari file uji coba.
- [ ] Buat satu diagram uji, lalu hapus. Ini memastikan model menjawab dan cache terisi.
- [ ] Lonceng notifikasi admin tidak menunjukkan "kuota habis" atau "semua model gagal".
- [ ] Atur zoom browser ke 100–110%, sembunyikan bookmark bar, matikan notifikasi OS, dan gunakan mode terang.

### Rencana cadangan

| Masalah | Tindakan |
|---|---|
| Model utama kehabisan kuota | Biarkan. Flowles otomatis pindah ke model cadangan, dan chat menunjukkan model mana yang menjawab. Ini bisa disebut sebagai fitur. |
| Semua model gagal atau internet mati | Putar video cadangan. Sambil itu tunjukkan bahwa Flowles tetap membuat diagram dengan parser lokal. |
| PDF gagal dibaca | Tempel teks SOP langsung ke chat. |
| Pertanyaan teknis tentang validitas | Buka `.bpmn` di Camunda Modeler, atau tunjukkan `npm run benchmark:lint`. |

---

## 2. Naskah video 3 menit

Rekam layar 1920×1080, suara jelas, tanpa musik keras. Total ±430 kata narasi (sekitar 150 kata per menit).

| Waktu | Layar | Narasi |
|---|---|---|
| **0:00–0:20** · Masalah | Tumpukan dokumen SOP (PDF tabel PermenPAN-RB), lalu contoh BPMN manual yang penuh galat | "Setiap instansi punya ratusan SOP dalam bentuk dokumen. Agar bisa dijalankan di AlurKerja, SOP itu harus digambar ulang menjadi BPMN oleh analis. Prosesnya bisa berjam-jam per SOP, dan hasilnya sering tidak bisa dijalankan engine." |
| **0:20–0:35** · Solusi | Halaman landing Flowles, lalu User Tools | "Flowles mengubah naskah SOP berbahasa Indonesia menjadi BPMN 2.0 yang valid dan siap dijalankan di AlurKerja dalam hitungan detik, lengkap dengan dokumen SOP resminya." |
| **0:35–1:05** · Unggah SOP pemerintah | Seret PDF SOP ke panel chat, kirim, diagram swimlane muncul | "Saya unggah SOP penerbitan izin usaha dalam bentuk PDF. AI mengekstrak pelaksana, langkah, keputusan, dan batas waktu. Hasilnya: diagram swimlane per jabatan, gateway eksplisit, dan timer SLA dari batas waktu di SOP, misalnya evaluasi teknis paling lama 2 hari kerja." |
| **1:05–1:30** · Kedalaman AI 1: perbaikan diri dan keterlacakan | Kartu hasil di chat (skor, cakupan 100%, putaran perbaikan), lalu klik task di kanvas dan kalimat SOP tersorot | "Sebelum ditampilkan, hasil AI diperiksa dengan aturan bpmn.id. Temuan yang bisa diperbaiki AI dikirim balik ke model sampai lebih baik. Setiap elemen bisa dilacak ke kalimat SOP asalnya, dan cakupan SOP di sini 100 persen." |
| **1:30–1:50** · Kedalaman AI 2: AI bertanya balik | Kartu klarifikasi, klik jawaban, diagram diperbarui | "Bila SOP tidak menjelaskan sesuatu, misalnya apa yang terjadi jika berkas ditolak, AI tidak diam-diam menebak. AI bertanya. Jawaban saya langsung memperbarui diagram dan dicatat di SOP." |
| **1:50–2:10** · Kebenaran BPMN | Periksa Kualitas BPMN (0 galat bpmnlint), unduh `.bpmn`, buka di Camunda Modeler | "Diagram lolos bpmnlint tanpa galat dan sudah executable: default flow, ekspresi kondisi, penanggung jawab dari lane, dan form keputusan. File ini langsung bisa diimpor ke AlurKerja atau Camunda 7." |
| **2:10–2:30** · Dokumen SOP | Preview, Isi otomatis (AI), tab Periksa, pratinjau PermenPAN-RB | "Dari diagram yang sama, Flowles menyusun dokumen SOP format PermenPAN-RB. AI mengisi kolom yang kosong, tetapi dasar hukum hanya diterima bila memang disebut di naskah SOP. Pemeriksaan silang menandai batas waktu yang tidak konsisten." |
| **2:30–2:45** · Dampak | Tabel benchmark di README | "Dibandingkan pipeline awal kami dengan model yang sama: galat engine turun dari 62 ke nol, akurasi naik dari 88 ke 98 persen, dan cakupan SOP menjadi 100 persen." |
| **2:45–3:00** · On-premise dan penutup | Admin → Koneksi AI (cloud dan Ollama berdampingan), lalu logo | "Untuk instansi yang datanya tidak boleh keluar, model bisa dijalankan on-premise lewat Ollama dan diatur dari satu halaman admin. Flowles: dari SOP ke proses yang siap dijalankan." |

Tips rekaman:
- Rekam per segmen, lalu gabungkan. Segmen AI bisa dipercepat 1,5× saat menunggu respons model, dengan teks kecil "dipercepat".
- Sebelum merekam, siapkan diagram yang sudah jadi di tab lain, agar segmen yang menunggu model bisa diulang tanpa memakai kuota.
- Klaim waktu manual ("sekitar 1 jam per SOP") baru boleh dipakai setelah tim memverifikasinya ([`../benchmark/manual-time.md`](../benchmark/manual-time.md), bagian 3). Sebelum itu, pakai kalimat aman yang ada di dokumen tersebut.

---

## 3. Persiapan tanya jawab

**"Apa bedanya dengan meminta ChatGPT menggambar BPMN?"**
LLM biasa menghasilkan XML yang sering tidak valid dan tidak bisa dijalankan. Flowles memaksa output lewat JSON Schema, lalu menjalankan normalisasi deterministik, pengayaan executable, bpmnlint, aturan bpmn.id, dan loop perbaikan. Buktinya ada di benchmark: 62 → 0 galat.

**"Bagaimana kalau AI berhalusinasi?"**
Setiap elemen membawa kutipan kalimat SOP asalnya. Elemen tanpa sumber ditandai sebagai asumsi AI, dan untuk hal yang penting AI bertanya balik. Di dokumen SOP, dasar hukum yang tidak ada di naskah dibuang oleh kode, bukan oleh AI.

**"Apakah bisa on-premise? Datanya ke mana?"**
Backend berjalan di server instansi, dan Ollama diatur dari Admin → Koneksi AI. Key penyedia cloud disimpan di server dan tidak pernah dikirim ke browser. Catatan jujur: model lokal 7B membutuhkan RAM 16 GB atau lebih agar cukup cepat.

**"Kenapa tidak langsung deploy ke AlurKerja?"**
Flowles fokus pada pemodelan dan tidak menduplikasi fitur AlurKerja. Output-nya dialek Camunda 7 yang diimpor ke AlurKerja Studio. Deploy langsung lewat REST engine ada di rencana pengembangan.

**"Seberapa akurat?"**
Rata-rata 98% terhadap ground truth pada SOP benchmark yang selesai: pelaksana, keputusan, paralel, dan timer. Benchmark baru selesai 5 dari 10 SOP karena kuota gratis. Sampaikan ini terus terang.

**"Format SOP apa saja?"**
Narasi, tabel matriks PermenPAN-RB, dan catatan informal (misalnya instruksi di grup chat). Berkas yang didukung: PDF teks, DOCX, TXT, dan MD. PDF hasil scan belum didukung karena belum ada OCR.

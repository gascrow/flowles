# Demo Flowles: checklist gladi, naskah video 3 menit, dan persiapan tanya jawab

## 1. Checklist sebelum demo (H-1 dan 30 menit sebelum tampil)

### H-1

- [ ] `git pull` pada branch demo, lalu jalankan `npm install`, `npm test` (100 lulus), dan `npm run build`.
- [ ] Kuota model cukup:
  - [ ] Gemini paid tier, **atau** minimal 3 model di daftar utama + cadangan di **Admin → Koneksi AI**.
  - [ ] Tekan **Tes** pada setiap model. Semuanya harus menjawab.
- [ ] Restart backend sekali setelah `git pull`, agar migrasi riwayat chat dan Pustaka Referensi berjalan.
- [ ] Akun juri sudah dibuat dan disetujui (peran User), lalu login sekali dengan akun itu.
- [ ] Di akun demo (peran User), unggah satu peraturan ke **Dashboard → Pustaka Referensi**, misalnya peraturan tata cara cuti atau perizinan yang sesuai dengan SOP demo. Peraturan harus punya kepala "PERATURAN … NOMOR … TAHUN … TENTANG …" agar judulnya terbaca sebagai dasar hukum.
- [ ] Siapkan dua berkas SOP di desktop:
  - [ ] PDF SOP pemerintah (teks, bukan scan);
  - [ ] PDF atau DOCX SOP perusahaan.
- [ ] Rekam satu putaran demo penuh sebagai **video cadangan**, untuk dipakai bila internet atau kuota bermasalah saat tampil.
- [ ] Unduh satu `.bpmn` hasil Flowles dan buka di Camunda Modeler atau bpmn.io sebagai bukti impor. Simpan tangkapan layarnya.

### 30 menit sebelum tampil

- [ ] Backend aktif: `cd backend && .venv/bin/uvicorn flowles.main:app --host 127.0.0.1 --port 8080`.
- [ ] Frontend aktif: `npm run start` (build produksi lebih cepat dan stabil daripada `npm run dev`).
- [ ] Login dengan akun **User** (bukan admin), pilih persona **Instansi Pemerintah**, dan kosongkan workspace dari file uji coba.
- [ ] Di chat, ketik `@` dan pilih peraturan demo dari Pustaka Referensi agar chipnya terpasang.
- [ ] Di ⚙ Pengaturan workspace: **Tampilkan log proses**, **Buka log otomatis**, dan **Animasi penggambaran** aktif.
- [ ] Buat satu diagram uji, lalu hapus. Ini memastikan model menjawab dan cache terisi.
- [ ] Lonceng notifikasi admin tidak menunjukkan "kuota habis" atau "semua model gagal".
- [ ] Atur zoom browser ke 100–110%, sembunyikan bookmark bar, matikan notifikasi OS, dan gunakan mode terang.

### Rencana cadangan

| Masalah | Tindakan |
|---|---|
| Model utama kehabisan kuota | Biarkan. Flowles otomatis pindah ke model cadangan, log proses menunjukkan perpindahannya, dan chat menunjukkan model mana yang menjawab. Ini bisa disebut sebagai fitur. |
| Model lambat | Tunjukkan log proses yang berjalan. Bila terlalu lama, tekan Esc atau tombol stop, lalu pilih model lain di pemilih model. |
| Semua model gagal atau internet mati | Putar video cadangan. Sambil itu tunjukkan bahwa Flowles tetap membuat diagram dengan parser lokal. |
| PDF gagal dibaca | Tempel teks SOP langsung ke chat. |
| Pertanyaan teknis tentang validitas | Buka `.bpmn` di Camunda Modeler, atau tunjukkan `npm run benchmark:lint`. |

---

## 2. Naskah video 3 menit

Rekam layar 1920×1080, suara jelas, tanpa musik keras. Total ±270 kata narasi (sekitar 90 kata per menit), menyisakan jeda agar layar sempat terlihat.

| Waktu | Layar | Narasi |
|---|---|---|
| **0:00–0:20** · Masalah | Tumpukan dokumen SOP (PDF tabel PermenPAN-RB), lalu contoh BPMN manual yang penuh galat | "Setiap instansi punya ratusan SOP dalam bentuk dokumen. Agar bisa dijalankan di AlurKerja, SOP itu harus digambar ulang menjadi BPMN oleh analis. Prosesnya bisa berjam-jam per SOP, dan hasilnya sering tidak bisa dijalankan engine." |
| **0:20–0:35** · Solusi | Halaman landing Flowles, lalu User Tools | "Flowles mengubah naskah SOP berbahasa Indonesia menjadi BPMN 2.0 yang valid dan siap dijalankan di AlurKerja dalam hitungan detik, lengkap dengan dokumen SOP resminya." |
| **0:35–1:05** · Unggah SOP pemerintah | Seret PDF SOP ke chat (kartu pratinjau), klik **Buat diagram**, log proses berjalan, diagram digambar dari start ke end | "Saya unggah SOP penerbitan izin usaha. Flowles tidak langsung memproses; saya konfirmasi dulu. Di bawah, log menunjukkan setiap langkah AI secara langsung: ekstraksi, pemeriksaan kualitas, perbaikan, dan bpmnlint. Hasilnya diagram swimlane per jabatan dengan timer SLA dari batas waktu di SOP." |
| **1:05–1:30** · Kedalaman AI 1: perbaikan diri dan keterlacakan | Baris self-repair di log, lalu tab **Telusur** di panel Docs: kalimat ✓ dengan chip elemen, klik chip | "Hasil AI diperiksa dengan aturan bpmn.id, dan temuan dikirim balik ke model sampai lebih baik. Di tab Telusur, setiap kalimat SOP terhubung ke elemennya. Cakupan 100 persen, dan langkah yang dikarang AI ditandai sebagai asumsi untuk diterima atau dihapus." |
| **1:30–1:50** · Kedalaman AI 2: bertanya balik dan merujuk peraturan | Kartu klarifikasi dijawab; lalu tanya di chat dengan peraturan dari Pustaka Referensi, jawaban mengutip [R1] Pasal 4 | "Bila SOP tidak lengkap, AI bertanya, bukan menebak. Asisten juga merujuk peraturan instansi yang saya unggah, dan setiap kutipan pasal diperiksa kode." |
| **1:50–2:10** · Kebenaran BPMN | Periksa Kualitas BPMN (0 galat bpmnlint), unduh `.bpmn`, buka di Camunda Modeler | "Diagram lolos bpmnlint tanpa galat dan sudah executable: default flow, ekspresi kondisi, penanggung jawab dari lane, dan form keputusan. File ini langsung bisa diimpor ke AlurKerja atau Camunda 7." |
| **2:10–2:30** · Dokumen SOP | Preview, Isi otomatis (AI), kolom Dasar Hukum terisi dari Pustaka Referensi, tab Periksa | "Dari diagram yang sama, Flowles menyusun dokumen SOP format PermenPAN-RB. Dasar hukumnya diambil dari peraturan yang saya unggah, judulnya dibaca dari dokumen aslinya, bukan dikarang AI." |
| **2:30–2:45** · Dampak | Tabel benchmark di README | "Dibandingkan pipeline awal kami dengan model yang sama: galat engine turun dari 62 ke nol, akurasi naik dari 88 ke 98 persen, dan cakupan SOP menjadi 100 persen." |
| **2:45–3:00** · On-premise dan penutup | Pemilih model di chat, Admin → Koneksi AI (cloud dan Ollama berdampingan), lalu logo | "Untuk instansi yang datanya tidak boleh keluar, model dan pencarian peraturan bisa berjalan on-premise lewat Ollama. Flowles: dari SOP ke proses yang siap dijalankan." |

Tips rekaman:
- Rekam per segmen, lalu gabungkan. Segmen AI bisa dipercepat 1,5× saat menunggu respons model, dengan teks kecil "dipercepat".
- Sebelum merekam, siapkan diagram yang sudah jadi di tab lain, agar segmen yang menunggu model bisa diulang tanpa memakai kuota.
- Klaim waktu manual ("sekitar 1 jam per SOP") baru boleh dipakai setelah tim memverifikasinya ([`../benchmark/manual-time.md`](../benchmark/manual-time.md), bagian 3). Sebelum itu, pakai kalimat aman yang ada di dokumen tersebut.

---

## 3. Persiapan tanya jawab

**"Apa bedanya dengan meminta ChatGPT menggambar BPMN?"**
LLM biasa menghasilkan XML yang sering tidak valid dan tidak bisa dijalankan. Flowles memaksa output lewat JSON Schema, lalu menjalankan normalisasi deterministik, pengayaan executable, bpmnlint, aturan bpmn.id, dan loop perbaikan. Buktinya ada di benchmark: 62 → 0 galat.

**"Bagaimana kalau AI berhalusinasi?"**
Setiap elemen membawa kutipan kalimat SOP asalnya. Elemen tanpa sumber muncul di daftar **Asumsi AI** untuk diterima atau dihapus, dan untuk hal yang penting AI bertanya balik. Sitasi pasal di chat diperiksa terhadap sumber yang benar-benar diberikan. Di dokumen SOP, dasar hukum yang tidak ada di naskah maupun Pustaka Referensi dibuang oleh kode, dan judul peraturan dari pustaka dibaca dari dokumennya, bukan ditulis AI.

**"Apakah bisa on-premise? Datanya ke mana?"**
Backend berjalan di server instansi, dan Ollama diatur dari Admin → Koneksi AI. Key penyedia cloud disimpan di server dan tidak pernah dikirim ke browser. Catatan jujur: model lokal 7B membutuhkan RAM 16 GB atau lebih agar cukup cepat.

**"Kenapa tidak langsung deploy ke AlurKerja?"**
Flowles fokus pada pemodelan dan tidak menduplikasi fitur AlurKerja. Output-nya dialek Camunda 7 yang diimpor ke AlurKerja Studio. Deploy langsung lewat REST engine ada di rencana pengembangan.

**"Seberapa akurat?"**
Rata-rata 98% terhadap ground truth pada SOP benchmark yang selesai: pelaksana, keputusan, paralel, dan timer. Benchmark baru selesai 5 dari 10 SOP karena kuota gratis. Sampaikan ini terus terang.

**"Format SOP apa saja?"**
Narasi, tabel matriks PermenPAN-RB, dan catatan informal (misalnya instruksi di grup chat). Berkas yang didukung: PDF teks, DOCX, TXT, dan MD. PDF hasil scan belum didukung karena belum ada OCR.

**"Apakah AI bisa mengubah diagram tanpa sepengetahuan pengguna?"**
Tidak. Asisten hanya mengusulkan perubahan dalam kartu konfirmasi. Setiap pesan punya titik undo, dan log proses mencatat setiap panggilan model.

**"RAG-nya pakai vector database?"**
Tidak, sengaja. Peraturan dipecah per Pasal dan dicari dengan pencocokan kata yang memahami imbuhan bahasa Indonesia. Cara ini cukup untuk dokumen peraturan yang istilahnya baku, dan tetap jalan on-premise tanpa layanan embedding. Kelemahannya: sinonim yang jauh berbeda bisa terlewat.

**"Generate-nya bertahap per elemen?"**
Model menghasilkan seluruh proses dalam satu jawaban terstruktur agar alurnya konsisten. Yang bertahap adalah log (setiap langkah pipeline muncul saat terjadi) dan animasi penggambaran di kanvas. Sampaikan ini terus terang bila ditanya.

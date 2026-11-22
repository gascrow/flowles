# Framework SDLC Flowles: Agile Scrumban (Micro-Sprint Iteration)
**Proyek:** Flowles – Asisten Percakapan Berbasis AI untuk Mengubah SOP Menjadi Model Proses Bisnis BPMN 2.0 yang Siap Dieksekusi  
**Program:** Hackathon Deeptech (Hilirisasi Riset Strategis / Problem Owner: PT Javan Cipta Solusi)  
**Target Deadline:** Sebelum **30 November 2026** (Tersisa 9–10 Hari dari 20 November 2026)  
**Status Baseline:** Transisi TKT 3 (Proof-of-Concept) $\rightarrow$ TKT 4/5 (Prototype Readiness & Demo Day)  

---

## 1. Justifikasi Pemilihan Model SDLC: Agile Scrumban (Micro-Sprints)

Mengingat waktu yang sangat terbatas (kurang dari 10 hari kerja menuju target penyelesaian sebelum 30 November 2026) dan tingginya ketergantungan antar-komponen (AI $\leftrightarrow$ Backend $\leftrightarrow$ Frontend Canvas $\leftrightarrow$ Validasi Dataset SOP), model yang paling tepat adalah **Agile Scrumban dengan siklus Micro-Sprint (3 Hari per Iterasi)** yang dipadukan dengan prinsip **Continuous Integration / Extreme Programming (XP)**.

### Mengapa Scrumban Micro-Sprint?
1. **Time-box Sangat Ketat (< 10 Hari):** Scrum konvensional (sprint 2 minggu) terlalu lambat, sedangkan Kanban murni tidak memiliki tenggat waktu penutupan rilis yang tegas. Scrumban memberikan fleksibilitas Kanban (WIP limits, visualisasi alur tugas) dengan disiplin waktu sprint Scrum (evaluasi harian dan review berbasis target tanggal).
2. **Ketergantungan Lintas Disiplin:** Hasil ekstraksi JSON dari LLM (Dyno) langsung menjadi input generator BPMN (Putu), yang segera dirender pada kanvas interaktif (Bagas), lalu divalidasi dengan SOP riil industri (Jonathan). Umpan balik harus terjadi dalam hitungan jam, bukan mingguan.
3. **Pengendalian Scope (WIP Limits):** Mencegah penambahan fitur di luar target kinerja Proposal/PRS (*Product Requirement Specification*) agar produk siap didemokan secara stabil sebelum 30 November.

```mermaid
flowchart LR
    A["Backlog PRS<br/>(Prioritized)"] --> B["Micro-Sprint 1<br/>(20-22 Nov)<br/>Core Pipeline & Merge"]
    B --> C["Micro-Sprint 2<br/>(23-25 Nov)<br/>Layout, Lane & UX"]
    C --> D["Micro-Sprint 3<br/>(26-28 Nov)<br/>Benchmark F1 & SUS"]
    D --> E["Freeze & Demo Readiness<br/>(29 Nov 2026)"]
```

---

## 2. Struktur Tim & Pembagian Tugas (Berdasarkan Proposal & Repositori)

Berdasarkan dokumen resmi proposal (*Substansi Proposal Program Hilirisasi Riset Strategis*) dan jejak kerja repository Git, berikut adalah pembagian peran, tanggung jawab, dan mapping akun kontributor:

| Peran | Nama Personel | Mapping Git / Handle | Tanggung Jawab Utama | Luaran Kritis (Sebelum 30 Nov) |
| :--- | :--- | :--- | :--- | :--- |
| **Ketua Tim / Project Advisor** | **Aidil Saputra Kirsan, S.ST., M.Tr.Kom** | Management / Oversight | Koordinasi riset, mutu ilmiah, regulasi, HKI (Hak Cipta), dan kepatuhan kriteria TKT 4/5. | Laporan Kesiapan Prototipe, Pendaftaran HKI, Pengawasan Mutu |
| **Koordinator AI/NLP** | **Dyno Fadillah Ramadhani** | AI Engine (`backend/flowles`) | Rekayasa prompt LLM (few-shot/chain-of-thought) untuk ekstraksi elemen SOP ke JSON perantara, penanganan ambiguitas, dan benchmark evaluasi akurasi F1. | Prompt Pipeline SOP-to-JSON teruji, Nilai $F1 \ge 0.85$, modul perbaikan skema mandiri |
| **Pengembang Backend** | **Putu Ngurah Semara** | `@hyundo` | Arsitektur FastAPI, generator BPMN 2.0 XML (`xmlGenerator`), auto-layouting, validasi skema XML, integrasi parser dokumen (PDF/DOCX), dan runtime config. | Modul BPMN 2.0 XML Generator valid 100%, API endpoint parsing & deployment engine |
| **Pengembang Frontend/UX** | **Muhammad Bagas Setiawan** | `@gascrow` | Arsitektur Next.js/React, interaktivitas kanvas BPMN (`bpmn-js`), split layout (`Docs` / `Split` / `Canvas`), Chat UI, User Dashboard, dan Settings Modal. | Web App Flowles responsif, integrasi kanvas stabil, hasil uji SUS $\ge 70$ |
| **Koordinator Validasi & Dataset** | **Jonathan Cristopher Jetro** | `@jets` | Pengumpulan 10+ variasi dokumen SOP nyata (mitra industri PT Javan Cipta Solusi & SPBE), penyusunan skenario uji validasi, pengujian SUS (5–10 responden), dan laporan PRS. | Dataset SOP ground-truth, matriks pengujian akurasi, laporan uji kegunaan pengguna |
| **Koordinator Bisnis & Komersialisasi** | **Sallie Trixie Z. M.** | Business & Strategy | Analisis pasar, perumusan *Business Model Canvas* (BMC), strategi monetisasi (SaaS & on-premise), dan penyiapan materi pitching / presentasi Demo Day. | Dokumen BMC lengkap, kalkulasi unit economics, pitch deck siap presentasi |

---

## 3. Penyelarasan (Alignment) dengan Progress Saat Ini (Per 20 November 2026)

Berdasarkan audit branch dan commit Git aktif:
* **Frontend (`gascrow`):**
  * Landing page modern selesai (`feat/frontend-landing-page`).
  * Dashboard manajemen file dan modal pengaturan runtime selesai (`feat/frontend-user-dashboard-implementation`).
  * Toast notifikasi dan komponen UI pendukung siap.
* **Backend & Modeler (`hyundo`):**
  * Rework modeler hook dan kanvas modular (`feat/bpmn-canvas-sop-admin-config-rework`).
  * Konfigurasi API keys dinamis (Gemini, OpenAI, Anthropic) via database migration dan runtime config server.
  * Schema perantara (`SOPProcessExtraction`) dan generator horizontal layout telah diimplementasikan.
* **Validasi (`jets`):**
  * Skenario pengujian awal dan kurasi dokumen SOP sedang berlangsung pada branch `jets-validation-01`.

### Status Kesiapan Teknologi (TKT):
* **Baseline Awal:** TKT 3 (Konsep terbukti pada prototype statis dengan akurasi elemen ~70%).
* **Posisi Hari Ini (20 Nov):** Tahap akhir TKT 3 menuju TKT 4 (Komponen frontend dan backend modular sedang disatukan ke branch utama `dev`/`main`).
* **Target 30 Nov:** TKT 4 penuh menuju TKT 5 (Sistem terintegrasi lolos pengujian dengan dokumen SOP riil dari Problem Owner).

---

## 4. Identifikasi Kendala & Strategi Mitigasi (Risk Matrix)

| No | Kendala / Risiko Potensial | Dampak | Probabilitas | Rencana Mitigasi Cepat (Quick Action) | PIC |
| :-- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Divergensi & Konflik Branch Git:** Branch `hyundo` (rework canvas & admin config) dan branch `gascrow` (dashboard & landing page) belum dimerge ke `dev`. | **Tinggi** | **Tinggi** | Lakukan konsolidasi branch hari ini (20 Nov) dengan sesi *Code Pairing* 2 jam untuk menyelesaikan merge conflict dan memastikan `npm run build` bebas error. | Bagas & Putu |
| **2** | **BPMN XML Syntax & Layout Collision:** Elemen diagram bertumpuk (*overlapping*) pada SOP kompleks (> 10 langkah, multi-gateway, atau swimlane bercabang). | **Tinggi** | **Sedang** | Prioritaskan perbaikan auto-layouting horizontal-vertikal berbobot ($\Delta X = 160\text{px}$, $\Delta Y = 120\text{px}$) dan fallback ke auto-layout library / layout engine `bpmn-js`. | Putu & Dyno |
| **3** | **Ambiguitas & Halusinasi LLM:** LLM gagal membedakan *Exclusive Gateway* (XOR) dengan *Parallel Gateway* (AND) pada teks SOP yang implisit. | **Tinggi** | **Sedang** | Terapkan *System Prompting* dengan skema JSON terstruktur (*Pydantic / Structured Outputs*) serta modul klarifikasi percakapan interaktif (*interactive disambiguation*). | Dyno |
| **4** | **Latensi Ekstraksi Dokumen Panjang:** File SOP PDF/DOCX 5–10 halaman membutuhkan waktu inference lama (> 5 menit), melebihi target proposal. | **Sedang** | **Sedang** | Terapkan *chunking text* per bab/prosedur kerja dan optimalkan payload model menggunakan model berkecepatan tinggi (seperti Gemini 2.5/3.5 Flash) via backend router. | Dyno & Putu |
| **5** | **Waktu Uji SUS Sangat Sempit:** Responden uji kegunaan (5–10 analis proses) sulit dijadwalkan pada hari-H. | **Tinggi** | **Tinggi** | Mulai kirimkan form kuesioner SUS dan skenario uji prototipe kepada jejaring mahasiswa/analis sejak tanggal 24 November, tidak menunggu hingga hari terakhir. | Jonathan & Aidil |

---

## 5. Rencana Kerja Harian Menuju Target Sebelum 30 November 2026

Rentang waktu 9 hari (20–29 November 2026) dikompresi menjadi **3 Micro-Sprint** terukur:

```mermaid
gantt
    title Jadwal Penyelesaian Flowles (Target: Freeze 29 Nov 2026)
    dateFormat  YYYY-MM-DD
    section Micro-Sprint 1
    Merge dev & build fix              :done, 2026-11-20, 1d
    Integrasi End-to-End Chat-to-BPMN  :active, 2026-11-20, 2d
    Finalisasi Upload PDF/DOCX         :2026-11-21, 2d
    section Micro-Sprint 2
    Swimlane & Gateways Enhancement    :2026-11-23, 2d
    Fitur Traceability Teks-ke-Node    :2026-11-24, 2d
    File Actions & Export BPMN/SVG     :2026-11-24, 2d
    section Micro-Sprint 3
    Pengujian Akurasi F1 (Dataset 10)  :2026-11-26, 2d
    Uji Pengguna SUS (5-10 Analis)     :2026-11-26, 2d
    BMC & Pitch Deck Finalization      :2026-11-27, 2d
    section Final Freeze
    Production Freeze & Dry Run Demo   :crit, 2026-11-29, 1d
```

### Micro-Sprint 1 (20 – 22 November 2026): Stabilisasi Integrasi & Core Pipeline (Target Gate: TKT 4)
* **Goal Utama:** Memastikan alur "Upload File / Input Teks SOP $\rightarrow$ AI JSON $\rightarrow$ BPMN Canvas" bekerja secara end-to-end tanpa kendala build.
* **Tugas Harian:**
  * **20 Nov (Hari Ini):**
    * *Bagas & Putu:* Merge branch `hyundo/feat/bpmn-canvas-sop-admin-config-rework` dan `gascrow/feat/frontend-landing-page` ke branch `dev`. Pastikan `npm run build` dan `uvicorn` berjalan bersih.
    * *Dyno:* Kunci template prompt ekstraksi JSON untuk 3 tipe gateway (Exclusive, Parallel, Inclusive).
    * *Jonathan:* Siapkan 5 dokumen SOP standar (Bahasa Indonesia) sebagai baseline tes.
  * **21 Nov:**
    * *Putu:* Hubungkan API upload file SOP (`/api/upload-sop`) dengan text parser (ekstraksi teks dari PDF/Word).
    * *Bagas:* Sambungkan antarmuka chat dengan backend endpoint ekstraksi riil (menggantikan mock data).
    * *Sallie:* Draft awal *Business Model Canvas* (BMC) dan segmentasi pengguna (konsultan TI vs instansi SPBE).
  * **22 Nov:**
    * *Sesi Integrasi:* Uji coba perdana end-to-end: input naskah SOP $\rightarrow$ terbit diagram XML $\rightarrow$ bisa di-pan/zoom/save.
    * *Review Gate 1:* Semua anggota tim memverifikasi kelayakan pipeline dasar.

### Micro-Sprint 2 (23 – 25 November 2026): Edge Cases, Auto-Layout & Fitur Unggulan
* **Goal Utama:** Menyelesaikan keterbatasan purwarupa sesuai Bab 6.3 Proposal (dukungan Swimlane/Lane, perbaikan tata letak, dan ketertelusuran).
* **Tugas Harian:**
  * **23 Nov:**
    * *Putu & Bagas:* Penambahan fitur pemetaan aktor menjadi `Lane` / `Pool` (Swimlane BPMN 2.0).
    * *Dyno:* Penyetelan prompt agar mengekstrak entitas `peran` / `penanggung jawab` secara konsisten ke dalam elemen Lane JSON.
  * **24 Nov:**
    * *Bagas:* Implementasi fitur *Traceability* (ketika node diagram diklik, teks SOP sumber di panel kiri/kanan tersorot).
    * *Jonathan:* Mulai kurasi dataset 10 SOP riil dari PT Javan Cipta Solusi dan SOP instansi pemerintah.
    * *Sallie:* Susun analisis kompetitor (dibandingkan Camunda, Bizagi, dan plugin AI generic).
  * **25 Nov:**
    * *Putu & Bagas:* Uji coba export `.bpmn` (XML standar OMG) dan import ulang ke Camunda Modeler untuk memastikan kepatuhan skema 100%.
    * *Review Gate 2:* Verifikasi ekspor BPMN XML lolos validasi tanpa error parser luar.

### Micro-Sprint 3 (26 – 28 November 2026): Validasi Empiris, Benchmarking & Polish (Target Gate: TKT 5)
* **Goal Utama:** Memenuhi seluruh KPI kuantitatif proposal sebelum batas akhir 30 November.
* **Tugas Harian:**
  * **26 Nov:**
    * *Dyno & Jonathan:* Jalankan uji akurasi pada dataset 10 SOP: hitung skor **F1-Score ekstraksi** (target $\ge 0.85$). Catat waktu pemrosesan (target $< 5$ menit per 10 halaman).
    * *Putu:* Pengujian *Deployability* ke process engine (target $\ge 90\%$ kasus uji valid).
  * **27 Nov:**
    * *Jonathan & Bagas:* Distribusi pengujian pengguna kepada 5–10 analis proses / mahasiswa untuk pengisian kuesioner **System Usability Scale (SUS)** (target skor SUS $\ge 70$).
    * *Aidil:* Review draf pendaftaran Hak Cipta Perangkat Lunak dan penyusunan dokumen laporan mutu.
  * **28 Nov:**
    * *Sallie:* Finalisasi slide presentasi (Pitch Deck), video demonstrasi berdurasi 3 menit, dan proposal hilirisasi.
    * *Bagas:* Perapihan tampilan visual, responsivitas mobile/desktop, dan eliminasi *visual glitches*.

### Freeze Day (29 November 2026): Production Freeze & Final Dry Run
* **Status:** **Code Freeze** (tidak ada penambahan fitur baru).
* **Kegiatan:**
  * Deploy versi rilis final ke staging/production (`flowles.vercel.app` & backend server).
  * Simulasi presentasi (Dry Run) bersama seluruh tim dipimpin oleh Pak Aidil.
  * Verifikasi seluruh berkas luaran (Laporan, Dataset, BMC, Video Demo, dan Repositori).
  * **Hasil:** Sistem dinyatakan 100% siap sebelum tanggal **30 November 2026**.

---

## 6. Target Kinerja Kuantitatif & Standar Kualitas (Definition of Done)

Untuk memastikan kelolosan pada evaluasi Prototype Readiness Review dan Demo Day, setiap tugas dinyatakan **Selesai (Done)** hanya jika memenuhi parameter berikut:

| Parameter Target | Target Proposal | Mekanisme Pengukuran | Penanggung Jawab |
| :--- | :--- | :--- | :--- |
| **F1-Score Ekstraksi Elemen** | $\ge 0.85$ (85%) | Precision & Recall identifikasi Task, Event, Gateway pada 10 SOP uji | Dyno & Jonathan |
| **Validasi Skema BPMN 2.0** | $100\%$ lolos | Skema lolos validasi BPMN 2.0 XML OMG & render sukses di `bpmn-js` / Camunda | Putu |
| **Deployability Model** | $\ge 90\%$ kasus uji | Berkas XML siap diimpor ke workflow engine tanpa *unhandled error* | Putu |
| **Waktu Konversi SOP** | $< 5$ menit / 10 halaman | Waktu respons end-to-end dari kirim naskah hingga diagram terbit | Dyno & Bagas |
| **Skor Kepuasan (SUS)** | $\ge 70$ (Good/Acceptable) | Pengujian SUS standar (10 pertanyaan) terhadap 5–10 calon pengguna | Jonathan & Bagas |
| **Kesiapan Bisnis** | 1 Dokumen BMC & Pitch Deck | Dokumen strategi komersialisasi ke PT Javan Cipta Solusi & instansi SPBE | Sallie |

---

## 7. Protokol Komunikasi & Ritme Eksekusi Cepat

Mengingat waktu tinggal 9 hari, ritual tim disederhanakan agar tidak membebani waktu coding:
1. **Daily Standup Asynchronous (Pukul 09.00 WITA / 08.00 WIB):**
   * Setiap anggota mengirim 3 poin di grup WhatsApp/Discord:
     1. Apa yang diselesaikan kemarin?
     2. Apa target sebelum pukul 18.00 hari ini?
     3. Apa kendala/blocker yang memerlukan bantuan anggota lain?
2. **Evening Integration Check (Pukul 20.00 WITA):**
   * Bagas dan Putu melakukan pengecekan cabang git; pastikan pull request harian di-*review* dan di-*merge* ke branch `dev`.
3. **Escalation Trigger:**
   * Jika ada kendala teknis yang macet $> 3$ jam, segera adakan panggilan kilat (Google Meet 15 menit) untuk unblocker bersama Ketua Tim.

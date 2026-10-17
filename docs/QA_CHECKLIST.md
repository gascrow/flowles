# QA Test Checklist - SOP2Flow

## 1. Dokumen Metadata Pengujian
- **Tanggal Pengujian:** [YYYY-MM-DD]
- **Nama Penguji (QA):** [Nama Tester]
- **Target Branch / Commit:** [branch: dev | commit: ad4dd22]
- **Environment:**
  - OS: [Windows 10 / Windows 11 / Linux / macOS]
  - Browser: [Chrome / Firefox / Edge / Safari] (Versi: [____])
  - Frontend: Next.js (port 3000)
  - Backend: Flowless Python FastAPI (port 8080)
- **Status Akhir Pengujian:** [ ] PASS  /  [ ] FAIL  /  [ ] BLOCKED

---

## 2. Ringkasan Eksekusi (Summary Matrix)
| Total Skenario | Lolos (Pass) | Gagal (Fail) | Terkendala (Blocked) | Belum Diuji (Untested) |
| :--- | :--- | :--- | :--- | :--- |
| [Jumlah] | [Jumlah] | [Jumlah] | [Jumlah] | [Jumlah] |

---

## 3. Rincian Skenario Pengujian

### Suite 1: Backend Integration & LLM Routing (Flowless OpenAI-Compatible)
| ID | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Hasil Aktual | Status | Catatan / Bug ID |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC-01 | Ekstraksi SOP via LLM Backend | 1. Pastikan backend aktif.<br>2. Masukkan narasi SOP di chat.<br>3. Klik kirim. | Diagram BPMN berhasil digambar di kanvas, engine merespons dengan ID model backend. | [Isi hasil pengujian] | [pass ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-02 | Fallback ke Parser Lokal saat Backend Offline | 1. Matikan backend atau kosongkan token di `.env`.<br>2. Masukkan narasi SOP dan kirim. | Sistem otomatis fallback ke `Dynamic NLU Semantic Engine (Local Fallback)` tanpa error blank screen. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-03 | Timeout Handling Backend (15 Detik) | 1. Simulasikan backend lambat (>15 detik).<br>2. Kirim narasi SOP. | Request backend abort otomatis di 15 detik dan beralih ke local fallback. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-04 | Validasi Format Respons JSON BPMN | 1. Kirim SOP kompleks bercabang.<br>2. Buka Raw JSON Modal dari toolbar. | JSON memiliki struktur valid: `processName`, array `elements` (id, type, name, actor), dan array `flows`. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |

---

### Suite 2: File Upload & Attachment (Chat Panel)
| ID | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Hasil Aktual | Status | Catatan / Bug ID |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC-05 | Unggah File Teks SOP saat Backend Online | 1. Klik ikon lampiran (+).<br>2. Pilih file `.txt` berisi naskah SOP. | File berhasil diunggah ke `/api/v1/files/`, isi naskah tampil di chat input / dikirim otomatis. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-06 | Indikator Error saat Backend Offline | 1. Matikan backend port 8080.<br>2. Klik lampiran dan pilih file. | Muncul teks error merah `Upload failed` di bawah input lampiran, sistem tidak freeze. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-07 | Reset Value File Input Setelah Upload | 1. Unggah file `sop.txt`.<br>2. Setelah selesai, klik upload dan pilih file `sop.txt` yang sama. | Dialog file tetap memicu event upload (value input ter-reset bersih). | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-08 | Validasi Tipe File Non-Teks | 1. Coba unggah file biner (misal: file `.exe` atau arsip `.zip`). | Sistem memberikan pesan validasi yang tepat tanpa unhandled exception. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |

---

### Suite 3: BPMN Canvas & Interactive Palette (Regresi UI)
| ID | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Hasil Aktual | Status | Catatan / Bug ID |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC-09 | Interaksi Palet Elemen Kiri | 1. Buka kanvas BPMN.<br>2. Drag elemen (Start Event, Task, Gateway, End Event) dari palet melayang ke kanvas. | Elemen tertempel rapi di kanvas pada posisi drop kursor. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-10 | Sensitivitas Seleksi & Drag Node | 1. Klik node elemen di kanvas.<br>2. Geser node ke posisi lain. | Node langsung terpilih tanpa lag/delay dan berpindah posisi dengan benar. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-11 | Zoom dan Pan Kanvas | 1. Gunakan scroll mouse atau dropdown zoom percentage di header.<br>2. Pan kanvas ke berbagai arah. | Kanvas bergerak dan zoom in/out proporsional, diagram tidak terpotong. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |

---

### Suite 4: Layout Mode Switcher & Header Controls
| ID | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Hasil Aktual | Status | Catatan / Bug ID |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TC-12 | Segmented Switcher (Docs / Split / Canvas) | 1. Klik mode `Docs`.<br>2. Klik mode `Split`.<br>3. Klik mode `Canvas`. | Tata letak layar berubah proporsional sesuai mode yang aktif tanpa re-render glitch. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-13 | Edit Judul Dokumen SOP | 1. Klik teks judul di Header Toolbar.<br>2. Ketik nama proses baru.<br>3. Tekan Enter atau klik di luar. | Judul dokumen terbarui dan tersinkronisasi. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-14 | Penyimpanan Lokal (Save ke localStorage) | 1. Buat perubahan kanvas & judul.<br>2. Klik tombol `Save`.<br>3. Refresh browser (F5). | Data diagram dan judul termuat kembali dari penyimpanan lokal. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-15 | Export BPMN 2.0 XML | 1. Klik tombol Export.<br>2. Pilih opsi `.bpmn`. | File `.bpmn` terunduh dan valid saat dibuka di BPMN viewer standar. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |
| TC-16 | Export Grafis SVG | 1. Klik tombol Export.<br>2. Pilih opsi `.svg`. | File `.svg` terunduh dengan elemen visual diagram yang utuh. | [Isi hasil pengujian] | [ ] PASS<br>[ ] FAIL<br>[ ] BLOCKED | [Catatan] |

---

## 4. Log Temuan Masalah (Defect / Bug Report Log)
Gunakan tabel di bawah ini untuk mencatat bug yang ditemukan saat eksekusi:

| Bug ID | Terkait TC | Deskripsi Masalah | Tingkat Keparahan (Low / Med / High / Critical) | Langkah Reproduksi | Status (Open / In Progress / Fixed) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| BUG-01 | [TC-XX] | [Deskripsi singkat bug yang terjadi] | [Severity] | 1. [Langkah 1]<br>2. [Langkah 2] | [Status] |
| BUG-02 | [TC-XX] | [Deskripsi singkat bug yang terjadi] | [Severity] | 1. [Langkah 1]<br>2. [Langkah 2] | [Status] |

---

## 5. Kesimpulan & Rekomendasi QA
- **Rekomendasi Deployment:** [ ] Siap Rilis (Ready for Release)  /  [ ] Tahan (Hold - Perlu Perbaikan)
- **Catatan Tambahan Penguji:**
  [Tulis catatan akhir atau rekomendasi umum di sini]

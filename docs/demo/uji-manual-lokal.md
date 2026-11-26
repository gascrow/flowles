# Uji manual: AI lokal → BPMN → dijalankan di Camunda 7

Panduan ini menguji seluruh alur **tanpa AI cloud**, di satu laptop: Flowles memakai model lokal (Ollama), menghasilkan BPMN, lalu BPMN itu di-deploy dan dijalankan di engine Camunda 7. Hasilnya bisa direkam untuk video dan dicatat sebagai bukti **dampak terukur** dan **kesiapan adopsi** (on-premise dan keamanan).

Perkiraan waktu: 45–60 menit untuk pertama kali.

## 0. Persiapan

- Tutup aplikasi berat (browser dengan banyak tab, editor lain). Model lokal butuh RAM.
- Terminal 1: backend Flowles (port 8080). Terminal 2: frontend (`npm run dev`, port 3000).
- Siapkan stopwatch (ponsel) dan catatan.

## 1. Nyalakan AI lokal (Ollama)

```bash
ollama serve
```

Di terminal lain, pastikan model terkecil yang layak sudah ada:

```bash
ollama list
```

- **`qwen2.5:3b`** (±1,9 GB) sudah terpasang dan sudah diuji di laptop RAM 8 GB ini. Ini pilihan terendah yang masih bisa menghasilkan diagram.
- `qwen2.5:1.5b` lebih ringan (`ollama pull qwen2.5:1.5b`), tetapi sering gagal mengikuti format JSON. Bila model gagal, Flowles memakai parser lokal (tanpa AI), dan log proses akan menyebutnya.

Uji cepat (harus menjawab `{"ok": true}` dalam beberapa detik):

```bash
curl -s http://127.0.0.1:11434/v1/chat/completions -H 'Content-Type: application/json' -d '{"model":"qwen2.5:3b","messages":[{"role":"user","content":"Jawab JSON {\"ok\": true}"}]}'
```

## 2. Hubungkan Flowles ke model lokal (akun admin)

1. Login dengan akun **admin**, lalu buka **Admin → Koneksi AI**. Bila kartu **Layanan Flowles** belum hijau, klik **Hubungkan layanan**.
2. Bagian **On-premise**:
   - nyalakan **Aktifkan koneksi on-premise**;
   - **Alamat server Ollama**: `http://127.0.0.1:11434`;
   - klik **Simpan on-premise**. Panel **Model lokal di server** harus menampilkan `qwen2.5:3b`. Bila belum ada, klik usulan `qwen2.5:3b · RAM 8 GB` untuk mengunduhnya dari halaman ini (progres tampil), lalu **Muat** agar permintaan pertama tidak lambat.
3. Bagian model:
   - **Model utama**: `qwen2.5:3b`;
   - hapus model cadangan cloud dari daftar (supaya terbukti tidak ada panggilan ke cloud);
   - klik **Simpan pilihan model**, lalu **Tes model utama**. Catat waktu responsnya.
   - pastikan sakelar **Izinkan pengguna memilih model lokal** menyala, supaya `qwen2.5:3b` muncul di pemilih model User Tools.
4. (Bukti offline, opsional tetapi kuat untuk video) Matikan **koneksi cloud** dengan sakelar "Aktifkan koneksi cloud" lalu Simpan cloud. Saat langkah 3 di bawah berjalan, **matikan Wi-Fi**.

## 3. Buat BPMN dengan AI lokal (akun User)

1. Login dengan akun **User**, lalu buka **User Tools** (`/tools`) → **Chat baru**.
2. Di pemilih model (di sebelah tombol +), pilih `qwen2.5:3b`.
3. Tempel isi [`sop-cuti-pemerintah.txt`](sop-cuti-pemerintah.txt) ke chat, kirim, lalu klik **Buat diagram** di kartu konfirmasi. **Mulai stopwatch.**
4. Perhatikan log proses: baris `model qwen2.5:3b menjawab dalam … s` membuktikan model lokal yang menjawab. Di laptop 8 GB, perkirakan 2–5 menit.
5. **Hentikan stopwatch** saat diagram muncul. Catat: waktu, skor kualitas, cakupan SOP (di tab Telusur).
6. Buka panel **Kualitas** (ikon perisai di kanvas) → **Terapkan semua** pada perbaikan standar. Catat skor sesudahnya. Model 3B biasanya masih menyisakan beberapa temuan; itu wajar dan perlu dicatat jujur.
7. (Opsional) Pilih peraturan `Perbup Contoh 12/2025 Tata Cara Cuti (fiktif)` dengan `@`, lalu di kartu **Persetujuan & SLA** klik **Pakai SLA** untuk Pasal 5 dan Pasal 6. Bagian ini dihitung kode, tanpa AI.
8. Unduh file: menu **•••** di sebelah nama file → **Unduh .bpmn (AlurKerja / Camunda 7)**. File unduhan sudah otomatis dilengkapi atribut wajib engine.

## 4. Jalankan Camunda 7 lokal

Camunda 7 Run sudah diunduh ke folder scratchpad sesi ini. Bila folder itu sudah terhapus, unduh `camunda-bpm-run-7.22.0.zip` dari situs resmi Camunda dan ekstrak.

1. Ubah port ke 8090 (8080 dipakai backend Flowles): di `configuration/default.yml`, tambahkan

   ```yaml
   server:
     port: 8090
   ```

2. Jalankan (butuh Java 17, sudah ada di laptop ini):

   ```bash
   JAVA_HOME=/Library/Java/JavaVirtualMachines/zulu-17.jdk/Contents/Home ./start.sh --webapps --rest
   ```

3. Buka `http://localhost:8090/camunda`, login `demo` / `demo` (akun bawaan Camunda lokal).

## 5. Deploy dan jalankan BPMN

Ada empat cara, pilih salah satu. Cara A paling mudah.

### Cara A: tombol "Uji di engine" di Flowles (tanpa terminal)

1. Pastikan Camunda dari langkah 4 berjalan. Bila alamatnya bukan `http://localhost:8090/engine-rest`, jalankan frontend dengan `CAMUNDA_URL=... npm run dev`.
2. Di kanvas, klik ikon **roket** (Uji di engine). Flowles men-deploy diagram yang terbuka dan menjalankan satu instance sampai selesai. Dialog menampilkan jumlah user task, service task, dan timer, serta urutan langkah yang dijalankan engine.
3. Klik **Mulai di Tasklist** untuk memulai satu instance yang menunggu dikerjakan, lalu **Buka Tasklist** dan lanjutkan seperti Cara C langkah 3.
4. **Buka di Cockpit** menampilkan proses yang ter-deploy. Setiap SOP punya definisi proses sendiri, misalnya `Process_SOP_Pengajuan_Resign_Karyawan`, dan uji berulang menambah versi.

### Cara B: otomatis dengan skrip (cocok untuk banyak file sekaligus)

```bash
CAMUNDA_URL=http://localhost:8090/engine-rest npm run engine:run -- ~/Downloads/sop_pengajuan_cuti_tahunan_pegawai.bpmn
```

Skrip men-deploy, memulai instance, menyelesaikan semua user task dan service task, lalu mencetak `OK` bila instance sampai di end event.

### Cara C: manual lewat Camunda Tasklist (paling meyakinkan untuk video)

1. Deploy file dengan skrip di atas, atau dengan perintah REST berikut:

   ```bash
   curl -s -F "deployment-name=flowles-demo" -F "data=@$HOME/Downloads/sop_pengajuan_cuti_tahunan_pegawai.bpmn" http://localhost:8090/engine-rest/deployment/create
   ```

2. Buka **Tasklist** (`http://localhost:8090/camunda/app/tasklist`) → **Start process** → pilih proses cuti → **Start**.
3. Di filter **All tasks**, klik tugas pertama → **Claim** → isi form (di langkah keputusan muncul pilihan seperti "Cukup / Tidak cukup") → **Complete**. Ulangi sampai tidak ada tugas tersisa.
4. Saat tugas terakhir selesai, instance hilang dari Cockpit → Processes → proses cuti (kolom running instances berkurang). Cockpit Community tidak menampilkan riwayat instance selesai; statusnya bisa dicek dengan `curl -s http://localhost:8090/engine-rest/history/process-instance?finished=true`.

### Cara D: Camunda Modeler (aplikasi desktop gratis dari Camunda)

Buka file `.bpmn` di Camunda Modeler → tombol **Deploy** (ikon roket) → endpoint `http://localhost:8090/engine-rest`. Lalu jalankan seperti Cara C.

## 6. Catat angka untuk dampak terukur

Isi tabel ini dan tambahkan ke `docs/benchmark/manual-time.md`:

| Ukuran | Manual | Flowles (AI lokal) |
|---|---|---|
| Waktu dari naskah SOP sampai BPMN | … menit | … menit |
| Galat bpmnlint | … | … |
| Bisa di-deploy ke Camunda tanpa diubah | ya/tidak | ya/tidak |
| Instance selesai sampai end event | ya/tidak | ya/tidak |

Untuk kolom **Manual**: buat BPMN untuk SOP yang sama di bpmn.io (`https://demo.bpmn.io`), dengan stopwatch. Termasuk lane per jabatan, keputusan, dan batas waktu, sampai bisa di-deploy ke Camunda (Cara B). Satu kali percobaan oleh Anda sudah lebih kuat daripada estimasi, asal dicatat jujur siapa yang mengerjakan dan berapa lama.

## 7. Cek keamanan (untuk kesiapan adopsi)

- **Offline:** dengan Wi-Fi mati di langkah 3, diagram tetap jadi. Ini bukti data SOP tidak keluar dari laptop.
- **Kunci API tidak bocor:** di Admin → Koneksi AI, kunci cloud hanya tampil 4 karakter terakhir.
- **Privasi:** login sebagai admin, lalu pastikan diagram milik akun User tidak muncul di dashboard admin.
- Rujuk ke [`../SECURITY.md`](../SECURITY.md) saat ditanya juri.

## Setelah selesai

Matikan Camunda (`./shutdown.sh` atau Ctrl+C), lalu `ollama serve` (Ctrl+C), agar RAM laptop lega. Bila ingin kembali ke cloud untuk demo, aktifkan lagi koneksi cloud dan model cadangan di Admin → Koneksi AI.

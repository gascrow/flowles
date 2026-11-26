# Bukti eksekusi: BPMN Flowles berjalan di engine Camunda 7

Diagram Flowles bukan hanya lolos bpmnlint, tetapi **benar-benar dijalankan** oleh engine Camunda 7, platform yang menjadi dasar AlurKerja. Setiap diagram di-deploy lewat REST API engine, satu instance dijalankan, lalu skrip memainkan peran semua peserta proses sampai instance mencapai end event.

## Hasil (26 November 2026)

| Ukuran | Hasil |
|---|---|
| Engine | Camunda Platform 7 Run 7.22.0 (lokal, Java 17) |
| Diagram yang diuji | 23 (6 sampel generator + 17 diagram nyata hasil AI dari akun User) |
| Ter-deploy tanpa galat | **23 dari 23** |
| Instance selesai sampai end event | **23 dari 23** |
| User task diselesaikan | 100 |
| Service task (external task) diselesaikan | 6 |
| Timer dijalankan | 1 |

Rincian per diagram ada di [`engine-run.json`](engine-run.json).

## Cara kerja skrip (`scripts/engine-run.ts`)

1. **Deploy** XML ke `POST /engine-rest/deployment/create`. Engine menolak diagram yang tidak executable atau tidak punya `historyTimeToLive`.
2. **Mulai instance** dengan variabel keputusan yang dibaca dari ekspresi kondisi diagram itu sendiri (`${berkasLengkap == 'lengkap'}`).
3. **Mainkan peserta** sampai selesai:
   - user task diselesaikan lewat `POST /task/{id}/complete`;
   - service task diambil dan diselesaikan per topik lewat `fetchAndLock` dan `complete`;
   - timer yang menunggu dijalankan lewat `POST /job/{id}/execute`.
4. **Keputusan dijawab seperti pengguna:** pilih cabang yang tidak negatif, atau cabang bawaan bila satu-satunya cabang bersyarat adalah jalur negatif ("revisi", "tidak lengkap"). Bila sebuah langkah terulang (loop revisi), jawabannya diganti agar loop ditinggalkan.
5. Instance dianggap berhasil hanya bila riwayat engine menyatakan `COMPLETED`.

## Catatan jujur

- Pada percobaan pertama, **2 diagram lama** ditolak engine karena dibuat sebelum generator menulis `historyTimeToLive` (diwajibkan Camunda 7.20 ke atas). Sejak itu, **unduhan `.bpmn` dari Flowles selalu dilengkapi atribut wajib engine** (`lib/bpmn/engineReady.ts`). Diagram tersimpan diuji persis seperti yang diunduh pengguna, dan keduanya lolos.
- Pada percobaan pertama, **2 diagram berputar** di jalur revisi karena skrip selalu memilih cabang negatif. Itu kesalahan skrip uji, bukan diagramnya, dan sudah diperbaiki di langkah 4.
- Skrip tidak menilai apakah prosesnya benar secara bisnis. Yang diuji adalah bahwa engine menerima diagram dan setiap jalur yang dipilih bisa dijalankan sampai selesai.

## Menjalankan ulang

```bash
# 1. Unduh Camunda 7 Run (zip resmi), ubah server.port ke 8090 di configuration/default.yml, lalu:
./start.sh --webapps --rest
# 2. Di repo Flowles:
CAMUNDA_URL=http://localhost:8090/engine-rest npm run engine:run -- path/ke/diagram1.bpmn path/ke/diagram2.bpmn
```

Dari aplikasi: buka diagram, lalu klik **Uji di engine** (ikon roket di bilah alat kanvas). Server Flowles memanggil REST engine di `CAMUNDA_URL`.

Proses yang ter-deploy terlihat di Camunda Cockpit (`http://localhost:8090/camunda`, akun bawaan `demo`/`demo`) → Processes. Cockpit edisi Community tidak punya tampilan riwayat instance yang sudah selesai; status `COMPLETED` dibaca dari REST (`/history/process-instance`). Untuk melihat instance berjalan, pakai **Mulai di Tasklist** lalu kerjakan tugasnya di Tasklist.

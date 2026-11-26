# Keamanan data Flowles

Ringkasan untuk instansi yang menilai apakah Flowles aman dipakai untuk SOP internal. Setiap poin menunjuk ke kode yang melakukannya.

## Data tidak keluar dari server instansi (mode on-premise)

- **Model AI lokal:** di **Admin → Koneksi AI**, admin memilih server Ollama milik instansi. Naskah SOP, peraturan, dan diagram hanya dikirim ke model itu. Pipeline tetap lengkap (JSON Schema, perbaikan mandiri, keterlacakan); lihat [`benchmark/on-premise.md`](benchmark/on-premise.md).
- **Pencarian peraturan tanpa layanan luar:** Pustaka Referensi mencari dengan pencocokan kata di server Flowles (`lib/references/retrieve.ts`). Tidak ada layanan embedding atau vector database pihak ketiga.
- **Saran menulis tanpa AI:** saran langkah bawaan dibuat dari pola (`lib/sop/writingAid.ts`) dan tidak mengirim apa pun ke model. AI hanya dipanggil bila pengguna memintanya atau memilih mode "AI otomatis".
- **Telemetri mati:** ekspor OpenTelemetry di backend nonaktif secara bawaan (`ENABLE_OTEL=False`, `backend/flowles/env.py`). Flowles tidak memasang analitik pihak ketiga di frontend.

Bila instansi memilih model cloud, hanya teks yang dibutuhkan untuk satu permintaan yang dikirim ke penyedia tersebut, dan log proses menunjukkan model mana yang dipakai.

## Akses dan kepemilikan data

- **Akun disetujui admin:** pendaftar baru berstatus menunggu dan tidak bisa memakai fitur AI sampai disetujui admin (`requireUser` di `lib/auth/session.ts` menolak akun `pending`).
- **Diagram dan dokumen referensi privat per pemilik:** backend hanya mengembalikan milik pengguna yang login. **Admin pun tidak punya jalan pintas** untuk membukanya (`backend/flowles/routers/diagrams.py`, `backend/flowles/routers/references.py`).
- **Sesi:** token disimpan di cookie `httpOnly` (tidak bisa dibaca JavaScript), `SameSite=Lax`, dan `Secure` di produksi (`lib/auth/session.ts`). Token yang ditolak backend langsung menghapus sesi.
- **Server menentukan model:** pengguna hanya bisa memilih model dari daftar yang diizinkan admin. Nilai lain diabaikan server (`lib/ai/models.ts`).

## Kunci API penyedia

- Kunci diisi di **Admin → Koneksi AI**, bukan di `.env`. Kunci disimpan di database backend dan dipakai server Next.js lewat token layanan. Kunci **tidak pernah dikirim ke browser**. Halaman admin hanya menampilkan 4 karakter terakhir (`lib/server/aiConnections.ts`).
- **Token layanan** dibuat dengan tombol **Hubungkan layanan** (endpoint admin `POST /api/v1/auths/service-token`). Token bertipe *automation*: berumur 1 tahun, diperbarui otomatis, tidak ikut berakhir saat admin logout, dan langsung tidak berlaku bila akun admin dinonaktifkan atau kata sandinya diganti. Token ini juga tidak bisa dipakai sebagai sesi login di browser. Disimpan di `.data/flowless-runtime.json` dengan izin 0600 dan tidak pernah tampil di layar.
- Database backend menyimpan kunci penyedia **tanpa enkripsi**; perlindungannya adalah izin file dan enkripsi disk server (lihat rencana di bawah).
- **Model lokal:** unduh, muat, dan hapus model Ollama hanya bisa oleh admin, dengan nama model yang divalidasi, ke alamat Ollama yang diatur admin. Menghapus model meminta konfirmasi. Flowles tidak menjalankan perintah sistem di server.
- **Log pemakaian AI** (`.data/ai-usage.jsonl`, 0600) berisi waktu, model, fitur, hasil, durasi, dan jumlah token. Naskah SOP, prompt, dan jawaban model tidak dicatat.
- Berkas rahasia (`.env`, `.data/`) ada di `.gitignore`.

## Masukan pengguna dan keluaran AI

- Keluaran model divalidasi dengan JSON Schema dan parser sebelum dipakai. Jawaban yang tidak sesuai ditolak, bukan dieksekusi.
- Teks chat dirender sebagai elemen React, bukan HTML mentah (`components/chat/MessageText.tsx`), sehingga teks dari model tidak bisa menyisipkan skrip.
- Sitasi peraturan diperiksa terhadap sumber yang benar-benar diberikan. Sitasi ke sumber yang tidak ada dihapus (`verifyCitations`).
- Perubahan diagram oleh AI selalu lewat kartu konfirmasi, tercatat di log, dan bisa di-undo.

## Yang belum ada (rencana)

- Log audit terpusat per pengguna untuk kebutuhan kepatuhan.
- Enkripsi data saat tersimpan (at rest), termasuk kunci penyedia di database backend. Saat ini mengandalkan izin file dan enkripsi disk server.
- Masuk lewat SSO instansi (SAML/OIDC).

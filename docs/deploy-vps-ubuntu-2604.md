# Deploy Flowles di VPS Ubuntu 26.04 dengan Docker

Panduan dari VPS kosong sampai aplikasi Flowles berjalan di `http://IP_VPS:3000`.
Disusun untuk VPS Jagoan Hosting paket Universe (6 vCPU, 6 GB RAM, 200 GB SSD), Ubuntu 26.04 LTS.

Sumber resmi:
- [Install Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/) (mencantumkan Ubuntu 26.04 / `resolute`)
- [Packet filtering and firewalls](https://docs.docker.com/engine/network/packet-filtering-firewalls/)
- [Docker Compose: project name](https://docs.docker.com/compose/how-tos/project-name/)

Blok `bash` dijalankan di VPS lewat SSH, kecuali yang ditandai "di Mac".

## Gambaran arsitektur

`docker-compose.yml` menjalankan tiga service:

| Service | Isi | Port |
| --- | --- | --- |
| `frontend` | Next.js, OCR (RapidOCR + Tesseract), penyamaran data pribadi (spaCy NER) | `3000` (publik) |
| `backend` | FastAPI, data di volume `backend_data` (akun, diagram, folder, pustaka, aturan) | `8080` (internal) |
| `camunda` | Camunda 7.22 untuk fitur **Uji jalankan** dan **Pantau SLA** | `8090` (hanya `127.0.0.1` VPS) |

Layanan `ollama` hanya jalan dengan profile `ollama` dan **tidak dipakai**. Model AI memakai layanan cloud lewat API key.

Data pengaturan frontend (koneksi AI dari admin, cache hasil baca SOP) disimpan di volume `frontend_data`.

## Prasyarat

- VPS aktif dengan akses `root`. Catat **IP publik** dan password dari member area.
- RAM 6–8 GB (mode penuh). Disk 40 GB atau lebih.
- API key layanan AI cloud (OpenAI atau Gemini). Diisi di aplikasi pada langkah 9.
- Akses ke repository GitHub `gascrow/flowles` (untuk menambah deploy key) atau arsip proyek dari laptop.

---

## 1. Login dan update sistem

```bash
ssh root@IP_VPS
cat /etc/os-release
apt update && apt upgrade -y
```

`cat /etc/os-release` harus menampilkan `VERSION_ID="26.04"` dan `VERSION_CODENAME=resolute`.

## 2. Firewall (UFW)

```bash
apt install -y ufw
ufw allow OpenSSH
ufw allow 3000/tcp
ufw enable
ufw status
```

Buka `OpenSSH` sebelum `ufw enable` supaya sesi SSH tidak terputus. Port `8080` dan `8090` sengaja tidak dibuka.

Catatan: Docker mem-publish port lewat iptables dan melewati aturan UFW. Aman di sini karena hanya port `3000` yang di-publish ke publik; Camunda di-publish ke `127.0.0.1` saja.

## 3. Swap 4 GB

Swap menjadi cadangan memori saat build image yang berat (PyTorch, model embedding).

```bash
df -T /
fallocate -l 4G /swapfile && chmod 600 /swapfile
mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
free -h
```

Jika filesystem bukan `ext4` dan `fallocate` gagal, ganti baris pertama dengan:
```bash
dd if=/dev/zero of=/swapfile bs=1M count=4096 && chmod 600 /swapfile
```

## 4. Install Docker dari repo resmi

Jangan pakai paket `docker.io` dari repo Ubuntu, dan jangan pakai skrip `get.docker.com` untuk server production.

```bash
apt remove -y $(dpkg --get-selections docker.io docker-compose docker-compose-v2 docker-doc docker-buildx podman-docker containerd runc | cut -f1)

apt update
apt install -y ca-certificates curl
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc

tee /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

Verifikasi:
```bash
docker run --rm hello-world       # "Hello from Docker!"
docker compose version            # v2.24.0 atau lebih baru
systemctl is-enabled docker       # enabled
```

Gunakan `docker compose` (dengan spasi), bukan `docker-compose` lama.

## 5. Ambil kode dan model NER

### Pilihan A (disarankan): dari GitHub dengan deploy key

Repository `gascrow/flowles` bersifat private, jadi VPS memakai **deploy key**: kunci SSH khusus VPS yang hanya bisa membaca repo ini.

Di VPS, buat kunci dan tampilkan kunci publiknya:
```bash
ssh-keygen -t ed25519 -N "" -f ~/.ssh/flowles_deploy
cat ~/.ssh/flowles_deploy.pub
```

Di GitHub (browser): buka **gascrow/flowles → Settings → Deploy keys → Add deploy key**, beri judul `VPS Flowles`, tempel baris dari `cat` di atas, **jangan centang** "Allow write access", lalu simpan.

Kembali di VPS, clone repository:
```bash
printf 'Host github.com\n  IdentityFile ~/.ssh/flowles_deploy\n  StrictHostKeyChecking accept-new\n' >> ~/.ssh/config
git clone git@github.com:gascrow/flowles.git /opt/flowles
```

Unduh model NER penyamaran data pribadi dari Hugging Face (versi yang sama dengan yang diuji):
```bash
docker run --rm -v /opt/flowles/.data:/data python:3.11-slim sh -c "pip install -q huggingface_hub && hf download nerdv2/id_nergrit_indonesian_spacy --revision 097488cc300bca553aed9ad56eb4a87064f6ec51 --local-dir /data/sop-ner --exclude '*.whl'"
ls /opt/flowles/.data/sop-ner      # harus ada config.cfg, meta.json, ner, tok2vec, vocab
```

Untuk update kode berikutnya cukup `git pull` (lihat Operasi harian).

### Pilihan B: upload arsip dari Mac

Di Mac:
```bash
cd /Users/bagasxy
COPYFILE_DISABLE=1 tar -czf flowles.tgz --exclude=node_modules --exclude=.next --exclude=.data --exclude=.test-build --exclude=.git --exclude='.env' --exclude='.env.local' --exclude='flowles/backend/.venv' --exclude='flowles/backend/data' --exclude='__pycache__' --exclude='*.pyc' --exclude='.DS_Store' flowles
cd /Users/bagasxy/flowles && COPYFILE_DISABLE=1 tar -czf sop-ner.tgz -C .data sop-ner
scp /Users/bagasxy/flowles.tgz /Users/bagasxy/flowles/sop-ner.tgz root@IP_VPS:/root/
```
`COPYFILE_DISABLE=1` mencegah file metadata macOS (`._*`) ikut terkemas. `backend/.venv` (lingkungan Python Mac, sekitar 2,4 GB) dan `backend/data` (database lokal) sengaja tidak ikut: Docker memasang Python sendiri dan memakai volume data sendiri.

Di VPS:
```bash
mkdir -p /opt && tar -xzf /root/flowles.tgz -C /opt
mkdir -p /opt/flowles/.data && tar -xzf /root/sop-ner.tgz -C /opt/flowles/.data
ls /opt/flowles/.data/sop-ner      # harus ada config.cfg, meta.json, ner, tok2vec, vocab
```

## 6. Siapkan file `.env`

`.env` dibuat langsung di VPS, jangan diunggah dari laptop.

```bash
cd /opt/flowles
cp .env.example .env
openssl rand -hex 32     # salin hasilnya
nano .env
```

| Variabel | Isi |
| --- | --- |
| `FLOWLES_SECRET_KEY` | Hasil `openssl rand -hex 32`. **Wajib diganti.** Nilai di `.env.example` hanya contoh. |
| `CORS_ALLOW_ORIGIN` | Tambahkan `http://IP_VPS:3000`, dipisah titik koma (`;`). |
| `FLOWLESS_ALLOW_LOCAL_NO_NER` | Biarkan mati. Hanya diisi `true` bila model NER benar-benar tidak tersedia (penyamaran lalu hanya memakai pola). |
| `SMTP_HOST` | Kosongkan atau beri `#` jika tidak memakai email. Kode reset password lalu hanya ditulis ke log backend. |
| `FLOWLESS_API_TOKEN`, `FLOWLESS_MODEL_ID` | Biarkan kosong. Diatur lewat aplikasi (langkah 9). |
| `USE_SLIM_DOCKER` | `false` untuk build penuh. Ubah ke `true` hanya jika build gagal karena memori. |

`CAMUNDA_URL` tidak perlu diisi: Docker Compose sudah mengarahkannya ke service `camunda`.

Ejaan: variabel frontend memakai `FLOWLESS_` (dua S), backend memakai `FLOWLES_` (satu S). Salin persis dari `.env.example`.

Simpan di `nano` dengan `Ctrl+O`, `Enter`, lalu `Ctrl+X`.

## 7. Build dan jalankan

```bash
cd /opt/flowles
docker compose up -d --build
docker compose logs -f --tail=100
```

Build pertama memakan waktu lama (PyTorch, model embedding, Tesseract, RapidOCR, spaCy, Camunda). Tekan `Ctrl+C` untuk berhenti melihat log; container tetap berjalan.

```bash
docker compose ps
```
`backend` harus `Up ... (healthy)`, lalu `frontend` dan `camunda` `Up`. Camunda butuh sekitar satu menit sampai `healthy`.

## 8. Verifikasi

```bash
docker compose exec backend curl -s http://127.0.0.1:8080/health          # {"status":true}
curl -s http://127.0.0.1:8090/engine-rest/version                        # {"version":"7.22.0"}
docker compose exec frontend /opt/sop-venv/bin/python -c "import spacy, rapidocr_onnxruntime; print('ok')"
```

Buka di browser: `http://IP_VPS:3000`.

## 9. Setup pertama di aplikasi

Database di VPS mulai **kosong**: tidak ada diagram, folder, dokumen, atau aturan dari laptop pengembang.

1. Daftar akun pertama. **Akun pertama otomatis menjadi admin.** Admin hanya untuk operasional (menyetujui pengguna, koneksi AI), bukan untuk membuat SOP.
2. Masuk sebagai admin, buka **Admin → Koneksi AI**, klik **Hubungkan layanan**, isi API key, lalu pilih model utama dan cadangan. Uji dengan tombol **Tes model utama**.
3. Daftar akun kedua untuk demo (akun **User**), lalu setujui dari **Admin → Pengguna** bila statusnya Pending.
4. Setelah semua anggota tim mendaftar, tutup pendaftaran: ubah `ENABLE_SIGNUP=False` di `.env`, lalu `docker compose up -d`.
5. Dengan akun User, uji satu SOP sampai diagram BPMN muncul, lalu **Uji jalankan** di editor. Lakukan sebelum merekam video.

## 10. Membuka Camunda Cockpit dan Tasklist

Tautan **Buka di Cockpit** dan **Buka Tasklist** di editor dibentuk dari `CAMUNDA_PUBLIC_URL`. Bawaannya `http://localhost:8090`, yang hanya terbuka di dalam VPS.

### Pilihan A: lewat domain (untuk semua pengguna, butuh profil `https`)

Caddy meneruskan `https://DOMAIN/camunda/...` ke Camunda. Hanya aplikasi web `/camunda` yang dibuka; REST API (`/engine-rest`) tetap di dalam Docker. Ada dua lapis login: prompt password dari Caddy, lalu login Camunda.

1. Buat hash password untuk prompt Caddy:
   ```bash
   docker run --rm caddy:2.10-alpine caddy hash-password --plaintext 'PASSWORD_PROMPT'
   ```
2. Tambahkan ke `.env` (hash **wajib** diapit tanda kutip tunggal karena berisi `$`):
   ```bash
   CAMUNDA_PUBLIC_URL=https://DOMAIN/engine-rest
   CAMUNDA_PROXY_USER=camunda
   CAMUNDA_PROXY_HASH='$2a$14$...hasil langkah 1...'
   CAMUNDA_ADMIN_USER=admin
   CAMUNDA_ADMIN_PASSWORD=PASSWORD_KUAT
   ```
3. Terapkan:
   ```bash
   docker compose --profile https up -d
   ```
4. Uji: `https://DOMAIN/camunda/app/cockpit/` meminta password Caddy, lalu menampilkan login Camunda (`CAMUNDA_ADMIN_USER` / `CAMUNDA_ADMIN_PASSWORD`).

Tanpa `CAMUNDA_PROXY_HASH`, rute `/camunda` tetap terkunci (hash bawaan tidak diketahui siapa pun). Tanpa `CAMUNDA_ADMIN_PASSWORD`, login Camunda adalah `demo` / `demo`; jangan biarkan di server publik.

Database Camunda (H2) ada di dalam container. Setelah container dibuat ulang (`up -d` dengan konfigurasi baru atau `--build`), user Camunda dibuat lagi dari `.env`, dan diagram yang sudah di-deploy ikut hilang.

### Pilihan B: tunnel SSH (hanya untuk Anda)

Biarkan `CAMUNDA_PUBLIC_URL` kosong, lalu buka tunnel dari laptop (di Mac):
```bash
ssh -L 8090:localhost:8090 root@IP_VPS
```
Selama sesi itu terbuka, tautan di editor bisa diklik.

---

## Operasi harian

| Tugas | Perintah |
| --- | --- |
| Lihat log | `docker compose logs -f --tail=100 frontend` (atau `backend`, `camunda`) |
| Restart | `docker compose restart` |
| Stop (data aman) | `docker compose down` |
| Update (Pilihan A) | `cd /opt/flowles && git pull && docker compose up -d --build` |
| Update (Pilihan B) | Ulangi upload `flowles.tgz` (tanpa model NER), lalu `docker compose up -d --build` |

Backup data (dua volume):
```bash
docker run --rm -v flowles_backend_data:/d -v "$PWD":/b alpine tar czf /b/backup-backend.tgz -C /d .
docker run --rm -v flowles_frontend_data:/d -v "$PWD":/b alpine tar czf /b/backup-frontend.tgz -C /d .
```
Nama volume diawali nama folder project (`flowles`). Cek dengan `docker volume ls`.

**Jangan** menjalankan `docker compose down -v`: opsi `-v` menghapus semua volume dan seluruh data aplikasi.

## Troubleshooting

| Gejala | Penyebab dan solusi |
| --- | --- |
| Build berhenti atau `killed` saat memasang `torch` | Memori habis. Cek `free -h` dan swap. Jika masih gagal, `USE_SLIM_DOCKER=true` lalu `docker compose up -d --build`. |
| Backend `unhealthy` | `docker compose logs backend`. Periksa `FLOWLES_SECRET_KEY`. |
| Halaman tidak terbuka | `ufw status` harus `3000/tcp ALLOW`; `docker compose ps` harus `Up`. Cek firewall di member area VPS. |
| Unggah SOP gagal "pemeriksaan privasi" | Model NER belum ada di `.data/sop-ner` (langkah 5). Setelah mengunggahnya: `docker compose restart frontend`. |
| "Engine Camunda 7 tidak terjangkau" | `docker compose ps camunda` harus `healthy`; lihat `docker compose logs camunda`. |
| Tautan Cockpit tidak terbuka / ke `localhost:8090` | `CAMUNDA_PUBLIC_URL` belum diisi domain, atau tunnel SSH belum dibuka (langkah 10). Setelah mengubah `.env`: `docker compose --profile https up -d`. |
| `https://DOMAIN/camunda` selalu menolak password | `CAMUNDA_PROXY_HASH` belum diisi atau tanpa tanda kutip tunggal di `.env`. Cek `docker compose logs caddy`. |
| Login Camunda gagal atau "CSRF" | Pastikan container `camunda` dibuat ulang setelah update (`docker compose up -d camunda`) agar `SERVER_FORWARD_HEADERS_STRATEGY` aktif. |
| Model AI gagal atau kuota habis | Admin → Koneksi AI: tes model, tambahkan model cadangan. |
| `docker compose` error `env_file` | Compose terlalu lama; perlu v2.24.0 atau lebih baru. |

## Catatan keamanan

- Aplikasi berjalan lewat HTTP di port 3000, tanpa TLS. Cukup untuk demo lomba; untuk penggunaan nyata pasang reverse proxy dengan HTTPS.
- REST API Camunda tidak memakai login, karena itu hanya di-publish ke `127.0.0.1` VPS.
- Jangan commit `.env`. `.dockerignore` sudah mengecualikan `.env` dan `.data` dari image.
- Paket VPS unmanaged: update sistem, firewall, dan backup menjadi tanggung jawab tim.

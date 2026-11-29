# Deploy Flowles di VPS Ubuntu 26.04 dengan Docker

Panduan dari VPS kosong sampai aplikasi Flowles berjalan di `http://IP_VPS:3000`.
Disusun untuk VPS Jagoan Hosting paket Universe (6 vCPU, 6 GB RAM, 200 GB SSD), Ubuntu 26.04 LTS. Waktu build belum diukur di VPS.

Sumber resmi:
- [Install Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/) (mencantumkan Ubuntu 26.04 / `resolute`)
- [Packet filtering and firewalls](https://docs.docker.com/engine/network/packet-filtering-firewalls/)
- [Docker Compose: project name](https://docs.docker.com/compose/how-tos/project-name/)

Blok `bash` dijalankan di VPS lewat SSH. Blok `powershell` dijalankan di Windows.

## Gambaran arsitektur

`docker-compose.yml` menjalankan dua service:

| Service | Isi | Port |
| --- | --- | --- |
| `frontend` | Next.js, Tesseract OCR, spaCy NER | `3000` (dibuka ke publik) |
| `backend` | FastAPI, data di volume `backend_data` | `8080` (hanya internal, tidak dibuka) |

Layanan `ollama` hanya jalan dengan profile `ollama` dan **tidak dipakai** di panduan ini. Model AI dipakai dari layanan cloud (misalnya Gemini) lewat API key.

## Prasyarat

- VPS aktif dengan akses `root`. Catat **IP publik** dan password dari member area.
- Spek minimal: 4 GB RAM untuk mode slim, 6–8 GB RAM untuk mode penuh. Disk 40 GB atau lebih.
- API key layanan AI cloud. Diisi di aplikasi pada langkah 9.
- Ubuntu 22.04, 24.04, atau 26.04 (64-bit). Docker mendukung ketiganya.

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

Buka `OpenSSH` sebelum `ufw enable` supaya sesi SSH tidak terputus. Port `8080` sengaja tidak dibuka.

Catatan: Docker mem-publish port lewat iptables dan melewati aturan UFW. Itu aman di sini karena hanya port `3000` yang di-publish oleh `docker-compose.yml`.

## 3. Swap 4 GB

Swap menjadi cadangan memori saat build image yang berat (PyTorch, model embedding).

Cek filesystem dulu:
```bash
df -T /
```
Kolom `Type` biasanya `ext4`. Untuk `ext4`:
```bash
fallocate -l 4G /swapfile && chmod 600 /swapfile
mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
free -h
```

Jika filesystem bukan `ext4` dan `fallocate` gagal, pakai `dd`:
```bash
dd if=/dev/zero of=/swapfile bs=1M count=4096 && chmod 600 /swapfile
mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 4. Install Docker dari repo resmi

Jangan pakai paket `docker.io` dari repo Ubuntu. Jangan pakai skrip `get.docker.com` untuk server production, karena dokumentasi Docker hanya merekomendasikannya untuk development dan test.

```bash
# 1. hapus paket konflik (pesan "tidak terpasang" boleh diabaikan)
apt remove -y $(dpkg --get-selections docker.io docker-compose docker-compose-v2 docker-doc docker-buildx podman-docker containerd runc | cut -f1)

# 2. kunci GPG dan repo resmi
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

# 3. install Docker Engine dan Compose v2
apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

Verifikasi:
```bash
docker run --rm hello-world       # harus menampilkan "Hello from Docker!"
docker compose version            # harus v2.24.0 atau lebih baru
systemctl is-enabled docker       # harus menampilkan: enabled
```

Gunakan `docker compose` (dengan spasi). Perintah lama `docker-compose` adalah Compose v1 yang sudah End of Life dan tidak mendukung `env_file` dengan `required: false` yang dipakai `docker-compose.yml`.

## 5. Upload project ke VPS

**Pilihan A, dari Git** (jika repository bisa diakses dari VPS):
```bash
git clone <URL_REPO> /opt/flowles
```

**Pilihan B, dari Windows.** Folder dikemas dengan `tar` supaya `node_modules` dan `.env` tidak ikut.
```powershell
cd D:\codeproject
tar -czf flowles.tgz --exclude=node_modules --exclude=.next --exclude=.data --exclude=.docs --exclude=.git --exclude=.env flowles
scp flowles.tgz root@IP_VPS:/root/
```
Di VPS:
```bash
mkdir -p /opt && tar -xzf /root/flowles.tgz -C /opt
ls /opt/flowles
```

Hasil akhirnya folder `/opt/flowles`. Semua langkah berikutnya dijalankan dari folder ini. Dengan Pilihan B tidak ada folder `.git`, jadi untuk update kode ulangi upload (lihat bagian Operasi harian).

## 6. Siapkan file `.env`

`.env` dibuat langsung di VPS, jangan diupload dari Windows.

```bash
cd /opt/flowles
cp .env.example .env
openssl rand -hex 32     # salin hasilnya
nano .env
mkdir -p .data/sop-ner
```

Variabel yang harus diperiksa:

| Variabel | Isi |
| --- | --- |
| `FLOWLES_SECRET_KEY` | Hasil `openssl rand -hex 32`. **Wajib diganti.** Nilai bawaan di `.env.example` hanya contoh dan tidak boleh dipakai. |
| `CORS_ALLOW_ORIGIN` | Tambahkan `http://IP_VPS:3000`, dipisah titik koma (`;`). |
| `FLOWLESS_ALLOW_LOCAL_NO_NER` | Tambahkan `FLOWLESS_ALLOW_LOCAL_NO_NER=true` jika belum ada model spaCy di `.data/sop-ner`. Redaksi data pribadi lalu hanya memakai regex. |
| `SMTP_HOST` | Kosongkan atau beri tanda `#` di depan jika tidak memakai email. Kode reset password lalu hanya ditulis ke log backend. |
| `FLOWLESS_API_TOKEN`, `FLOWLESS_MODEL_ID` | Biarkan kosong. Diatur lewat aplikasi (langkah 9). |
| `USE_SLIM_DOCKER` | `false` untuk build penuh. Ubah ke `true` hanya jika build gagal karena memori. |

Perhatikan ejaan: variabel frontend memakai `FLOWLESS_` (dua S), variabel backend memakai `FLOWLES_` (satu S). Salin persis dari `.env.example`.

Simpan di `nano` dengan `Ctrl+O`, `Enter`, lalu `Ctrl+X`.

## 7. Build dan jalankan

```bash
cd /opt/flowles
docker compose up -d --build
```

Build pertama bisa memakan waktu lama karena memasang PyTorch, model embedding, Tesseract, dan spaCy. Pantau progresnya:

```bash
docker compose logs -f --tail=100
```

Tekan `Ctrl+C` untuk berhenti melihat log. Container tetap berjalan di latar belakang.

Cek status:
```bash
docker compose ps
```
Backend harus `Up ... (healthy)`, lalu frontend `Up`. Frontend baru dimulai setelah backend sehat.

## 8. Verifikasi

```bash
docker compose exec backend curl -s http://127.0.0.1:8080/health
```
Harus menampilkan `{"status":true}`.

Buka di browser: `http://IP_VPS:3000`.

## 9. Setup pertama di aplikasi

1. Klik daftar (signup). **Akun pertama otomatis menjadi admin** (`backend/flowles/utils/oauth.py`).
2. Buka **Admin → Koneksi AI**, klik **Hubungkan layanan**, isi API key layanan AI cloud, lalu pilih model.
3. Setelah semua anggota tim mendaftar, tutup pendaftaran: ubah `ENABLE_SIGNUP=False` di `.env`, lalu jalankan:
   ```bash
   docker compose up -d
   ```
4. Uji satu SOP contoh sampai diagram BPMN muncul. Lakukan ini sebelum hari presentasi.

---

## Operasi harian

| Tugas | Perintah |
| --- | --- |
| Lihat log backend | `docker compose logs -f --tail=100 backend` |
| Lihat log frontend | `docker compose logs -f --tail=100 frontend` |
| Restart | `docker compose restart` |
| Stop (data aman) | `docker compose down` |
| Update (Pilihan A, Git) | `cd /opt/flowles && git pull && docker compose up -d --build` |
| Update (Pilihan B) | Ulangi langkah upload, lalu `docker compose up -d --build` |

Backup data backend:
```bash
docker volume ls                       # cari nama volume, biasanya flowles_backend_data
docker run --rm -v flowles_backend_data:/d -v "$PWD":/b alpine tar czf /b/backup-backend.tgz -C /d .
```
Nama volume diawali nama folder project (`flowles`), sesuai aturan nama project Docker Compose.

**Jangan** menjalankan `docker compose down -v`. Opsi `-v` menghapus semua volume dan seluruh data aplikasi.

## Troubleshooting

| Gejala | Penyebab dan solusi |
| --- | --- |
| Build berhenti atau proses `killed` saat memasang `torch` | Memori habis. Cek `free -h`, pastikan swap aktif. Jika masih gagal, set `USE_SLIM_DOCKER=true` di `.env`, lalu `docker compose up -d --build`. |
| Backend `unhealthy` | `docker compose logs backend`. Periksa `FLOWLES_SECRET_KEY` (kosong atau masih nilai contoh). |
| Halaman tidak terbuka | `ufw status` harus menampilkan `3000/tcp ALLOW`. `docker compose ps` harus `Up`. Cek juga firewall di member area penyedia VPS. |
| Error NER atau spaCy | Isi `.data/sop-ner` dengan model, atau set `FLOWLESS_ALLOW_LOCAL_NO_NER=true`. |
| `docker compose` memberi error `env_file` | Versi Compose terlalu lama. Pastikan `docker compose version` v2.24.0 atau lebih baru. |
| Docker tidak jalan | `systemctl status docker`. |
| Tidak bisa SSH setelah `ufw enable` | Buka console VPS di member area, jalankan `ufw allow OpenSSH`. |

## Catatan keamanan

- Aplikasi berjalan lewat HTTP di port 3000, tanpa TLS. Cukup untuk demo lomba. Untuk penggunaan nyata, pasang reverse proxy dengan HTTPS.
- Jangan commit `.env` ke Git. `.dockerignore` sudah mengecualikan `.env` dan `.data` dari image.
- Ganti semua secret bawaan di `.env` sebelum aplikasi dijalankan.
- Paket VPS unmanaged: update sistem, firewall, dan backup menjadi tanggung jawab tim. Dukungan penyedia terbatas pada restart, rebuild, dan penelusuran error.

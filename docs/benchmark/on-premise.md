# Uji on-premise: Flowles dengan model lokal (Ollama)

Tujuan uji ini adalah membuktikan bahwa seluruh pipeline Flowles (ekstraksi ber-JSON Schema, pemeriksaan kualitas, perbaikan mandiri, keterlacakan, dan bpmnlint) **berjalan tanpa layanan AI publik**, sesuai syarat Panduan: *"Rancang agar bisa berjalan on-premise; bila memakai API LLM publik, siapkan opsi alternatif."*

## Lingkungan

| | |
|---|---|
| Mesin | Laptop Apple M1, RAM 8 GB (mesin pengembangan, bukan server) |
| Model | `qwen2.5:3b` lewat Ollama (endpoint kompatibel OpenAI, `http://127.0.0.1:11434/v1`) |
| Internet | Tidak dipakai untuk model. Seluruh inferensi berjalan di mesin lokal. |
| SOP | `izin-usaha-mikro` (SOP pemerintah dari set benchmark) |
| Tanggal | 26 November 2026 |

## Hasil

| Ukuran | Sebelum (pipeline awal) | Sesudah (pipeline Flowles) |
|---|---|---|
| Cakupan kalimat SOP | 57% | **100%** |
| Akurasi terhadap ground truth | 40% | **90%** |
| Galat bpmnlint | 4 | 3 |
| Skor kualitas bpmn.id | 54 | 0 (10 temuan tersisa) |
| Waktu | 37 s | 137 s (3 panggilan model, 2 putaran perbaikan) |

Data mentah: [`results-ollama-qwen2.5-3b.json`](results-ollama-qwen2.5-3b.json).

## Kesimpulan jujur

- **Berjalan sepenuhnya offline:** JSON Schema dipatuhi model lokal, perbaikan mandiri dan pertanyaan klarifikasi tetap bekerja, dan cakupan serta akurasi naik tajam.
- **Model 3B di RAM 8 GB terlalu kecil untuk hasil siap engine.** Setelah 2 putaran perbaikan masih tersisa 3 galat lint dan 10 temuan kualitas, terutama penamaan dan struktur. Model cloud pada SOP yang sama menghasilkan 0 galat (lihat [`README.md`](README.md)).
- **Rekomendasi produksi on-premise:** model 7B ke atas (misalnya `qwen2.5:7b`) di server dengan RAM 16 GB atau lebih, atau GPU. Model dan alamat server Ollama dipilih admin di **Admin → Koneksi AI**, tanpa mengubah kode.
- Uji model 7B belum dilakukan karena mesin pengembangan hanya punya RAM 8 GB.

## Menjalankan ulang

```bash
ollama serve
ollama pull qwen2.5:7b      # atau qwen2.5:3b untuk mesin 8 GB
npm run benchmark:report -- qwen2.5:7b http://127.0.0.1:11434/v1 --only=izin-usaha-mikro
```

Perintah ini menulis ulang `docs/benchmark/results.json` dan `README.md` di folder benchmark untuk model tersebut. Simpan salinan hasil cloud lebih dulu bila perlu.

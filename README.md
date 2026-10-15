# SOP2Flow - AI-Powered SOP to Executable BPMN 2.0 Diagram

Aplikasi MVP berbasis web untuk mentransformasikan narasi Standar Operasional Prosedur (SOP) berbahasa Indonesia menjadi diagram visual **BPMN 2.0** interaktif secara instan menggunakan pipeline JSON perantara dan pustaka `bpmn-js`.

---

## Fitur Utama

1. **Split Workspace Layout (Figma Aligned):**
   - **Header Toolbar:** Kontrol status dokumen, judul yang dapat diedit langsung, segmented switcher (`Docs` | `Split` | `Canvas`), tombol `Save` (penyimpanan lokal browser), tombol `Export` (.bpmn XML & SVG), serta tombol `Close` / `SOP AI`.
   - **BPMN Interactive Canvas:** Didukung modul `bpmn-js` dengan kemampuan zoom, pan, navigasi kanvas, serta indikator zoom level persentase dropdown.
   - **Floating Element Palette:** Palet elemen mengambang di sisi kiri kanvas dengan simbol standar BPMN 2.0 (Start Event, Intermediate Event, End Event, Gateway, User Task, Subprocess, Data Store, Pool/Lane).
   - **AI Assistant Chat Panel:** Panel interaksi percakapan di sisi kanan dengan preset SOP cepat, dukungan unggah berkas teks SOP, dan card input modern.
   - **Docs Mode:** Tampilan naskah dokumen naratif penuh dengan opsi penyuntingan langsung dan salin cepat.

2. **Pipeline Transformasi Antara (JSON -> BPMN 2.0 XML):**
   - Mengikuti skema ketat PRD Bab 6.1 (`SOPProcessExtraction`: `elements`, `flows`, `processName`).
   - Algoritma tata letak horizontal otomatis sekuensial ($\Delta X = 160\text{px}$) dengan penanganan percabangan *Exclusive Gateway* (XOR) ke sumbu Y.
   - Luaran XML memenuhi spesifikasi BPMN 2.0 standar industri dengan Diagram Interchange (`BPMNDiagram`, `BPMNPlane`, `BPMNShape`, dan `BPMNEdge`).

---

## Struktur Berkas Proyek

```text
├── app/
│   ├── globals.css                # Asset CSS bpmn-js dan konfigurasi Tailwind
│   ├── layout.tsx                 # Layout root HTML & Metadata
│   └── page.tsx                   # Workspace orchestrator & state manager
├── components/
│   ├── canvas/
│   │   ├── BpmnCanvas.tsx         # Client-side dynamic canvas bpmn-js
│   │   ├── BpmnPalette.tsx        # Floating toolbar palette kiri
│   │   └── RawJsonModal.tsx       # Modal inspeksi JSON schema (PRD 6.1)
│   ├── chat/
│   │   └── ChatPanel.tsx          # Panel chat kanan & input naskah SOP
│   ├── docs/
│   │   └── DocsPanel.tsx          # Panel narasi dokumen SOP penuh
│   └── layout/
│       └── HeaderToolbar.tsx      # Top Navigation Bar & Action buttons
├── lib/
│   ├── bpmn/
│   │   └── xmlGenerator.ts        # Generator BPMN 2.0 XML + Horizontal Auto-Layout
│   ├── mock/
│   │   └── sampleSop.ts           # Preset SOP Bahasa Indonesia & heuristic extractor
│   └── types/
│       └── process.ts             # Definisi skema TypeScript JSON perantara
└── PRD.md                         # Product Requirement Document
```

---

## Menjalankan Proyek Secara Lokal

1. **Jalankan Development Server:**
   ```bash
   npm run dev
   ```
   Buka peramban di [http://localhost:3000](http://localhost:3000).

2. **Build Produksi:**
   ```bash
   npm run build
   npm run start
   ```

3. **Cara Penggunaan:**
   - Buka aplikasi pada browser.
   - Klik tombol preset **"Muat Contoh SOP Reimbursement"** pada kartu kanvas tengah atau pada panel kanan.
   - Dalam hitungan detik, alur proses akan diekstraksi dan diagram visual BPMN 2.0 langsung muncul di kanvas interaktif.
   - Klik tombol **"Export"** di bilah atas untuk mengunduh berkas `.bpmn` (dapat langsung dibuka di Camunda Modeler).

# graph_
Final Project Matematika Diskrit - Graph Aplication

---

# Hospital Shift Scheduler (React + Vite)

**Hospital Shift Scheduler** adalah aplikasi web penjadwalan shift dokter dan perawat rumah sakit yang menerapkan konsep **Graph Coloring** menggunakan algoritma heuristik **Greedy Largest Degree First (Welsh-Powell)**.

Project ini dikembangkan sebagai **Final Project mata kuliah Matematika Diskrit (MATDIS)**.

> **Catatan Repository:** Repository ini mempertahankan kedua implementasi tanpa menghapus file sebelumnya:
> - **Root (`src/`, `public/data/`, `index.html`, `vite.config.js`, `vercel.json`):** Aplikasi **React + Vite** berbasis browser murni (tanpa backend berbayar, siap deploy langsung ke Vercel).
> - **Subfolder (`backend/`, `frontend/`, `DATA/`, `render.yaml`):** Implementasi sebelumnya berbasis **FastAPI + Next.js** (dokumentasinya dipertahankan di bagian bawah README ini).

## Tujuan Akademik

- Memodelkan masalah penjadwalan tenaga medis rumah sakit sebagai dua *conflict graph* terpisah (Dokter dan Perawat).
- Mengimplementasikan algoritma pewarnaan graf **Greedy Largest Degree First (Welsh-Powell)** dengan validasi seluruh *hard constraint* secara jujur (tanpa memaksakan penugasan yang melanggar aturan).
- Menyediakan visualisasi graf konflik interaktif dan audit verifikasi constraint agar proses pewarnaan graf mudah dijelaskan saat presentasi akademik.

> **Catatan Heuristik:** Algoritma *Greedy Largest Degree First (Welsh-Powell)* merupakan pendekatan heuristik yang efisien dan deterministik, namun **tidak selalu menjamin solusi optimal global**. Jika tidak ada kandidat staf yang memenuhi seluruh constraint pada suatu vertex, posisi tersebut ditandai sebagai `UNFILLED`.

## Teknologi (React + Vite — Root App)

- **React 19** + **JavaScript (ES Modules)**
- **Vite 6** (bundler & dev server)
- **CSS** (custom design system — Modern Healthcare Administration Dashboard, font Inter)
- **React Flow (`@xyflow/react`)** untuk visualisasi *conflict graph* interaktif
- **PapaParse** untuk pembacaan dan validasi dataset CSV secara dinamis
- **Lucide React** untuk ikon antarmuka
- **LocalStorage** untuk menyimpan hasil penjadwalan sementara dan log aktivitas
- **Vercel** untuk deployment statis tanpa backend berbayar

## Struktur Folder (React + Vite — Root App)

```text
graph_/
├── public/
│   └── data/
│       ├── staff.csv
│       ├── staff_qualifications.csv
│       ├── shift_requirements.csv
│       ├── availability.csv
│       ├── scheduling_rules.csv
│       └── README.md
├── src/
│   ├── algorithms/
│   │   └── greedyColoring.js      # Pembentukan graf, Welsh-Powell, evaluasi constraint & audit
│   ├── components/
│   │   ├── Charts.jsx             # Donut & stacked bar chart SVG
│   │   ├── ConfirmDialog.jsx      # Dialog konfirmasi tindakan penting (Reset)
│   │   ├── ConflictGraphNode.jsx  # Custom node React Flow
│   │   ├── Sidebar.jsx            # Navigasi sidebar forest green
│   │   ├── Toast.jsx              # Notifikasi status
│   │   └── Topbar.jsx             # Header aplikasi & status penjadwalan
│   ├── hooks/
│   │   └── useSchedulerData.js    # State dataset, eksekusi algoritma & LocalStorage
│   ├── pages/
│   │   ├── OverviewDashboard.jsx  # Ringkasan KPI, grafik & aktivitas terakhir
│   │   ├── ShiftSchedule.jsx      # Tabel jadwal, filter, Generate/Reset/Export CSV
│   │   ├── ConflictGraph.jsx      # Graf interaktif Dokter & Perawat (React Flow)
│   │   ├── StaffManagement.jsx    # Direktori 45 staf, kualifikasi & matriks ketersediaan
│   │   ├── ShiftRequirements.jsx  # Tabel kebutuhan posisi per tanggal, unit, shift
│   │   └── AlgorithmAnalysis.jsx  # Penjelasan akademik, statistik graf & log langkah
│   ├── styles/
│   │   ├── variables.css
│   │   ├── global.css
│   │   ├── charts.css
│   │   └── graph.css
│   ├── utils/
│   │   ├── colors.js
│   │   ├── csvLoader.js
│   │   ├── dateTime.js
│   │   ├── exportCsv.js
│   │   └── storage.js
│   ├── App.jsx
│   └── main.jsx
├── index.html
├── package.json
├── vercel.json
├── vite.config.js
└── README.md
```

## Dataset

Seluruh dataset berada di `public/data/` dan merupakan **data sintetis untuk demonstrasi akademik** (bukan data rumah sakit nyata atau data pasien):

- **Periode:** 4–10 Januari 2027 (7 hari)
- **Total staf:** 45 orang (15 Dokter, 30 Perawat)
- **Unit:** IGD, ICU, Rawat Inap
- **Shift:**
  - Pagi: `07:00–15:00`
  - Sore: `15:00–23:00`
  - Malam: `23:00–07:00` hari berikutnya
- **Kebutuhan:** 63 posisi Dokter + 126 posisi Perawat = **189 posisi penugasan**

Lima file CSV dibaca secara dinamis melalui PapaParse dengan validasi skema kolom:
1. `staff.csv`
2. `staff_qualifications.csv`
3. `shift_requirements.csv`
4. `availability.csv`
5. `scheduling_rules.csv`

## Konsep Graph Coloring

Aplikasi membangun **dua conflict graph terpisah** agar himpunan kandidat dokter dan perawat tidak pernah tercampur:

1. **Doctor Conflict Graph** (63 vertex)
2. **Nurse Conflict Graph** (126 vertex)

Pemodelan:
- **Vertex (`V`):** Satu posisi penugasan individu hasil ekspansi `required_count` (contoh: `Dokter – IGD – 4 Jan – Pagi – Slot 1`).
- **Edge (`E`):** Menghubungkan dua vertex dalam graf profesi yang sama apabila interval waktu aktualnya bertumpang tindih (`u.start < v.end && v.start < u.end`). Shift malam dihitung hingga hari berikutnya.
- **Color (`C`):** Identitas staf (`staff_id`) yang ditugaskan. Warna yang sama boleh dipakai pada dua vertex yang tidak bertetangga, tetapi tidak boleh pada dua vertex yang terhubung edge konflik.

## Algoritma Greedy Largest Degree First (Welsh-Powell)

Diimplementasikan di `src/algorithms/greedyColoring.js`:

1. Membaca `shift_requirements.csv`.
2. Mengembangkan setiap `required_count` menjadi vertex individu (slot 1..n).
3. Memisahkan vertex **Dokter** dan **Perawat**.
4. Membentuk edge berdasarkan konflik tumpang tindih tanggal dan waktu aktual.
5. Menghitung degree `d(v)` setiap vertex.
6. Mengurutkan vertex dari degree tertinggi ke terendah (tie-break kronologis deterministik).
7. Mengevaluasi kandidat staf terhadap seluruh constraint:
   - Profesi sesuai
   - Kualifikasi unit (utama atau sekunder)
   - Ketersediaan (`is_available = True`)
   - Tidak memiliki jadwal bertumpang tindih (konflik warna graf)
   - Memenuhi `min_rest_hours` (11 jam)
   - Tidak melebihi `max_shifts_per_week` (5 shift)
   - Tidak melebihi `max_consecutive_days` (5 hari berturut-turut)
8. Memilih kandidat *feasible* dengan beban penugasan paling sedikit (prioritas unit utama, tie-break `staff_id`).
9. Menetapkan `staff_id` sebagai warna vertex, atau `UNFILLED` jika tidak ada kandidat valid.
10. Melakukan audit verifikasi independen terhadap seluruh hasil penugasan.

## Cara Instalasi & Menjalankan Lokal (React + Vite)

Pastikan Node.js (v18 atau lebih baru) telah terpasang.

```bash
npm install
npm run dev
```

Aplikasi akan berjalan secara lokal pada `http://localhost:5173`.

## Cara Build Produksi (React + Vite)

```bash
npm run build
npm run preview
```

Output produksi akan dihasilkan di folder `dist/`.

## Deployment ke Vercel (React + Vite)

Project ini sudah dilengkapi `vercel.json` sehingga siap di-deploy ke Vercel tanpa konfigurasi tambahan:

1. Push repository ke GitHub (`https://github.com/strella12/graph_`).
2. Masuk ke dashboard [Vercel](https://vercel.com), pilih **Add New → Project**.
3. Import repository `strella12/graph_`.
4. Pastikan pengaturan build terdeteksi sebagai:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Klik **Deploy**.

Seluruh file CSV di `public/data/` akan ikut tersaji secara statis dan tidak melalui rewrite SPA (`vercel.json` mengecualikan `/data/*`).

---

# HospitalShiftScheduler (Arsip Versi FastAPI + Next.js)

Sistem penjadwalan shift tenaga medis rumah sakit (**Dokter** dan **Perawat**) berbasis web yang menerapkan algoritma **Greedy Graph Coloring** secara manual (tanpa OR-Tools maupun library optimasi eksternal), dilengkapi visualisasi graf konflik interaktif dengan **React Flow** dan analitik dengan **Recharts**.

> **Disclaimer Data Sintetis:** Seluruh file CSV di dalam folder [`DATA/`](DATA/) merupakan data sintetis untuk keperluan demonstrasi akademik, bukan data rumah sakit nyata dan bukan data pasien.

---

## Fitur Utama

1. **Pewarnaan Graf Manual (Pure Python)**
   - **Dua conflict graph terpisah**:
     - `Dokter`: **63 simpul**, **414 edge** (15 warna: `D001`–`D015`).
     - `Perawat`: **126 simpul**, **1.719 edge** (30 warna: `N001`–`N030`).
   - Tiga varian heuristik pengurutan simpul:
     - **Welsh-Powell (Largest Degree First)** dengan *scarcity tie-breaking*.
     - **DSATUR (Degree of Saturation)**.
     - **MRV Greedy (Smallest Available Domain First)**.
   - Tiga strategi pemilihan warna (`staff_id`): `balanced`, `primary_first`, `lexicographic`.
   - Jika tidak ada staf feasible tanpa melanggar aturan, slot **jujur ditandai `Unfilled`** lengkap dengan alasan penolakan kandidat.
2. **Visualisasi Graf Interaktif (React Flow)**
   - Filter berdasarkan profesi (`Dokter` / `Perawat`), rentang tanggal (`2 hari`, `7 hari`, atau tanggal spesifik), unit (`IGD`, `ICU`, `Rawat Inap`), dan tipe edge (`overlap`, `back_to_back`, `rest_violation`).
   - **Simulasi Step-by-Step Playback** (`Play/Pause`, `Prev/Next`, `Slider`) untuk memperagakan proses pewarnaan satu simpul demi satu simpul saat presentasi akademik.
   - **Inspektor Simpul**: menampilkan degree, saturation degree, warna terlarang dari tetangga, alasan keputusan greedy, dan ringkasan kandidat ditolak per constraint.
3. **Jadwal Shift (Matriks & Tabel) + Export CSV**
   - Tampilan kalender matriks per unit × shift × tanggal maupun tabel detail dengan pencarian dan filter lengkap.
4. **Analitik Beban Kerja & Keadilan (Recharts)**
   - Cakupan shift harian, penempatan unit utama vs sekunder, distribusi shift Pagi/Sore/Malam per staf, serta statistik fairness (`min`, `max`, `mean`, `std`).
5. **Validator Independen (9 Pengecekan)**
   - Memverifikasi kesesuaian profesi, kualifikasi unit, ketersediaan/cuti, tanpa shift overlap, jeda istirahat minimum (≥ 11 jam), batas shift mingguan (≤ 5), batas hari beruntun (≤ 5), *proper graph coloring*, dan kelengkapan 189 posisi.
6. **Eksperimen What-If**
   - Panel parameter untuk menguji perubahan aturan secara langsung (misalnya menurunkan `max_shifts_per_week` menjadi `4` atau mematikan *rest edge* di graf) dan tombol **Reset Default CSV**.

---

## Struktur Proyek (FastAPI + Next.js)

```text
HospitalShiftScheduler/
├── DATA/                           # Dataset sintetis asli (tidak dimodifikasi)
│   ├── staff.csv                   # 45 staf (15 dokter, 30 perawat)
│   ├── staff_qualifications.csv    # Kualifikasi unit utama & sekunder
│   ├── availability.csv            # 945 catatan ketersediaan (76 tidak tersedia)
│   ├── shift_requirements.csv      # 126 baris kebutuhan -> 189 slot
│   └── scheduling_rules.csv        # Parameter aturan default
│
├── backend/
│   ├── main.py                     # FastAPI server & REST endpoints
│   ├── requirements.txt
│   ├── Procfile
│   ├── verify_engine.py            # Skrip verifikasi hasil & kombinatorik
│   ├── algorithms/
│   │   ├── graph.py                # Struktur data ConflictGraph & klasifikasi edge
│   │   └── greedy_coloring.py      # Welsh-Powell, DSATUR, MRV Greedy manual
│   └── services/
│       ├── data_loader.py          # Parser CSV berbasis Pandas (mendukung DATA/ & data/)
│       ├── scheduler.py            # Orkestrasi graf, pewarnaan, analitik, benchmark
│       └── validator.py            # Validator independen 9 aturan
│
├── frontend/
│   ├── app/                        # Next.js App Router (layout, globals, page)
│   ├── components/                 # Dashboard, React Flow Graph, Matrix, Workload, Validator, Compare, Docs
│   ├── lib/                        # API client & palet warna
│   ├── package.json
│   └── .env.example
│
├── render.yaml                     # Konfigurasi deployment backend di Render
└── README.md
```

---

## Pemodelan Conflict Graph $G = (V, E)$

Dengan 7 hari × 3 shift (Pagi `07:00–15:00`, Sore `15:00–23:00`, Malam `23:00–07:00+1`) terdapat **21 slot waktu** berdurasi 8 jam:

- **Overlap** ($|t_i - t_j| = 0$): waktu bertumpang tindih.
- **Back-to-back** ($|t_i - t_j| = 1$): jeda 0 jam (&lt; 11 jam).
- **Rest violation** ($|t_i - t_j| = 2$): jeda 8 jam (&lt; 11 jam).

| Graf | Simpul $\|V\|$ | Overlap | Back-to-back | Rest &lt;11j | Total Edge $\|E\|$ | Degree (min/max) |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Dokter** (3/slot) | 63 | 63 | 180 | 171 | **414** | 8 / 14 |
| **Perawat** (6/slot) | 126 | 315 | 720 | 684 | **1.719** | 17 / 29 |

---

## Hasil Benchmark pada Dataset Default

| Varian Algoritma | Terisi | Hard Error | Match Unit Utama | Std Beban (D / N) | Waktu |
| --- | :---: | :---: | :---: | :---: | :---: |
| Welsh-Powell + Balanced | 189/189 (100%) | 0 | 68.8% | 0.54 / 0.48 | ~30 ms |
| Welsh-Powell + Primary First | 189/189 (100%) | 0 | 90.0% | 0.54 / 0.83 | ~28 ms |
| Welsh-Powell + Lexicographic | 189/189 (100%) | 0 | 55.0% | 1.38 / 1.30 | ~26 ms |
| DSATUR + Balanced | 189/189 (100%) | 0 | 83.6% | 0.40 / 0.48 | ~55 ms |
| DSATUR + Primary First | 189/189 (100%) | 0 | 90.5% | 0.40 / 0.83 | ~57 ms |
| MRV (Smallest Domain) + Balanced | 189/189 (100%) | 0 | 78.8% | 0.40 / 0.40 | ~833 ms |

Uji stres (`max_shifts_per_week = 4`): terisi **178/189**, **11 `Unfilled`**, **0 hard error** (tidak ada aturan yang dilanggar diam-diam).

---

## Menjalankan di Lokal (FastAPI + Next.js)

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt

# Verifikasi algoritma langsung di terminal (opsional)
python verify_engine.py

# Jalankan server API
uvicorn main:app --reload --port 8000
```

API aktif di `http://localhost:8000` (Swagger UI di `http://localhost:8000/docs`).

### 2. Frontend (Next.js)

Buka terminal baru (pastikan Node.js 18+ terpasang):

```bash
cd frontend
cp .env.example .env.local
# Pastikan isi .env.local:
# NEXT_PUBLIC_API_URL=http://localhost:8000

npm install
npm run dev
```

Buka `http://localhost:3000`.

---

## Deployment (FastAPI + Next.js)

### A. Push ke GitHub (`https://github.com/strella12/graph_.git`)

```bash
git init
git add .
git commit -m "Build HospitalShiftScheduler with Greedy Graph Coloring, FastAPI, and Next.js"
git branch -M main
git remote add origin https://github.com/strella12/graph_.git
git push -u origin main
```

### B. Deploy Backend ke Render

1. Login ke [Render](https://render.com) → **New +** → **Blueprint** (atau **Web Service**).
2. Hubungkan repository `strella12/graph_`.
3. Jika memilih Blueprint, file [`render.yaml`](render.yaml) otomatis terdeteksi.
   Jika manual (Web Service):
   - **Root Directory**: *(kosongkan / root repo)*
   - **Runtime**: `Python 3`
   - **Build Command**: `pip install -r backend/requirements.txt`
   - **Start Command**: `uvicorn main:app --app-dir backend --host 0.0.0.0 --port $PORT`
   - **Env Var**: `ALLOWED_ORIGINS` = `https://<nama-app-vercel>.vercel.app` (atau `*` saat uji coba awal).
4. Catat URL backend Render, contoh: `https://hospital-shift-scheduler-api.onrender.com`.

### C. Deploy Frontend ke Vercel

1. Login ke [Vercel](https://vercel.com) → **Add New Project** → pilih repo `strella12/graph_`.
2. Set **Root Directory** ke `frontend`.
3. Tambahkan **Environment Variable**:
   - `NEXT_PUBLIC_API_URL` = `https://<url-render-kamu>.onrender.com` *(tanpa trailing slash `/`)*
4. Klik **Deploy**.
5. Setelah live, opsional perketat `ALLOWED_ORIGINS` di Render menjadi domain Vercel kamu.

---

## API Endpoints

| Method | Endpoint | Deskripsi |
| --- | --- | --- |
| `GET` | `/api/health` | Status kesehatan API |
| `GET` | `/api/dataset/summary` | Ringkasan metadata dataset & aturan |
| `GET` | `/api/dataset/staff` | Daftar 45 staf & kualifikasi unit |
| `GET` | `/api/dataset/availability` | Data ketersediaan (`?only_unavailable=true`) |
| `GET` | `/api/dataset/requirements` | 126 baris kebutuhan shift |
| `GET` | `/api/schedule/default` | Hasil penjadwalan default (Welsh-Powell Balanced) |
| `POST` | `/api/schedule/generate` | Generate jadwal dengan algoritma & parameter kustom |
| `GET` | `/api/schedule/compare` | Benchmark 6 kombinasi heuristik |
| `GET` | `/api/schedule/export` | Unduh hasil penjadwalan sebagai file CSV |

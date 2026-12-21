# graph_
Final Project Matematika Diskrit - Graph Aplication

---

# Hospital Shift Scheduler

**Hospital Shift Scheduler** adalah aplikasi web penjadwalan shift dokter dan perawat rumah sakit yang menerapkan konsep **Graph Coloring** menggunakan algoritma heuristik **Greedy Largest Degree First (Welsh-Powell)**.

Project ini dikembangkan sebagai **Final Project mata kuliah Matematika Diskrit (MATDIS)**.

## Tujuan Akademik

- Memodelkan masalah penjadwalan tenaga medis rumah sakit sebagai dua *conflict graph* terpisah (Dokter dan Perawat).
- Mengimplementasikan algoritma pewarnaan graf **Greedy Largest Degree First (Welsh-Powell)** dengan validasi seluruh *hard constraint* secara jujur (tanpa memaksakan penugasan yang melanggar aturan).
- Menyediakan visualisasi graf konflik interaktif dan audit verifikasi constraint agar proses pewarnaan graf mudah dijelaskan saat presentasi akademik.

> **Catatan Heuristik:** Algoritma *Greedy Largest Degree First (Welsh-Powell)* merupakan pendekatan heuristik yang efisien dan deterministik, namun **tidak selalu menjamin solusi optimal global**. Jika tidak ada kandidat staf yang memenuhi seluruh constraint pada suatu vertex, posisi tersebut ditandai sebagai `UNFILLED`.

## Teknologi

- **React 19** + **JavaScript (ES Modules)**
- **Vite 6** (bundler & dev server)
- **CSS** (custom design system — Modern Healthcare Administration Dashboard, font Inter)
- **React Flow (`@xyflow/react`)** untuk visualisasi *conflict graph* interaktif
- **PapaParse** untuk pembacaan dan validasi dataset CSV secara dinamis
- **Lucide React** untuk ikon antarmuka
- **LocalStorage** untuk menyimpan hasil penjadwalan sementara dan log aktivitas
- **Vercel** untuk deployment statis tanpa backend berbayar

## Struktur Folder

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

## Cara Instalasi & Menjalankan Lokal

Pastikan Node.js (v18 atau lebih baru) telah terpasang.

```bash
npm install
npm run dev
```

Aplikasi akan berjalan secara lokal pada `http://localhost:5173`.

## Cara Build Produksi

```bash
npm run build
npm run preview
```

Output produksi akan dihasilkan di folder `dist/`.

## Deployment ke Vercel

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

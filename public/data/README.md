# HospitalShiftScheduler — Synthetic Dataset

Seluruh data dalam folder ini adalah **data sintetis** untuk proyek akademik, bukan data rumah sakit nyata dan bukan data pasien.

## Cakupan
- Periode: 4–10 Januari 2027 (7 hari)
- Unit: IGD, ICU, Rawat Inap
- Shift: Pagi (07:00–15:00), Sore (15:00–23:00), Malam (23:00–07:00 hari berikutnya)
- Staf: 15 dokter dan 30 perawat
- Kebutuhan per unit per shift: 1 dokter + 2 perawat
- Total kebutuhan: 63 slot dokter + 126 slot perawat = 189 posisi penugasan

## File
- `staff.csv`: identitas staf, profesi, unit utama, batas shift mingguan, batas hari berturut-turut, dan jeda istirahat minimum.
- `staff_qualifications.csv`: unit tempat staf memenuhi kualifikasi. Setiap staf memiliki unit utama dan satu unit sekunder.
- `shift_requirements.csv`: jumlah staf yang dibutuhkan untuk setiap tanggal, unit, shift, dan profesi.
- `availability.csv`: ketersediaan staf untuk kombinasi tanggal dan shift.
- `scheduling_rules.csv`: aturan dan parameter demonstrasi.

## Graph modeling yang disarankan
Buat **dua conflict graph terpisah**: satu untuk dokter dan satu untuk perawat.
- Vertex: satu posisi yang harus diisi (misalnya Dokter–IGD–2027-01-04–PAGI–slot 1).
- Edge: dua posisi yang waktunya bertumpang tindih dan tidak boleh diisi oleh staf yang sama.
- Color: staff_id yang ditugaskan ke vertex tersebut.

Penting: dokter dan perawat memiliki kumpulan staf yang memenuhi syarat berbeda, jadi jangan menggunakan satu kumpulan warna/staf yang sama untuk keduanya.

## Catatan implementasi
Greedy Graph Coloring dapat mengurutkan vertex berdasarkan degree tertinggi terlebih dahulu (Welsh–Powell / Largest Degree First), lalu memilih staf yang:
1. profesinya sesuai,
2. memenuhi kualifikasi unit,
3. tersedia pada tanggal dan shift,
4. tidak memiliki penugasan yang overlap atau melanggar jeda istirahat minimum,
5. belum melewati batas shift mingguan.

Karena ini demonstrasi akademik, aplikasi harus menampilkan posisi yang tidak terisi sebagai `Unfilled` jika tidak ada staf feasible. Jangan diam-diam melanggar constraint demi membuat jadwal terlihat penuh.

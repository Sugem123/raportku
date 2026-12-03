# Audit Fitur Aplikasi Referensi — Raport Kita

- **Target Audit:** `https://raportkitabersama.pages.dev/`
- **Artefak Diinspeksi (Read-Only):**
  - `index.html`
  - `assets/index-Ci8bgBsf.js` (3.25 MB)
  - `assets/index-B5CxcwVE.css` (172.6 KB)
  - `manifest.webmanifest`
- **Metode:** Inspeksi statis read-only terhadap HTML, manifest, dan bundle JS/CSS (tanpa menulis/mengubah data ke Firestore live site).

---

## 1. Peta Modul & Sub-Fitur

Aplikasi referensi adalah SPA React + Vite + Tailwind CSS + SheetJS (`xlsx`) + jsPDF/html2canvas + Firebase/Firestore (untuk aktivasi/telemetri/feedback) dengan penyimpanan data utama di `localStorage` per profil guru.

| No | ID Tab / Modul | Label Menu | Sub-Fitur Utama |
|---|---|---|---|
| 0 | `WelcomeScreen` | Layar Awal / Profil Guru | Multi-profil guru lokal, pilih jenjang (`SD / MI`, `SMP / MTs`), tingkat kelas & fase, rombel, PIN keamanan profil (opsional), edit nama guru, hapus profil, status aktivasi. |
| 1 | `beranda` | Beranda | Hero banner sekolah (3 preset bawaan + upload foto kustom JPG/PNG/WEBP), **Progres Pengerjaan Raport / Kesiapan Cetak** (6 indikator berbobot total 100%), **Grafik Capaian Siswa** (`StudentAchievementChartView`: grafik nilai akhir per mapel per siswa + perbandingan rata-rata seluruh siswa, urut peringkat/nama). |
| 2 | `identitas` | Identitas Sekolah | Profil sekolah, logo sekolah (opsional), kelas/fase (A–F), semester, tahun pelajaran, tempat & tanggal raport, wali kelas & kepala sekolah (nama + NIP), toggle tampilkan kokurikuler di raport, **Tema & Warna Sekolah** (Dark/Light mode + 7 preset warna + custom hex dengan auto-kontras WCAG), **Cadangan & Pulihkan Data** (Export/Import JSON, Auto-Backup lokal maks 5 snapshot, Reset ke data contoh). |
| 3 | `siswa` | Data Siswa | CRUD biodata lengkap siswa (23 field), pas foto 3×4 (opsional), **Import Excel (.xlsx/.xls/.csv)** dengan deteksi duplikat NISN (lewati / timpa / reset), **Unduh Template Excel (.xlsx)** 2 sheet (`Data Siswa` + `Petunjuk Pengisian`). |
| 4 | `mapel` | Mata Pelajaran | CRUD mata pelajaran (kode singkat, nama mapel, KKM 50–95), opsi cepat tambah Muatan Lokal Daerah (`Bahasa Makassar` / `BMAK`). |
| 5 | `tp` | TP (Tujuan Pembelajaran) | CRUD TP per mapel (kode TP, deskripsi), filter per mapel, **Bank TP Kurikulum Merdeka 2026 (Offline)** dengan pencarian kata kunci, filter mapel/semester, dan tombol "Pakai Semua". |
| 6 | `nilai` | Input Nilai | Input nilai per mapel: nilai tiap TP, Nilai UTS, Nilai UAS; hitung otomatis Rata-rata TP, Nilai Akhir, Predikat, Ketuntasan, dan Deskripsi Capaian; **Copy-Paste langsung dari Excel (`Ctrl+V`)**, navigasi sel keyboard (`← ↑ → ↓ / Enter`), validasi rentang 0–100, modal edit manual deskripsi capaian. |
| 7 | `leger` | Leger Nilai | Tabel rekap baca-saja seluruh mapel, jumlah nilai, rata-rata, predikat, peringkat kelas, status ketuntasan KKM; ringkasan statistik kelas; urutkan (Peringkat / Nama A–Z / NIS); **Export Excel (.xlsx)** 2 sheet (`Leger Nilai` + `Ringkasan & Mapel`) dan **Export CSV**. |
| 8 | `ekskul` | Ekstrakurikuler, Kehadiran, dan Catatan Wali Kelas | Kelola kegiatan ekstrakurikuler per siswa (nama kegiatan, predikat `Sangat Baik`/`Baik`/`Cukup`, keterangan), rekap ketidakhadiran (`Sakit`, `Izin`, `Tanpa Keterangan`, total otomatis), dan Catatan Wali Kelas (manual atau generator otomatis). |
| 9 | `kokurikuler` | Penilaian Kokurikuler | 5 sub-tab: (1) **8 Dimensi Profil Lulusan**, (2) **Data Kegiatan**, (3) **Input Penilaian Siswa**, (4) **Deskripsi Capaian**, (5) **Cetak Rapor Kokurikuler**. |
| 10 | `raport` | Cetak Laporan | 3 sub-tab A4: (1) **Cetak Sampul Raport**, (2) **Cetak Identitas Peserta Didik**, (3) **Cetak Laporan Hasil Belajar** (2 halaman/siswa, cetak printer `Ctrl+P` atau ekspor PDF). |
| 11 | `sertifikat` | Cetak Sertifikat | Sertifikat peringkat siswa A4 Lanskap (3 Besar / 5 Besar / 10 Besar / Semua), 4 template desain (`Emas Klasik`, `Biru Akademik`, `Zamrud Merdeka`, `Minimalis Elegan`), kustomisasi judul & kalimat pengantar, cetak / ekspor PDF. |
| 12 | `penerima` | Cetak Nama Penerima Raport | Daftar hadir & tanda terima pengambilan raport tabel 4 kolom (`Nomor`, `Nama Siswa`, `Penerima Raport`, `Tanda Tangan` zig-zag kiri-kanan), auto-isi dari nama orang tua, cetak A4. |
| 13 | `admin` | Panel Aktivasi Admin | *(Khusus admin)* Kelola kode aktivasi, permintaan aktivasi guru, info rekening/DANA, feedback pengguna, telemetri PWA. |
| 14 | `pengembang` | Informasi Pengembang | Profil pengembang, catatan rilis (`ReleaseNotesModal`), tombol bagikan tautan (`ShareAppLinkButton`), kirim masukan. |
| — | PWA & Utilitas | Global | `manifest.webmanifest` (`standalone`), `PWAInstallButton`, `OfflineIndicator`, `ThemeToggleButton`, `ErrorBoundary`, `ConfirmDeleteModal`, `IncompleteStudentIdModal`. |

---

## 2. Detail Teknis Tiap Modul

### 2.1 Identitas Sekolah & Pengaturan (`SettingsView`)
- **Field Identitas Sekolah (`CT`):**
  - `schoolName` (Nama Sekolah)
  - `npsn` (NPSN)
  - `address` (Alamat Sekolah)
  - `city` (Kota / Kabupaten)
  - `schoolLogo` (Logo Sekolah opsional, base64/dataUrl)
  - `academicYear` (Tahun Pelajaran, mis. `2026/2027`)
  - `semester` (`Ganjil` | `Genap`)
  - `className` (Kelas / Rombel, mis. `V-A`)
  - `fase` (`A`–`F`: Fase A Kelas 1–2 SD/MI, Fase B Kelas 3–4 SD/MI, Fase C Kelas 5–6 SD/MI, Fase D Kelas 7–9 SMP/MTs, Fase E Kelas 10 SMA/MA/SMK, Fase F Kelas 11–12 SMA/MA/SMK)
  - `reportPlace` (Tempat Penerimaan Raport)
  - `reportDate` (Tanggal Penerimaan Raport)
  - `homeroomTeacher` (Nama Wali Kelas) & `homeroomNip` (NIP Wali Kelas)
  - `principalName` (Nama Kepala Sekolah) & `principalNip` (NIP Kepala Sekolah)
  - `showKokurikulerInRaport` (boolean, default `true`)
- **Tema & Warna (`raport_kita_theme_v1`, `raport_kita_accent_v1`):**
  - Mode: `dark` (default) / `light`.
  - 7 preset warna: `kemendikbud` (`#1d4ed8`/`#6366f1`), `madrasah` (`#047857`/`#10b981`), `garuda` (`#be123c`/`#f43f5e`), `bahari` (`#0369a1`/`#0ea5e9`), `tosca` (`#0f766e`/`#14b8a6`), `ungu` (`#6d28d9`/`#8b5cf6`), `jingga` (`#c2410c`/`#f97316`), plus `custom` hex dengan penyesuaian kontras WCAG otomatis (`>= 4.5:1`).
- **Backup & Auto-Backup (`eraport_auto_backup_settings_v1`, `eraport_auto_backup_ws_v1_<id>`):**
  - Export/Import JSON seluruh workspace.
  - Auto-Backup lokal otomatis menyimpan maksimal `5` snapshot per profil dengan pilihan interval `30 detik`, `1 menit` (default), atau `5 menit`. Snapshot identik tidak diduplikasi kecuali dipicu manual.

### 2.2 Progres Kesiapan Cetak di Beranda (`g6`)
Bobot total 100% dari 6 komponen:
1. **Identitas Sekolah & Pengesahan (15%):** 12 field wajib terisi.
2. **Data Siswa (15%):** `name`, `gender` (`L`/`P`), dan minimal satu nama orang tua/wali terisi.
3. **Mapel & Tujuan Pembelajaran (15%):** `name` & `code` (40%) + minimal 1 TP (60%).
4. **Nilai Akademik & Deskripsi (30%):** nilai akhir terisi (50%) + deskripsi kustom atau seluruh TP terisi (50%).
5. **Ekskul, Kehadiran & Catatan (15%):** `teacherNote` (60%) + `extracurriculars.length > 0` (40%), dikali `0.8` jika `attendance` (`sakit`, `izin`, `alpha`) belum lengkap.
6. **Penilaian Kokurikuler (10%):** otomatis 100% jika `showKokurikulerInRaport === false`; jika aktif, dihitung dari cakupan penilaian siswa pada kegiatan semester berjalan.

### 2.3 Data Siswa & Format Excel (`StudentsView`)
- **Field Data Siswa (`k9`):**
  - Identitas pokok: `name` (wajib), `nickname` (dipakai di kalimat deskripsi raport), `nis`, `nisn`, `gender` (`L`/`P`), `religion` (`Islam`, `Kristen`, `Katolik`, `Hindu`, `Buddha`, `Konghucu`), `birthPlace`, `birthDate`, `previousEducation`, `address`, `photo` (Pas Foto 3×4 opsional).
  - Orang tua: `fatherName`, `motherName`, `fatherJob`, `motherJob`, `parentStreet`, `parentVillage`, `parentDistrict`, `parentCity`, `parentProvince` (plus fallback `parentName`).
  - Wali (opsional): `guardianName`, `guardianJob`, `guardianAddress`.
- **Format Kolom Template & Import Excel (.xlsx) — 23 Kolom (`v9`):**
  1. `No`
  2. `Nama Lengkap Siswa *`
  3. `Nama Panggilan`
  4. `NISN` (format teks `@`)
  5. `NIS` (format teks `@`)
  6. `Tempat Lahir`
  7. `Tanggal Lahir`
  8. `Jenis Kelamin (L/P)`
  9. `Agama`
  10. `Pendidikan Sebelumnya`
  11. `Alamat Siswa`
  12. `Nama Ayah`
  13. `Nama Ibu`
  14. `Pekerjaan Ayah`
  15. `Pekerjaan Ibu`
  16. `Jalan (Alamat Ortu)`
  17. `Kelurahan / Desa`
  18. `Kecamatan`
  19. `Kabupaten / Kota`
  20. `Provinsi`
  21. `Nama Wali`
  22. `Pekerjaan Wali`
  23. `Alamat Wali`
  - Template `.xlsx` menyertakan 2 baris contoh + baris kosong s.d. no 50, serta sheet kedua `Petunjuk Pengisian`.

### 2.4 Mata Pelajaran, TP & Bank TP Offline (`SubjectsView`, `TpView`)
- **Field Mapel:** `id`, `code` (kode singkat untuk kolom leger), `name`, `kkm` (rentang `50–95`, default `75`), `tps[]` (`id`, `code`, `description`).
- **Bank TP Offline:** Dataset lokal berisi TP Kurikulum Merdeka 2026 tanpa frasa "siswa mampu", dengan metadata `id`, `fase`, `kelas`, `semester`, `subjectCategory`, `elemen`, `description`, `keywords[]`.

### 2.5 Rumus Perhitungan Nilai, Predikat, Peringkat & Deskripsi Otomatis
1. **Rata-rata TP (`C3`):**
   $$\text{Rata-rata TP} = \frac{\sum \text{Nilai TP terisi}}{\text{Jumlah TP terisi}}$$
2. **Nilai Akhir Mapel (`w3`):**
   Rata-rata aritmetika dari komponen yang terisi di antara `[Rata-rata TP, Nilai UTS, Nilai UAS]`, dibulatkan ke bilangan bulat terdekat dan di-clamp `[0, 100]`:
   $$\text{Nilai Akhir} = \text{clamp}\left(\text{round}\left(\frac{\sum \text{komponen terisi}}{\text{jumlah komponen terisi}}\right), 0, 100\right)$$
   *(Jika belum ada TP/UTS/UAS, fallback ke `student.grades[subjectId]`.)*
3. **Predikat (`x3` & `S3`):**
   Dengan $k = \text{clamp}(\text{KKM}, 50, 95)$ dan interval $r = \frac{100 - k}{3}$:
   - `A` (*Sangat Baik*): $\text{nilai} \ge 100 - r$
   - `B` (*Baik*): $\text{nilai} \ge 100 - 2r$
   - `C` (*Cukup*): $\text{nilai} \ge k$
   - `D` (*Perlu Bimbingan*): $\text{nilai} < k$
4. **Rata-rata & Peringkat Siswa (`j3`):**
   - `totalScore` = jumlah nilai akhir seluruh mapel yang sudah dinilai.
   - `average` = `totalScore / gradedCount`.
   - `overallPredicate` = `x3(average, rataRataKKMSemuaMapel)`.
   - `passedAllKkm` = semua mapel dinilai (`gradedCount === subjectCount > 0`) dan tidak ada nilai `< kkm`.
   - **Peringkat (`rank`):** Diurutkan menurun berdasarkan `average` (toleransi `1e-4`), tie-breaker `totalScore`. Siswa dengan rata-rata sama mendapat peringkat sama (standard competition ranking: 1, 1, 3). Siswa dengan `gradedCount === 0` mendapat `rank = 0`.
5. **Generator Deskripsi Capaian Mapel (`O3` & `k3`):**
   - Jika ada `customDescriptions[subjectId]`, gunakan teks manual (baris 1 = capaian tertinggi, baris 2+ = perlu bimbingan).
   - Jika otomatis: ambil TP nilai tertinggi (`d`) dan terendah (`f`).
     - Kalimat tertinggi:
       - Jika `d.val >= kkm`: `"Ananda [NamaPanggilan] menunjukkan penguasaan yang [sangat baik/baik/cukup baik] dalam [deskripsi TP huruf awal kecil]."`
       - Jika `d.val < kkm`: `"Ananda [NamaPanggilan] mulai menunjukkan perkembangan dalam [deskripsi TP]."`
     - Kalimat terendah (jika mode `highest-and-lowest`, jumlah TP > 1, `f.tp.id !== d.tp.id`, dan `f.val < d.val || f.val < kkm`):
       - `"Ananda [NamaPanggilan] masih membutuhkan bimbingan dalam [deskripsi TP]."`
6. **Generator Catatan Wali Kelas Otomatis (`A3`):**
   - `gradedCount === 0`: `"Nilai akhir semester sedang dalam proses rekapitulasi."`
   - `passedAllKkm && average >= 88`: `"Selamat atas capaian belajar yang sangat membanggakan (rata-rata X, peringkat Y). Pertahankan semangat belajar dan keteladanan di kelas."`
   - `passedAllKkm`: `"Hasil belajar sudah baik dan seluruh mata pelajaran telah memenuhi KKM dengan rata-rata X. Terus tingkatkan ketekunan pada semester mendatang."`
   - Belum tuntas: `"Ananda menunjukkan potensi yang baik, namun masih perlu pendampingan belajar di rumah dan sekolah pada mata pelajaran [daftar mapel] agar mencapai ketuntasan minimal."`

### 2.6 Format Export Leger Nilai (`N3` & `M3`)
- **Excel (.xlsx) — 2 Sheet:**
  - **Sheet 1 (`Leger Nilai`):**
    - Baris 1: Judul `LEGER NILAI AKHIR SEMESTER - [Nama Sekolah]` (merged)
    - Baris 2: Subjudul `Kelas | Semester | Tahun Ajaran | Wali Kelas` (merged)
    - Baris 4 (Header): `No`, `NIS`, `NISN`, `Nama Siswa`, `L/P`, `[KodeMapel] (KKM [kkm])` (dinamis per mapel), `Jumlah Nilai`, `Rata-Rata`, `Predikat`, `Peringkat`, `Ketuntasan` (`Tuntas KKM` / `Belum Tuntas (...)` / `Belum Lengkap (x/y)`).
  - **Sheet 2 (`Ringkasan & Mapel`):**
    - Informasi kelas, jumlah siswa diekspor, rata-rata kelas, jumlah siswa tuntas seluruh KKM, serta tabel daftar mapel (`Kode Mapel`, `Nama Mata Pelajaran`, `KKM`).
- **CSV:** Kolom sama dengan header Sheet 1, UTF-8 BOM.

### 2.7 Struktur 5 Tab Penilaian Kokurikuler (`kokurikuler/`)
1. **Tab 1 — `DimensiProfilTab` (8 Dimensi Profil Lulusan):**
   - Master 8 dimensi (`D1`–`D8`): `Keimanan dan Ketakwaan kepada Tuhan Yang Maha Esa`, `Kewargaan`, `Penalaran Kritis`, `Kreativitas`, `Kolaborasi`, `Kemandirian`, `Kesehatan`, `Komunikasi`.
   - Tiap dimensi memiliki `kode`, `namaDimensi`, `deskripsi`, `indikator[]`, `isActive`, `urutan`.
2. **Tab 2 — `KegiatanKokurikulerTab` (Data Kegiatan):**
   - CRUD kegiatan kokurikuler: `tema`, `namaKegiatan`, `deskripsi/tujuan`, `tahunPelajaran`, `semester`, `kelas`, `guruPenilai`, dan pilihan **Dimensi Fokus** (dari 8 dimensi).
   - Menyediakan 8 contoh kegiatan inspirasi (saat ini berlabel khusus Sekolah Dasar).
3. **Tab 3 — `InputPenilaianTab` (Input Penilaian Siswa):**
   - Filter berjenjang: Tahun Pelajaran → Semester → Kelas → Kegiatan Kokurikuler.
   - Skala capaian 4 tingkat: `BB` (*Belum Berkembang*), `MB` (*Mulai Berkembang*), `BSH` (*Berkembang Sesuai Harapan*), `SAB` (*Sangat Berkembang*).
   - Fitur **Input Massal** per dimensi, catatan guru opsional per dimensi, dan riwayat perubahan penilaian.
4. **Tab 4 — `DeskripsiCapaianTab` (Deskripsi Capaian):**
   - Menyusun deskripsi capaian kokurikuler otomatis dari dimensi yang dinilai (dimensi non-fokus/tidak dinilai tidak dimasukkan), dengan opsi edit manual per siswa.
5. **Tab 5 — `CetakRaporKokurikulerTab` (Cetak Rapor Kokurikuler A4):**
   - Header resmi `LAPORAN CAPAIAN KOKURIKULER — Penguatan Dimensi Profil Lulusan Peserta Didik`, identitas siswa & sekolah, tabel (`No`, `Dimensi Profil Lulusan`, `Capaian`, `Catatan Guru / Indikator`), kotak `Deskripsi Capaian Peserta Didik`, tanda tangan `Orang Tua / Wali` & `Kepala Sekolah`. Cetak `Ctrl+P` atau ekspor PDF per siswa / satu kelas.

### 2.8 Elemen Cetak (Raport, Sertifikat, Penerima Raport)
- **Cetak Raport (`RaportPrintView`) — 3 Sub-Tab A4 (210 × 297 mm):**
  1. **Sampul Raport:** Pilihan jenjang (`SD`, `MI`, `SMP`, `MTs`, `SMA`, `MA`, `SMK`), pilihan kementerian (`Kemendikbud RI`, `Kemendikdasmen RI`, `Kemendikbudristek RI`, `Kementerian Agama RI`), logo (`Tut Wuri Handayani` atau `Logo Sekolah`), judul `RAPOR PESERTA DIDIK`, kotak `Nama Peserta Didik` & `NISN / NIS`, nama & alamat sekolah.
  2. **Identitas Peserta Didik:** Biodata lengkap siswa, orang tua, wali, bingkai `Pas Foto 3 × 4` (atau foto terunggah), tanda tangan `Kepala Sekolah`.
  3. **Laporan Hasil Belajar (2 halaman/siswa):**
     - Preferensi cetak (`eraport_print_prefs_v1`): jenis font, ukuran font (pt), visibilitas kolom (`No`, `KKM`, `Nilai Akhir`, `Predikat`, `Deskripsi`), mode deskripsi (`highest-and-lowest` vs `highest-only`), tampilkan peringkat (`ya`/`tidak`), tampilkan kokurikuler (`ya`/`tidak`).
     - Bagian: **A. Intrakurikuler** (+ Jumlah Nilai & Rata-Rata), **B. Ekstrakurikuler**, **C. Kokurikuler** (opsional), **D. Ketidakhadiran** (Sakit, Izin, Tanpa Keterangan), **Keputusan Hasil Belajar / Catatan Wali Kelas**, tanda tangan `Orang Tua / Wali`, `Wali Kelas`, dan `Kepala Sekolah`.
- **Cetak Sertifikat (`CertificatePrintView`):**
  - A4 Lanskap, filter peringkat (`3 Besar`, `5 Besar`, `10 Besar`, `Semua`), 4 desain (`Emas Klasik`, `Biru Akademik`, `Zamrud Merdeka`, `Minimalis Elegan`), edit judul & kalimat pengantar, toggle tampilkan rata-rata, tanda tangan Kepala Sekolah & Wali Kelas.
- **Cetak Nama Penerima Raport (`RaportRecipientPrintView`):**
  - A4, tabel 4 kolom (`Nomor`, `Nama Siswa`, `Penerima Raport`, `Tanda Tangan` zig-zag kiri-kanan), auto-isi dari nama orang tua, tanda tangan Kepala Sekolah.

---

## 3. Fitur yang TIDAK Perlu Ditiru & Celah/Kelemahan Referensi

### 3.1 Fitur yang TIDAK Perlu Ditiru
1. **`ActivationModal` & Sistem Lisensi Berbayar 3 Bulan:** Paywall yang memblokir fitur cetak raport/kokurikuler dengan kode aktivasi berbayar (transfer bank/DANA + WhatsApp). Aplikasi kita harus 100% gratis, terbuka, dan langsung bisa cetak tanpa aktivasi.
2. **`AdminActivationView`:** Panel admin untuk generate kode aktivasi, kelola pembayaran, dan export ZIP AI Studio.
3. **Ketergantungan Firebase / Firestore Eksternal:** Telemetri perangkat anonim (`eraport_anon_device_id_v1`), feedback ke Firestore, dan verifikasi kode aktivasi online. Aplikasi kita sebaiknya **100% local-first / offline-first** (IndexedDB / localStorage + Export/Import JSON & Excel) tanpa backend eksternal yang mengikat.

### 3.2 Celah, Kelemahan UX & Keterbatasan Jenjang
1. **Inkonsistensi Jenjang (SD/SMP vs SMA/MA/SMK):**
   - `WelcomeScreen` hanya menyediakan tombol `SD / MI` dan `SMP / MTs`, padahal `SettingsView` (`ST`) dan `RaportPrintView` (`c7`) sudah mendukung `Fase A–F` dan `SMA / MA / SMK`.
   - **Perbaikan untuk aplikasi kita:** Dukung penuh **SD/MI, SMP/MTs, SMA/MA, dan SMK (Fase A–F)** sejak onboarding/profil kelas, termasuk opsi jurusan/program keahlian untuk SMA/SMK.
2. **Bank TP Offline Terbatas Fase A–D & Bias Regional:**
   - Bank TP Offline hanya mencakup Kelas 1–9 (Fase A–D) dan menyertakan Muatan Lokal spesifik (`Bahasa Makassar`).
   - **Perbaikan:** Perluas Bank TP Offline hingga **Fase E & F (Kelas 10–12 SMA/MA/SMK)** dan jadikan Muatan Lokal bersifat generik/dapat dikustomisasi.
3. **Contoh Kegiatan Kokurikuler Terkunci ke "Sekolah Dasar":**
   - `KegiatanKokurikulerTab` melabeli 8 contoh kegiatan khusus SD. Perlu contoh kegiatan lintas jenjang (SD/MI, SMP/MTs, SMA/MA/SMK).
4. **Penyimpanan `localStorage` Rentan Penuh (5–10 MB):**
   - Foto siswa 3×4, logo sekolah, foto hero beranda, dan 5 snapshot auto-backup disimpan sebagai base64 di `localStorage`, yang mudah melebihi kuota browser jika siswa banyak.
   - **Perbaikan:** Gunakan **IndexedDB** (atau kompresi gambar otomatis + IndexedDB) untuk data utama & aset gambar agar kapasitas jauh lebih besar dan aman.
5. **Bobot Nilai Akhir Kaku (Rata-rata Sama Rata):**
   - Rumus `w3` membagi rata `(Rata-rata TP + UTS + UAS) / 3` tanpa opsi bobot kustom (mis. 50% TP, 25% UTS, 25% UAS) yang sering dibutuhkan sekolah berbeda.
   - **Perbaikan:** Sediakan pengaturan bobot nilai (default sama rata, bisa disesuaikan per sekolah/mapel).
6. **Tidak Ada Undo/Redo & Validasi Cetak Massal:**
   - Saat input nilai massal atau hapus data, belum ada riwayat undo cepat selain auto-backup periodik.

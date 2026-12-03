# Deep Audit & Gap Analysis: RaportKu vs Referensi (`raportkitabersama.pages.dev`)

**Tanggal Audit:** 3 Desember 2026  
**Referensi:** `https://raportkitabersama.pages.dev/` (bundle `assets/index-Ci8bgBsf.js`)  
**Target Lokal:** `D:\belajar a.i\raportku\src\`

---

## Ringkasan Eksekutif

Implementasi lokal `RaportKu` sudah memiliki fondasi arsitektur yang solid (multi-profil guru, tema WCAG AA, kalkulasi nilai TP/UTS/UAS, import/export Excel, leger, kokurikuler 5-langkah, dan cetak raport). Namun, dibandingkan dengan aplikasi referensi (`index-Ci8bgBsf.js`), terdapat **gap fungsional dan UX signifikan** di seluruh 8 modul utama—terutama pada:
1. **Input Nilai:** Tidak ada `customDescriptions` per siswa/mapel dan tidak ada `onPaste` langsung di sel tabel (`Ctrl+V` multi-baris/kolom dari Excel).
2. **Data Siswa & Cetak:** Template Excel masih 17 kolom (referensi 23 kolom `v9` + sheet `Petunjuk Pengisian` + format teks `@` untuk NIS/NISN), serta belum ada `IncompleteStudentIdModal` sebelum cetak.
3. **Beranda & Grafik:** Belum ada Hero Banner kustom (preset/upload), Progres Kesiapan Cetak masih 5 item unweighted (referensi 6 indikator berbobot 100% + 3 mode grafik `daftar`/`batang`/`lingkaran`), dan belum ada `StudentAchievementChartView` (grafik per siswa & perbandingan seluruh siswa).
4. **Kokurikuler:** Dimensi belum memiliki `kode` (`D1–D8`), `indikator[]`, `isActive`; belum ada input massal per dimensi, riwayat perubahan penilaian, dan contoh kegiatan inspirasi lintas jenjang.

---

## Audit Detail per Modul

### 1. Beranda (`HomeDashboardView.tsx` vs Referensi)

| Fitur / Aspek | Referensi (`HomeDashboardView.tsx` & `StudentAchievementChartView.tsx`) | Implementasi Lokal (`src/components/HomeDashboardView.tsx`) | Status Gap |
|---|---|---|---|
| **Hero Banner Sekolah** | Mendukung 4 preset gambar (`ceremony`, `flag`, `crest`, `gradient`) + upload foto kustom (resize max 1280×720 JPEG 0.82, simpan di `localStorage` `eraport_home_hero_image_v1`). | Hanya banner teks statis (`section` polos tanpa gambar preset/upload). | **MISSING** |
| **Progres Kesiapan Cetak** | 6 indikator berbobot total **100%**: `identitas` (15%), `siswa` (15%), `mapel` (15%), `nilai` (30% — 50% skor + 50% deskripsi/TP), `ekskul` (15%), `kokurikuler` (10%, opsional jika `showKokurikulerInRaport === false`). Dilengkapi 3 mode tampilan: `daftar`, `batang`, `lingkaran` (SVG donut). | 5 item checklist unweighted (`doneCount/5`), tanpa bobot persentase, tanpa indikator `kokurikuler`, dan hanya tampilan daftar. | **PARTIAL / GAP** |
| **Grafik Capaian Siswa** | Komponen khusus `StudentAchievementChartView` dengan 2 mode: `per-siswa` (skor mapel vs rata-rata kelas & KKM, breakdown TP/UTS/UAS) dan `perbandingan` (ranking/perbandingan seluruh siswa). | Hanya menampilkan bar chart rata-rata per mapel dan 4 kartu distribusi predikat (A/B/C/D). Tidak ada grafik per siswa maupun perbandingan antar siswa. | **MISSING** |

---

### 2. Identitas Sekolah & Pengaturan (`SettingsView.tsx` & `App.tsx` vs Referensi)

| Fitur / Aspek | Referensi (`SettingsView.tsx`) | Implementasi Lokal (`src/components/SettingsView.tsx`, `src/App.tsx`) | Status Gap |
|---|---|---|---|
| **Interval Auto-Backup** | Memiliki `autoBackupSettings` dengan toggle aktif/nonaktif dan pilihan interval: **30 detik**, **1 menit**, **5 menit** (`intervalSeconds: 30 \| 60 \| 300`). | Hardcoded `setInterval(..., 60000)` di `App.tsx` (line 166). Tidak ada UI toggle aktif/nonaktif maupun pilihan interval di `SettingsView.tsx`. | **PARTIAL / GAP** |
| **Tombol Reset Data Contoh** | Tombol eksplisit **"Kembalikan Data Contoh Awal"** (`onResetDemo`) dengan konfirmasi modal. | Tombol bernama **"Reset Data Ruang Kerja"** (`onResetWorkspace`). Fungsionalitas mirip, namun penamaan & konteks demo berbeda. | **MINOR** |
| **Pratinjau Tema Langsung** | Menampilkan kartu pratinjau komponen UI langsung dengan token warna aktif (`e6(accent, isDark)`). | Hanya menampilkan swatch warna preset + peringatan kontras WCAG AA; tidak ada panel pratinjau komponen langsung. | **PARTIAL** |
| **Edit Nama Guru / Sinkronisasi Profil** | Input `homeroomTeacher` dikunci (`readOnly: !!lockedTeacherName`) dengan badge *"Terkunci ke Profil"* dan pesan arahan untuk mengubah lewat *Ganti Profil* agar sinkron dengan `TeacherProfile`. | Input `homeroomTeacher` bebas diedit di `SettingsView.tsx` tanpa sinkronisasi balik ke `TeacherProfile.teacherName` di `App.tsx`. | **GAP (Sync Risk)** |

---

### 3. Data Siswa (`StudentsView.tsx` & `utils/excel.ts` vs Referensi)

| Fitur / Aspek | Referensi (`StudentsView.tsx`, `v9`, `T9`, `IncompleteStudentIdModal.tsx`) | Implementasi Lokal (`src/components/StudentsView.tsx`, `src/utils/excel.ts`) | Status Gap |
|---|---|---|---|
| **Template Excel 23 Kolom (`v9`)** | 23 kolom lengkap: `No`, `Nama Lengkap Siswa *`, `Nama Panggilan`, `NISN`, `NIS`, `Tempat Lahir`, `Tanggal Lahir`, `Jenis Kelamin (L/P)`, `Agama`, `Pendidikan Sebelumnya`, `Alamat Siswa`, `Nama Ayah`, `Nama Ibu`, `Pekerjaan Ayah`, `Pekerjaan Ibu`, `Jalan (Alamat Ortu)`, `Kelurahan / Desa`, `Kecamatan`, `Kabupaten / Kota`, `Provinsi`, `Nama Wali`, `Pekerjaan Wali`, `Alamat Wali`. | `downloadStudentTemplateExcel()` hanya 17 kolom (tidak ada `No` dan 5 kolom alamat orang tua terstruktur). `parseStudentsFromExcel()` juga belum memetakan `parentStreet`, `parentVillage`, `parentDistrict`, `parentCity`, `parentProvince`. | **GAP** |
| **Sheet `Petunjuk Pengisian`** | Workbook template memiliki 2 sheet: `Data Siswa` (2 baris `Contoh:` + baris kosong s.d. 50) dan `Petunjuk Pengisian`. | Hanya 1 sheet (`Template Siswa`) dengan 1 baris contoh. | **MISSING** |
| **Format Teks `@` untuk NIS/NISN** | Sel kolom NISN & NIS (kolom index 3 & 4) dipaksa bertipe string (`t: 's', z: '@'`) agar angka nol di depan tidak hilang di Excel. | Tidak ada pengaturan `t: 's'` maupun `z: '@'` pada sel NIS/NISN di `downloadStudentTemplateExcel()` maupun `exportStudentsToExcel()`. | **MISSING** |
| **Alamat Orang Tua Terstruktur** | Tersedia di form UI, tipe data, dan import/export Excel (`parentStreet`, `parentVillage`, `parentDistrict`, `parentCity`, `parentProvince`). | Sudah ada di `types/raport.ts` dan form modal `StudentsView.tsx`, tetapi **hilang** di `ImportedStudentRow`, `parseStudentsFromExcel()`, `downloadStudentTemplateExcel()`, dan `exportStudentsToExcel()`. | **PARTIAL** |
| **Modal Peringatan Data Belum Lengkap** | `IncompleteStudentIdModal` muncul sebelum cetak raport/sertifikat jika ada siswa yang belum memiliki NISN atau NIS, dengan opsi *Tetap Lanjut Cetak* atau *Buka Data Siswa*. | Tidak ada modal peringatan sebelum cetak di `RaportPrintView.tsx` / `CertificatePrintView.tsx`. | **MISSING** |

---

### 4. Mata Pelajaran & TP (`SubjectsView.tsx`, `TpView.tsx`, `tpBank.ts` vs Referensi)

| Fitur / Aspek | Referensi (`SubjectsView.tsx`, `TpView.tsx`, `TE`) | Implementasi Lokal (`SubjectsView.tsx`, `TpView.tsx`, `src/data/tpBank.ts`) | Status Gap |
|---|---|---|---|
| **Bank TP Kurikulum Merdeka Offline** | Bank TP `TE` sangat besar (gabungan 48 array modul per mapel/fase/kelas), mencakup filter **Fase**, **Kelas**, **Semester**, **Kategori Mapel** (13 kategori termasuk Mulok), dan **Kata Kunci / Elemen**. | `OFFLINE_TP_BANK` hanya berisi **32 item** contoh. Filter sudah ada (Fase, Kelas, Semester, Mapel, Kata Kunci), namun belum ada field/filter **Elemen** dan cakupan TP per fase/mapel masih sangat minim. | **GAP (Konten & Filter Elemen)** |
| **Tambah Cepat Mapel Muatan Lokal** | Mendukung tambah cepat mapel umum & muatan lokal (termasuk deteksi khusus Mulok seperti Bahasa Makassar `BMAK` / Bahasa Daerah). | `QUICK_SUBJECT_PRESETS` di `SubjectsView.tsx` sudah menyediakan 8 preset (4 Muatan Lokal: `BDA`, `THF`, `BAR`, `BTQ`; 3 Umum; 1 Pilihan). Sudah cukup baik, hanya perlu penyesuaian jika ingin preset Mulok tambahan. | **OK / MINOR** |

---

### 5. Input Nilai (`InputNilaiView.tsx` & `calculations.ts` vs Referensi)

| Fitur / Aspek | Referensi (`InputNilaiView.tsx`, `w3`, `O3`) | Implementasi Lokal (`InputNilaiView.tsx`, `calculations.ts`) | Status Gap |
|---|---|---|---|
| **Edit Manual Deskripsi Capaian (`customDescriptions`)** | `Student` memiliki `customDescriptions?: Record<string, string>`. Di `InputNilaiView`, guru dapat mengedit deskripsi capaian per siswa/mapel secara manual (override deskripsi otomatis) dan melihat indikator jumlah deskripsi kustom. | `Student` di `types/raport.ts` **tidak memiliki** `customDescriptions`. Tidak ada editor deskripsi capaian di `InputNilaiView.tsx`. | **MISSING** |
| **Copy-Paste Langsung dari Excel (`Ctrl+V` di Sel)** | Setiap `<input>` sel memiliki `onPaste={(e) => handleCellPaste(e, rowIdx, colKey)}` yang langsung mem-parsing data tab/newline dari clipboard Excel ke baris & kolom berikutnya tanpa membuka modal. | Hanya menyediakan tombol **"Tempel Nilai dari Excel"** yang membuka modal `<textarea>` (1 kolom saja). Tidak ada `onPaste` langsung di sel tabel. | **GAP (UX)** |
| **Peringatan Visual Nilai di Luar 0–100** | Banner peringatan khusus (`k6`) untuk nilai yang otomatis di-clamp saat input maupun deteksi nilai tersimpan yang invalid (`< 0` atau `> 100`), plus highlight merah pada sel. | Validasi inline per sel (`cellErrors`) menolak angka `< 0` atau `> 100` dengan border merah dan pesan error kecil di bawah input. Sudah aman, namun tidak ada banner ringkasan entri invalid tersimpan. | **MINOR** |
| **Rumus `w3` & `O3` (`nickname` vs `name`)** | `w3` menghitung rata-rata dari komponen yang terisi (`tpAvg`, `uts`, `uas`), fallback ke `grades[sub.id]`. `O3` menggunakan `D3(student)` yaitu **`nickname` terlebih dahulu**, fallback ke kata pertama `name` (`Ananda ${nickname}`), dan membedakan mode `highest-and-lowest`. | `computeSubjectFinalScore` sudah identik dengan `w3`. Namun `generateSubjectDescription` di `calculations.ts` **tidak menyebut nama/panggilan siswa sama sekali** (langsung `"Menunjukkan penguasaan..."`), berbeda dengan `O3` yang memakai `Ananda ${nickname}`. | **GAP** |

---

### 6. Leger Nilai (`LegerView.tsx` & `utils/excel.ts` vs Referensi)

| Fitur / Aspek | Referensi (`LegerView.tsx`, `N3`) | Implementasi Lokal (`LegerView.tsx`, `utils/excel.ts`) | Status Gap |
|---|---|---|---|
| **Export CSV (UTF-8 BOM)** | Tersedia tombol Export CSV dengan prefix `\uFEFF` (UTF-8 BOM) agar karakter & kolom rapi saat dibuka di Microsoft Excel. | Hanya ada tombol **Export Excel (.xlsx)** dan **Cetak Leger**. Tidak ada Export CSV. | **MISSING** |
| **Format 2 Sheet Excel (`Leger Nilai` + `Ringkasan & Mapel`)** | Sheet 1 (`Leger Nilai`): baris 1 judul merged (`LEGER NILAI AKHIR SEMESTER - ...`), baris 2 metadata kelas/semester/TA/wali kelas, baris 3 kosong, baris 4 header dengan kolom **`L/P`**, **`Predikat`**, dan **`Ketuntasan`** (`Tuntas` / `Belum Tuntas (...)`). Sheet 2 (`Ringkasan & Mapel`). | Sudah 2 sheet (`Leger Nilai` & `Ringkasan & Mapel`), tetapi Sheet 1 **tidak memiliki** baris judul merged, metadata kelas, kolom `L/P`, kolom `Predikat`, maupun kolom `Ketuntasan`. | **GAP** |

---

### 7. Ekskul, Kehadiran & Catatan (`EkskulAttendanceView.tsx` vs Referensi)

| Fitur / Aspek | Referensi (`EkskulAttendanceView.tsx`, `A3`) | Implementasi Lokal (`EkskulAttendanceView.tsx`) | Status Gap |
|---|---|---|---|
| **Generator Catatan Wali Kelas Otomatis (`A3`)** | Fungsi `A3(student, stats)` menghasilkan catatan otomatis kontekstual berdasarkan: (1) `gradedCount === 0`, (2) `passedAllKkm && average >= 88` (menyebut rata-rata & peringkat), (3) `passedAllKkm` (menyebut rata-rata), atau (4) belum tuntas (menyebut daftar nama mapel yang di bawah KKM: `failedSubjects`). | Hanya menyediakan 4 tombol **Template Frasa Cepat** statis (`NOTE_TEMPLATES`). Tidak ada generator otomatis berbasis rata-rata, peringkat, dan mapel belum tuntas KKM. | **MISSING** |

---

### 8. Kokurikuler (`KokurikulerView.tsx` & `types/raport.ts` vs Referensi)

| Fitur / Aspek | Referensi (`KokurikulerView.tsx`, `L6`, `M6`, `F5`) | Implementasi Lokal (`KokurikulerView.tsx`, `types/raport.ts`, `defaults.ts`) | Status Gap |
|---|---|---|---|
| **8 Dimensi Profil Lulusan (`D1–D8`)** | Setiap dimensi memiliki `kode` (`D1`–`D8`), `indikator: string[]` (3 indikator per dimensi), dan `isActive: boolean`. | `KokurikulerDimension` hanya memiliki `id`, `name`, `description`, `urutan`. Tidak ada `kode`, `indikator[]`, maupun `isActive`. | **GAP** |
| **Input Massal per Dimensi** | Mendukung input/penilaian massal satu kelas sekaligus per dimensi/kegiatan. | Penilaian hanya bisa diklik satu per satu per sel siswa × dimensi. | **MISSING** |
| **Riwayat Perubahan Penilaian** | Mencatat log riwayat perubahan (`F5`: `kegiatanNama`, `studentNama`, `dimensiNama`, `action`, `ringkasan`, `aktorNama`, `createdAt`). | Tidak ada pencatatan riwayat perubahan penilaian kokurikuler. | **MISSING** |
| **Contoh Kegiatan Inspirasi Lintas Jenjang** | Menyediakan daftar template inspirasi kegiatan (`M6`, mis. *Sekolah Bersih dan Sehat*, *Penghijauan Lingkungan Sekolah*, *Cinta Budaya Daerah*, dll.) lengkap dengan `contohAktivitas[]`, `dimensiIds[]`, dan `tujuanPerkembangan` yang bisa langsung dipakai. | Form tambah kegiatan kosong manual; tidak ada katalog inspirasi kegiatan. | **MISSING** |

---

## Prioritas Perbaikan (Roadmap)

### Prioritas 1 — Kritis (Dampak Langsung ke Alur Kerja Guru & Output Raport)
1. **Input Nilai (`InputNilaiView.tsx`, `types/raport.ts`, `calculations.ts`):**
   - Tambah `customDescriptions?: Record<string, string>` pada `Student` + editor deskripsi di `InputNilaiView.tsx`.
   - Tambah `onPaste` langsung pada sel input tabel untuk paste multi-baris/multi-kolom dari Excel.
   - Perbarui `generateSubjectDescription` agar menggunakan `nickname` (fallback kata pertama `name`) seperti `O3`.
2. **Data Siswa & Excel (`utils/excel.ts`, `StudentsView.tsx`, `RaportPrintView.tsx`):**
   - Upgrade template Excel ke 23 kolom (`v9`) + sheet `Petunjuk Pengisian` + format teks `@` untuk NIS/NISN + mapping 5 field alamat orang tua terstruktur.
   - Tambah `IncompleteStudentIdModal` sebelum cetak raport/sertifikat.
3. **Leger Nilai (`LegerView.tsx`, `utils/excel.ts`):**
   - Tambah tombol Export CSV (UTF-8 BOM).
   - Lengkapi Sheet 1 `Leger Nilai` dengan judul merged, metadata kelas, kolom `L/P`, `Predikat`, dan `Ketuntasan`.

### Prioritas 2 — Tinggi (Kelengkapan Fitur Kurikulum & Otomasi)
4. **Ekskul & Catatan (`EkskulAttendanceView.tsx`, `calculations.ts`):**
   - Implementasikan generator catatan wali kelas otomatis (`A3`) berbasis rata-rata, peringkat, dan daftar mapel di bawah KKM.
5. **Kokurikuler (`KokurikulerView.tsx`, `types/raport.ts`, `defaults.ts`):**
   - Tambah `kode` (`D1–D8`), `indikator[]`, dan `isActive` pada `KokurikulerDimension`.
   - Tambah fitur input massal per dimensi, katalog contoh kegiatan inspirasi, dan log riwayat perubahan penilaian.
6. **Bank TP Offline (`data/tpBank.ts`, `TpView.tsx`):**
   - Perluas cakupan `OFFLINE_TP_BANK` lintas fase/mapel/semester dan tambahkan filter `elemen`.

### Prioritas 3 — Menengah (Dashboard, Pengaturan & Polish)
7. **Beranda & Grafik (`HomeDashboardView.tsx`, `StudentAchievementChartView.tsx`):**
   - Upgrade Progres Kesiapan Cetak menjadi 6 indikator berbobot 100% + 3 mode tampilan (`daftar`, `batang`, `lingkaran`).
   - Tambah Hero Banner kustom (preset + upload foto) dan komponen `StudentAchievementChartView`.
8. **Pengaturan (`SettingsView.tsx`, `App.tsx`):**
   - Tambah UI pengaturan interval Auto-Backup (30 detik / 1 menit / 5 menit + toggle aktif/nonaktif).
   - Sinkronkan `homeroomTeacher` dengan `TeacherProfile.teacherName` (atau kunci dengan opsi ubah profil) dan tambahkan pratinjau tema langsung.

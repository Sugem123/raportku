# Audit UI/UX & Ergonomi Guru — RaportKu

Tanggal Audit: 3 Desember 2026  
Cakupan: `src/index.css`, `src/lib/theme.ts`, `src/App.tsx`, dan seluruh 14 komponen di `src/components/`.

---

## Ringkasan Eksekutif

Secara arsitektur, RaportKu sudah memiliki fondasi desain yang baik: sistem token CSS di `src/index.css` + generator kontras WCAG AA di `src/lib/theme.ts`, layout `AppShell` dengan command palette (`Ctrl+K`), serta alur kerja guru yang lengkap dari input data hingga cetak A4/F4.

Namun, audit menemukan **5 celah prioritas tinggi** dan **9 celah prioritas menengah** yang berdampak langsung pada konsistensi visual tema, kejelasan feedback aksi, kecepatan kerja guru, dan kenyamanan di layar mobile/tablet (`360px`–`1024px`):

1. **Inkonsistensi Token Warna (3 komponen utama + ErrorBoundary):** `StudentsView`, `SubjectsView`, dan `TpView` masih memakai kelas hardcoded `bg-white`, `slate-*`, dan `indigo-*` alih-alih token `--bg-surface`, `--bg-canvas`, `--border-default`, dan `--primary`.
2. **Feedback Aksi Tidak Merata:** Export/Snapshot/Restore/Reset di `SettingsView`, Isi Nilai Sama/Paste di `InputNilaiView`, serta status auto-save di mobile (`<640px`) tidak memberi konfirmasi visual yang jelas.
3. **Celah Ergonomi Alur Kerja Guru:**
   - `HomeDashboardView`: belum ada grafik capaian per siswa dan checklist kesiapan cetak masih biner (belum berbobot).
   - `InputNilaiView`: belum mendukung edit deskripsi capaian manual per siswa/mapel dan belum mendukung paste langsung (`Ctrl+V`) di sel tabel.
   - `StudentsView`: belum ada peringatan/indikator data siswa belum lengkap (NIS/NISN/Orang Tua kosong) sebelum cetak raport.
   - `SettingsView`: belum ada pratinjau tema langsung dan pengaturan interval auto-backup.
4. **Responsivitas Mobile/Tablet (`360px`–`1024px`):** Kolom sticky tabel (`248px`–`258px`) menyisakan ruang sangat sempit di `360px`, dan pratinjau cetak A4/F4/Lanskap belum memiliki wrapper zoom/scroll yang nyaman.

---

## 1. Audit Konsistensi Token Warna (Light & Dark Mode)

Token resmi di `src/index.css`:
- Permukaan: `--bg-canvas`, `--bg-surface`, `--bg-subtle`, `--bg-elevated`
- Teks: `--text-primary`, `--text-secondary`, `--text-muted`
- Border: `--border-default`, `--border-strong`
- Aksen dinamis: `--primary`, `--primary-hover`, `--primary-foreground`, `--primary-soft`, `--primary-soft-hover`, `--primary-border`, `--primary-text`

### Status per Komponen (14 Komponen + `App.tsx`)

| Komponen | Status Token | Temuan Spesifik |
|---|---|---|
| `AppShell.tsx` | Baik | Konsisten memakai token CSS; hanya backdrop modal memakai `bg-slate-950/60` (wajar untuk overlay). |
| `HomeDashboardView.tsx` | Baik | Konsisten memakai token CSS; warna semantik predikat (emerald/sky/amber/red) terjaga di Light & Dark. |
| `InputNilaiView.tsx` | Baik | Konsisten memakai token CSS; modal backdrop `bg-slate-950/50`. |
| `LegerView.tsx` | Baik | Konsisten memakai token CSS; kelas `slate-*` hanya pada blok `print:`. |
| `EkskulAttendanceView.tsx` | Baik | Konsisten memakai token CSS. |
| `KokurikulerView.tsx` | Baik | Konsisten memakai token CSS; `bg-white text-slate-900` hanya pada area pratinjau cetak. |
| `RaportPrintView.tsx` | Baik | Panel kontrol memakai token CSS; lembar cetak sengaja `bg-white text-slate-950`. |
| `CertificatePrintView.tsx` | Baik | Panel kontrol memakai token CSS; lembar piagam sengaja `bg-white`. |
| `RaportRecipientPrintView.tsx` | Baik | Panel kontrol memakai token CSS; lembar tanda terima sengaja `bg-white`. |
| `SettingsView.tsx` | Baik | Konsisten memakai token CSS. |
| `WelcomeScreen.tsx` | Minor Gap | Line 381: ikon `<Sparkles className="w-4 h-4 text-indigo-600" />` hardcoded indigo, tidak mengikuti `--primary-text`. |
| `StudentsView.tsx` | **Gap Tinggi** | Hampir seluruh komponen (lines 412–994) memakai `bg-white dark:bg-slate-900`, `border-slate-200 dark:border-slate-800`, `bg-slate-50 dark:bg-slate-800`, `text-indigo-600`, `focus:border-indigo-500`, dan undo toast `bg-slate-900` + `bg-indigo-500`. Di Dark Mode, `slate-900` (`#0F172A`) berbeda dari `--bg-surface` (`#111827`), dan aksen tema sekolah tidak diterapkan. |
| `SubjectsView.tsx` | **Gap Tinggi** | Lines 163–250+: memakai `bg-white dark:bg-slate-900`, `border-slate-200 dark:border-slate-800`, `text-indigo-500`, `hover:border-indigo-300 hover:bg-indigo-50`. |
| `TpView.tsx` | **Gap Tinggi** | Lines 262–494+: memakai `bg-white dark:bg-slate-900`, `border-slate-200 dark:border-slate-800`, `bg-indigo-50 text-indigo-700`, `border-indigo-400`, `focus:border-indigo-500`. |
| `App.tsx` (`AppErrorBoundary`) | Minor Gap | Lines 60–67: fallback error memakai `bg-slate-50 dark:bg-[#080D1A]` dan `bg-indigo-700` hardcoded. |

**Rekomendasi:**
- Migrasikan seluruh kelas `bg-white dark:bg-slate-900`, `border-slate-200 dark:border-slate-800`, dan `indigo-*` di `StudentsView.tsx`, `SubjectsView.tsx`, dan `TpView.tsx` ke token CSS (`bg-[var(--bg-surface)]`, `bg-[var(--bg-canvas)]`, `border-[var(--border-default)]`, `text-[var(--primary-text)]`, `rk-btn-soft`, `focus:border-[var(--primary)]`).
- Standarkan `focus-visible:ring-2 focus-visible:ring-[var(--primary)]` dan `cursor-pointer` pada seluruh tombol interaktif.

---

## 2. Audit Ergonomi Alur Kerja Guru

### 2.1 Feedback Modal & Toast (Simpan / Import / Export / Undo)
- **Status Auto-Save Hilang di Mobile (`AppShell.tsx:349`):** Pill status `Tersimpan lokal • HH:MM` memakai `hidden sm:inline-flex`. Guru yang menginput nilai lewat HP/tablet tidak mendapat kepastian apakah data sudah tersimpan.
  - *Rekomendasi:* Tampilkan ikon status ringkas (dot/ikon centang/spinner) di `<640px` dengan `title` / `aria-label`.
- **Aksi Backup Tanpa Feedback (`SettingsView.tsx:840-975`):** `Export Backup JSON`, `Buat Snapshot Lokal Sekarang`, `Pulihkan Snapshot`, dan `Reset Data Ruang Kerja` tidak menampilkan toast/banner konfirmasi (`backupStatus` hanya muncul saat `Import Backup JSON`).
  - *Rekomendasi:* Tambahkan toast/banner sukses untuk setiap aksi backup, snapshot, restore, dan reset.
- **Aksi CRUD & Export Tanpa Toast (`StudentsView.tsx`, `SubjectsView.tsx`, `LegerView.tsx`):** Tambah/edit siswa, tambah/edit mapel, dan Export Excel tidak memunculkan notifikasi singkat.
  - *Rekomendasi:* Sediakan sistem toast global ringan di `App.tsx` / `AppShell.tsx` agar semua aksi simpan, import, export, dan undo konsisten.
- **Modal Paste Terlalu Cepat Menutup (`InputNilaiView.tsx:352`):** `setTimeout(() => setShowPasteModal(false), 600)` menutup modal dalam 0,6 detik sehingga guru tidak sempat membaca jumlah baris yang dilewati (`skipped`).
  - *Rekomendasi:* Tutup modal langsung lalu tampilkan toast ringkasan (`"24 nilai ditempel, 2 baris dilewati"`), atau biarkan guru menutup manual jika ada baris yang dilewati.

### 2.2 `HomeDashboardView.tsx`
- **Belum Ada Grafik Capaian per Siswa:** Saat ini hanya ada grafik *Rata-Rata Nilai per Mata Pelajaran* (`subjectAverages`) dan *Distribusi Predikat* (A/B/C/D). Guru belum bisa melihat perbandingan capaian antar siswa secara visual di beranda.
  - *Rekomendasi:* Tambahkan panel/tab **"Capaian per Siswa"** (horizontal bar chart rata-rata nilai per siswa dengan garis batas KKM rata-rata, indikator siswa di bawah KKM, dan opsi urutkan tertinggi/terendah).
- **Checklist Kesiapan Cetak Belum Berbobot:** Saat ini `checklist` (`lines 95-187`) menghitung `doneCount / 5` (bobot sama rata 20% per item), dan item `nonacademic` langsung dianggap selesai (`done: true`) jika *minimal 1 siswa* memiliki ekskul/catatan/absensi.
  - *Rekomendasi:* Terapkan **progres kesiapan cetak berbobot (0–100%)**, misalnya:
    - Identitas Sekolah & Penandatangan: **15%**
    - Kelengkapan Biodata Siswa (NIS, NISN, Ortu): **20%** (proporsional per siswa)
    - Mapel & Tujuan Pembelajaran (TP): **15%**
    - Kelengkapan Nilai Akademik: **35%** (proporsional `filledGrades / totalExpectedGrades`)
    - Non-Akademik (Absensi/Ekskul/Catatan Wali): **15%** (proporsional per siswa yang memiliki catatan/ekskul)

### 2.3 `InputNilaiView.tsx`
- **Belum Mendukung Edit Deskripsi Capaian Manual per Siswa/Mapel:** `Student` di `src/types/raport.ts` belum memiliki field override deskripsi per mapel (mis. `subjectDescriptions?: Record<string, { highest?: string; lowest?: string }>`), dan `RaportPrintView.tsx:215` selalu memakai deskripsi otomatis.
  - *Rekomendasi:* Tambahkan tombol/ikon edit deskripsi di baris siswa pada `InputNilaiView` (atau drawer/modal per siswa-mapel) dengan pratinjau teks otomatis + opsi edit manual & tombol "Reset ke Otomatis".
- **Belum Mendukung Paste Langsung di Sel (`onPaste`):** Guru harus membuka modal `"Tempel Nilai dari Excel"`. Jika guru menekan `Ctrl+V` langsung di sel input tabel dengan data multi-baris dari Excel/Sheets, seluruh teks masuk ke satu sel dan memicu error validasi.
  - *Rekomendasi:* Tambahkan handler `onPaste` pada `<input>` sel: jika clipboard berisi newline (`\n`) atau tab (`\t`), otomatis distribusikan nilai ke baris-baris di bawahnya (dan kolom di kanannya jika ada tab) mulai dari sel aktif, lalu tampilkan toast jumlah sel yang terisi.
- **Navigasi Keyboard Terbatas:** Baru mendukung `Enter`, `ArrowUp`, `ArrowDown`. Tambahkan `ArrowLeft` / `ArrowRight` (saat kursor di awal/akhir teks) untuk pengalaman spreadsheet penuh.

### 2.4 `StudentsView.tsx`
- **Belum Ada Peringatan Data Siswa Belum Lengkap:** Siswa dengan `nis`, `nisn`, `birthPlace`/`birthDate`, atau `fatherName`/`motherName`/`guardianName` kosong tidak ditandai di daftar siswa. Padahal data ini wajib tampil di sampul & identitas raport (`RaportPrintView`).
  - *Rekomendasi:*
    1. Tambahkan badge peringatan ringkas per baris (mis. `"Data belum lengkap: NISN, Ortu"`) dengan tooltip/klik langsung membuka modal edit pada tab terkait.
    2. Tambahkan banner ringkasan di atas tabel (mis. `"3 siswa belum memiliki NISN atau nama orang tua"`) dan chip filter `"Belum Lengkap"`.

### 2.5 `SettingsView.tsx`
- **Belum Ada Pratinjau Tema Langsung:** Tab `Tampilan & Tema Warna` hanya menampilkan swatch warna kecil di tombol preset. Guru tidak melihat pratinjau nyata bagaimana kombinasi tema warna, Light/Dark mode, dan font raport terlihat bersama.
  - *Rekomendasi:* Tambahkan kartu **Pratinjau Tema Langsung** (mini sidebar + mini header + tombol primer/soft + badge + cuplikan tabel raport dengan font & ukuran terpilih) di kolom kanan tab `Tema`.
- **Belum Ada Pengaturan Interval Auto-Backup:** Di `App.tsx:173`, interval auto-backup di-hardcode `60000` ms (60 detik).
  - *Rekomendasi:* Tambahkan opsi interval auto-backup di tab `Backup & Restore Lokal` (mis. `30 detik`, `1 menit`, `5 menit`, `15 menit`, atau `Nonaktif`) yang disimpan di preferensi lokal/workspace.

### 2.6 Temuan Tambahan Alur Kerja
- **Command Palette `Ctrl+K` (`AppShell.tsx:492`):** Mengklik nama siswa di hasil pencarian `Ctrl+K` hanya berpindah ke tab `'raport'` tanpa memilih siswa tersebut.
  - *Rekomendasi:* Teruskan `selectedStudentId` ke `RaportPrintView` (atau buka profil siswa) agar klik dari `Ctrl+K` langsung menampilkan raport siswa yang dicari.

---

## 3. Audit Responsivitas (`360px`–`1024px` & `1280px+`)

| Breakpoint | Komponen | Masalah | Rekomendasi |
|---|---|---|---|
| `360px`–`480px` (Mobile) | `InputNilaiView.tsx` & `LegerView.tsx` | Kolom sticky `No` (`48px`) + `Nama Siswa` (`200px`–`210px`) memakan `248px`–`258px` dari lebar `360px`, menyisakan ~`100px` untuk kolom nilai. | Di `<640px`, sembunyikan kolom `No` atau perkecil `Nama Siswa` menjadi `min-w-[135px] max-w-[150px]` dengan `truncate`, serta kurangi padding sel. |
| `360px`–`640px` (Mobile) | `InputNilaiView.tsx` | Toolbar `sticky top-14` memakan tinggi ~`180px`, membuat area scroll tabel `max-h-[68vh]` sempit. | Jadikan toolbar non-sticky di `<768px` (`md:sticky md:top-14`) atau buat versi ringkas di mobile. |
| `360px`–`480px` (Mobile) | `StudentsView.tsx` | Summary cards `grid-cols-3` (`line 513`) terlalu sempit di `360px` sehingga label `"Perempuan (P)"` terpotong/berdesakan. | Ubah menjadi `grid-cols-1 sm:grid-cols-3` atau `grid-cols-2 sm:grid-cols-3` dengan kartu Total melebar penuh di mobile. |
| `360px`–`768px` (Mobile/Tablet) | `RaportPrintView.tsx`, `CertificatePrintView.tsx`, `RaportRecipientPrintView.tsx` | Lembar pratinjau `max-w-[210mm]` / `max-w-[277mm]` dengan `p-[14mm]` tidak dibungkus container `overflow-x-auto` dengan kontrol zoom/skala, sehingga memicu overflow horizontal atau teks terlalu kecil. | Bungkus `.print-only-container` dengan wrapper `overflow-x-auto pb-4` dan tambahkan kontrol zoom pratinjau (`75%`, `100%`, `Fit`) khusus layar non-print. |
| `360px`–`640px` (Mobile) | `AppShell.tsx` | Status auto-save disembunyikan (`hidden sm:inline-flex`) dan tombol topbar cukup padat di `360px`. | Tampilkan ikon status simpan ringkas di mobile dan pastikan target sentuh minimal `36px–40px`. |
| `768px`–`1024px` (Tablet) | `TpView.tsx`, `EkskulAttendanceView.tsx`, `SettingsView.tsx` | Layout 2 kolom (`lg:grid-cols-12`) baru aktif di `1024px+`, sehingga di tablet portrait (`768px`) daftar master dan editor menumpuk vertikal cukup panjang. | Pertimbangkan `md:grid-cols-12` pada `EkskulAttendanceView` atau tombol lompat cepat ke editor di tablet. |
| `1280px+` (Desktop) | Semua komponen | Layout `max-w-[1440px]` dan sidebar `256px` / `72px` sudah proporsional dan nyaman. | Pertahankan; tambahkan shortcut keyboard yang konsisten di seluruh modal (`Escape` + focus trap). |

---

## 4. Prioritas Implementasi yang Disarankan

1. **P0 (Kritis — Konsistensi & Keamanan Data):**
   - Migrasikan `StudentsView`, `SubjectsView`, `TpView` ke token CSS tema.
   - Tambahkan toast feedback untuk semua aksi Backup/Snapshot/Restore/Reset, Import/Export, dan CRUD.
   - Tampilkan indikator auto-save ringkas di mobile (`<640px`).
2. **P1 (Tinggi — Ergonomi Guru):**
   - `InputNilaiView`: paste langsung (`onPaste`) di sel tabel + edit deskripsi capaian manual per siswa/mapel.
   - `StudentsView`: indikator & filter data siswa belum lengkap (NIS/NISN/Ortu).
   - `HomeDashboardView`: grafik capaian per siswa + progres kesiapan cetak berbobot.
3. **P2 (Menengah — Polish & Responsivitas):**
   - `SettingsView`: pratinjau tema langsung + pengaturan interval auto-backup.
   - Perbaikan lebar kolom sticky tabel di `360px` dan wrapper zoom/scroll pratinjau cetak di mobile/tablet.
   - Integrasi `Ctrl+K` pilih siswa langsung ke `RaportPrintView`.

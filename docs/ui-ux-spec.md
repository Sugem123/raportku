# RaportKu — Spesifikasi Sistem UI/UX & Design System

**Target Produk:** Aplikasi Pengelola Raport Offline-First (SD/MI, SMP/MTs, SMA/MA, SMK — Kurikulum Merdeka Fase A–F)  
**Stack:** React 19 + Vite + Tailwind CSS v4 (`@tailwindcss/vite`) + TypeScript + Lucide Icons  
**Prinsip Utama:** *Calm Academic Precision* — cepat untuk input massal guru, tenang secara visual, kontras tinggi (WCAG AA), dan hasil cetak resmi setara dokumen negara.

---

## 1. Visual Thesis & Design Tokens

### 1.1 Visual Thesis
RaportKu memadukan **ketenangan editorial** dengan **kecepatan spreadsheet**. Guru sering bekerja berjam-jam saat akhir semester; antarmuka harus menghindari warna neon yang melelahkan mata, kartu bertumpuk tanpa hierarki, atau tabel sempit yang memicu salah ketik.
- **Workspace UI:** Permukaan hangat-netral (*warm slate/paper*) dengan batas hairline `1px`, tipografi geometris humanis (**Plus Jakarta Sans**), dan angka tabular monospasi (**IBM Plex Mono**) agar kolom nilai, NIS/NISN, dan peringkat sejajar sempurna.
- **Print & Dokumen Resmi:** Tipografi serif klasik (**Source Serif 4**) untuk kop surat, narasi capaian kompetensi, sertifikat, dan tanda terima raport agar hasil cetak A4/F4 terlihat berwibawa dan mudah dibaca orang tua.

### 1.2 Typography Scale
| Peran | Font Family | Ukuran / Line-Height | Weight | Catatan Penggunaan |
| :--- | :--- | :--- | :--- | :--- |
| **Display / Welcome** | `Plus Jakarta Sans` | `28px–32px` / `1.2` | `700` | Judul Welcome Screen, sapaan beranda |
| **Page Title (H1)** | `Plus Jakarta Sans` | `22px` / `1.25` | `700` | Header setiap modul di area kerja |
| **Section Title (H2)** | `Plus Jakarta Sans` | `16px` / `1.35` | `600` | Sub-bagian form, judul panel grafik |
| **Body / UI Default** | `Plus Jakarta Sans` | `14px` / `1.5` | `400–500` | Label, deskripsi TP, navigasi sidebar |
| **Dense Table / Cell** | `Plus Jakarta Sans` | `13px` / `1.4` | `400–500` | Nama siswa, nama mapel di tabel padat |
| **Numeric / Code** | `IBM Plex Mono` | `13px` / `1.4` | `500–600` | Nilai `0–100`, NIS/NISN, KKM, peringkat (`tabular-nums`) |
| **Caption / Meta** | `Plus Jakarta Sans` | `12px` / `1.4` | `500` | Timestamp auto-save, badge status, helper text |
| **Print Document** | `Source Serif 4` | `10.5pt–12pt` / `1.45` | `400, 600, 700` | Isi raport, deskripsi capaian, sertifikat |

### 1.3 Spacing, Radius & Elevation
- **Spacing Scale (4px base):** `4px` (`1`), `8px` (`2`), `12px` (`3`), `16px` (`4`), `20px` (`5`), `24px` (`6`), `32px` (`8`), `48px` (`12`).
- **Density Modes:**
  - *Comfortable* (default form & beranda): padding card `20px–24px`, tinggi input `40px`.
  - *Compact* (Input Nilai & Leger): tinggi baris tabel `36px`, padding sel `6px 10px`.
- **Border Radius:**
  - `--radius-sm`: `6px` (badge, sel input inline, chip)
  - `--radius-md`: `10px` (button, input standar, nav item)
  - `--radius-lg`: `14px` (card, panel tabel, modal)
  - `--radius-xl`: `20px` (welcome hero card, command palette)
- **Elevation (Hairline-first, minim bayangan berat):**
  - `--shadow-xs`: `0 1px 2px rgb(15 23 42 / 0.04)` (card statis)
  - `--shadow-sm`: `0 4px 12px rgb(15 23 42 / 0.06)` (dropdown, popover)
  - `--shadow-lg`: `0 18px 40px rgb(15 23 42 / 0.12)` (modal, command palette `Ctrl+K`)

### 1.4 Semantic Colors (Light & Dark Surfaces)
Semua pasangan teks dan latar wajib memenuhi rasio kontras **WCAG AA (>= 4.5:1 untuk teks normal, >= 3:1 untuk teks besar/ikon)**.

| Token | Light Mode | Dark Mode | Fungsi |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F8FAFC` | `#0B1120` | Latar belakang utama aplikasi |
| `--bg-surface` | `#FFFFFF` | `#111827` | Card, tabel, sidebar, topbar |
| `--bg-subtle` | `#F1F5F9` | `#1E293B` | Header tabel, hover row, input disabled |
| `--bg-elevated` | `#FFFFFF` | `#1F2937` | Modal, dropdown, sticky column shadow |
| `--text-primary` | `#0F172A` | `#F8FAFC` | Judul, nama siswa, nilai utama |
| `--text-secondary` | `#475569` | `#CBD5E1` | Label form, subjudul, metadata |
| `--text-muted` | `#64748B` | `#94A3B8` | Placeholder, timestamp, caption |
| `--border-default` | `#E2E8F0` | `#1E293B` | Garis pemisah card & sel tabel |
| `--border-strong` | `#CBD5E1` | `#334155` | Border input aktif, sticky divider |
| `--success` / `--success-bg` | `#15803D` / `#DCFCE7` | `#4ADE80` / `#052E16` | Tuntas KKM, auto-save tersimpan |
| `--warning` / `--warning-bg` | `#B45309` / `#FEF3C7` | `#FBBF24` / `#451A03` | Mendekati KKM, data belum lengkap |
| `--danger` / `--danger-bg` | `#B91C1C` / `#FEE2E2` | `#F87171` / `#450A0A` | Di bawah KKM, nilai invalid (`<0` / `>100`) |
| `--info` / `--info-bg` | `#0369A1` / `#E0F2FE` | `#38BDF8` / `#082F49` | Info sinkronisasi lokal, tips |

### 1.5 8 Preset Tema Warna + Custom Hex (WCAG AA Guardrail)
Tema hanya mengubah `--primary`, `--primary-hover`, `--primary-soft`, dan `--primary-foreground` (teks di atas tombol primary).

| # | Nama Preset | Primary Hex | Primary Foreground | Nuansa |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Nusantara Indigo** *(Default)* | `#3730A3` | `#FFFFFF` | Formal, tenang, akademik |
| 2 | **Zamrud Pendidikan** | `#047857` | `#FFFFFF` | Segar, ramah mata, madrasah/umum |
| 3 | **Biru Samudra** | `#0369A1` | `#FFFFFF` | Bersih, modern, terpercaya |
| 4 | **Merah Marun Resmi** | `#9F1239` | `#FFFFFF` | Tegas, klasik, seragam SD/SMA |
| 5 | **Teal Modern** | `#0F766E` | `#FFFFFF` | Seimbang, kontemporer |
| 6 | **Ungu Cendekia** | `#6D28D9` | `#FFFFFF` | Kreatif, elegan |
| 7 | **Amber Hangat** | `#B45309` | `#FFFFFF` | Hangat, kontras AA terjaga |
| 8 | **Slate Monokrom** | `#334155` | `#FFFFFF` | Minimalis, fokus penuh pada data |

**Custom Hex Guardrail:** Saat guru memilih warna custom hex, sistem menghitung *relative luminance* ($L$) secara real-time:
- Otomatis memilih `--primary-foreground` (`#FFFFFF` atau `#0F172A`) berdasarkan rasio kontras tertinggi.
- Jika warna terlalu terang/pudar untuk teks putih maupun gelap atau kontras `< 4.5:1` terhadap `--bg-surface`, tampilkan badge peringatan *"Kontras rendah — disarankan gelapkan warna"* dan sediakan tombol 1-klik **"Sesuaikan Otomatis (AA)"**.

### 1.6 Implementasi Token Tailwind CSS v4 (`src/index.css`)
```css
@import "tailwindcss";

@theme {
  --font-sans: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
  --font-serif: "Source Serif 4", Georgia, serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace;

  --color-canvas: var(--bg-canvas);
  --color-surface: var(--bg-surface);
  --color-subtle: var(--bg-subtle);
  --color-primary: var(--primary);
  --color-primary-fg: var(--primary-foreground);
  --color-border: var(--border-default);
}
```

---

## 2. Navigation & Shell Architecture

### 2.1 Struktur Layout Utama
- **Desktop (`>= 1024px`):** Fixed collapsible sidebar (`256px` expanded / `72px` collapsed icon-only dengan tooltip) + Sticky Topbar (`56px`) + Scrollable Main Canvas (`max-w-[1440px] mx-auto`).
- **Tablet / Mobile (`< 1024px`):** Sidebar berubah menjadi slide-over drawer; tombol aksi utama tetap terlihat di topbar atau sticky bottom bar pada halaman input.

### 2.2 Pengelompokan Menu Sidebar (5 Grup Logis)
1. **Utama**
   - `Beranda` (Ringkasan kelas, grafik capaian, checklist kesiapan cetak raport)
2. **Akademik & Nilai**
   - `Data Siswa` (Daftar siswa, tambah/edit, Import Excel `.xlsx`)
   - `Mata Pelajaran` (Daftar mapel, KKM/KKTP per mapel, urutan cetak)
   - `Tujuan Pembelajaran (TP)` (Kelola TP per mapel + Bank TP Offline siap pakai)
   - `Input Nilai` (Spreadsheet cepat per mapel/TP)
   - `Leger Nilai` (Rekap matriks seluruh mapel, rata-rata, peringkat)
3. **Penilaian Non-Akademik**
   - `Ekskul, Absensi & Catatan` (Sakit/Izin/Alpa, predikat ekskul, catatan wali kelas)
   - `Kokurikuler (P5)` (5 tab terstruktur: Dimensi, Tema/Projek, Kelompok, Penilaian, Deskripsi)
4. **Laporan & Cetak**
   - `Cetak Raport` (Live preview A4/F4 + batch print)
   - `Cetak Sertifikat` (Piagam peringkat/prestasi)
   - `Tanda Terima Raport` (Daftar serah terima orang tua/wali)
5. **Pengaturan**
   - `Identitas Sekolah & Tema` (Data sekolah, kepala sekolah, fase A–F, 8 preset + custom hex)
   - `Backup & Profil Guru` (Export/Import JSON, ganti profil guru, reset data)

### 2.3 Topbar Architecture (`56px`)
Dari kiri ke kanan:
1. **Sidebar Toggle + Breadcrumb Kontekstual:** Menampilkan `Grup / Halaman Aktif` + badge jenjang/kelas aktif (mis. `Fase B • Kelas 4A • Sem. Ganjil`).
2. **Quick Search / Command Switcher (`Ctrl+K`):** Cari siswa, lompat ke modul, atau ganti mapel tanpa klik berulang.
3. **Local Auto-Save Indicator:** Pill status real-time:
   - `Tersimpan lokal • 14:32` (ikon centang hijau)
   - `Menyimpan...` (spinner halus)
   - `Perlu Backup` (pengingat lembut jika belum export JSON > 7 hari)
4. **Theme Toggle:** Switch cepat Light / Dark mode.
5. **Active Teacher Profile Pill:** Avatar inisial + nama guru + dropdown cepat untuk *Ganti Profil* atau *Kunci/Keluar ke Welcome Screen*.

---

## 3. UX Upgrade Spesifik per Modul Kunci

### 3.1 Welcome Screen (Multi-Profil Lokal)
- **Layout:** Split layout asimetris (`45%` kiri: identitas RaportKu, value proposition offline-first, tombol **Mode Demo Instan** & **Import Backup JSON**; `55%` kanan: daftar kartu profil guru lokal).
- **Kartu Profil Guru:** Menampilkan nama guru, sekolah, kelas/fase, jumlah siswa, dan waktu terakhir dibuka. Klik kartu langsung masuk ke Beranda tanpa modal konfirmasi berlebih.
- **Empty State (Belum Ada Profil):** Tampilkan 2 jalur jelas: **"Buat Profil Kelas Baru"** (wizard 3 langkah singkat: Nama Guru → Jenjang/Fase → Nama Sekolah) atau **"Coba Data Demo"** (langsung isi 15 siswa & nilai contoh agar guru bisa eksplorasi dalam 5 detik).

### 3.2 Input Nilai (Spreadsheet-Grade Speed)
- **Toolbar Atas (Sticky):** Pemilih Mapel, Pemilih Lingkup Materi/TP, indikator **KKM/KKTP** (mis. `KKM: 75`), dan **Progress Bar Kelengkapan Nilai** (`24/30 siswa terisi • 80%`).
- **Tabel Matriks:**
  - **Sticky Header:** Baris judul kolom (`No`, `NIS`, `Nama Siswa`, `TP 1..N`, `Nilai Akhir`, `Status`) tetap menempel saat scroll vertikal.
  - **Sticky Left Column:** Kolom `No` dan `Nama Siswa` tetap menempel saat scroll horizontal dengan bayangan pemisah halus (`border-r` + subtle shadow).
- **Keyboard Navigation:**
  - `Tab` / `Shift+Tab`: pindah sel kanan/kiri.
  - `Enter` / `ArrowDown` / `ArrowUp`: pindah baris bawah/atas pada kolom yang sama (pola paling cepat untuk input nilai dari daftar absen).
  - `ArrowLeft` / `ArrowRight`: pindah kolom saat kursor di tepi teks.
  - Auto-select isi sel saat fokus agar guru langsung mengetik angka baru tanpa perlu `Backspace`.
- **Validasi Inline & Indikator KKM Real-Time:**
  - Input hanya menerima angka `0–100`. Jika di luar rentang atau non-numerik, border sel berubah merah (`--danger`), muncul tooltip ringkas `"Nilai harus 0–100"`, dan nilai tidak merusak rata-rata.
  - Nilai `< KKM` otomatis mendapat tint latar `--danger-bg` lembut + ikon titik merah kecil (bukan hanya warna, demi aksesibilitas).
  - Nilai `>= KKM` tampil bersih dengan angka `IBM Plex Mono` rata kanan.
- **Aksi Cepat:** Tombol *"Isi Nilai Sama"* per kolom TP dan *"Tempel dari Excel"* (paste kolom angka langsung dari clipboard).

### 3.3 Leger Nilai (Matrix Overview)
- **Sticky Columns:** Kolom kiri (`No`, `Nama Siswa`) dan kolom kanan (`Jumlah`, `Rata-rata`, `Peringkat`) sama-sama sticky sehingga guru selalu melihat identitas siswa dan hasil akhir saat menggeser kolom mapel di tengah.
- **Filter & Sort:**
  - Search nama/NIS instan.
  - Filter status: `Semua`, `Tuntas Semua Mapel`, `Ada Nilai < KKM`.
  - Sort klik header: berdasarkan `Nama (A-Z)`, `Rata-rata (Tertinggi/Terendah)`, atau `Peringkat`.
- **Visual Highlight:** Sel di bawah KKM ditandai latar `--danger-bg` + teks `--danger` tebal. Baris siswa yang sedang di-hover disorot penuh lintas kolom sticky agar mata tidak meleset.
- **Export:** Tombol `Export Excel (.xlsx)` dan `Cetak Leger` di kanan atas toolbar.

### 3.4 Cetak Raport, Sertifikat & Tanda Terima
- **Split Workspace:**
  - **Panel Kiri (`320px`, non-printable):** Kontrol cetak terstruktur:
    1. *Pilih Siswa* (dropdown + tombol `Prev / Next` + toggle **"Batch Print Semua Siswa"**).
    2. *Ukuran Kertas:* `A4 (210 × 297 mm)` atau `F4 / Folio (215 × 330 mm)`.
    3. *Tipografi Dokumen:* `Source Serif 4` (Resmi) atau `Plus Jakarta Sans` (Modern), plus skala ukuran font (`10pt`, `11pt`, `12pt`).
    4. *Margin Kertas:* Preset `Rapat (10mm)`, `Standar (15mm)`, `Lega (20mm)` atau custom.
    5. *Opsi Tampilan:* Toggle Tampilkan KKM, Tampilkan Grafik/Catatan, Tanggal Cetak & Tanda Tangan.
  - **Panel Kanan (Live Print Preview):** Latar abu-abu netral (`--bg-subtle`) dengan lembaran kertas putih berbayang nyata sesuai rasio A4/F4. Perubahan margin, font, atau siswa langsung terlihat real-time.
- **CSS `@media print` Discipline:**
  - Sembunyikan sidebar, topbar, dan panel kontrol (`print:hidden`).
  - Gunakan `@page { size: ...; margin: ...; }` dinamis dan `break-after: page` antar siswa saat mode **Batch Print** agar setiap raport siswa mulai di halaman baru dengan rapi tanpa terpotong di tengah tabel.

---

## 4. Ringkasan Upgrade Modul Pendukung

- **Beranda + Grafik Capaian:** 4 KPI card ringkas (Total Siswa, Kelengkapan Nilai %, Rata-rata Kelas, Siswa Perlu Pendampingan) + grafik distribusi nilai per mapel + *Checklist Kesiapan Cetak Raport* yang bisa diklik langsung menuju modul yang belum lengkap.
- **Data Siswa + Import Excel:** Preview tabel sebelum import `.xlsx` dengan deteksi otomatis kolom wajib (`NIS`, `Nama`, `L/P`) dan penanda baris duplikat/kosong.
- **TP + Bank TP Offline:** Split view — kiri daftar TP aktif kelas, kanan drawer/panel **Bank TP Offline** dengan filter Fase (A–F) & Mapel serta tombol 1-klik `+ Tambah ke Kelas`.
- **Kokurikuler (5 Tab):** Stepper/tab horizontal dengan indikator progres per tab (`Dimensi` → `Projek` → `Kelompok` → `Penilaian` → `Deskripsi`) agar guru tahu urutan kerja yang benar.
- **Ekskul, Absensi & Catatan:** Input cepat S/I/A dengan stepper `- / +` atau ketik angka, dropdown predikat ekskul, dan template frasa cepat untuk Catatan Wali Kelas.

---

## 5. Checklist Verifikasi Kualitas UI/UX
- [ ] Semua teks & badge lolos kontras WCAG AA di Light Mode, Dark Mode, dan 8 preset tema.
- [ ] Navigasi keyboard (`Tab`, `Enter`, `Arrow`, `Ctrl+K`) berfungsi penuh di Input Nilai dan Command Switcher.
- [ ] Tabel Input Nilai & Leger tetap nyaman di layar `1280px` maupun `360px` (horizontal scroll + sticky name).
- [ ] Hasil cetak A4 dan F4 tidak memotong baris tabel atau blok tanda tangan kepala sekolah/orang tua.
- [ ] Seluruh state (`Empty`, `Loading`, `Error Validasi`, `Success Auto-Save`) tersedia dan konsisten.

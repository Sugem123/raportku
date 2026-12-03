# Audit Presisi Dokumen Cetak Standar E-Raport

**Referensi:** `https://raportkitabersama.pages.dev/assets/index-Ci8bgBsf.js` & `index-B5CxcwVE.css`  
**Target Audit:**
- `src/components/RaportPrintView.tsx`
- `src/components/CertificatePrintView.tsx`
- `src/components/RaportRecipientPrintView.tsx`
- `src/components/KokurikulerView.tsx` (Tab 5: Cetak Rapor Kokurikuler)

---

## 1. Sampul Raport

| Aspek | Referensi (`index-Ci8bgBsf.js`) | Implementasi Saat Ini (`RaportPrintView.tsx`) | Status / Gap |
| :--- | :--- | :--- | :--- |
| **Mode Tampilan** | Terpisah menjadi 3 tab: `Cetak Isi Raport`, `Cetak Sampul Raport`, `Identitas Peserta Didik`. | Digabung menjadi 2 mode: `Raport Nilai (Halaman 1 & 2)` dan `Sampul & Identitas Peserta Didik`. | **GAP** — Perlu pemisahan tab `Sampul` dan `Identitas` agar bisa dicetak/ekspor terpisah. |
| **Pilihan Logo** | Ada toggle `logoMode`: `Tut Wuri Handayani` vs `Logo Sekolah` (jika logo sekolah diunggah). | Otomatis pakai `school.schoolLogo` jika ada; `TutWuriEmblem` hanya muncul jika logo kosong. | **GAP** — Tidak ada opsi memilih Tut Wuri Handayani saat logo sekolah sudah diunggah. |
| **Ukuran Logo** | Logo sekolah `h-28 w-28 sm:h-30 sm:w-30`; Tut Wuri `h-28 w-auto sm:h-32`. | Logo sekolah `h-28 w-28`; Tut Wuri `h-24 w-24`. | **MINOR** — Ukuran Tut Wuri sedikit lebih kecil. |
| **Judul & Jenjang** | 4 baris terpisah:<br>1. `R A P O R` (`17pt`, `tracking-[0.22em]`)<br>2. `PESERTA DIDIK` (`14.5pt`)<br>3. `{levelTitle}` mis. `SEKOLAH DASAR` (`14.5pt`)<br>4. `{levelAbbr}` mis. `(SD)` (`14.5pt`)<br>*(Tanpa nama sekolah di bawah judul)* | 3 baris:<br>1. `RAPOR PESERTA DIDIK` (1 baris)<br>2. `{title} {abbr}` (1 baris)<br>3. `{school.schoolName}` | **GAP** — Format tipografi `R A P O R` / `PESERTA DIDIK` / jenjang terpisah belum sesuai, dan nama sekolah tidak seharusnya di bawah judul sampul. |
| **Kotak Nama & NISN/NIS** | Lebar `max-w-[174mm]`, `min-h-[12mm]`, `border-[1.5px] border-slate-900`. Label: `Nama Peserta Didik :` dan `NISN / NIS`. | Lebar `max-w-[130mm]`, `border-2 border-slate-900`. Label: `Nama Peserta Didik:` dan `NISN / NIS:`. | **GAP** — Lebar kotak lebih sempit (`130mm` vs `174mm`). |
| **Footer Kementerian** | `text-[13pt] font-medium uppercase tracking-wide` (`line1` & `line2`). | `text-[1.05em] font-bold uppercase`. | **MINOR** — Ketebalan font (`font-medium` vs `font-bold`). |
| **Kontrol Jenjang & Kementerian** | Tersedia dropdown Jenjang (`SD/SMP/SMA`) & Kementerian langsung di panel kontrol cetak. | Mengambil dari `school.schoolType` & `school.ministryHeader` tanpa kontrol cepat di panel cetak. | **SUGGESTION** — Tambahkan kontrol cepat di panel cetak jika diperlukan. |

---

## 2. Identitas Peserta Didik

| Aspek | Referensi (`index-Ci8bgBsf.js`) | Implementasi Saat Ini (`RaportPrintView.tsx`) | Status / Gap |
| :--- | :--- | :--- | :--- |
| **Tabel Identitas Sekolah** | **Tidak ada** tabel `IDENTITAS SEKOLAH` di halaman Identitas Peserta Didik. Langsung judul `IDENTITAS PESERTA DIDIK`. | Menampilkan tabel `IDENTITAS SEKOLAH` di bagian atas sebelum `IDENTITAS PESERTA DIDIK`. | **GAP** — Halaman Identitas Peserta Didik tercampur dengan Identitas Sekolah. |
| **Struktur & Penomoran** | Tanpa nomor `1.`–`17.` di tampilan cetak; dikelompokkan menjadi 5 blok:<br>- Biodata siswa (7 baris)<br>- `Nama Orang Tua` (`Ayah`, `Ibu`)<br>- `Pekerjaan Orang Tua` (`Ayah`, `Ibu`)<br>- `Alamat Orang Tua` (`Jalan`, `Kelurahan/Desa`, `Kecamatan`, `Kabupaten / Kota`, `Provinsi` — **5 baris terpisah**)<br>- `Wali Peserta Didik` (`Nama`, `Pekerjaan`, `Alamat` — **3 baris terpisah**) | Menggunakan nomor `1.`–`17.` dalam 1 tabel datar; `Kabupaten / Kota & Provinsi` digabung di no. 15; `Pekerjaan & Alamat Wali` digabung di no. 17. | **GAP** — Pengelompokan sub-header dan pemisahan baris `Kabupaten / Kota`, `Provinsi`, `Pekerjaan Wali`, `Alamat Wali` belum sesuai referensi. |
| **Bingkai Pas Foto 3 × 4** | Ukuran `h-[36mm] w-[27mm]`, posisi di kanan berdampingan dengan blok tanda tangan Kepala Sekolah (`justify-end gap-8`), dan ada toggle `Tampilkan bingkai Pas Foto 3×4 jika belum diunggah`. | Ukuran `h-[40mm] w-[30mm]`, posisi di kiri jauh (`justify-between`), selalu tampil tanpa toggle. | **GAP** — Ukuran (`27×36mm` vs `30×40mm`), posisi (`justify-end` vs `justify-between`), dan toggle visibilitas bingkai kosong. |
| **Blok Tanda Tangan Kepsek** | Nama Kepala Sekolah `font-bold` (tanpa underline), fallback tempat `reportPlace \|\| city`. | Nama Kepala Sekolah `font-bold underline`, fallback tempat `reportPlace \|\| '-'`. | **MINOR** — Underline dan fallback kota. |

---

## 3. Laporan Hasil Belajar (Halaman 1 & 2)

### Halaman 1
| Aspek | Referensi (`index-Ci8bgBsf.js`) | Implementasi Saat Ini (`RaportPrintView.tsx`) | Status / Gap |
| :--- | :--- | :--- | :--- |
| **Header Halaman 1** | Hanya judul `LAPORAN HASIL BELAJAR (RAPORT)` di tengah + logo sekolah opsional di kiri (`sm:absolute sm:left-0`). Tanpa nama & alamat sekolah di header. | Menampilkan `LAPORAN HASIL BELAJAR (RAPORT)` + `schoolName` + `formatFullAddress(school)`. | **GAP** — Header referensi lebih ringkas tanpa nama/alamat sekolah (karena sudah ada di tabel identitas 2 kolom). |
| **Identitas 2 Kolom** | Kolom kanan menampilkan `Fase {school.fase}` (dengan kata `Fase`), ada `border-b border-slate-300 pb-4`. | Menampilkan `{school.fase}` tanpa kata `Fase`, tanpa border bawah. | **MINOR** — Prefix `Fase ` dan garis pemisah bawah. |
| **Tabel `A. Intrakurikuler`** | - Lebar kolom terukur (`No: w-10 print:w-7`, `Mapel: w-[24%] print:w-[20%]`, `KKM: w-13 print:w-10`, `Nilai Akhir: w-18 print:w-12`, `Predikat: w-16 print:w-12`).<br>- Nilai `< KKM` berwarna merah (`text-red-700`).<br>- Split cell deskripsi hanya jika `hasTwoRows && descParts.lowest`. | - Lebar kolom berbeda (`KKM: w-14`, `Nilai Akhir: w-20`, `Predikat: w-16`, Mapel tanpa lebar tetap).<br>- Tidak ada highlight merah untuk nilai `< KKM`.<br>- Split cell sudah ada. | **GAP** — Highlight nilai di bawah KKM dan proporsi lebar kolom cetak. |
| **`tfoot` Jumlah & Rata-Rata** | - Label `text-right`.<br>- Baris Jumlah: kolom kanan menampilkan `dari {gradedCount} mata pelajaran dinilai`.<br>- Baris Rata-Rata: kolom Predikat menampilkan `overallPredicate`, kolom Deskripsi menampilkan `{predLabel} · Peringkat ke-{rank} dari {totalStudents} siswa`. | - Label `text-left`.<br>- Baris Jumlah: kolom kanan kosong.<br>- Baris Rata-Rata: kolom Predikat kosong, kolom Deskripsi menampilkan `Keterangan: (Peringkat X dari Y siswa)`. | **GAP** — Informasi `gradedCount`, `overallPredicate`, dan format teks peringkat belum sesuai. |
| **Auto-Pagination** | Algoritma estimasi tinggi mm dinamis (`g7` tier 0–5 untuk Hal 1, `_7` tier 0–3 untuk Hal 2) yang menyesuaikan font/padding/line-height dan titik potong mapel `M` otomatis. | Hardcoded `MAX_SUBJECTS_PAGE_1 = 8` tanpa estimasi tinggi atau tiering dinamis. | **GAP (BLOCKING)** — Jika deskripsi panjang atau mapel > 8, halaman 1/2 berisiko overflow atau terpotong tidak rapi. |

### Halaman 2
| Aspek | Referensi (`index-Ci8bgBsf.js`) | Implementasi Saat Ini (`RaportPrintView.tsx`) | Status / Gap |
| :--- | :--- | :--- | :--- |
| **Header Ringkas** | `{name} · NIS/NISN: {nis}/{nisn}` dan `Kelas {className} · Fase {fase} · Semester {semester} {academicYear}`. | `{name} · {nis} / {nisn}` dan `Kelas {className} · Fase {fase} · Semester {semester} · {academicYear}`. | **MINOR** — Label `NIS/NISN:` dan pemisah. |
| **Layout Non-Kokurikuler** | `B. Ekstrakurikuler` (`sm:col-span-7`) & `C. Ketidakhadiran` (`sm:col-span-5`). | `B. Ekstrakurikuler` (`col-span-8`) & `C. Ketidakhadiran` (`col-span-4`). | **MINOR** — Proporsi grid `7:5` vs `8:4`. |
| **Catatan Wali Kelas** | Fallback jika kosong: `'Terus tingkatkan semangat belajar dan kedisiplinan di sekolah.'`. | Fallback jika kosong: `'-'`. | **MINOR** — Teks fallback default. |
| **Keputusan Hasil Belajar** | Selalu tampil; teks dinamis berdasarkan `stat.passedAllKkm` dan `semester === 'Genap'`. | Hanya tampil jika `promotionDecision` diisi atau `semester === 'Genap'`; teks statis. | **GAP** — Logika ketuntasan KKM (`passedAllKkm`) belum dipakai di kotak keputusan. |
| **3 Blok Tanda Tangan** | Semua `text-center`. Jika nama orang tua kosong, tampil garis bawah `w-40 border-b` + label `Nama Terang & Tanda Tangan`. | `Orang Tua / Wali` & `Wali Kelas` rata kiri (`pl-2` / `pl-8`), fallback titik-titik `....`; `Kepala Sekolah` rata kiri di dalam container tengah. | **GAP** — Alignment tanda tangan dan placeholder `Nama Terang & Tanda Tangan`. |

### Fitur Ekspor PDF & Preferensi `localStorage`
| Aspek | Referensi (`index-Ci8bgBsf.js`) | Implementasi Saat Ini (`RaportPrintView.tsx`) | Status / Gap |
| :--- | :--- | :--- | :--- |
| **Ekspor PDF Langsung** | Tersedia tombol **Ekspor PDF** langsung (menggunakan `jsPDF`) untuk Isi Raport, Sampul, Identitas, Kokurikuler, Sertifikat, dan Daftar Penerima, terpisah dari tombol **Cetak Printer** (`window.print()`). | Hanya ada tombol `Cetak Printer / Simpan PDF` yang memanggil `window.print()`. | **GAP (BLOCKING)** — Tidak ada fitur Ekspor PDF langsung (`jsPDF`). |
| **Preferensi `localStorage`** | Menyimpan `fontKey`, `fontSizePt`, `visibleColumns`, `descriptionMode`, `showRank` ke `localStorage` key `eraport_print_prefs_v1`. | `columns`, `descMode`, `showRank` hanya `useState` lokal (hilang saat reload); hanya `paperSize`, `raportFont`, `raportFontSizePt` yang ikut `school`. | **GAP** — Preferensi kolom, mode deskripsi, dan tampilkan peringkat tidak tersimpan di `localStorage`. |

---

## 4. Cetak Rapor Kokurikuler, Sertifikat, dan Daftar Penerima Raport

### A. Cetak Rapor Kokurikuler (`KokurikulerView.tsx` Tab 5)
- **Filter Cetak:** Referensi memiliki filter `Tahun Pelajaran`, `Semester`, `Kelas`, dan `Kegiatan Kokurikuler` (`Semua Kegiatan` / per kegiatan). Implementasi kita belum memiliki filter tersebut di tab cetak.
- **Ekspor PDF:** Referensi memiliki tombol `Ekspor PDF Kokurikuler` (jsPDF) selain `Cetak Printer`. Kita hanya `window.print()`.
- **Legenda Capaian:** Referensi menampilkan baris keterangan `Keterangan Capaian: BB = Belum Berkembang | MB = Mulai Berkembang | BSH = Berkembang Sesuai Harapan | SAB = Sangat Berkembang`. Implementasi kita tidak menampilkan legenda ini (dan menggunakan kode `SB` alih-alih `SAB`).
- **Posisi 3 Tanda Tangan:** Referensi menggunakan layout standar e-raport (baris atas 2 kolom: `Orang Tua / Wali` & `Wali Kelas`; baris bawah tengah: `Kepala Sekolah`). Implementasi kita menaruh ketiganya sejajar dalam 1 baris `grid-cols-3`.

### B. Sertifikat (`CertificatePrintView.tsx`)
- **Filter Peringkat:** Referensi memiliki 4 opsi filter: `top3` (`3 Besar (Juara I–III)`), `top5` (`5 Besar`), `top10` (`10 Besar`), dan `all` (`Semua Siswa Berperingkat`), ditambah toggle `1 Sertifikat` vs `Semua (N)`. Implementasi kita **tidak memiliki filter `Top 5` dan `Top 10`** (hanya `top3`, `single`, `all`).
- **Template & Judul Otomatis:** Referensi memiliki 4 template (`classic-gold`, `royal-blue`, `emerald-merdeka`, `minimal-ink`) dengan aksen sudut kotak (`corner`) dan otomatis mengubah `defaultTitle` saat template diganti. Implementasi kita memiliki 4 template (`emas`, `biru`, `zamrud`, `minimalis`) tanpa aksen sudut dan tanpa auto-update judul.
- **Badge Peringkat:** Referensi menampilkan `{predikat/gelar} · Peringkat ke-{rank} dari {totalStudents} Siswa`. Implementasi kita hanya menampilkan `PERINGKAT {rank} KELAS {className}`.
- **Ekspor PDF:** Referensi memiliki `Ekspor PDF Sertifikat` (jsPDF A4 landscape). Kita hanya `window.print()`.

### C. Daftar Penerima Raport (`RaportRecipientPrintView.tsx`)
- **Blok Tanda Tangan Footer:** Referensi menampilkan **2 blok tanda tangan** (`grid-cols-2`): `Kepala Sekolah` di kiri dan `Wali Kelas` di kanan. Implementasi kita hanya menampilkan **1 blok tanda tangan** (`Wali Kelas` di kanan, tanpa `Kepala Sekolah`).
- **Ekspor PDF:** Referensi memiliki tombol `Ekspor PDF` (jsPDF) selain `Cetak Printer`. Kita hanya `window.print()`.
- **Header Logo:** Referensi memposisikan logo `sm:absolute sm:left-0` agar judul tetap tepat di tengah halaman. Kita menggunakan `flex items-center gap-4`.

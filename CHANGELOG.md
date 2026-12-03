# Catatan Versi (Changelog) — RaportKu

Semua perubahan penting pada aplikasi **RaportKu** dicatat di berkas ini mengikuti format [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan [Semantic Versioning](https://semver.org/).

> **Aturan Pembaruan Versi:** Setiap kali ada pembaruan fitur, perbaikan bug, atau rilis baru, perbarui versi secara sinkron di `package.json`, `src/data/version.ts`, dan `CHANGELOG.md`.

---

## [1.0.0] - 2026-12-03

### Ditambahkan
- **Multi-Profil Guru & Keamanan Lokal:** Layar selamat datang dengan dukungan banyak profil kelas, Mode Demo Instan (8 siswa), Import Backup JSON, dan kunci PIN opsional (SHA-256 + salt per profil + cooldown 30 detik setelah 5x gagal).
- **Dukungan Umum Semua Jenjang (Fase A–F):** Mendukung SD/MI, SMP/MTs, SMA/MA, dan SMK lengkap dengan template mata pelajaran bawaan.
- **Beranda & Analitik Kelas:** Hero Banner sekolah kustom, 4 KPI utama, Progres Kesiapan Cetak 6 indikator berbobot 100% (tampilan Daftar, Batang, Lingkaran), Grafik Rata-Rata per Mapel, Distribusi Predikat, dan Grafik Capaian per Siswa.
- **Data Siswa & Excel 23 Kolom:** CRUD biodata siswa, orang tua (5 field alamat terstruktur), wali, pas foto 3×4 (re-encode Canvas + tolak SVG), deteksi data belum lengkap, serta Import/Export & Template Excel `.xlsx` 23 kolom + sheet `Petunjuk Pengisian`.
- **Mata Pelajaran & Bank TP Offline:** CRUD mapel + KKM, tambah cepat mapel umum/muatan lokal, serta Bank TP Kurikulum Merdeka Offline (69+ TP Fase A–F dengan filter Elemen, Fase, Kelas, Semester, dan kata kunci).
- **Input Nilai Cepat:** Tabel matriks sticky header & kolom nama, navigasi keyboard (`Enter`, `Arrow`, `Tab`), paste langsung multi-baris/kolom dari Excel (`Ctrl+V`), validasi `0–100`, indikator KKM real-time, dan editor deskripsi capaian manual per siswa/mapel.
- **Leger Nilai:** Matriks nilai seluruh mapel, jumlah, rata-rata, peringkat otomatis, filter ketuntasan KKM, Export Excel `.xlsx` (2 sheet), dan Export CSV (UTF-8 BOM).
- **Ekskul, Absensi & Catatan Wali Kelas:** Input ekstrakurikuler, ketidakhadiran (S/I/A), generator Catatan Wali Kelas otomatis (satuan & massal), dan keputusan hasil belajar.
- **Penilaian Kokurikuler (P5) 5 Tab:** Dimensi Profil (`D1–D8` + indikator), Kegiatan Kokurikuler (katalog inspirasi lintas jenjang), Input Penilaian (`BB/MB/BSH/SB` + input massal), Deskripsi Capaian otomatis/manual, dan Cetak Rapor Kokurikuler + Ekspor PDF.
- **Dokumen Cetak Standar E-Raport & Ekspor PDF (`jsPDF`):**
  - Cetak Isi Raport (Halaman 1 & 2 dengan auto-pagination dinamis, preferensi tersimpan di `localStorage`, batch print semua siswa, A4/F4).
  - Cetak Sampul Raport (toggle logo Tut Wuri Handayani / Logo Sekolah, pilihan jenjang & kop kementerian).
  - Cetak Identitas Peserta Didik (5 blok standar e-raport + bingkai pas foto 3×4).
  - Cetak Sertifikat Prestasi (4 template, filter Top 3/5/10/Semua, A4 lanskap).
  - Cetak Daftar Nama Penerima Raport (tanda tangan zig-zag + Kepala Sekolah & Wali Kelas).
- **Tema, Backup & Deployment:** Light/Dark mode, 8 preset tema + custom hex dengan cek kontras WCAG AA, Auto-Backup lokal (interval 30 detik / 1 menit / 5 menit), serta konfigurasi Docker + Nginx untuk Coolify.

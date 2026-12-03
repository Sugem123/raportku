# RaportKu — Pengelola Nilai & Laporan Hasil Belajar Siswa

**RaportKu** adalah aplikasi web pengelola nilai, tujuan pembelajaran (TP), penilaian kokurikuler (P5), leger nilai, dan pencetak laporan hasil belajar (raport) standar e-raport Indonesia yang berjalan **100% offline-first** di browser (IndexedDB + fallback `localStorage`), gratis, dan mendukung seluruh jenjang pendidikan (**SD/MI, SMP/MTs, SMA/MA, dan SMK — Fase A–F**).

- **Versi Saat Ini:** `1.0.0` (lihat [CHANGELOG.md](./CHANGELOG.md))
- **Alamat Produksi:** `https://raportku.sman1prambon.my.id`

---

## Fitur Utama

1. **Multi-Profil Guru Lokal & Mode Demo Instan**
   - Kelola banyak kelas/profil guru di satu perangkat dengan opsi kunci PIN lokal (SHA-256 + salt per profil).
   - Tersedia **Mode Demo Instan (8 Siswa)** untuk mencoba seluruh fitur dalam hitungan detik.
2. **Beranda & Kesiapan Cetak Raport**
   - Hero Banner sekolah yang dapat dikustomisasi, 4 KPI kelas, grafik rata-rata per mapel, distribusi predikat, grafik capaian per siswa, dan progres kesiapan cetak 6 indikator berbobot 100%.
3. **Data Siswa & Excel 23 Kolom**
   - Biodata lengkap siswa, orang tua (alamat terstruktur), wali, dan pas foto 3×4.
   - Import/Export `.xlsx` 23 kolom standar lengkap dengan template & sheet `Petunjuk Pengisian`, deteksi duplikat, serta peringatan data siswa belum lengkap.
4. **Mata Pelajaran & Bank TP Kurikulum Merdeka Offline**
   - Pengaturan KKM/KKTP per mapel, tambah cepat mapel umum & muatan lokal, serta Bank TP Offline lintas Fase A–F dengan filter Elemen, Kelas, Semester, dan kata kunci.
5. **Input Nilai Ala Spreadsheet & Leger Nilai**
   - Navigasi keyboard (`Enter`, `Arrow`, `Tab`), paste langsung dari Excel (`Ctrl+V`), validasi `0–100`, edit deskripsi capaian manual, serta Export Leger ke Excel (`.xlsx`) dan CSV (UTF-8 BOM).
6. **Ekskul, Absensi, Catatan Wali Kelas & Kokurikuler (P5)**
   - Generator Catatan Wali Kelas otomatis, rekap Sakit/Izin/Alpha, dan modul Kokurikuler 5 tab lengkap hingga cetak rapor kokurikuler.
7. **Dokumen Cetak Standar E-Raport & Ekspor PDF Langsung**
   - **Cetak Isi Raport** (Halaman 1 & 2 dengan auto-pagination dinamis, A4/F4, batch print semua siswa).
   - **Cetak Sampul Raport** & **Identitas Peserta Didik**.
   - **Cetak Sertifikat Prestasi** (4 template, Top 3/5/10/Semua) & **Daftar Nama Penerima Raport**.
   - Mendukung **Cetak Printer (`window.print()`)** maupun **Ekspor PDF langsung (`jsPDF`)**.

---

## Stack Teknologi

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Penyimpanan Lokal:** IndexedDB (dengan fallback `localStorage`), Auto-Backup snapshot berkala, Export/Import JSON
- **Dokumen & Spreadsheet:** SheetJS (`xlsx`), `jsPDF`, `jspdf-autotable`
- **Pengujian:** Vitest + Testing Library (`jsdom`)

---

## Menjalankan Secara Lokal

```bash
# 1. Install dependensi
npm install

# 2. Jalankan server pengembangan
npm run dev

# 3. Jalankan typecheck & build produksi
npm run build

# 4. Jalankan unit & component tests
npm test
```

---

## Deployment (Docker + Coolify + Cloudflare Tunnel)

Proyek ini dilengkapi `Dockerfile` (multi-stage Node 22 build + Nginx 1.27 Alpine) dan `nginx.conf` (SPA fallback + `/healthz` + gzip + security headers).

```bash
docker build -t raportku:latest .
docker run -d -p 8104:80 --name raportku raportku:latest
```

---

## Kebijakan Pembaruan Versi

Setiap kali melakukan pembaruan kode/fitur:
1. Naikkan nomor versi di `package.json` (`"version"`).
2. Perbarui `APP_VERSION`, `APP_RELEASE_DATE`, dan `CHANGELOG_ENTRIES` di `src/data/version.ts`.
3. Tambahkan catatan perubahan di `CHANGELOG.md`.
4. Jalankan `npm run build` dan `npm test` sebelum commit & deploy.

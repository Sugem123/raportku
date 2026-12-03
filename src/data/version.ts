export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export const APP_VERSION = '1.0.0';
export const APP_RELEASE_DATE = '2026-12-03';

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: '1.0.0',
    date: '2026-12-03',
    title: 'Rilis Perdana RaportKu (Umum SD/MI, SMP/MTs, SMA/MA, SMK — Fase A–F)',
    highlights: [
      'Multi-profil guru lokal dengan opsi kunci PIN terenkripsi SHA-256 + salt dan Mode Demo Instan.',
      'Dukungan penuh jenjang SD/MI, SMP/MTs, SMA/MA, dan SMK (Kurikulum Merdeka Fase A–F).',
      'Beranda dengan Hero Banner kustom, Progres Kesiapan Cetak 6 indikator berbobot 100%, dan Grafik Capaian per Siswa & Mapel.',
      'Data Siswa lengkap (23 kolom Excel + sheet Petunjuk Pengisian), deteksi data belum lengkap, dan upload foto aman.',
      'Bank TP Kurikulum Merdeka Offline (69+ TP Fase A–F dengan filter Elemen) dan tambah cepat mapel umum/muatan lokal.',
      'Input Nilai ala spreadsheet (navigasi keyboard, paste langsung Ctrl+V dari Excel, validasi 0–100, edit deskripsi capaian manual).',
      'Leger Nilai dengan Export Excel (.xlsx) 2 sheet dan Export CSV (UTF-8 BOM).',
      'Ekstrakurikuler, Ketidakhadiran, Generator Catatan Wali Kelas otomatis, dan Penilaian Kokurikuler (P5) 5 tab.',
      'Dokumen cetak standar e-raport (Isi Raport Hal 1 & 2 auto-pagination, Sampul, Identitas Peserta Didik, Rapor Kokurikuler, Sertifikat, Daftar Penerima) lengkap dengan Ekspor PDF langsung (jsPDF) dan Cetak Printer A4/F4.',
      'Penyimpanan offline-first IndexedDB + fallback localStorage, Auto-Backup berkala, dan Export/Import JSON tervalidasi.',
    ],
  },
];

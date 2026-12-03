import * as XLSX from 'xlsx';
import type { SchoolIdentity, Student, StudentStats, Subject } from '../types/raport';
import { sanitizeString } from './backup';

const MAX_XLSX_BYTES = 5 * 1024 * 1024;
const MAX_SHEETS = 10;
const MAX_ROWS = 2000;
const MAX_COLS = 50;
const FORMULA_TRIGGER_RE = /^[\s\u00A0]*[=+\-@\t\r]/;

export const STUDENT_EXCEL_HEADERS = [
  'No',
  'Nama Lengkap Siswa *',
  'Nama Panggilan',
  'NISN',
  'NIS',
  'Tempat Lahir',
  'Tanggal Lahir',
  'Jenis Kelamin (L/P)',
  'Agama',
  'Pendidikan Sebelumnya',
  'Alamat Siswa',
  'Nama Ayah',
  'Nama Ibu',
  'Pekerjaan Ayah',
  'Pekerjaan Ibu',
  'Jalan (Alamat Ortu)',
  'Kelurahan / Desa',
  'Kecamatan',
  'Kabupaten / Kota',
  'Provinsi',
  'Nama Wali',
  'Pekerjaan Wali',
  'Alamat Wali',
] as const;

/**
 * Neutralizes CSV/Excel formula injection on text cells.
 */
export function sanitizeExcelTextCell(value: unknown): string {
  const str = String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  if (FORMULA_TRIGGER_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function hasZipMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export interface ImportedStudentRow {
  nis: string;
  nisn: string;
  name: string;
  nickname: string;
  gender: 'L' | 'P';
  birthPlace: string;
  birthDate: string;
  religion: string;
  previousEducation: string;
  address: string;
  fatherName: string;
  motherName: string;
  fatherJob: string;
  motherJob: string;
  parentStreet: string;
  parentVillage: string;
  parentDistrict: string;
  parentCity: string;
  parentProvince: string;
  guardianName: string;
  guardianJob: string;
  guardianAddress: string;
  parentName: string;
}

function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function pickField(row: Record<string, unknown>, aliases: string[]): string {
  for (const key of Object.keys(row)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const norm = normalizeHeader(key);
    if (aliases.includes(norm)) {
      return sanitizeString(String(row[key] ?? ''), 200);
    }
  }
  return '';
}

function forceTextFormatOnColumns(
  ws: XLSX.WorkSheet,
  colIndices: number[],
  startRow: number,
  endRow: number,
): void {
  for (let r = startRow; r <= endRow; r++) {
    for (const c of colIndices) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const existing = ws[addr] as XLSX.CellObject | undefined;
      if (existing) {
        existing.t = 's';
        existing.v = String(existing.v ?? '');
        existing.z = '@';
      } else {
        ws[addr] = { t: 's', v: '', z: '@' };
      }
    }
  }
}

export async function parseStudentsFromExcel(file: File): Promise<ImportedStudentRow[]> {
  if (file.size <= 0) throw new Error('File Excel kosong.');
  if (file.size > MAX_XLSX_BYTES) throw new Error('Ukuran file Excel maksimal 5 MB.');
  if (!file.name.toLowerCase().endsWith('.xlsx')) {
    throw new Error('Format file harus .xlsx (Excel Workbook).');
  }

  const buffer = await file.arrayBuffer();
  const headerBytes = new Uint8Array(buffer.slice(0, 4));
  if (!hasZipMagicBytes(headerBytes)) {
    throw new Error('File bukan dokumen .xlsx yang valid.');
  }

  const workbook = XLSX.read(buffer, { type: 'array' });
  if (workbook.SheetNames.length === 0) {
    throw new Error('Workbook Excel tidak memiliki sheet.');
  }
  if (workbook.SheetNames.length > MAX_SHEETS) {
    throw new Error(`Jumlah sheet melebihi batas maksimal (${MAX_SHEETS}).`);
  }

  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet || !sheet['!ref']) {
    throw new Error('Sheet pertama kosong.');
  }

  const range = XLSX.utils.decode_range(sheet['!ref']);
  const rowCount = range.e.r - range.s.r + 1;
  const colCount = range.e.c - range.s.c + 1;
  if (rowCount > MAX_ROWS) {
    throw new Error(`Jumlah baris (${rowCount}) melebihi batas maksimal ${MAX_ROWS} baris.`);
  }
  if (colCount > MAX_COLS) {
    throw new Error(`Jumlah kolom (${colCount}) melebihi batas maksimal ${MAX_COLS} kolom.`);
  }

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  const results: ImportedStudentRow[] = [];
  for (const raw of rawRows) {
    const name = pickField(raw, [
      'namalengkapsiswa',
      'namalengkap',
      'namasiswa',
      'nama',
      'name',
      'namapesertadidik',
    ]);
    if (!name) continue;

    const genderRaw = pickField(raw, [
      'jeniskelaminlp',
      'jeniskelamin',
      'jk',
      'lp',
      'gender',
      'kelamin',
    ]).toUpperCase();
    const gender: 'L' | 'P' =
      genderRaw.startsWith('P') || genderRaw.includes('PEREMPUAN') || genderRaw === 'W' ? 'P' : 'L';

    const fatherName = pickField(raw, ['namaayah', 'ayah', 'fathername']);
    const motherName = pickField(raw, ['namaibu', 'ibu', 'mothername']);
    const guardianName = pickField(raw, ['namawali', 'wali', 'guardianname']);
    const parentName =
      pickField(raw, ['namaorangtua', 'orangtua', 'ortu', 'parentname']) ||
      fatherName ||
      motherName ||
      guardianName;

    results.push({
      nis: pickField(raw, ['nis', 'noinduk']),
      nisn: pickField(raw, ['nisn']),
      name,
      nickname: pickField(raw, ['namapanggilan', 'panggilan', 'nickname']),
      gender,
      birthPlace: pickField(raw, ['tempatlahir', 'tmplahir', 'birthplace']),
      birthDate: pickField(raw, ['tanggallahir', 'tgllahir', 'birthdate']),
      religion: pickField(raw, ['agama', 'religion']) || 'Islam',
      previousEducation: pickField(raw, ['pendidikansebelumnya', 'asalsekolah', 'tkasal']),
      address: pickField(raw, ['alamatsiswa', 'alamat', 'address']),
      fatherName,
      motherName,
      fatherJob: pickField(raw, ['pekerjaanayah', 'fatherjob']),
      motherJob: pickField(raw, ['pekerjaanibu', 'motherjob']),
      parentStreet: pickField(raw, ['jalanalamatortu', 'jalanortu', 'jalan', 'parentstreet', 'alamatortu']),
      parentVillage: pickField(raw, ['kelurahandesa', 'kelurahan', 'desa', 'parentvillage']),
      parentDistrict: pickField(raw, ['kecamatan', 'parentdistrict']),
      parentCity: pickField(raw, ['kabupatenkota', 'kabupaten', 'kota', 'parentcity']),
      parentProvince: pickField(raw, ['provinsi', 'parentprovince']),
      guardianName,
      guardianJob: pickField(raw, ['pekerjaanwali', 'guardianjob']),
      guardianAddress: pickField(raw, ['alamatwali', 'guardianaddress']),
      parentName,
    });
  }

  if (results.length === 0) {
    throw new Error(
      'Tidak ada baris siswa valid yang ditemukan. Pastikan ada kolom "Nama Lengkap Siswa *".',
    );
  }

  return results;
}

export function downloadStudentTemplateExcel(): void {
  const headers = [...STUDENT_EXCEL_HEADERS];
  const sample1 = [
    1,
    'Ahmad Fauzan Pratama',
    'Fauzan',
    '0145678901',
    '2026001',
    'Jakarta',
    '12 Mei 2015',
    'L',
    'Islam',
    'TK Harapan Bangsa',
    'Jl. Merdeka No. 10, Menteng, Jakarta Pusat',
    'Budi Santoso',
    'Siti Rahmawati',
    'Wiraswasta',
    'Ibu Rumah Tangga',
    'Jl. Merdeka No. 10',
    'Menteng',
    'Menteng',
    'Jakarta Pusat',
    'DKI Jakarta',
    '',
    '',
    '',
  ];
  const sample2 = [
    2,
    'Aisyah Putri Ramadhani',
    'Aisyah',
    '0145678902',
    '2026002',
    'Bandung',
    '24 Agustus 2015',
    'P',
    'Islam',
    'TK Tunas Mekar',
    'Jl. Melati No. 5, Coblong, Bandung',
    'Hendra Wijaya',
    'Dewi Lestari',
    'Pegawai Swasta',
    'Guru',
    'Jl. Melati No. 5',
    'Lebakgede',
    'Coblong',
    'Kota Bandung',
    'Jawa Barat',
    '',
    '',
    '',
  ];

  const emptyRows = Array.from({ length: 48 }, (_, i) => [
    i + 3,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
  ]);

  const ws = XLSX.utils.aoa_to_sheet([headers, sample1, sample2, ...emptyRows]);
  ws['!cols'] = headers.map((h, idx) => {
    if (idx === 0) return { wch: 5 };
    if (idx === 1) return { wch: 28 };
    if (idx === 3 || idx === 4) return { wch: 16 };
    if (idx === 10 || idx === 15 || idx === 22) return { wch: 28 };
    return { wch: Math.max(15, h.length + 3) };
  });

  // Force NISN (col 3) and NIS (col 4) as text format '@' so leading zeros are preserved
  forceTextFormatOnColumns(ws, [3, 4], 1, 50);

  const guideRows: string[][] = [
    ['PETUNJUK PENGISIAN TEMPLATE DATA SISWA RAPORTKU'],
    [],
    ['Kolom / Aturan', 'Keterangan'],
    ['1. Nama Lengkap Siswa *', 'Wajib diisi. Baris tanpa Nama Lengkap Siswa akan dilewati saat import.'],
    ['2. NISN & NIS', 'Sudah diformat sebagai Teks (@) agar angka nol di depan (mis. 0145...) tidak hilang.'],
    ['3. Jenis Kelamin (L/P)', 'Isi dengan huruf L (Laki-laki) atau P (Perempuan).'],
    ['4. Tanggal Lahir', 'Contoh format: 12 Mei 2015 atau 2015-05-12.'],
    ['5. Agama', 'Contoh: Islam, Kristen, Katolik, Hindu, Buddha, Konghucu. Default: Islam jika kosong.'],
    ['6. Alamat Orang Tua Terstruktur', 'Isi terpisah pada kolom Jalan, Kelurahan/Desa, Kecamatan, Kabupaten/Kota, dan Provinsi agar rapi di halaman Identitas Peserta Didik.'],
    ['7. Data Wali', 'Opsional. Isi jika peserta didik tinggal bersama wali selain orang tua kandung.'],
    ['8. Baris Contoh', 'Anda dapat menimpa atau menghapus 2 baris contoh sebelum mengunggah file .xlsx ke RaportKu.'],
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 34 }, { wch: 78 }];
  wsGuide['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Siswa');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk Pengisian');
  XLSX.writeFile(wb, 'Template_Import_Siswa_RaportKu.xlsx');
}

export function exportStudentsToExcel(students: Student[], school: SchoolIdentity): void {
  const headers = [...STUDENT_EXCEL_HEADERS];

  const rows = students.map((s, idx) => [
    idx + 1,
    sanitizeExcelTextCell(s.name),
    sanitizeExcelTextCell(s.nickname),
    sanitizeExcelTextCell(s.nisn),
    sanitizeExcelTextCell(s.nis),
    sanitizeExcelTextCell(s.birthPlace),
    sanitizeExcelTextCell(s.birthDate),
    s.gender,
    sanitizeExcelTextCell(s.religion),
    sanitizeExcelTextCell(s.previousEducation),
    sanitizeExcelTextCell(s.address),
    sanitizeExcelTextCell(s.fatherName),
    sanitizeExcelTextCell(s.motherName),
    sanitizeExcelTextCell(s.fatherJob),
    sanitizeExcelTextCell(s.motherJob),
    sanitizeExcelTextCell(s.parentStreet),
    sanitizeExcelTextCell(s.parentVillage),
    sanitizeExcelTextCell(s.parentDistrict),
    sanitizeExcelTextCell(s.parentCity),
    sanitizeExcelTextCell(s.parentProvince),
    sanitizeExcelTextCell(s.guardianName),
    sanitizeExcelTextCell(s.guardianJob),
    sanitizeExcelTextCell(s.guardianAddress),
  ]);

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = headers.map((h, idx) => {
    if (idx === 0) return { wch: 5 };
    if (idx === 1) return { wch: 28 };
    if (idx === 3 || idx === 4) return { wch: 16 };
    if (idx === 7) return { wch: 10 };
    if (idx === 10 || idx === 15 || idx === 22) return { wch: 28 };
    return { wch: Math.max(15, h.length + 3) };
  });

  if (rows.length > 0) {
    forceTextFormatOnColumns(ws, [3, 4], 1, rows.length);
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Siswa');
  const safeClass = (school.className || 'Kelas').replace(/[^a-zA-Z0-9_-]+/g, '_');
  XLSX.writeFile(wb, `Data_Siswa_${safeClass}.xlsx`);
}

function getKetuntasanLabel(stat: StudentStats | undefined): string {
  if (!stat || stat.gradedCount === 0) return 'Belum Dinilai';
  if (stat.belowKkmCount === 0) return 'Tuntas';
  return `Belum Tuntas (${stat.belowKkmCount} mapel)`;
}

export function exportLegerToExcel(
  students: Student[],
  subjects: Subject[],
  statsMap: Record<string, StudentStats>,
  school: SchoolIdentity,
): void {
  const wb = XLSX.utils.book_new();

  const legerHeaders = [
    'No',
    'NIS',
    'NISN',
    'Nama Siswa',
    'L/P',
    ...subjects.map((sub) => `${sanitizeExcelTextCell(sub.code || sub.name)} (KKM ${sub.kkm})`),
    'Jumlah Nilai',
    'Rata-Rata',
    'Predikat',
    'Peringkat',
    'Ketuntasan',
  ];

  const titleRow = [
    `LEGER NILAI AKHIR SEMESTER - ${sanitizeExcelTextCell(school.schoolName || 'Sekolah')}`,
  ];
  const subtitleRow = [
    `Kelas ${sanitizeExcelTextCell(school.className || '-')} | Semester ${school.semester} | Tahun Pelajaran ${sanitizeExcelTextCell(school.academicYear || '-')} | Wali Kelas: ${sanitizeExcelTextCell(school.homeroomTeacher || '-')}`,
  ];

  const legerRows = students.map((stu, idx) => {
    const stat = statsMap[stu.id];
    const subjectCells = subjects.map((sub) => {
      const val = stu.grades[sub.id];
      return typeof val === 'number' && Number.isFinite(val) ? val : '';
    });
    return [
      idx + 1,
      sanitizeExcelTextCell(stu.nis || '-'),
      sanitizeExcelTextCell(stu.nisn || '-'),
      sanitizeExcelTextCell(stu.name),
      stu.gender,
      ...subjectCells,
      stat && stat.gradedCount > 0 ? stat.totalScore : '',
      stat && stat.gradedCount > 0 ? Number(stat.average.toFixed(2)) : '',
      stat && stat.gradedCount > 0 ? stat.overallPredicate : '–',
      stat && stat.gradedCount > 0 ? stat.rank : '',
      sanitizeExcelTextCell(getKetuntasanLabel(stat)),
    ];
  });

  const wsLeger = XLSX.utils.aoa_to_sheet([
    titleRow,
    subtitleRow,
    [],
    legerHeaders,
    ...legerRows,
  ]);

  const lastColIdx = Math.max(0, legerHeaders.length - 1);
  wsLeger['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastColIdx } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastColIdx } },
  ];

  wsLeger['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 14 },
    { wch: 28 },
    { wch: 6 },
    ...subjects.map(() => ({ wch: 14 })),
    { wch: 13 },
    { wch: 11 },
    { wch: 10 },
    { wch: 10 },
    { wch: 22 },
  ];

  if (legerRows.length > 0) {
    forceTextFormatOnColumns(wsLeger, [1, 2], 4, 3 + legerRows.length);
  }

  XLSX.utils.book_append_sheet(wb, wsLeger, 'Leger Nilai');

  const gradedStats = Object.values(statsMap).filter((s) => s.gradedCount > 0);
  const classAvg =
    gradedStats.length > 0
      ? gradedStats.reduce((acc, s) => acc + s.average, 0) / gradedStats.length
      : 0;
  const passAllCount = gradedStats.filter((s) => s.belowKkmCount === 0).length;

  const summaryRows: (string | number)[][] = [
    ['Informasi Kelas', 'Keterangan'],
    ['Nama Sekolah', sanitizeExcelTextCell(school.schoolName || '-')],
    ['Jenjang / Fase', sanitizeExcelTextCell(`${school.level} / Fase ${school.fase}`)],
    ['Kelas', sanitizeExcelTextCell(school.className || '-')],
    ['Semester', sanitizeExcelTextCell(school.semester)],
    ['Tahun Pelajaran', sanitizeExcelTextCell(school.academicYear || '-')],
    ['Wali Kelas', sanitizeExcelTextCell(school.homeroomTeacher || '-')],
    ['Jumlah Siswa', students.length],
    ['Rata-Rata Kelas', Number(classAvg.toFixed(2))],
    ['Siswa Tuntas Seluruh KKM', sanitizeExcelTextCell(`${passAllCount} dari ${students.length} siswa`)],
    [],
    ['Kode Mapel', 'Nama Mata Pelajaran', 'KKM'],
    ...subjects.map((sub) => [
      sanitizeExcelTextCell(sub.code),
      sanitizeExcelTextCell(sub.name),
      sub.kkm,
    ]),
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 26 }, { wch: 42 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan & Mapel');

  const safeClass = (school.className || 'Kelas').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const safeYear = (school.academicYear || 'TA').replace(/[^a-zA-Z0-9_-]+/g, '-');
  XLSX.writeFile(wb, `Leger_Nilai_${safeClass}_${school.semester}_${safeYear}.xlsx`);
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  const sanitized = sanitizeExcelTextCell(value);
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function exportLegerToCsv(
  students: Student[],
  subjects: Subject[],
  statsMap: Record<string, StudentStats>,
  school: SchoolIdentity,
): void {
  const headers = [
    'No',
    'NIS',
    'NISN',
    'Nama Siswa',
    'L/P',
    ...subjects.map((sub) => `${sub.code || sub.name} (KKM ${sub.kkm})`),
    'Jumlah Nilai',
    'Rata-Rata',
    'Predikat',
    'Peringkat',
    'Ketuntasan',
  ];

  const rows = students.map((stu, idx) => {
    const stat = statsMap[stu.id];
    const subjectCells = subjects.map((sub) => {
      const val = stu.grades[sub.id];
      return typeof val === 'number' && Number.isFinite(val) ? val : '';
    });
    return [
      idx + 1,
      stu.nis || '-',
      stu.nisn || '-',
      stu.name,
      stu.gender,
      ...subjectCells,
      stat && stat.gradedCount > 0 ? stat.totalScore : '',
      stat && stat.gradedCount > 0 ? Number(stat.average.toFixed(2)) : '',
      stat && stat.gradedCount > 0 ? stat.overallPredicate : '–',
      stat && stat.gradedCount > 0 ? stat.rank : '',
      getKetuntasanLabel(stat),
    ];
  });

  const csvLines = [
    headers.map((h) => escapeCsvCell(h)).join(','),
    ...rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')),
  ];

  const csvContent = `\uFEFF${csvLines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  try {
    const safeClass = (school.className || 'Kelas').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const safeYear = (school.academicYear || 'TA').replace(/[^a-zA-Z0-9_-]+/g, '-');
    const a = document.createElement('a');
    a.href = url;
    a.download = `Leger_Nilai_${safeClass}_${school.semester}_${safeYear}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    URL.revokeObjectURL(url);
  }
}

import type {
  AppWorkspaceData,
  BackupEnvelope,
  EducationLevel,
  Fase,
  KokurikulerCapaian,
  MinistryHeaderKey,
  PaperSize,
  RaportFontKey,
  SchoolIdentity,
  SchoolTypeKey,
  Semester,
  Student,
  Subject,
  ThemePresetId,
} from '../types/raport';
import { isSafeImageDataUrl } from './image';

const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const MAX_STUDENTS = 5000;
const MAX_SUBJECTS = 100;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizeString(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeMultilineString(value: unknown, maxLen = 2000): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function safeJsonReviver(key: string, value: unknown): unknown {
  if (FORBIDDEN_KEYS.has(key)) return undefined;
  return value;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function clampScore(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  if (val < 0 || val > 100) return null;
  return Math.round(val * 100) / 100;
}

function sanitizeScoreMap(raw: unknown): Record<string, number> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, number> = {};
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    const score = clampScore(raw[key]);
    if (score !== null) {
      out[sanitizeString(key, 80)] = score;
    }
  }
  return out;
}

function sanitizeTpGrades(raw: unknown): Record<string, Record<string, number>> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, Record<string, number>> = {};
  for (const subId of Object.keys(raw)) {
    if (FORBIDDEN_KEYS.has(subId)) continue;
    const inner = raw[subId];
    if (isPlainObject(inner)) {
      out[sanitizeString(subId, 80)] = sanitizeScoreMap(inner);
    }
  }
  return out;
}

const VALID_LEVELS = new Set<EducationLevel>(['SD', 'SMP', 'SMA', 'SMK']);
const VALID_SCHOOL_TYPES = new Set<SchoolTypeKey>(['sd', 'mi', 'smp', 'mts', 'sma', 'ma', 'smk']);
const VALID_HEADERS = new Set<MinistryHeaderKey>([
  'kemendikbud',
  'kemendikdasmen',
  'kemendikbudristek',
  'kemenag',
]);
const VALID_FASES = new Set<Fase>(['A', 'B', 'C', 'D', 'E', 'F']);
const VALID_SEMESTERS = new Set<Semester>(['Ganjil', 'Genap']);
const VALID_FONTS = new Set<RaportFontKey>(['jakarta', 'arial', 'times', 'serif', 'calibri', 'mono']);
const VALID_PAPERS = new Set<PaperSize>(['A4', 'F4']);
const VALID_THEMES = new Set<ThemePresetId>([
  'kemendikbud',
  'madrasah',
  'garuda',
  'bahari',
  'tosca',
  'ungu',
  'jingga',
  'slate',
  'custom',
]);
const VALID_CAPAIAN = new Set<KokurikulerCapaian>(['BB', 'MB', 'BSH', 'SB']);

function sanitizeSchool(raw: unknown, fallback: SchoolIdentity): SchoolIdentity {
  if (!isPlainObject(raw)) return fallback;
  const level = VALID_LEVELS.has(raw.level as EducationLevel)
    ? (raw.level as EducationLevel)
    : fallback.level;
  const schoolType = VALID_SCHOOL_TYPES.has(raw.schoolType as SchoolTypeKey)
    ? (raw.schoolType as SchoolTypeKey)
    : fallback.schoolType;
  const ministryHeader = VALID_HEADERS.has(raw.ministryHeader as MinistryHeaderKey)
    ? (raw.ministryHeader as MinistryHeaderKey)
    : fallback.ministryHeader;
  const fase = VALID_FASES.has(raw.fase as Fase) ? (raw.fase as Fase) : fallback.fase;
  const semester = VALID_SEMESTERS.has(raw.semester as Semester)
    ? (raw.semester as Semester)
    : fallback.semester;
  const raportFont = VALID_FONTS.has(raw.raportFont as RaportFontKey)
    ? (raw.raportFont as RaportFontKey)
    : fallback.raportFont;
  const paperSize = VALID_PAPERS.has(raw.paperSize as PaperSize)
    ? (raw.paperSize as PaperSize)
    : fallback.paperSize;
  const themeId = VALID_THEMES.has(raw.themeId as ThemePresetId)
    ? (raw.themeId as ThemePresetId)
    : fallback.themeId;

  const gradeNum =
    typeof raw.grade === 'number' && Number.isInteger(raw.grade) && raw.grade >= 1 && raw.grade <= 12
      ? raw.grade
      : fallback.grade;
  const fontSizePt =
    typeof raw.raportFontSizePt === 'number' &&
    raw.raportFontSizePt >= 9 &&
    raw.raportFontSizePt <= 13
      ? raw.raportFontSizePt
      : fallback.raportFontSizePt;

  const logo =
    typeof raw.schoolLogo === 'string' && isSafeImageDataUrl(raw.schoolLogo)
      ? raw.schoolLogo
      : undefined;

  const heroBannerCustom =
    typeof raw.heroBannerCustom === 'string' && isSafeImageDataUrl(raw.heroBannerCustom)
      ? raw.heroBannerCustom
      : undefined;

  const validIntervals = new Set([30, 60, 300]);
  const autoBackupIntervalSec =
    typeof raw.autoBackupIntervalSec === 'number' && validIntervals.has(raw.autoBackupIntervalSec)
      ? (raw.autoBackupIntervalSec as 30 | 60 | 300)
      : fallback.autoBackupIntervalSec;

  return {
    schoolName: sanitizeString(raw.schoolName, 150) || fallback.schoolName,
    npsn: sanitizeString(raw.npsn, 30),
    address: sanitizeString(raw.address, 250),
    village: sanitizeString(raw.village, 100),
    district: sanitizeString(raw.district, 100),
    city: sanitizeString(raw.city, 100),
    province: sanitizeString(raw.province, 100),
    postalCode: sanitizeString(raw.postalCode, 15),
    phone: sanitizeString(raw.phone, 40),
    email: sanitizeString(raw.email, 120),
    website: sanitizeString(raw.website, 150),
    academicYear: sanitizeString(raw.academicYear, 30) || fallback.academicYear,
    semester,
    level,
    schoolType,
    ministryHeader,
    grade: gradeNum,
    fase,
    className: sanitizeString(raw.className, 40) || fallback.className,
    homeroomTeacher: sanitizeString(raw.homeroomTeacher, 120) || fallback.homeroomTeacher,
    homeroomNip: sanitizeString(raw.homeroomNip, 50),
    principalName: sanitizeString(raw.principalName, 120),
    principalNip: sanitizeString(raw.principalNip, 50),
    reportPlace: sanitizeString(raw.reportPlace, 100),
    reportDate: sanitizeString(raw.reportDate, 60),
    schoolLogo: logo,
    showKokurikulerInRaport:
      typeof raw.showKokurikulerInRaport === 'boolean'
        ? raw.showKokurikulerInRaport
        : fallback.showKokurikulerInRaport,
    raportFont,
    raportFontSizePt: fontSizePt,
    paperSize,
    themeId,
    customThemeHex:
      typeof raw.customThemeHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.customThemeHex)
        ? raw.customThemeHex
        : fallback.customThemeHex,
    autoBackupEnabled:
      typeof raw.autoBackupEnabled === 'boolean'
        ? raw.autoBackupEnabled
        : fallback.autoBackupEnabled,
    autoBackupIntervalSec,
    heroBannerPreset: sanitizeString(raw.heroBannerPreset, 40) || fallback.heroBannerPreset,
    heroBannerCustom,
  };
}

function sanitizeSubjects(raw: unknown): Subject[] {
  if (!Array.isArray(raw)) throw new Error('Daftar mata pelajaran tidak valid.');
  if (raw.length > MAX_SUBJECTS) throw new Error('Jumlah mata pelajaran melebihi batas.');

  return raw.filter(isPlainObject).map((item, idx) => {
    const kkmRaw = typeof item.kkm === 'number' && Number.isFinite(item.kkm) ? item.kkm : 75;
    const kkm = Math.max(0, Math.min(100, Math.round(kkmRaw)));
    const tps = Array.isArray(item.tps)
      ? item.tps.filter(isPlainObject).map((tp, tpIdx) => ({
          id: sanitizeString(tp.id, 80) || `tp_${idx}_${tpIdx}`,
          code: sanitizeString(tp.code, 20) || `TP ${tpIdx + 1}`,
          description: sanitizeMultilineString(tp.description, 500),
          semester: VALID_SEMESTERS.has(tp.semester as Semester)
            ? (tp.semester as Semester)
            : undefined,
        }))
      : [];

    return {
      id: sanitizeString(item.id, 80) || `sub_${idx}`,
      code: sanitizeString(item.code, 20) || `MP${idx + 1}`,
      name: sanitizeString(item.name, 120) || `Mata Pelajaran ${idx + 1}`,
      kkm,
      tps,
    };
  });
}

function sanitizeStudents(raw: unknown): Student[] {
  if (!Array.isArray(raw)) throw new Error('Daftar siswa tidak valid.');
  if (raw.length > MAX_STUDENTS) throw new Error('Jumlah siswa melebihi batas maksimal (5.000).');

  return raw.filter(isPlainObject).map((s, idx) => {
    const att = isPlainObject(s.attendance) ? s.attendance : {};
    const toNonNegInt = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(365, Math.round(v)) : 0;

    const ekskul = Array.isArray(s.extracurriculars)
      ? s.extracurriculars.filter(isPlainObject).map((ex, exIdx) => ({
          id: sanitizeString(ex.id, 80) || `ek_${idx}_${exIdx}`,
          name: sanitizeString(ex.name, 100),
          predicate: sanitizeString(ex.predicate, 40) || 'Baik',
          description: sanitizeMultilineString(ex.description, 500),
        }))
      : [];

    const photo =
      typeof s.photo === 'string' && isSafeImageDataUrl(s.photo) ? s.photo : undefined;

    return {
      id: sanitizeString(s.id, 80) || `stu_${idx}`,
      nis: sanitizeString(s.nis, 30),
      nisn: sanitizeString(s.nisn, 30),
      name: sanitizeString(s.name, 120) || `Siswa ${idx + 1}`,
      nickname: sanitizeString(s.nickname, 60),
      birthPlace: sanitizeString(s.birthPlace, 80),
      birthDate: sanitizeString(s.birthDate, 40),
      gender: s.gender === 'P' ? 'P' : 'L',
      religion: sanitizeString(s.religion, 40) || 'Islam',
      previousEducation: sanitizeString(s.previousEducation, 120),
      address: sanitizeString(s.address, 250),
      photo,
      parentName: sanitizeString(s.parentName, 120),
      fatherName: sanitizeString(s.fatherName, 120),
      motherName: sanitizeString(s.motherName, 120),
      fatherJob: sanitizeString(s.fatherJob, 80),
      motherJob: sanitizeString(s.motherJob, 80),
      parentStreet: sanitizeString(s.parentStreet, 150),
      parentVillage: sanitizeString(s.parentVillage, 80),
      parentDistrict: sanitizeString(s.parentDistrict, 80),
      parentCity: sanitizeString(s.parentCity, 80),
      parentProvince: sanitizeString(s.parentProvince, 80),
      guardianName: sanitizeString(s.guardianName, 120),
      guardianJob: sanitizeString(s.guardianJob, 80),
      guardianAddress: sanitizeString(s.guardianAddress, 200),
      grades: sanitizeScoreMap(s.grades),
      tpGrades: sanitizeTpGrades(s.tpGrades),
      utsGrades: sanitizeScoreMap(s.utsGrades),
      uasGrades: sanitizeScoreMap(s.uasGrades),
      attendance: {
        sakit: toNonNegInt(att.sakit),
        izin: toNonNegInt(att.izin),
        alpha: toNonNegInt(att.alpha),
      },
      extracurriculars: ekskul,
      teacherNote: sanitizeMultilineString(s.teacherNote, 2000),
      promotionDecision: sanitizeString(s.promotionDecision, 200) || undefined,
      customDescriptions: isPlainObject(s.customDescriptions)
        ? Object.fromEntries(
            Object.entries(s.customDescriptions)
              .filter(([k, v]) => !FORBIDDEN_KEYS.has(k) && typeof v === 'string')
              .map(([k, v]) => [sanitizeString(k, 80), sanitizeMultilineString(v, 2000)])
              .filter(([k, v]) => k.length > 0 && v.length > 0),
          )
        : undefined,
    };
  });
}

function sanitizeKokurikuler(
  raw: unknown,
  fallback: AppWorkspaceData['kokurikuler'],
): AppWorkspaceData['kokurikuler'] {
  if (!isPlainObject(raw)) return fallback;

  const dimensions = Array.isArray(raw.dimensions)
    ? raw.dimensions.filter(isPlainObject).map((d, idx) => ({
        id: sanitizeString(d.id, 80) || `dim_${idx}`,
        kode: sanitizeString(d.kode, 20) || `D${idx + 1}`,
        name: sanitizeString(d.name, 150),
        description: sanitizeMultilineString(d.description, 500),
        indikator: Array.isArray(d.indikator)
          ? d.indikator
              .map((ind) => sanitizeString(ind, 300))
              .filter(Boolean)
              .slice(0, 10)
          : undefined,
        isActive: typeof d.isActive === 'boolean' ? d.isActive : true,
        urutan: typeof d.urutan === 'number' && Number.isFinite(d.urutan) ? d.urutan : idx + 1,
      }))
    : fallback.dimensions;

  const activities = Array.isArray(raw.activities)
    ? raw.activities.filter(isPlainObject).map((a, idx) => ({
        id: sanitizeString(a.id, 80) || `keg_${idx}`,
        namaKegiatan: sanitizeString(a.namaKegiatan, 180),
        tema: sanitizeString(a.tema, 150),
        deskripsi: sanitizeMultilineString(a.deskripsi, 1000),
        guruPenilai: sanitizeString(a.guruPenilai, 120),
        semester: VALID_SEMESTERS.has(a.semester as Semester)
          ? (a.semester as Semester)
          : 'Ganjil',
        academicYear: sanitizeString(a.academicYear, 30),
        className: sanitizeString(a.className, 40),
        dimensiIds: Array.isArray(a.dimensiIds)
          ? a.dimensiIds.map((id) => sanitizeString(id, 80)).filter(Boolean)
          : [],
      }))
    : [];

  const assessments = Array.isArray(raw.assessments)
    ? raw.assessments.filter(isPlainObject).map((as, idx) => ({
        id: sanitizeString(as.id, 80) || `as_${idx}`,
        studentId: sanitizeString(as.studentId, 80),
        kegiatanId: sanitizeString(as.kegiatanId, 80),
        dimensiId: sanitizeString(as.dimensiId, 80),
        capaian: VALID_CAPAIAN.has(as.capaian as KokurikulerCapaian)
          ? (as.capaian as KokurikulerCapaian)
          : 'BSH',
        catatan: sanitizeMultilineString(as.catatan, 500),
      }))
    : [];

  const descriptions = Array.isArray(raw.descriptions)
    ? raw.descriptions.filter(isPlainObject).map((desc, idx) => ({
        id: sanitizeString(desc.id, 80) || `desc_${idx}`,
        studentId: sanitizeString(desc.studentId, 80),
        kegiatanId: sanitizeString(desc.kegiatanId, 80),
        deskripsiFinal: sanitizeMultilineString(desc.deskripsiFinal, 1500),
      }))
    : [];

  return { dimensions, activities, assessments, descriptions };
}

export function parseAndValidateBackupJson(
  rawText: string,
  fallbackWorkspace: AppWorkspaceData,
): BackupEnvelope {
  if (new Blob([rawText]).size > MAX_BACKUP_BYTES) {
    throw new Error('Ukuran file backup melebihi batas maksimal 10 MB.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, safeJsonReviver);
  } catch {
    throw new Error('File JSON tidak valid atau rusak.');
  }

  if (!isPlainObject(parsed)) {
    throw new Error('Struktur file backup tidak valid.');
  }

  // Support both wrapped BackupEnvelope and direct workspace object
  const dataObj = isPlainObject(parsed.data) ? parsed.data : parsed;
  if (!isPlainObject(dataObj)) {
    throw new Error('Data workspace tidak ditemukan di dalam file backup.');
  }

  if (parsed.app !== undefined && parsed.app !== 'raportku') {
    throw new Error('File backup bukan berasal dari aplikasi RaportKu.');
  }

  const school = sanitizeSchool(dataObj.school, fallbackWorkspace.school);
  const subjects = sanitizeSubjects(dataObj.subjects);
  const students = sanitizeStudents(dataObj.students);
  const kokurikuler = sanitizeKokurikuler(dataObj.kokurikuler, fallbackWorkspace.kokurikuler);

  return {
    app: 'raportku',
    schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1,
    exportedAt: sanitizeString(parsed.exportedAt, 40) || new Date().toISOString(),
    data: {
      school,
      subjects,
      students,
      kokurikuler,
      updatedAt: new Date().toISOString(),
    },
  };
}

export async function readBackupFile(
  file: File,
  fallbackWorkspace: AppWorkspaceData,
): Promise<BackupEnvelope> {
  if (file.size <= 0) throw new Error('File backup kosong.');
  if (file.size > MAX_BACKUP_BYTES) {
    throw new Error('Ukuran file backup maksimal 10 MB.');
  }
  if (!file.name.toLowerCase().endsWith('.json')) {
    throw new Error('Format file backup harus .json.');
  }
  const text = await file.text();
  return parseAndValidateBackupJson(text, fallbackWorkspace);
}

export function createBackupEnvelope(data: AppWorkspaceData): BackupEnvelope {
  return {
    app: 'raportku',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
}

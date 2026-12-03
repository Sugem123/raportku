export type EducationLevel = 'SD' | 'SMP' | 'SMA' | 'SMK';

export type SchoolTypeKey = 'sd' | 'mi' | 'smp' | 'mts' | 'sma' | 'ma' | 'smk';

export type MinistryHeaderKey =
  | 'kemendikbud'
  | 'kemendikdasmen'
  | 'kemendikbudristek'
  | 'kemenag';

export type Fase = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export type Semester = 'Ganjil' | 'Genap';

export type RaportFontKey = 'jakarta' | 'arial' | 'times' | 'serif' | 'calibri' | 'mono';

export type PaperSize = 'A4' | 'F4';

export type ThemePresetId =
  | 'kemendikbud'
  | 'madrasah'
  | 'garuda'
  | 'bahari'
  | 'tosca'
  | 'ungu'
  | 'jingga'
  | 'slate'
  | 'custom';

export type NavTabId =
  | 'beranda'
  | 'identitas'
  | 'siswa'
  | 'mapel'
  | 'tp'
  | 'nilai'
  | 'leger'
  | 'ekskul'
  | 'kokurikuler'
  | 'raport'
  | 'sertifikat'
  | 'penerima'
  | 'backup';

export interface TeacherProfile {
  id: string;
  teacherName: string;
  schoolName: string;
  level: EducationLevel;
  schoolType: SchoolTypeKey;
  grade: number;
  fase: Fase;
  className: string;
  pinSalt?: string;
  pinHash?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SchoolIdentity {
  schoolName: string;
  npsn: string;
  address: string;
  village: string;
  district: string;
  city: string;
  province: string;
  postalCode: string;
  phone: string;
  email: string;
  website: string;
  academicYear: string;
  semester: Semester;
  level: EducationLevel;
  schoolType: SchoolTypeKey;
  ministryHeader: MinistryHeaderKey;
  grade: number;
  fase: Fase;
  className: string;
  homeroomTeacher: string;
  homeroomNip: string;
  principalName: string;
  principalNip: string;
  reportPlace: string;
  reportDate: string;
  schoolLogo?: string;
  showKokurikulerInRaport: boolean;
  raportFont: RaportFontKey;
  raportFontSizePt: number;
  paperSize: PaperSize;
  themeId: ThemePresetId;
  customThemeHex: string;
  autoBackupEnabled?: boolean;
  autoBackupIntervalSec?: 30 | 60 | 300;
  heroBannerPreset?: string;
  heroBannerCustom?: string;
}

export interface LearningObjective {
  id: string;
  code: string;
  description: string;
  semester?: Semester;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  kkm: number;
  tps: LearningObjective[];
}

export interface ExtracurricularItem {
  id: string;
  name: string;
  predicate: string;
  description: string;
}

export interface AttendanceRecord {
  sakit: number;
  izin: number;
  alpha: number;
}

export interface Student {
  id: string;
  nis: string;
  nisn: string;
  name: string;
  nickname: string;
  birthPlace: string;
  birthDate: string;
  gender: 'L' | 'P';
  religion: string;
  previousEducation: string;
  address: string;
  photo?: string;
  parentName: string;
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
  /** Final grade per subjectId (0-100) */
  grades: Record<string, number>;
  /** TP grades: subjectId -> tpId -> score (0-100) */
  tpGrades: Record<string, Record<string, number>>;
  /** UTS / Sumatif Tengah Semester per subjectId */
  utsGrades: Record<string, number>;
  /** UAS / Sumatif Akhir Semester per subjectId */
  uasGrades: Record<string, number>;
  attendance: AttendanceRecord;
  extracurriculars: ExtracurricularItem[];
  teacherNote: string;
  promotionDecision?: string;
  customDescriptions?: Record<string, string>;
}

export type KokurikulerCapaian = 'BB' | 'MB' | 'BSH' | 'SB';

export interface KokurikulerDimension {
  id: string;
  kode?: string;
  name: string;
  description: string;
  indikator?: string[];
  isActive?: boolean;
  urutan: number;
}

export interface KokurikulerActivity {
  id: string;
  namaKegiatan: string;
  tema: string;
  deskripsi: string;
  guruPenilai: string;
  semester: Semester;
  academicYear: string;
  className: string;
  dimensiIds: string[];
}

export interface KokurikulerAssessment {
  id: string;
  studentId: string;
  kegiatanId: string;
  dimensiId: string;
  capaian: KokurikulerCapaian;
  catatan: string;
}

export interface KokurikulerDescription {
  id: string;
  studentId: string;
  kegiatanId: string;
  deskripsiFinal: string;
}

export interface KokurikulerState {
  dimensions: KokurikulerDimension[];
  activities: KokurikulerActivity[];
  assessments: KokurikulerAssessment[];
  descriptions: KokurikulerDescription[];
}

export interface AppWorkspaceData {
  school: SchoolIdentity;
  subjects: Subject[];
  students: Student[];
  kokurikuler: KokurikulerState;
  updatedAt: string;
}

export interface StudentStats {
  studentId: string;
  totalScore: number;
  gradedCount: number;
  average: number;
  rank: number;
  overallPredicate: 'A' | 'B' | 'C' | 'D' | '–';
  belowKkmCount: number;
}

export interface BackupSnapshot {
  id: string;
  profileId: string;
  createdAt: string;
  label: string;
  studentCount: number;
  data: AppWorkspaceData;
}

export interface BackupEnvelope {
  app: 'raportku';
  schemaVersion: number;
  exportedAt: string;
  profile?: Omit<TeacherProfile, 'pinSalt' | 'pinHash'>;
  data: AppWorkspaceData;
}

export interface ReadinessIndicator {
  id: 'identitas' | 'siswa' | 'mapel' | 'nilai' | 'ekskul' | 'kokurikuler';
  label: string;
  weight: number;
  score: number;
  weightedScore: number;
  done: boolean;
  detail: string;
}

export interface ReadinessBreakdown {
  totalPercent: number;
  indicators: ReadinessIndicator[];
}

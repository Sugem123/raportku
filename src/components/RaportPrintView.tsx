import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  IdCard,
  Printer,
  Settings2,
  Users,
  ZoomIn,
} from 'lucide-react';
import type {
  KokurikulerState,
  MinistryHeaderKey,
  PaperSize,
  RaportFontKey,
  SchoolIdentity,
  SchoolTypeKey,
  Student,
  StudentStats,
  Subject,
} from '../types/raport';
import {
  computeSubjectFinalScore,
  generateSubjectDescription,
  getPredicate,
  getPredicateLabel,
  getStudentKokurikulerSummary,
} from '../lib/calculations';
import { MINISTRY_HEADER_OPTIONS, SCHOOL_TYPE_OPTIONS } from '../data/defaults';
import { isSafeImageDataUrl } from '../utils/image';
import {
  exportIdentitasPdf,
  exportRaportPdf,
  exportSampulPdf,
} from '../utils/pdfExport';

export interface RaportPrintViewProps {
  students: Student[];
  subjects: Subject[];
  statsMap: Record<string, StudentStats>;
  school: SchoolIdentity;
  kokurikuler: KokurikulerState;
  initialStudentId?: string;
  onUpdateSchool?: (updater: (prev: SchoolIdentity) => SchoolIdentity) => void;
  onNavigateToStudents?: () => void;
}

type DocumentMode = 'raport' | 'sampul' | 'identitas';
type DescriptionMode = 'auto' | 'compact';
type LogoMode = 'tutwuri' | 'school';
type PreviewZoom = 75 | 100;

interface ColumnVisibility {
  no: boolean;
  kkm: boolean;
  finalScore: boolean;
  predicate: boolean;
  description: boolean;
}

interface PrintPreferences {
  fontKey: RaportFontKey;
  fontSizePt: number;
  visibleColumns: ColumnVisibility;
  descriptionMode: DescriptionMode;
  showRank: boolean;
  logoMode: LogoMode;
  showPhotoFrame: boolean;
}

const PRINT_PREFS_STORAGE_KEY = 'eraport_print_prefs_v1';

const DEFAULT_COLUMNS: ColumnVisibility = {
  no: true,
  kkm: true,
  finalScore: true,
  predicate: true,
  description: true,
};

const FONT_OPTIONS: Array<{ key: RaportFontKey; label: string }> = [
  { key: 'serif', label: 'Source Serif 4' },
  { key: 'times', label: 'Times New Roman' },
  { key: 'jakarta', label: 'Plus Jakarta Sans' },
  { key: 'arial', label: 'Arial' },
  { key: 'calibri', label: 'Calibri' },
  { key: 'mono', label: 'IBM Plex Mono' },
];

const FONT_SIZE_OPTIONS = [9, 10, 11, 12, 13] as const;

function loadPrintPreferences(school: SchoolIdentity): PrintPreferences {
  const fallback: PrintPreferences = {
    fontKey: school.raportFont,
    fontSizePt: school.raportFontSizePt,
    visibleColumns: DEFAULT_COLUMNS,
    descriptionMode: 'auto',
    showRank: true,
    logoMode: isSafeImageDataUrl(school.schoolLogo) ? 'school' : 'tutwuri',
    showPhotoFrame: true,
  };

  try {
    const raw = localStorage.getItem(PRINT_PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PrintPreferences>;
    return {
      fontKey: parsed.fontKey ?? fallback.fontKey,
      fontSizePt:
        typeof parsed.fontSizePt === 'number' ? parsed.fontSizePt : fallback.fontSizePt,
      visibleColumns: {
        ...DEFAULT_COLUMNS,
        ...(parsed.visibleColumns ?? {}),
      },
      descriptionMode: parsed.descriptionMode === 'compact' ? 'compact' : 'auto',
      showRank: typeof parsed.showRank === 'boolean' ? parsed.showRank : true,
      logoMode: parsed.logoMode === 'tutwuri' || parsed.logoMode === 'school'
        ? parsed.logoMode
        : fallback.logoMode,
      showPhotoFrame:
        typeof parsed.showPhotoFrame === 'boolean' ? parsed.showPhotoFrame : true,
    };
  } catch {
    return fallback;
  }
}

function estimateSubjectRowHeightMm(
  student: Student,
  subject: Subject,
  descMode: DescriptionMode,
  showDescription: boolean,
  fontSizePt: number,
): number {
  if (!showDescription) {
    return fontSizePt >= 12 ? 10 : 8.5;
  }
  const computed = computeSubjectFinalScore(student, subject);
  const finalScore = computed ?? undefined;
  const desc = generateSubjectDescription(student, subject, finalScore, descMode);
  const charsPerLine = fontSizePt >= 12 ? 46 : fontSizePt <= 10 ? 58 : 52;
  const lineHeightMm = fontSizePt >= 12 ? 4.6 : fontSizePt <= 10 ? 3.8 : 4.2;

  const highLines = Math.max(1, Math.ceil((desc.highest?.length || 1) / charsPerLine));
  const lowLines = desc.lowest
    ? Math.max(1, Math.ceil(desc.lowest.length / charsPerLine))
    : 0;
  const nameLines = Math.max(1, Math.ceil((subject.name?.length || 1) / 22));

  const textLines = Math.max(nameLines, highLines + lowLines);
  const dividerPadding = desc.lowest ? 3.5 : 0;
  return Math.max(9.5, textLines * lineHeightMm + 4.5 + dividerPadding);
}

function computePage1SubjectSplit(
  student: Student,
  subjects: Subject[],
  descMode: DescriptionMode,
  showDescription: boolean,
  fontSizePt: number,
  paperSize: PaperSize,
): number {
  if (subjects.length === 0) return 0;

  const pageHeightMm = paperSize === 'F4' ? 330 : 297;
  const verticalMarginsMm = 24;
  const headerAndIdentityMm = 68;
  const tableHeaderMm = 10;
  const footerReserveMm = 16;
  const maxBodyMm = pageHeightMm - verticalMarginsMm - headerAndIdentityMm - tableHeaderMm;

  const rowHeights = subjects.map((sub) =>
    estimateSubjectRowHeightMm(student, sub, descMode, showDescription, fontSizePt),
  );
  const totalHeight = rowHeights.reduce((sum, h) => sum + h, 0);

  if (totalHeight + footerReserveMm <= maxBodyMm) {
    return subjects.length;
  }

  let acc = 0;
  let splitIdx = 0;
  for (let i = 0; i < rowHeights.length; i++) {
    if (acc + rowHeights[i] > maxBodyMm && i > 0) {
      break;
    }
    acc += rowHeights[i];
    splitIdx = i + 1;
  }

  return Math.max(1, splitIdx);
}

function TutWuriEmblem({ className = 'h-28 w-auto sm:h-32' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={`${className} text-slate-900`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-label="Lambang Tut Wuri Handayani"
    >
      <polygon points="50,6 90,28 90,72 50,94 10,72 10,28" strokeWidth="2.5" />
      <polygon points="50,13 83,31 83,69 50,87 17,69 17,31" strokeWidth="1.2" />
      <circle cx="50" cy="46" r="14" strokeWidth="2" />
      <path d="M32 64 C40 56, 60 56, 68 64" strokeWidth="2" />
      <path d="M50 24 L50 32 M36 30 L41 36 M64 30 L59 36" strokeWidth="2" />
      <text
        x="50"
        y="77"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="700"
        fill="currentColor"
        stroke="none"
      >
        TUT WURI HANDAYANI
      </text>
    </svg>
  );
}

export const RaportPrintView: React.FC<RaportPrintViewProps> = ({
  students,
  subjects,
  statsMap,
  school,
  kokurikuler,
  initialStudentId,
  onUpdateSchool,
  onNavigateToStudents,
}) => {
  const initialPrefs = useMemo(() => loadPrintPreferences(school), []);

  const [docMode, setDocMode] = useState<DocumentMode>('raport');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    initialStudentId && students.some((s) => s.id === initialStudentId)
      ? initialStudentId
      : (students[0]?.id ?? ''),
  );
  const [batchPrint, setBatchPrint] = useState<boolean>(false);
  const [descMode, setDescMode] = useState<DescriptionMode>(initialPrefs.descriptionMode);
  const [showRank, setShowRank] = useState<boolean>(initialPrefs.showRank);
  const [columns, setColumns] = useState<ColumnVisibility>(initialPrefs.visibleColumns);
  const [logoMode, setLogoMode] = useState<LogoMode>(initialPrefs.logoMode);
  const [showPhotoFrame, setShowPhotoFrame] = useState<boolean>(initialPrefs.showPhotoFrame);
  const [previewZoom, setPreviewZoom] = useState<PreviewZoom>(100);

  const [localPaperSize, setLocalPaperSize] = useState<PaperSize>(school.paperSize);
  const [localFont, setLocalFont] = useState<RaportFontKey>(initialPrefs.fontKey);
  const [localFontSize, setLocalFontSize] = useState<number>(initialPrefs.fontSizePt);
  const [localSchoolType, setLocalSchoolType] = useState<SchoolTypeKey>(school.schoolType);
  const [localMinistryHeader, setLocalMinistryHeader] = useState<MinistryHeaderKey>(
    school.ministryHeader,
  );

  const [pendingAction, setPendingAction] = useState<'print' | 'pdf' | null>(null);

  useEffect(() => {
    if (initialStudentId && students.some((s) => s.id === initialStudentId)) {
      setSelectedStudentId(initialStudentId);
      setBatchPrint(false);
    }
  }, [initialStudentId, students]);

  const paperSize = onUpdateSchool ? school.paperSize : localPaperSize;
  const raportFont = onUpdateSchool ? school.raportFont : localFont;
  const raportFontSizePt = onUpdateSchool ? school.raportFontSizePt : localFontSize;
  const activeSchoolType = onUpdateSchool ? school.schoolType : localSchoolType;
  const activeMinistryHeader = onUpdateSchool ? school.ministryHeader : localMinistryHeader;

  useEffect(() => {
    try {
      const prefs: PrintPreferences = {
        fontKey: raportFont,
        fontSizePt: raportFontSizePt,
        visibleColumns: columns,
        descriptionMode: descMode,
        showRank,
        logoMode,
        showPhotoFrame,
      };
      localStorage.setItem(PRINT_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [raportFont, raportFontSizePt, columns, descMode, showRank, logoMode, showPhotoFrame]);

  const handlePaperSizeChange = (size: PaperSize) => {
    if (onUpdateSchool) {
      onUpdateSchool((prev) => ({ ...prev, paperSize: size }));
    } else {
      setLocalPaperSize(size);
    }
  };

  const handleFontChange = (font: RaportFontKey) => {
    setLocalFont(font);
    if (onUpdateSchool) {
      onUpdateSchool((prev) => ({ ...prev, raportFont: font }));
    }
  };

  const handleFontSizeChange = (sizePt: number) => {
    setLocalFontSize(sizePt);
    if (onUpdateSchool) {
      onUpdateSchool((prev) => ({ ...prev, raportFontSizePt: sizePt }));
    }
  };

  const handleSchoolTypeChange = (schoolType: SchoolTypeKey) => {
    const matched = SCHOOL_TYPE_OPTIONS.find((opt) => opt.key === schoolType);
    setLocalSchoolType(schoolType);
    if (onUpdateSchool && matched) {
      onUpdateSchool((prev) => ({
        ...prev,
        schoolType,
        level: matched.level,
      }));
    }
  };

  const handleMinistryHeaderChange = (ministryHeader: MinistryHeaderKey) => {
    setLocalMinistryHeader(ministryHeader);
    if (onUpdateSchool) {
      onUpdateSchool((prev) => ({ ...prev, ministryHeader }));
    }
  };

  const activeIndex = useMemo(() => {
    const idx = students.findIndex((s) => s.id === selectedStudentId);
    return idx >= 0 ? idx : 0;
  }, [students, selectedStudentId]);

  const activeStudent = students[activeIndex] ?? null;

  const studentsToRender = useMemo(() => {
    if (students.length === 0) return [];
    if (batchPrint) return students;
    return activeStudent ? [activeStudent] : [];
  }, [students, batchPrint, activeStudent]);

  const incompleteIdStudents = useMemo(() => {
    return studentsToRender.filter((s) => {
      const nisMissing = !s.nis?.trim() || s.nis.trim() === '-';
      const nisnMissing = !s.nisn?.trim() || s.nisn.trim() === '-';
      return nisMissing || nisnMissing;
    });
  }, [studentsToRender]);

  const schoolTypeInfo = useMemo(
    () =>
      SCHOOL_TYPE_OPTIONS.find((opt) => opt.key === activeSchoolType) ?? SCHOOL_TYPE_OPTIONS[0],
    [activeSchoolType],
  );

  const ministryInfo = useMemo(
    () =>
      MINISTRY_HEADER_OPTIONS.find((opt) => opt.key === activeMinistryHeader) ??
      MINISTRY_HEADER_OPTIONS[0],
    [activeMinistryHeader],
  );

  const effectiveSchool = useMemo<SchoolIdentity>(
    () => ({
      ...school,
      schoolType: activeSchoolType,
      level: schoolTypeInfo.level,
      ministryHeader: activeMinistryHeader,
      paperSize,
      raportFont,
      raportFontSizePt,
    }),
    [
      school,
      activeSchoolType,
      schoolTypeInfo.level,
      activeMinistryHeader,
      paperSize,
      raportFont,
      raportFontSizePt,
    ],
  );

  const hasSafeLogo = isSafeImageDataUrl(school.schoolLogo);
  const fontClass = `raport-font-${raportFont}`;
  const sizeClass = `raport-size-${raportFontSizePt}`;
  const pageWidthClass = paperSize === 'F4' ? 'max-w-[215mm]' : 'max-w-[210mm]';
  const pageMinHeightClass = paperSize === 'F4' ? 'min-h-[330mm]' : 'min-h-[297mm]';

  const toggleColumn = (key: keyof ColumnVisibility) => {
    setColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePrevStudent = () => {
    if (students.length === 0) return;
    const prevIdx = (activeIndex - 1 + students.length) % students.length;
    setSelectedStudentId(students[prevIdx].id);
  };

  const handleNextStudent = () => {
    if (students.length === 0) return;
    const nextIdx = (activeIndex + 1) % students.length;
    setSelectedStudentId(students[nextIdx].id);
  };

  const executeAction = (action: 'print' | 'pdf') => {
    if (action === 'print') {
      window.print();
      return;
    }
    if (docMode === 'sampul') {
      exportSampulPdf({
        students: studentsToRender,
        school: effectiveSchool,
        logoMode,
      });
      return;
    }
    if (docMode === 'identitas') {
      exportIdentitasPdf({
        students: studentsToRender,
        school: effectiveSchool,
        showPhotoFrame,
      });
      return;
    }
    exportRaportPdf({
      students: studentsToRender,
      subjects,
      statsMap,
      school: effectiveSchool,
      kokurikuler,
      visibleCols: {
        kkm: columns.kkm,
        nilai: columns.finalScore,
        predikat: columns.predicate,
        deskripsi: columns.description,
      },
      descMode,
      showRank,
    });
  };

  const handleTriggerAction = (action: 'print' | 'pdf') => {
    if (studentsToRender.length === 0) return;
    if (incompleteIdStudents.length > 0) {
      setPendingAction(action);
      return;
    }
    executeAction(action);
  };

  const pageSizeCss =
    paperSize === 'F4'
      ? '@page { size: 215mm 330mm; margin: 12mm 14mm; }'
      : '@page { size: A4 portrait; margin: 12mm 14mm; }';

  const renderSubjectRows = (
    student: Student,
    subjectSlice: Subject[],
    startIndex: number,
  ) => {
    return subjectSlice.map((subject, idx) => {
      const computed = computeSubjectFinalScore(student, subject);
      const finalScore = computed ?? undefined;
      const predicate = getPredicate(finalScore, subject.kkm);
      const desc = generateSubjectDescription(student, subject, finalScore, descMode);
      const isBelowKkm = typeof finalScore === 'number' && finalScore < subject.kkm;

      return (
        <tr key={subject.id} className="align-top">
          {columns.no && (
            <td className="border border-slate-900 px-2 py-1.5 text-center font-mono-num">
              {startIndex + idx + 1}
            </td>
          )}
          <td className="border border-slate-900 px-2.5 py-1.5 font-medium text-slate-900">
            {subject.name}
          </td>
          {columns.kkm && (
            <td className="border border-slate-900 px-2 py-1.5 text-center font-mono-num">
              {subject.kkm}
            </td>
          )}
          {columns.finalScore && (
            <td
              className={`border border-slate-900 px-2 py-1.5 text-center font-bold font-mono-num ${
                isBelowKkm ? 'text-red-700' : 'text-slate-950'
              }`}
            >
              {typeof finalScore === 'number' ? finalScore : '–'}
            </td>
          )}
          {columns.predicate && (
            <td
              className={`border border-slate-900 px-2 py-1.5 text-center font-semibold ${
                isBelowKkm ? 'text-red-700' : 'text-slate-950'
              }`}
            >
              {predicate}
            </td>
          )}
          {columns.description && (
            <td className="border border-slate-900 p-0 text-[0.9em] leading-snug">
              <div className="px-2.5 py-1.5">{desc.highest}</div>
              {desc.lowest && (
                <div className="border-t border-slate-400 px-2.5 py-1.5 text-slate-800">
                  {desc.lowest}
                </div>
              )}
            </td>
          )}
        </tr>
      );
    });
  };

  const renderSubjectTableHeader = () => (
    <thead>
      <tr className="bg-slate-100 text-slate-900">
        {columns.no && (
          <th className="w-10 print:w-7 border border-slate-900 px-2 py-2 text-center font-bold">
            No
          </th>
        )}
        <th className="w-[24%] print:w-[20%] border border-slate-900 px-2.5 py-2 text-left font-bold">
          Mata Pelajaran
        </th>
        {columns.kkm && (
          <th className="w-13 print:w-10 border border-slate-900 px-2 py-2 text-center font-bold">
            KKM
          </th>
        )}
        {columns.finalScore && (
          <th className="w-18 print:w-12 border border-slate-900 px-2 py-2 text-center font-bold">
            Nilai Akhir
          </th>
        )}
        {columns.predicate && (
          <th className="w-16 print:w-12 border border-slate-900 px-2 py-2 text-center font-bold">
            Predikat
          </th>
        )}
        {columns.description && (
          <th className="border border-slate-900 px-2.5 py-2 text-left font-bold">
            Deskripsi Capaian Kompetensi
          </th>
        )}
      </tr>
    </thead>
  );

  const renderSubjectTableFooter = (student: Student) => {
    const stats = statsMap[student.id];
    const totalScore = stats ? stats.totalScore : 0;
    const gradedCount = stats ? stats.gradedCount : 0;
    const average = stats && gradedCount > 0 ? stats.average.toFixed(2) : '–';
    const overallPredicate = stats && gradedCount > 0 ? stats.overallPredicate : '–';
    const predLabel = getPredicateLabel(overallPredicate);
    const rankText =
      showRank && stats && gradedCount > 0
        ? ` · Peringkat ke-${stats.rank} dari ${students.length} siswa`
        : '';

    const labelColSpan = (columns.no ? 1 : 0) + 1 + (columns.kkm ? 1 : 0);

    return (
      <tfoot>
        <tr className="bg-slate-50 font-semibold">
          <td colSpan={labelColSpan} className="border border-slate-900 px-2.5 py-1.5 text-right">
            Jumlah Nilai
          </td>
          {columns.finalScore && (
            <td className="border border-slate-900 px-2 py-1.5 text-center font-bold font-mono-num">
              {gradedCount > 0 ? totalScore : '–'}
            </td>
          )}
          {columns.predicate && <td className="border border-slate-900 px-2 py-1.5" />}
          {columns.description && (
            <td className="border border-slate-900 px-2.5 py-1.5 text-left font-normal text-slate-700">
              {gradedCount > 0 ? `dari ${gradedCount} mata pelajaran dinilai` : ''}
            </td>
          )}
        </tr>
        <tr className="bg-slate-50 font-semibold">
          <td colSpan={labelColSpan} className="border border-slate-900 px-2.5 py-1.5 text-right">
            Rata-Rata
          </td>
          {columns.finalScore && (
            <td className="border border-slate-900 px-2 py-1.5 text-center font-bold font-mono-num">
              {average}
            </td>
          )}
          {columns.predicate && (
            <td className="border border-slate-900 px-2 py-1.5 text-center font-bold">
              {overallPredicate}
            </td>
          )}
          {columns.description && (
            <td className="border border-slate-900 px-2.5 py-1.5 text-left font-normal text-slate-800">
              {gradedCount > 0 ? `${predLabel}${rankText}` : ''}
            </td>
          )}
        </tr>
      </tfoot>
    );
  };

  return (
    <div className="space-y-6">
      <style>{pageSizeCss}</style>

      {/* Control Panel (no-print) */}
      <section className="no-print rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-text)]">
              <Settings2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Pengaturan Cetak Raport Standar E-Raport
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Format dokumen cetak mengikuti standar resmi e-raport Kemendikdasmen / Kemenag.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDocMode('raport')}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                docMode === 'raport'
                  ? 'rk-btn-primary border-transparent'
                  : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--border-default)]'
              }`}
            >
              <FileText className="h-4 w-4" />
              Cetak Isi Raport
            </button>
            <button
              type="button"
              onClick={() => setDocMode('sampul')}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                docMode === 'sampul'
                  ? 'rk-btn-primary border-transparent'
                  : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--border-default)]'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Cetak Sampul Raport
            </button>
            <button
              type="button"
              onClick={() => setDocMode('identitas')}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                docMode === 'identitas'
                  ? 'rk-btn-primary border-transparent'
                  : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--border-default)]'
              }`}
            >
              <IdCard className="h-4 w-4" />
              Identitas Peserta Didik
            </button>

            <button
              type="button"
              onClick={() => handleTriggerAction('pdf')}
              disabled={students.length === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-sm transition hover:bg-[var(--border-default)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Ekspor PDF
            </button>
            <button
              type="button"
              onClick={() => handleTriggerAction('print')}
              disabled={students.length === 0}
              className="rk-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Cetak Printer
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[var(--border-default)] pt-4 md:grid-cols-2 xl:grid-cols-4">
          {/* Student Selector & Batch */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              Pilih Peserta Didik
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevStudent}
                disabled={students.length <= 1 || batchPrint}
                aria-label="Siswa sebelumnya"
                className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2 text-[var(--text-primary)] hover:bg-[var(--border-default)] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <select
                value={activeStudent?.id ?? ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                disabled={students.length === 0 || batchPrint}
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)] disabled:opacity-50"
              >
                {students.length === 0 ? (
                  <option value="">Belum ada data siswa</option>
                ) : (
                  students.map((s, idx) => (
                    <option key={s.id} value={s.id}>
                      {idx + 1}. {s.name} ({s.nis || '-'})
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                onClick={handleNextStudent}
                disabled={students.length <= 1 || batchPrint}
                aria-label="Siswa berikutnya"
                className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2 text-[var(--text-primary)] hover:bg-[var(--border-default)] disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={batchPrint}
                onChange={(e) => setBatchPrint(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--primary)]"
              />
              <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              Cetak Semua Siswa (Batch Print)
            </label>
          </div>

          {/* Paper & Typography */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              Kertas &amp; Tipografi Dokumen
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={paperSize}
                onChange={(e) => handlePaperSizeChange(e.target.value as PaperSize)}
                aria-label="Ukuran Kertas"
                className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="A4">Kertas A4 (210×297mm)</option>
                <option value="F4">Kertas F4 (215×330mm)</option>
              </select>
              <select
                value={raportFontSizePt}
                onChange={(e) => handleFontSizeChange(Number(e.target.value))}
                aria-label="Ukuran Font"
                className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
              >
                {FONT_SIZE_OPTIONS.map((pt) => (
                  <option key={pt} value={pt}>
                    Ukuran {pt}pt
                  </option>
                ))}
              </select>
            </div>
            <select
              value={raportFont}
              onChange={(e) => handleFontChange(e.target.value as RaportFontKey)}
              aria-label="Font Raport"
              className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f.key} value={f.key}>
                  Font: {f.label}
                </option>
              ))}
            </select>
          </div>

          {/* Mode-specific Controls */}
          {docMode === 'raport' && (
            <>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Kolom Tabel Nilai
                </label>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-[var(--text-primary)]">
                  {(
                    [
                      ['no', 'No'],
                      ['kkm', 'KKM'],
                      ['finalScore', 'Nilai Akhir'],
                      ['predicate', 'Predikat'],
                      ['description', 'Deskripsi Capaian'],
                    ] as Array<[keyof ColumnVisibility, string]>
                  ).map(([key, label]) => (
                    <label key={key} className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={columns[key]}
                        onChange={() => toggleColumn(key)}
                        className="h-3.5 w-3.5 rounded border-[var(--border-strong)] accent-[var(--primary)]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Mode Deskripsi &amp; Peringkat
                </label>
                <select
                  value={descMode}
                  onChange={(e) => setDescMode(e.target.value as DescriptionMode)}
                  aria-label="Mode Deskripsi"
                  className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="auto">Otomatis Lengkap (Tertinggi &amp; Perlu Bimbingan)</option>
                  <option value="compact">Ringkas (Fokus Capaian Utama)</option>
                </select>
                <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={showRank}
                    onChange={(e) => setShowRank(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--primary)]"
                  />
                  <Award className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  Tampilkan Peringkat di Rata-Rata
                </label>
              </div>
            </>
          )}

          {docMode === 'sampul' && (
            <>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Logo Sampul Raport
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLogoMode('tutwuri')}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                      logoMode === 'tutwuri'
                        ? 'rk-btn-primary border-transparent'
                        : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    Tut Wuri Handayani
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoMode('school')}
                    disabled={!hasSafeLogo}
                    title={!hasSafeLogo ? 'Unggah logo sekolah di Identitas Sekolah' : undefined}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                      logoMode === 'school'
                        ? 'rk-btn-primary border-transparent'
                        : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    Logo Sekolah
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Jenjang &amp; Kementerian Sampul
                </label>
                <select
                  value={activeSchoolType}
                  onChange={(e) => handleSchoolTypeChange(e.target.value as SchoolTypeKey)}
                  aria-label="Jenjang Sekolah"
                  className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
                >
                  {SCHOOL_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <select
                  value={activeMinistryHeader}
                  onChange={(e) =>
                    handleMinistryHeaderChange(e.target.value as MinistryHeaderKey)
                  }
                  aria-label="Kementerian"
                  className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
                >
                  {MINISTRY_HEADER_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {docMode === 'identitas' && (
            <div className="space-y-2 md:col-span-2">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Opsi Halaman Identitas Peserta Didik
              </label>
              <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={showPhotoFrame}
                  onChange={(e) => setShowPhotoFrame(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--primary)]"
                />
                <span>Tampilkan bingkai Pas Foto 3×4 jika belum diunggah</span>
              </label>
            </div>
          )}
        </div>

        {/* Preview Zoom Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-3 text-xs">
          <span className="text-[var(--text-muted)]">
            Pratinjau Dokumen ({paperSize}) — {studentsToRender.length} siswa dipilih
          </span>
          <div className="flex items-center gap-1.5">
            <ZoomIn className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <span className="text-[var(--text-secondary)]">Zoom Pratinjau:</span>
            {([75, 100] as PreviewZoom[]).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setPreviewZoom(z)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  previewZoom === z
                    ? 'rk-btn-primary border-transparent'
                    : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                {z}%
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Incomplete Student ID Modal */}
      {pendingAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="incomplete-id-modal-title"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="incomplete-id-modal-title"
                  className="text-sm font-bold text-[var(--text-primary)]"
                >
                  Data NIS / NISN Belum Lengkap
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Terdapat {incompleteIdStudents.length} peserta didik yang belum memiliki NIS atau
                  NISN lengkap:
                </p>
              </div>
            </div>

            <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-primary)]">
              {incompleteIdStudents.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2">
                  <span className="font-medium">{s.name}</span>
                  <span className="font-mono-num text-[var(--text-muted)]">
                    NIS: {s.nis || '-'} / NISN: {s.nisn || '-'}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--border-default)]"
              >
                Batal
              </button>
              {onNavigateToStudents && (
                <button
                  type="button"
                  onClick={() => {
                    setPendingAction(null);
                    onNavigateToStudents();
                  }}
                  className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  Buka Data Siswa
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const act = pendingAction;
                  setPendingAction(null);
                  executeAction(act);
                }}
                className="rk-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
              >
                {pendingAction === 'pdf' ? 'Tetap Ekspor PDF' : 'Tetap Lanjut Cetak'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {studentsToRender.length === 0 ? (
        <div className="no-print rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-12 text-center">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Belum ada data peserta didik untuk dicetak.
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Tambahkan data siswa terlebih dahulu pada menu Data Siswa.
          </p>
        </div>
      ) : (
        /* Print Container with overflow-x-auto & preview zoom */
        <div className="overflow-x-auto pb-4 print:overflow-visible print:pb-0">
          <div
            className={`print-only-container space-y-8 origin-top transition-transform print:transform-none ${
              previewZoom === 75 ? 'scale-75' : 'scale-100'
            }`}
          >
            {studentsToRender.map((student) => {
              const hasSafePhoto = isSafeImageDataUrl(student.photo);

              if (docMode === 'sampul') {
                const useSchoolLogo = logoMode === 'school' && hasSafeLogo;
                return (
                  <div key={student.id} className="raport-student-group">
                    <article
                      className={`raport-page mx-auto ${pageWidthClass} ${pageMinHeightClass} ${fontClass} ${sizeClass} flex flex-col justify-between rounded-lg border border-slate-300 bg-white p-[18mm] text-slate-950 shadow-md`}
                    >
                      <div className="flex flex-col items-center pt-8 text-center">
                        {useSchoolLogo ? (
                          <img
                            src={school.schoolLogo}
                            alt={`Logo ${school.schoolName}`}
                            className="h-28 w-28 sm:h-30 sm:w-30 object-contain"
                          />
                        ) : (
                          <TutWuriEmblem className="h-28 w-auto sm:h-32" />
                        )}

                        <div className="mt-10 space-y-1.5">
                          <h1 className="text-[17pt] font-bold tracking-[0.22em] uppercase">
                            R A P O R
                          </h1>
                          <p className="text-[14.5pt] font-bold uppercase">PESERTA DIDIK</p>
                          <p className="text-[14.5pt] font-bold uppercase">
                            {schoolTypeInfo.title}
                          </p>
                          <p className="text-[14.5pt] font-bold">{schoolTypeInfo.abbr}</p>
                        </div>
                      </div>

                      <div className="mx-auto my-12 w-full max-w-[174mm] space-y-6 text-center">
                        <div className="space-y-1.5">
                          <p className="text-[0.95em] font-semibold">Nama Peserta Didik :</p>
                          <div className="flex min-h-[12mm] items-center justify-center border-[1.5px] border-slate-900 px-4 py-2.5 text-[1.15em] font-bold uppercase tracking-wide">
                            {student.name}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-[0.95em] font-semibold">NISN / NIS</p>
                          <div className="flex min-h-[12mm] items-center justify-center border-[1.5px] border-slate-900 px-4 py-2.5 text-[1.05em] font-bold font-mono-num">
                            {student.nisn || '-'} / {student.nis || '-'}
                          </div>
                        </div>
                      </div>

                      <div className="pb-6 text-center">
                        <p className="text-[13pt] font-medium uppercase tracking-wide leading-relaxed">
                          {ministryInfo.line1}
                        </p>
                        <p className="text-[13pt] font-medium uppercase tracking-wide">
                          {ministryInfo.line2}
                        </p>
                      </div>
                    </article>
                  </div>
                );
              }

              if (docMode === 'identitas') {
                return (
                  <div key={student.id} className="raport-student-group">
                    <article
                      className={`raport-page mx-auto ${pageWidthClass} ${pageMinHeightClass} ${fontClass} ${sizeClass} rounded-lg border border-slate-300 bg-white p-[14mm] text-slate-950 shadow-md`}
                    >
                      <div className="mb-6 text-center">
                        <h2 className="text-[1.2em] font-bold uppercase tracking-wide">
                          IDENTITAS PESERTA DIDIK
                        </h2>
                      </div>

                      <table className="w-full border-collapse text-[0.92em]">
                        <tbody>
                          {/* Blok 1: Biodata Siswa */}
                          {[
                            ['Nama Lengkap Peserta Didik', student.name || '-'],
                            ['Nama Panggilan', student.nickname || '-'],
                            ['NISN / NIS', `${student.nisn || '-'} / ${student.nis || '-'}`],
                            [
                              'Tempat, Tanggal Lahir',
                              [student.birthPlace, student.birthDate].filter(Boolean).join(', ') ||
                                '-',
                            ],
                            [
                              'Jenis Kelamin',
                              student.gender === 'P' ? 'Perempuan' : 'Laki-laki',
                            ],
                            ['Agama', student.religion || '-'],
                            ['Pendidikan Sebelumnya', student.previousEducation || '-'],
                            ['Alamat Peserta Didik', student.address || '-'],
                          ].map(([label, val]) => (
                            <tr key={label}>
                              <td className="w-[36%] py-1 align-top">{label}</td>
                              <td className="w-4 py-1 text-center align-top">:</td>
                              <td className="py-1 align-top font-medium">{val}</td>
                            </tr>
                          ))}

                          {/* Blok 2: Nama Orang Tua */}
                          <tr>
                            <td colSpan={3} className="pt-3 pb-1 font-bold">
                              Nama Orang Tua
                            </td>
                          </tr>
                          <tr>
                            <td className="py-0.5 pl-4 align-top">a. Ayah</td>
                            <td className="w-4 py-0.5 text-center align-top">:</td>
                            <td className="py-0.5 align-top font-medium">
                              {student.fatherName || student.parentName || '-'}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-0.5 pl-4 align-top">b. Ibu</td>
                            <td className="w-4 py-0.5 text-center align-top">:</td>
                            <td className="py-0.5 align-top font-medium">
                              {student.motherName || '-'}
                            </td>
                          </tr>

                          {/* Blok 3: Pekerjaan Orang Tua */}
                          <tr>
                            <td colSpan={3} className="pt-3 pb-1 font-bold">
                              Pekerjaan Orang Tua
                            </td>
                          </tr>
                          <tr>
                            <td className="py-0.5 pl-4 align-top">a. Ayah</td>
                            <td className="w-4 py-0.5 text-center align-top">:</td>
                            <td className="py-0.5 align-top font-medium">
                              {student.fatherJob || '-'}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-0.5 pl-4 align-top">b. Ibu</td>
                            <td className="w-4 py-0.5 text-center align-top">:</td>
                            <td className="py-0.5 align-top font-medium">
                              {student.motherJob || '-'}
                            </td>
                          </tr>

                          {/* Blok 4: Alamat Orang Tua (5 baris terpisah) */}
                          <tr>
                            <td colSpan={3} className="pt-3 pb-1 font-bold">
                              Alamat Orang Tua
                            </td>
                          </tr>
                          {[
                            ['a. Jalan', student.parentStreet || '-'],
                            ['b. Kelurahan / Desa', student.parentVillage || '-'],
                            ['c. Kecamatan', student.parentDistrict || '-'],
                            ['d. Kabupaten / Kota', student.parentCity || '-'],
                            ['e. Provinsi', student.parentProvince || '-'],
                          ].map(([label, val]) => (
                            <tr key={label}>
                              <td className="py-0.5 pl-4 align-top">{label}</td>
                              <td className="w-4 py-0.5 text-center align-top">:</td>
                              <td className="py-0.5 align-top font-medium">{val}</td>
                            </tr>
                          ))}

                          {/* Blok 5: Wali Peserta Didik (3 baris terpisah) */}
                          <tr>
                            <td colSpan={3} className="pt-3 pb-1 font-bold">
                              Wali Peserta Didik
                            </td>
                          </tr>
                          {[
                            ['a. Nama Wali', student.guardianName || '-'],
                            ['b. Pekerjaan Wali', student.guardianJob || '-'],
                            ['c. Alamat Wali', student.guardianAddress || '-'],
                          ].map(([label, val]) => (
                            <tr key={label}>
                              <td className="py-0.5 pl-4 align-top">{label}</td>
                              <td className="w-4 py-0.5 text-center align-top">:</td>
                              <td className="py-0.5 align-top font-medium">{val}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <div className="raport-keep-together mt-10 flex items-end justify-end gap-8 px-2">
                        {(hasSafePhoto || showPhotoFrame) && (
                          <div className="flex h-[36mm] w-[27mm] shrink-0 items-center justify-center border border-slate-900 text-center text-[0.78em] text-slate-600">
                            {hasSafePhoto ? (
                              <img
                                src={student.photo}
                                alt={`Foto ${student.name}`}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span>
                                Pas Foto
                                <br />3 × 4
                              </span>
                            )}
                          </div>
                        )}

                        <div className="w-[68mm] text-left text-[0.92em]">
                          <p>
                            {school.reportPlace || school.city || '-'}, {school.reportDate || '-'}
                          </p>
                          <p>Kepala Sekolah,</p>
                          <div className="h-16" />
                          <p className="font-bold">{school.principalName || '-'}</p>
                          <p>NIP. {school.principalNip || '-'}</p>
                        </div>
                      </div>
                    </article>
                  </div>
                );
              }

              // MODE RAPORT NILAI (HALAMAN 1 & HALAMAN 2)
              const splitIdx = computePage1SubjectSplit(
                student,
                subjects,
                descMode,
                columns.description,
                raportFontSizePt,
                paperSize,
              );
              const page1Subjects = subjects.slice(0, splitIdx);
              const page2Subjects = subjects.slice(splitIdx);

              const kokurikulerItems = getStudentKokurikulerSummary({
                student,
                school,
                kokurikuler,
              });

              const stat = statsMap[student.id];
              const passedAllKkm = !stat || stat.belowKkmCount === 0;
              const defaultDecision =
                school.semester === 'Genap'
                  ? passedAllKkm
                    ? 'Berdasarkan pencapaian seluruh kompetensi, peserta didik dinyatakan NAIK KELAS / LULUS.'
                    : 'Berdasarkan pencapaian kompetensi, peserta didik memerlukan pendampingan khusus untuk ketuntasan belajar.'
                  : passedAllKkm
                    ? `Peserta didik telah menuntaskan seluruh capaian pembelajaran pada Semester ${school.semester}.`
                    : `Peserta didik perlu meningkatkan capaian pada ${stat?.belowKkmCount ?? 0} mata pelajaran yang belum mencapai KKM.`;

              const showKokurikuler = school.showKokurikulerInRaport;
              const attendanceSectionLetter = showKokurikuler ? 'D' : 'C';
              const noteSectionLetter = showKokurikuler ? 'E' : 'D';
              const parentResponseLetter = showKokurikuler ? 'F' : 'E';

              const parentDisplay =
                student.parentName?.trim() ||
                student.fatherName?.trim() ||
                student.motherName?.trim() ||
                student.guardianName?.trim() ||
                '';

              return (
                <div key={student.id} className="raport-student-group space-y-8">
                  {/* HALAMAN 1 */}
                  <article
                    className={`raport-page mx-auto ${pageWidthClass} ${pageMinHeightClass} ${fontClass} ${sizeClass} rounded-lg border border-slate-300 bg-white p-[14mm] text-slate-950 shadow-md`}
                  >
                    {/* Header */}
                    <header className="relative mb-4 flex min-h-[14mm] items-center justify-center border-b-2 border-slate-900 pb-3">
                      {hasSafeLogo && (
                        <img
                          src={school.schoolLogo}
                          alt={`Logo ${school.schoolName}`}
                          className="h-12 w-12 shrink-0 object-contain sm:absolute sm:left-0"
                        />
                      )}
                      <h1 className="text-center text-[1.15em] font-bold uppercase tracking-wide">
                        LAPORAN HASIL BELAJAR (RAPORT)
                      </h1>
                    </header>

                    {/* Identitas 2 Kolom */}
                    <div className="mb-4 grid grid-cols-2 gap-x-6 border-b border-slate-300 pb-4 text-[0.9em]">
                      <table className="w-full border-collapse">
                        <tbody>
                          <tr>
                            <td className="w-[38%] py-0.5 align-top">Nama Peserta Didik</td>
                            <td className="w-3 py-0.5 align-top">:</td>
                            <td className="py-0.5 align-top font-bold uppercase">{student.name}</td>
                          </tr>
                          <tr>
                            <td className="py-0.5 align-top">NIS / NISN</td>
                            <td className="py-0.5 align-top">:</td>
                            <td className="py-0.5 align-top font-mono-num">
                              {student.nis || '-'} / {student.nisn || '-'}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-0.5 align-top">Sekolah</td>
                            <td className="py-0.5 align-top">:</td>
                            <td className="py-0.5 align-top">{school.schoolName}</td>
                          </tr>
                          <tr>
                            <td className="py-0.5 align-top">Alamat</td>
                            <td className="py-0.5 align-top">:</td>
                            <td className="py-0.5 align-top">{school.address || '-'}</td>
                          </tr>
                        </tbody>
                      </table>

                      <table className="w-full border-collapse">
                        <tbody>
                          <tr>
                            <td className="w-[40%] py-0.5 align-top">Kelas</td>
                            <td className="w-3 py-0.5 align-top">:</td>
                            <td className="py-0.5 align-top font-semibold">{school.className}</td>
                          </tr>
                          <tr>
                            <td className="py-0.5 align-top">Fase</td>
                            <td className="py-0.5 align-top">:</td>
                            <td className="py-0.5 align-top">Fase {school.fase}</td>
                          </tr>
                          <tr>
                            <td className="py-0.5 align-top">Semester</td>
                            <td className="py-0.5 align-top">:</td>
                            <td className="py-0.5 align-top">{school.semester}</td>
                          </tr>
                          <tr>
                            <td className="py-0.5 align-top">Tahun Pelajaran</td>
                            <td className="py-0.5 align-top">:</td>
                            <td className="py-0.5 align-top font-mono-num">{school.academicYear}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* A. Intrakurikuler */}
                    <section>
                      <h2 className="mb-2 text-[0.98em] font-bold">A. Intrakurikuler</h2>
                      <table className="w-full border-collapse text-[0.88em]">
                        {renderSubjectTableHeader()}
                        <tbody>
                          {page1Subjects.length === 0 ? (
                            <tr>
                              <td
                                colSpan={
                                  (columns.no ? 1 : 0) +
                                  1 +
                                  (columns.kkm ? 1 : 0) +
                                  (columns.finalScore ? 1 : 0) +
                                  (columns.predicate ? 1 : 0) +
                                  (columns.description ? 1 : 0)
                                }
                                className="border border-slate-900 px-3 py-4 text-center text-slate-600"
                              >
                                Belum ada mata pelajaran yang terdaftar.
                              </td>
                            </tr>
                          ) : (
                            renderSubjectRows(student, page1Subjects, 0)
                          )}
                        </tbody>
                        {page2Subjects.length === 0 &&
                          page1Subjects.length > 0 &&
                          renderSubjectTableFooter(student)}
                      </table>
                    </section>
                  </article>

                  {/* HALAMAN 2 */}
                  <article
                    className={`raport-page raport-page-break mx-auto ${pageWidthClass} ${pageMinHeightClass} ${fontClass} ${sizeClass} rounded-lg border border-slate-300 bg-white p-[14mm] text-slate-950 shadow-md`}
                  >
                    {/* Header Ringkas Siswa */}
                    <div className="mb-4 flex flex-wrap items-center justify-between border-b border-slate-900 pb-2 text-[0.85em]">
                      <div className="font-semibold">
                        {student.name} &middot;{' '}
                        <span className="font-normal font-mono-num">
                          NIS/NISN: {student.nis || '-'}/{student.nisn || '-'}
                        </span>
                      </div>
                      <div className="text-slate-700">
                        Kelas {school.className} &middot; Fase {school.fase} &middot; Semester{' '}
                        {school.semester} {school.academicYear}
                      </div>
                    </div>

                    {/* Lanjutan Mapel jika terpotong ke Hal 2 */}
                    {page2Subjects.length > 0 && (
                      <section className="mb-4">
                        <h2 className="mb-2 text-[0.98em] font-bold">
                          A. Intrakurikuler (Lanjutan)
                        </h2>
                        <table className="w-full border-collapse text-[0.88em]">
                          {renderSubjectTableHeader()}
                          <tbody>{renderSubjectRows(student, page2Subjects, splitIdx)}</tbody>
                          {renderSubjectTableFooter(student)}
                        </table>
                      </section>
                    )}

                    {/* B. Ekstrakurikuler & (opsional C. Ketidakhadiran berdampingan jika Kokurikuler nonaktif) */}
                    {showKokurikuler ? (
                      <>
                        <section className="mb-4">
                          <h2 className="mb-1.5 text-[0.98em] font-bold">B. Ekstrakurikuler</h2>
                          <table className="w-full border-collapse text-[0.88em]">
                            <thead>
                              <tr className="bg-slate-100">
                                <th className="w-10 border border-slate-900 px-2 py-1.5 text-center font-bold">
                                  No
                                </th>
                                <th className="w-[30%] border border-slate-900 px-2.5 py-1.5 text-left font-bold">
                                  Kegiatan Ekstrakurikuler
                                </th>
                                <th className="w-24 border border-slate-900 px-2 py-1.5 text-center font-bold">
                                  Predikat
                                </th>
                                <th className="border border-slate-900 px-2.5 py-1.5 text-left font-bold">
                                  Keterangan
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {student.extracurriculars.length === 0 ? (
                                <tr>
                                  <td className="border border-slate-900 px-2 py-1.5 text-center">
                                    1
                                  </td>
                                  <td className="border border-slate-900 px-2.5 py-1.5">-</td>
                                  <td className="border border-slate-900 px-2 py-1.5 text-center">
                                    -
                                  </td>
                                  <td className="border border-slate-900 px-2.5 py-1.5">-</td>
                                </tr>
                              ) : (
                                student.extracurriculars.map((ek, idx) => (
                                  <tr key={ek.id}>
                                    <td className="border border-slate-900 px-2 py-1.5 text-center font-mono-num">
                                      {idx + 1}
                                    </td>
                                    <td className="border border-slate-900 px-2.5 py-1.5 font-medium">
                                      {ek.name}
                                    </td>
                                    <td className="border border-slate-900 px-2 py-1.5 text-center">
                                      {ek.predicate || '-'}
                                    </td>
                                    <td className="border border-slate-900 px-2.5 py-1.5">
                                      {ek.description || '-'}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </section>

                        {/* C. Kokurikuler */}
                        <section className="mb-4">
                          <h2 className="mb-1.5 text-[0.98em] font-bold">C. Kokurikuler</h2>
                          <table className="w-full border-collapse text-[0.88em]">
                            <thead>
                              <tr className="bg-slate-100">
                                <th className="w-10 border border-slate-900 px-2 py-1.5 text-center font-bold">
                                  No
                                </th>
                                <th className="w-[32%] border border-slate-900 px-2.5 py-1.5 text-left font-bold">
                                  Kokurikuler
                                </th>
                                <th className="border border-slate-900 px-2.5 py-1.5 text-left font-bold">
                                  Deskripsi Capaian
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {kokurikulerItems.length === 0 ? (
                                <tr>
                                  <td className="border border-slate-900 px-2 py-1.5 text-center">
                                    1
                                  </td>
                                  <td className="border border-slate-900 px-2.5 py-1.5">-</td>
                                  <td className="border border-slate-900 px-2.5 py-1.5 text-slate-600">
                                    Belum ada catatan capaian kokurikuler pada semester ini.
                                  </td>
                                </tr>
                              ) : (
                                kokurikulerItems.map((item, idx) => (
                                  <tr key={`${item.kegiatan}-${idx}`}>
                                    <td className="border border-slate-900 px-2 py-1.5 text-center align-top font-mono-num">
                                      {idx + 1}
                                    </td>
                                    <td className="border border-slate-900 px-2.5 py-1.5 align-top font-medium">
                                      <div>{item.kegiatan}</div>
                                      {item.tema && (
                                        <div className="text-[0.85em] text-slate-600">
                                          Tema: {item.tema}
                                        </div>
                                      )}
                                    </td>
                                    <td className="border border-slate-900 px-2.5 py-1.5 align-top leading-snug">
                                      {item.deskripsi}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </section>

                        {/* D. Ketidakhadiran */}
                        <section className="mb-4">
                          <h2 className="mb-1.5 text-[0.98em] font-bold">
                            {attendanceSectionLetter}. Ketidakhadiran
                          </h2>
                          <table className="w-[55%] border-collapse text-[0.88em]">
                            <tbody>
                              <tr>
                                <td className="w-[60%] border border-slate-900 px-2.5 py-1.5">
                                  Sakit
                                </td>
                                <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono-num">
                                  {student.attendance.sakit} hari
                                </td>
                              </tr>
                              <tr>
                                <td className="border border-slate-900 px-2.5 py-1.5">Izin</td>
                                <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono-num">
                                  {student.attendance.izin} hari
                                </td>
                              </tr>
                              <tr>
                                <td className="border border-slate-900 px-2.5 py-1.5">
                                  Tanpa Keterangan
                                </td>
                                <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono-num">
                                  {student.attendance.alpha} hari
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </section>
                      </>
                    ) : (
                      <div className="mb-4 grid grid-cols-12 gap-4">
                        <section className="col-span-12 sm:col-span-7">
                          <h2 className="mb-1.5 text-[0.98em] font-bold">B. Ekstrakurikuler</h2>
                          <table className="w-full border-collapse text-[0.88em]">
                            <thead>
                              <tr className="bg-slate-100">
                                <th className="w-8 border border-slate-900 px-1.5 py-1.5 text-center font-bold">
                                  No
                                </th>
                                <th className="border border-slate-900 px-2 py-1.5 text-left font-bold">
                                  Kegiatan
                                </th>
                                <th className="w-20 border border-slate-900 px-1.5 py-1.5 text-center font-bold">
                                  Predikat
                                </th>
                                <th className="border border-slate-900 px-2 py-1.5 text-left font-bold">
                                  Keterangan
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {student.extracurriculars.length === 0 ? (
                                <tr>
                                  <td className="border border-slate-900 px-1.5 py-1.5 text-center">
                                    1
                                  </td>
                                  <td className="border border-slate-900 px-2 py-1.5">-</td>
                                  <td className="border border-slate-900 px-1.5 py-1.5 text-center">
                                    -
                                  </td>
                                  <td className="border border-slate-900 px-2 py-1.5">-</td>
                                </tr>
                              ) : (
                                student.extracurriculars.map((ek, idx) => (
                                  <tr key={ek.id}>
                                    <td className="border border-slate-900 px-1.5 py-1.5 text-center font-mono-num">
                                      {idx + 1}
                                    </td>
                                    <td className="border border-slate-900 px-2 py-1.5 font-medium">
                                      {ek.name}
                                    </td>
                                    <td className="border border-slate-900 px-1.5 py-1.5 text-center">
                                      {ek.predicate || '-'}
                                    </td>
                                    <td className="border border-slate-900 px-2 py-1.5">
                                      {ek.description || '-'}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </section>

                        <section className="col-span-12 sm:col-span-5">
                          <h2 className="mb-1.5 text-[0.98em] font-bold">
                            {attendanceSectionLetter}. Ketidakhadiran
                          </h2>
                          <table className="w-full border-collapse text-[0.88em]">
                            <tbody>
                              <tr>
                                <td className="border border-slate-900 px-2 py-1.5">Sakit</td>
                                <td className="border border-slate-900 px-2 py-1.5 text-right font-mono-num">
                                  {student.attendance.sakit} hari
                                </td>
                              </tr>
                              <tr>
                                <td className="border border-slate-900 px-2 py-1.5">Izin</td>
                                <td className="border border-slate-900 px-2 py-1.5 text-right font-mono-num">
                                  {student.attendance.izin} hari
                                </td>
                              </tr>
                              <tr>
                                <td className="border border-slate-900 px-2 py-1.5">
                                  Tanpa Keterangan
                                </td>
                                <td className="border border-slate-900 px-2 py-1.5 text-right font-mono-num">
                                  {student.attendance.alpha} hari
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </section>
                      </div>
                    )}

                    {/* Catatan Wali Kelas */}
                    <section className="mb-4">
                      <h2 className="mb-1.5 text-[0.98em] font-bold">
                        {noteSectionLetter}. Catatan Wali Kelas
                      </h2>
                      <div className="min-h-[16mm] whitespace-pre-line border border-slate-900 px-3 py-2 text-[0.9em] leading-relaxed">
                        {student.teacherNote?.trim() ||
                          'Terus tingkatkan semangat belajar dan kedisiplinan di sekolah.'}
                      </div>
                    </section>

                    {/* Tanggapan Orang Tua / Wali Murid */}
                    <section className="mb-4">
                      <h2 className="mb-1.5 text-[0.98em] font-bold">
                        {parentResponseLetter}. Tanggapan Orang Tua / Wali Murid
                      </h2>
                      <div className="h-[16mm] border border-slate-900 px-3 py-2" />
                    </section>

                    {/* Keputusan Hasil Belajar (selalu tampil) */}
                    <section className="mb-5 border border-slate-900 bg-slate-50 px-3 py-2 text-[0.9em]">
                      <p className="font-bold">Keputusan Hasil Belajar:</p>
                      <p className="mt-0.5">
                        {student.promotionDecision?.trim() || defaultDecision}
                      </p>
                    </section>

                    {/* Blok Tanda Tangan Standar E-Raport */}
                    <footer className="raport-keep-together mt-6 text-[0.9em]">
                      <div className="grid grid-cols-2 gap-8">
                        <div className="text-center">
                          <p>Mengetahui,</p>
                          <p>Orang Tua / Wali</p>
                          <div className="h-16" />
                          {parentDisplay ? (
                            <p className="font-semibold">{parentDisplay}</p>
                          ) : (
                            <div>
                              <div className="mx-auto w-40 border-b border-slate-900" />
                              <p className="mt-1 text-[0.82em] italic text-slate-600">
                                Nama Terang &amp; Tanda Tangan
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="text-center">
                          <p>
                            {school.reportPlace || school.city || '-'}, {school.reportDate || '-'}
                          </p>
                          <p>Wali Kelas {school.className}</p>
                          <div className="h-16" />
                          <p className="font-bold">{school.homeroomTeacher || '-'}</p>
                          <p>NIP. {school.homeroomNip || '-'}</p>
                        </div>
                      </div>

                      <div className="mt-6 flex justify-center">
                        <div className="min-w-[65mm] text-center">
                          <p>Mengetahui,</p>
                          <p>Kepala Sekolah</p>
                          <div className="h-16" />
                          <p className="font-bold">{school.principalName || '-'}</p>
                          <p>NIP. {school.principalNip || '-'}</p>
                        </div>
                      </div>
                    </footer>
                  </article>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default RaportPrintView;

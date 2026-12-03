import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { SchoolIdentity, Student } from '../types/raport';
import {
  downloadStudentTemplateExcel,
  exportStudentsToExcel,
  parseStudentsFromExcel,
  type ImportedStudentRow,
} from '../utils/excel';
import { isSafeImageDataUrl, validateAndProcessImageFile } from '../utils/image';
import { sanitizeString } from '../utils/backup';

export interface StudentsViewProps {
  students: Student[];
  school: SchoolIdentity;
  onAddStudent: (student: Student) => void;
  onUpdateStudent: (studentId: string, updater: (prev: Student) => Student) => void;
  onDeleteStudent: (studentId: string) => void;
  onImportStudents: (
    rows: ImportedStudentRow[],
    mode: 'skip-duplicates' | 'update-duplicates' | 'replace-all',
  ) => { added: number; updated: number };
  onUndoDelete?: () => void;
  canUndoDelete?: boolean;
}

type GenderFilter = 'ALL' | 'L' | 'P';
type FormTab = 'biodata' | 'orangtua' | 'wali';
type ImportMode = 'skip-duplicates' | 'update-duplicates' | 'replace-all';

interface StudentFormState {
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
  photo?: string;
  fatherName: string;
  fatherJob: string;
  motherName: string;
  motherJob: string;
  parentStreet: string;
  parentVillage: string;
  parentDistrict: string;
  parentCity: string;
  parentProvince: string;
  guardianName: string;
  guardianJob: string;
  guardianAddress: string;
}

const RELIGION_OPTIONS = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Lainnya'];

function createEmptyForm(): StudentFormState {
  return {
    nis: '',
    nisn: '',
    name: '',
    nickname: '',
    gender: 'L',
    birthPlace: '',
    birthDate: '',
    religion: 'Islam',
    previousEducation: '',
    address: '',
    photo: undefined,
    fatherName: '',
    fatherJob: '',
    motherName: '',
    motherJob: '',
    parentStreet: '',
    parentVillage: '',
    parentDistrict: '',
    parentCity: '',
    parentProvince: '',
    guardianName: '',
    guardianJob: '',
    guardianAddress: '',
  };
}

function studentToForm(student: Student): StudentFormState {
  return {
    nis: student.nis,
    nisn: student.nisn,
    name: student.name,
    nickname: student.nickname,
    gender: student.gender,
    birthPlace: student.birthPlace,
    birthDate: student.birthDate,
    religion: student.religion || 'Islam',
    previousEducation: student.previousEducation,
    address: student.address,
    photo: isSafeImageDataUrl(student.photo) ? student.photo : undefined,
    fatherName: student.fatherName,
    fatherJob: student.fatherJob,
    motherName: student.motherName,
    motherJob: student.motherJob,
    parentStreet: student.parentStreet,
    parentVillage: student.parentVillage,
    parentDistrict: student.parentDistrict,
    parentCity: student.parentCity,
    parentProvince: student.parentProvince,
    guardianName: student.guardianName,
    guardianJob: student.guardianJob,
    guardianAddress: student.guardianAddress,
  };
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getMissingStudentFields(student: Student): string[] {
  const missing: string[] = [];
  if (!student.nis.trim()) missing.push('NIS');
  if (!student.nisn.trim()) missing.push('NISN');
  if (!student.birthPlace.trim() || !student.birthDate.trim()) {
    missing.push('Tempat/Tgl Lahir');
  }
  const hasParentOrGuardian = Boolean(
    student.fatherName.trim() ||
      student.motherName.trim() ||
      student.parentName.trim() ||
      student.guardianName.trim(),
  );
  if (!hasParentOrGuardian) {
    missing.push('Nama Ortu/Wali');
  }
  return missing;
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  school,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onImportStudents,
  onUndoDelete,
  canUndoDelete = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('ALL');
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);

  // Add/Edit Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FormTab>('biodata');
  const [form, setForm] = useState<StudentFormState>(createEmptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Delete Confirmation & Toasts
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [undoToastName, setUndoToastName] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Excel Import Modal
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const [importRows, setImportRows] = useState<ImportedStudentRow[] | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>('skip-duplicates');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!undoToastName) return;
    const timer = window.setTimeout(() => setUndoToastName(null), 6000);
    return () => window.clearTimeout(timer);
  }, [undoToastName]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    if (!importSuccessMsg) return;
    const timer = window.setTimeout(() => setImportSuccessMsg(null), 5000);
    return () => window.clearTimeout(timer);
  }, [importSuccessMsg]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget) {
        setDeleteTarget(null);
      } else if (importRows) {
        setImportRows(null);
      } else if (isFormOpen) {
        setIsFormOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deleteTarget, importRows, isFormOpen]);

  const summary = useMemo(() => {
    let male = 0;
    let female = 0;
    for (const s of students) {
      if (s.gender === 'P') female += 1;
      else male += 1;
    }
    return { total: students.length, male, female };
  }, [students]);

  const missingFieldsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const s of students) {
      const missing = getMissingStudentFields(s);
      if (missing.length > 0) {
        map.set(s.id, missing);
      }
    }
    return map;
  }, [students]);

  const incompleteCount = missingFieldsMap.size;

  useEffect(() => {
    if (onlyIncomplete && incompleteCount === 0) {
      setOnlyIncomplete(false);
    }
  }, [onlyIncomplete, incompleteCount]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (genderFilter !== 'ALL' && s.gender !== genderFilter) return false;
      if (onlyIncomplete && !missingFieldsMap.has(s.id)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.nickname.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, genderFilter, onlyIncomplete, missingFieldsMap]);

  // Duplicate detection for Excel import preview
  const importPreviewAnalysis = useMemo(() => {
    if (!importRows) return null;
    const existingNis = new Set(
      students.map((s) => s.nis.trim().toLowerCase()).filter(Boolean),
    );
    const existingNisn = new Set(
      students.map((s) => s.nisn.trim().toLowerCase()).filter(Boolean),
    );
    const existingNames = new Set(
      students.map((s) => s.name.trim().toLowerCase()).filter(Boolean),
    );

    const analyzed = importRows.map((row) => {
      const nisMatch = row.nis.trim() && existingNis.has(row.nis.trim().toLowerCase());
      const nisnMatch = row.nisn.trim() && existingNisn.has(row.nisn.trim().toLowerCase());
      const nameMatch = row.name.trim() && existingNames.has(row.name.trim().toLowerCase());
      const isDuplicate = Boolean(nisMatch || nisnMatch || nameMatch);
      const duplicateReason = nisMatch
        ? 'NIS sama'
        : nisnMatch
          ? 'NISN sama'
          : nameMatch
            ? 'Nama sama'
            : '';
      return { row, isDuplicate, duplicateReason };
    });

    const duplicateCount = analyzed.filter((a) => a.isDuplicate).length;
    return {
      analyzed,
      duplicateCount,
      newCount: analyzed.length - duplicateCount,
    };
  }, [importRows, students]);

  const openAddModal = () => {
    setEditingStudentId(null);
    setForm(createEmptyForm());
    setActiveTab('biodata');
    setFormError(null);
    setPhotoError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (student: Student) => {
    setEditingStudentId(student.id);
    setForm(studentToForm(student));
    setActiveTab('biodata');
    setFormError(null);
    setPhotoError(null);
    setIsFormOpen(true);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError(null);
    setIsProcessingPhoto(true);
    try {
      const dataUrl = await validateAndProcessImageFile(file, { maxDimension: 400 });
      setForm((prev) => ({ ...prev, photo: dataUrl }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeString(form.name, 120);
    if (!cleanName) {
      setActiveTab('biodata');
      setFormError('Nama lengkap siswa wajib diisi.');
      return;
    }

    const cleanFather = sanitizeString(form.fatherName, 120);
    const cleanMother = sanitizeString(form.motherName, 120);
    const cleanGuardian = sanitizeString(form.guardianName, 120);
    const derivedParentName = cleanFather || cleanMother || cleanGuardian || '';
    const safePhoto = isSafeImageDataUrl(form.photo) ? form.photo : undefined;

    if (editingStudentId) {
      onUpdateStudent(editingStudentId, (prev) => ({
        ...prev,
        nis: sanitizeString(form.nis, 30),
        nisn: sanitizeString(form.nisn, 30),
        name: cleanName,
        nickname: sanitizeString(form.nickname, 60),
        gender: form.gender,
        birthPlace: sanitizeString(form.birthPlace, 80),
        birthDate: sanitizeString(form.birthDate, 40),
        religion: sanitizeString(form.religion, 40) || 'Islam',
        previousEducation: sanitizeString(form.previousEducation, 120),
        address: sanitizeString(form.address, 250),
        photo: safePhoto,
        parentName: derivedParentName || prev.parentName,
        fatherName: cleanFather,
        fatherJob: sanitizeString(form.fatherJob, 80),
        motherName: cleanMother,
        motherJob: sanitizeString(form.motherJob, 80),
        parentStreet: sanitizeString(form.parentStreet, 150),
        parentVillage: sanitizeString(form.parentVillage, 80),
        parentDistrict: sanitizeString(form.parentDistrict, 80),
        parentCity: sanitizeString(form.parentCity, 80),
        parentProvince: sanitizeString(form.parentProvince, 80),
        guardianName: cleanGuardian,
        guardianJob: sanitizeString(form.guardianJob, 80),
        guardianAddress: sanitizeString(form.guardianAddress, 200),
      }));
      setToastMsg(`Data siswa "${cleanName}" berhasil diperbarui.`);
    } else {
      const newStudent: Student = {
        id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        nis: sanitizeString(form.nis, 30),
        nisn: sanitizeString(form.nisn, 30),
        name: cleanName,
        nickname: sanitizeString(form.nickname, 60),
        gender: form.gender,
        birthPlace: sanitizeString(form.birthPlace, 80),
        birthDate: sanitizeString(form.birthDate, 40),
        religion: sanitizeString(form.religion, 40) || 'Islam',
        previousEducation: sanitizeString(form.previousEducation, 120),
        address: sanitizeString(form.address, 250),
        photo: safePhoto,
        parentName: derivedParentName,
        fatherName: cleanFather,
        fatherJob: sanitizeString(form.fatherJob, 80),
        motherName: cleanMother,
        motherJob: sanitizeString(form.motherJob, 80),
        parentStreet: sanitizeString(form.parentStreet, 150),
        parentVillage: sanitizeString(form.parentVillage, 80),
        parentDistrict: sanitizeString(form.parentDistrict, 80),
        parentCity: sanitizeString(form.parentCity, 80),
        parentProvince: sanitizeString(form.parentProvince, 80),
        guardianName: cleanGuardian,
        guardianJob: sanitizeString(form.guardianJob, 80),
        guardianAddress: sanitizeString(form.guardianAddress, 200),
        grades: {},
        tpGrades: {},
        utsGrades: {},
        uasGrades: {},
        attendance: { sakit: 0, izin: 0, alpha: 0 },
        extracurriculars: [],
        teacherNote: '',
      };
      onAddStudent(newStudent);
      setToastMsg(`Siswa "${cleanName}" berhasil ditambahkan.`);
    }

    setIsFormOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const deletedName = deleteTarget.name;
    onDeleteStudent(deleteTarget.id);
    setDeleteTarget(null);
    setUndoToastName(deletedName);
  };

  const handleExcelFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    try {
      const rows = await parseStudentsFromExcel(file);
      setImportRows(rows);
      setImportMode('skip-duplicates');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file Excel.');
    }
  };

  const handleConfirmImport = () => {
    if (!importRows || importRows.length === 0) return;
    const result = onImportStudents(importRows, importMode);
    setImportRows(null);
    const msg = `Import selesai: ${result.added} siswa ditambahkan, ${result.updated} siswa diperbarui.`;
    setImportSuccessMsg(msg);
    setToastMsg(msg);
  };

  const handleExportExcel = () => {
    if (students.length === 0) return;
    exportStudentsToExcel(students, school);
    setToastMsg(`Data ${students.length} siswa berhasil diekspor ke Excel.`);
  };

  return (
    <div className="space-y-5">
      {/* Header & Action Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Data Peserta Didik
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Kelas {school.className || '-'} • {school.schoolName} ({school.academicYear})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadStudentTemplateExcel()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)]"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Template Excel
          </button>

          <button
            type="button"
            onClick={() => excelInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)]"
          >
            <Upload className="h-4 w-4 text-[var(--primary-text)]" />
            Import Excel
          </button>
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx"
            onChange={handleExcelFileSelect}
            className="hidden"
            aria-label="Pilih file Excel siswa"
          />

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={students.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            Export Excel
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="rk-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Tambah Siswa
          </button>
        </div>
      </div>

      {/* Alerts */}
      {importError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{importError}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportError(null)}
            aria-label="Tutup pesan error"
            className="rounded-lg p-1 hover:bg-rose-100 dark:hover:bg-rose-900/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {importSuccessMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{importSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportSuccessMsg(null)}
            aria-label="Tutup notifikasi"
            className="rounded-lg p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Summary Cards + Search & Filter */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
              <span>Total Siswa</span>
              <Users className="h-4 w-4 text-[var(--primary-text)]" />
            </div>
            <p className="font-mono-num mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
              {summary.total}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
              <span>Laki-laki (L)</span>
              <User className="h-4 w-4 text-sky-500" />
            </div>
            <p className="font-mono-num mt-1.5 text-2xl font-bold text-sky-600 dark:text-sky-400">
              {summary.male}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
              <span>Perempuan (P)</span>
              <UserCheck className="h-4 w-4 text-pink-500" />
            </div>
            <p className="font-mono-num mt-1.5 text-2xl font-bold text-pink-600 dark:text-pink-400">
              {summary.female}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 shadow-sm sm:flex-row sm:flex-wrap sm:items-center lg:col-span-7">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, panggilan, NIS, atau NISN..."
              aria-label="Cari siswa"
              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] py-2 pl-9 pr-8 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--bg-surface)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Bersihkan pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
              {(['ALL', 'L', 'P'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenderFilter(g)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    genderFilter === g
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {g === 'ALL' ? 'Semua' : g === 'L' ? 'Laki-laki' : 'Perempuan'}
                </button>
              ))}
            </div>

            {incompleteCount > 0 && (
              <button
                type="button"
                onClick={() => setOnlyIncomplete((prev) => !prev)}
                aria-pressed={onlyIncomplete}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  onlyIncomplete
                    ? 'border-amber-400 bg-amber-100 text-amber-900 dark:border-amber-600 dark:bg-amber-950/70 dark:text-amber-200'
                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Belum Lengkap ({incompleteCount})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Incomplete Student Data Warning Banner */}
      {incompleteCount > 0 && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 sm:items-center">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 sm:mt-0" />
            <span>
              <strong>{incompleteCount} siswa</strong> memiliki data belum lengkap (NIS, NISN,
              Tempat/Tanggal Lahir, atau Nama Orang Tua/Wali). Lengkapi agar halaman Identitas
              Raport tercetak sempurna.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyIncomplete((prev) => !prev)}
            className="shrink-0 self-start rounded-xl border border-amber-300 bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-900/50 sm:self-auto"
          >
            {onlyIncomplete ? 'Tampilkan Semua Siswa' : 'Filter Belum Lengkap'}
          </button>
        </div>
      )}

      {/* Students Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm">
        {filteredStudents.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-muted)]">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
              {students.length === 0 ? 'Belum ada data siswa' : 'Siswa tidak ditemukan'}
            </h3>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-muted)]">
              {students.length === 0
                ? 'Tambahkan siswa secara manual atau import dari file Excel (.xlsx) menggunakan template yang tersedia.'
                : 'Coba ubah kata kunci pencarian atau filter yang aktif.'}
            </p>
            {students.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="rk-btn-primary mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" />
                Tambah Siswa Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="w-12 px-4 py-3 text-center">No</th>
                  <th className="px-4 py-3">Peserta Didik</th>
                  <th className="px-4 py-3">NIS / NISN</th>
                  <th className="px-4 py-3 text-center">L/P</th>
                  <th className="hidden px-4 py-3 md:table-cell">Orang Tua / Wali</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {filteredStudents.map((student, idx) => {
                  const hasSafePhoto = isSafeImageDataUrl(student.photo);
                  const missingFields = missingFieldsMap.get(student.id);
                  const parentDisplay =
                    student.fatherName ||
                    student.motherName ||
                    student.parentName ||
                    student.guardianName ||
                    '-';
                  const parentRole = student.fatherName
                    ? 'Ayah'
                    : student.motherName
                      ? 'Ibu'
                      : student.guardianName
                        ? 'Wali'
                        : '';

                  return (
                    <tr
                      key={student.id}
                      className="transition hover:bg-[var(--bg-subtle)]/60"
                    >
                      <td className="font-mono-num px-4 py-3 text-center text-xs text-[var(--text-muted)]">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {hasSafePhoto ? (
                            <img
                              src={student.photo}
                              alt={`Foto ${student.name}`}
                              className="h-10 w-10 shrink-0 rounded-full border border-[var(--border-default)] object-cover"
                            />
                          ) : (
                            <div
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                student.gender === 'P'
                                  ? 'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300'
                                  : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                              }`}
                            >
                              {getInitials(student.name)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate font-semibold text-[var(--text-primary)]">
                                {student.name}
                              </p>
                              {missingFields && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(student)}
                                  title={`Klik untuk melengkapi: ${missingFields.join(', ')}`}
                                  className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 transition hover:bg-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:hover:bg-amber-900/70"
                                >
                                  <AlertTriangle className="h-3 w-3" />
                                  <span>Lengkapi ({missingFields.length})</span>
                                </button>
                              )}
                            </div>
                            <p className="truncate text-xs text-[var(--text-muted)]">
                              {student.nickname ? `Panggilan: ${student.nickname}` : student.religion}
                              {student.birthPlace ? ` • ${student.birthPlace}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono-num text-xs text-[var(--text-secondary)]">
                          <div>NIS: {student.nis || '-'}</div>
                          <div className="text-[var(--text-muted)]">
                            NISN: {student.nisn || '-'}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                            student.gender === 'P'
                              ? 'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300'
                              : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                          }`}
                        >
                          {student.gender}
                        </span>
                      </td>
                      <td className="hidden px-4 py-3 md:table-cell">
                        <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                          {parentDisplay}
                        </p>
                        {parentRole && (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {parentRole}
                            {student.motherName && student.fatherName
                              ? ` • Ibu: ${student.motherName}`
                              : ''}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(student)}
                            aria-label={`Edit ${student.name}`}
                            className="rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-[var(--primary-soft)] hover:text-[var(--primary-text)]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(student)}
                            aria-label={`Hapus ${student.name}`}
                            className="rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Action Feedback Toast */}
      {toastMsg && !undoToastName && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 shadow-xl dark:border-emerald-900/60 dark:bg-emerald-950/90 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Tutup notifikasi"
            className="rounded p-0.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Undo Delete Toast */}
      {undoToastName && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-primary)] shadow-xl"
        >
          <span>
            Siswa <strong>{undoToastName}</strong> dihapus.
          </span>
          {canUndoDelete && onUndoDelete && (
            <button
              type="button"
              onClick={() => {
                onUndoDelete();
                setUndoToastName(null);
              }}
              className="rk-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Urungkan
            </button>
          )}
          <button
            type="button"
            onClick={() => setUndoToastName(null)}
            aria-label="Tutup toast"
            className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Add / Edit Student Modal */}
      {isFormOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] px-5 py-4">
              <div>
                <h3
                  id="student-modal-title"
                  className="text-base font-bold text-[var(--text-primary)]"
                >
                  {editingStudentId ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Lengkapi biodata peserta didik, orang tua, dan wali.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Tutup modal"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] px-5 pt-2">
              {(
                [
                  { id: 'biodata', label: 'Biodata Siswa' },
                  { id: 'orangtua', label: 'Data Orang Tua' },
                  { id: 'wali', label: 'Data Wali' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-t-xl px-4 py-2 text-xs font-semibold transition ${
                    activeTab === tab.id
                      ? 'border border-b-0 border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--primary-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveStudent} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {formError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    {formError}
                  </div>
                )}

                {activeTab === 'biodata' && (
                  <div className="space-y-4">
                    {/* Photo Upload */}
                    <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/70 p-3.5 sm:flex-row sm:items-center">
                      {isSafeImageDataUrl(form.photo) ? (
                        <img
                          src={form.photo}
                          alt="Preview foto siswa"
                          className="h-16 w-16 shrink-0 rounded-xl border border-[var(--border-default)] object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
                          <User className="h-7 w-7" />
                        </div>
                      )}
                      <div className="flex-1">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          Foto Siswa (Opsional)
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          PNG, JPG, atau WebP maks. 2 MB. Otomatis dioptimalkan ke 400px.
                        </p>
                        {photoError && (
                          <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            {photoError}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={isProcessingPhoto}
                            onClick={() => photoInputRef.current?.click()}
                            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                          >
                            {isProcessingPhoto ? 'Memproses...' : 'Pilih Foto'}
                          </button>
                          {form.photo && (
                            <button
                              type="button"
                              onClick={() => setForm((prev) => ({ ...prev, photo: undefined }))}
                              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                            >
                              Hapus Foto
                            </button>
                          )}
                          <input
                            ref={photoInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handlePhotoChange}
                            className="hidden"
                            aria-label="Upload foto siswa"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          NIS
                        </label>
                        <input
                          type="text"
                          value={form.nis}
                          onChange={(e) => setForm((p) => ({ ...p, nis: e.target.value }))}
                          placeholder="Contoh: 2026001"
                          className="font-mono-num w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          NISN
                        </label>
                        <input
                          type="text"
                          value={form.nisn}
                          onChange={(e) => setForm((p) => ({ ...p, nisn: e.target.value }))}
                          placeholder="Contoh: 0145678901"
                          className="font-mono-num w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Nama Lengkap <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={form.name}
                          onChange={(e) => {
                            setFormError(null);
                            setForm((p) => ({ ...p, name: e.target.value }));
                          }}
                          placeholder="Nama lengkap sesuai akta/ijazah"
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Nama Panggilan
                        </label>
                        <input
                          type="text"
                          value={form.nickname}
                          onChange={(e) => setForm((p) => ({ ...p, nickname: e.target.value }))}
                          placeholder="Panggilan"
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Jenis Kelamin
                        </label>
                        <select
                          value={form.gender}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, gender: e.target.value === 'P' ? 'P' : 'L' }))
                          }
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        >
                          <option value="L">Laki-laki (L)</option>
                          <option value="P">Perempuan (P)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Tempat Lahir
                        </label>
                        <input
                          type="text"
                          value={form.birthPlace}
                          onChange={(e) => setForm((p) => ({ ...p, birthPlace: e.target.value }))}
                          placeholder="Kota/Kabupaten"
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Tanggal Lahir
                        </label>
                        <input
                          type="text"
                          value={form.birthDate}
                          onChange={(e) => setForm((p) => ({ ...p, birthDate: e.target.value }))}
                          placeholder="12 Mei 2015"
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Agama
                        </label>
                        <select
                          value={form.religion}
                          onChange={(e) => setForm((p) => ({ ...p, religion: e.target.value }))}
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        >
                          {RELIGION_OPTIONS.map((rel) => (
                            <option key={rel} value={rel}>
                              {rel}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Pendidikan Sebelumnya
                        </label>
                        <input
                          type="text"
                          value={form.previousEducation}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, previousEducation: e.target.value }))
                          }
                          placeholder="Contoh: TK Harapan Bangsa"
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                        Alamat Peserta Didik
                      </label>
                      <textarea
                        rows={2}
                        value={form.address}
                        onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                        placeholder="Alamat lengkap tempat tinggal siswa"
                        className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'orangtua' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Nama Ayah
                        </label>
                        <input
                          type="text"
                          value={form.fatherName}
                          onChange={(e) => setForm((p) => ({ ...p, fatherName: e.target.value }))}
                          placeholder="Nama lengkap ayah"
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Pekerjaan Ayah
                        </label>
                        <input
                          type="text"
                          value={form.fatherJob}
                          onChange={(e) => setForm((p) => ({ ...p, fatherJob: e.target.value }))}
                          placeholder="Contoh: Wiraswasta / PNS"
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Nama Ibu
                        </label>
                        <input
                          type="text"
                          value={form.motherName}
                          onChange={(e) => setForm((p) => ({ ...p, motherName: e.target.value }))}
                          placeholder="Nama lengkap ibu"
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Pekerjaan Ibu
                        </label>
                        <input
                          type="text"
                          value={form.motherJob}
                          onChange={(e) => setForm((p) => ({ ...p, motherJob: e.target.value }))}
                          placeholder="Contoh: Ibu Rumah Tangga"
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                    </div>

                    <div className="border-t border-[var(--border-default)] pt-3">
                      <p className="mb-2.5 text-xs font-semibold text-[var(--text-secondary)]">
                        Alamat Orang Tua (Terstruktur)
                      </p>
                      <div className="space-y-3">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">
                            Jalan / RT / RW
                          </label>
                          <input
                            type="text"
                            value={form.parentStreet}
                            onChange={(e) =>
                              setForm((p) => ({ ...p, parentStreet: e.target.value }))
                            }
                            placeholder="Contoh: Jl. Merdeka No. 10 RT 01/RW 02"
                            className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                          />
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">
                              Kelurahan / Desa
                            </label>
                            <input
                              type="text"
                              value={form.parentVillage}
                              onChange={(e) =>
                                setForm((p) => ({ ...p, parentVillage: e.target.value }))
                              }
                              placeholder="Kelurahan / Desa"
                              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">
                              Kecamatan
                            </label>
                            <input
                              type="text"
                              value={form.parentDistrict}
                              onChange={(e) =>
                                setForm((p) => ({ ...p, parentDistrict: e.target.value }))
                              }
                              placeholder="Kecamatan"
                              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">
                              Kabupaten / Kota
                            </label>
                            <input
                              type="text"
                              value={form.parentCity}
                              onChange={(e) =>
                                setForm((p) => ({ ...p, parentCity: e.target.value }))
                              }
                              placeholder="Kabupaten / Kota"
                              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">
                              Provinsi
                            </label>
                            <input
                              type="text"
                              value={form.parentProvince}
                              onChange={(e) =>
                                setForm((p) => ({ ...p, parentProvince: e.target.value }))
                              }
                              placeholder="Provinsi"
                              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'wali' && (
                  <div className="space-y-4">
                    <p className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                      Isi bagian ini apabila peserta didik tinggal bersama wali selain orang tua
                      kandung.
                    </p>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                        Nama Wali
                      </label>
                      <input
                        type="text"
                        value={form.guardianName}
                        onChange={(e) => setForm((p) => ({ ...p, guardianName: e.target.value }))}
                        placeholder="Nama lengkap wali"
                        className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                        Pekerjaan Wali
                      </label>
                      <input
                        type="text"
                        value={form.guardianJob}
                        onChange={(e) => setForm((p) => ({ ...p, guardianJob: e.target.value }))}
                        placeholder="Pekerjaan wali"
                        className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                        Alamat Wali
                      </label>
                      <textarea
                        rows={3}
                        value={form.guardianAddress}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, guardianAddress: e.target.value }))
                        }
                        placeholder="Alamat lengkap wali"
                        className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--border-default)] bg-[var(--bg-subtle)] px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rk-btn-primary rounded-xl px-5 py-2 text-xs font-semibold shadow-sm"
                >
                  {editingStudentId ? 'Simpan Perubahan' : 'Simpan Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-student-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="delete-student-title"
                  className="text-base font-bold text-[var(--text-primary)]"
                >
                  Hapus Data Siswa?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Anda akan menghapus <strong>{deleteTarget.name}</strong> (NIS:{' '}
                  <span className="font-mono-num">{deleteTarget.nis || '-'}</span>). Nilai dan
                  catatan siswa ini juga akan terhapus.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Excel Import Preview Modal */}
      {importRows && importPreviewAnalysis && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] px-5 py-4">
              <div>
                <h3
                  id="import-preview-title"
                  className="text-base font-bold text-[var(--text-primary)]"
                >
                  Pratinjau Import Siswa dari Excel
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Ditemukan {importRows.length} baris ({importPreviewAnalysis.newCount} baru,{' '}
                  {importPreviewAnalysis.duplicateCount} terdeteksi duplikat).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportRows(null)}
                aria-label="Tutup pratinjau import"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] px-5 py-3">
              <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                Mode Penanganan Data:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(
                  [
                    {
                      id: 'skip-duplicates',
                      label: 'Lewati Duplikat',
                      desc: 'Hanya tambah siswa baru',
                    },
                    {
                      id: 'update-duplicates',
                      label: 'Perbarui Duplikat',
                      desc: 'Timpa biodata siswa yang sama',
                    },
                    {
                      id: 'replace-all',
                      label: 'Ganti Semua',
                      desc: 'Hapus daftar lama & ganti baru',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setImportMode(opt.id)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      importMode === opt.id
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-auto p-5">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-default)] text-[var(--text-muted)]">
                    <th className="py-2 pr-3">No</th>
                    <th className="py-2 pr-3">NIS / NISN</th>
                    <th className="py-2 pr-3">Nama Lengkap</th>
                    <th className="py-2 pr-3 text-center">L/P</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {importPreviewAnalysis.analyzed.map((item, idx) => (
                    <tr key={`${item.row.nis}-${item.row.name}-${idx}`}>
                      <td className="font-mono-num py-2 pr-3 text-[var(--text-muted)]">{idx + 1}</td>
                      <td className="font-mono-num py-2 pr-3 text-[var(--text-secondary)]">
                        {item.row.nis || '-'} / {item.row.nisn || '-'}
                      </td>
                      <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">
                        {item.row.name}
                      </td>
                      <td className="py-2 pr-3 text-center">{item.row.gender}</td>
                      <td className="py-2">
                        {item.isDuplicate ? (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            Duplikat ({item.duplicateReason})
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Baru
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-default)] bg-[var(--bg-subtle)] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setImportRows(null)}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="rk-btn-primary rounded-xl px-5 py-2 text-xs font-semibold shadow-sm"
              >
                Proses Import ({importRows.length} Baris)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentsView;

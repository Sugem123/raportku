import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CalendarX2,
  CheckCircle2,
  FileText,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AttendanceRecord,
  ExtracurricularItem,
  SchoolIdentity,
  Student,
  StudentStats,
  Subject,
} from '../types/raport';
import { generateAutoTeacherNote } from '../lib/calculations';

interface EkskulAttendanceViewProps {
  students: Student[];
  subjects?: Subject[];
  statsMap: Record<string, StudentStats>;
  school: SchoolIdentity;
  onUpdateStudent: (studentId: string, updater: (prev: Student) => Student) => void;
}

type EditorTab = 'ekskul' | 'absensi' | 'catatan';

const QUICK_EKSKUL_NAMES = [
  'Pramuka',
  'PMR',
  'Paskibra',
  'Futsal',
  'Tari',
  'Tahfidz',
  'Drumband',
  'KIR / Sains',
];

const PREDICATE_OPTIONS = ['Sangat Baik', 'Baik', 'Cukup', 'Kurang'] as const;

const NOTE_TEMPLATES = [
  {
    label: 'Apresiasi Prestasi',
    text: 'Pertahankan semangat belajar dan prestasi yang sudah diraih. Terus kembangkan potensi diri dengan sikap disiplin dan rendah hati.',
  },
  {
    label: 'Motivasi Belajar',
    text: 'Ananda menunjukkan perkembangan yang baik. Tingkatkan ketekunan dalam belajar dan keaktifan saat berdiskusi di kelas.',
  },
  {
    label: 'Perlu Pendampingan',
    text: 'Perlu pendampingan belajar lebih rutin di rumah serta peningkatan kedisiplinan kehadiran agar capaian kompetensi semakin optimal.',
  },
  {
    label: 'Sikap & Karakter Baik',
    text: 'Memiliki sikap sopan, jujur, dan mampu bekerja sama dengan baik bersama teman-teman di lingkungan sekolah.',
  },
];

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export const EkskulAttendanceView: React.FC<EkskulAttendanceViewProps> = ({
  students,
  subjects = [],
  statsMap,
  school,
  onUpdateStudent,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    () => students[0]?.id ?? '',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<EditorTab>('ekskul');

  // New Ekskul form state
  const [newEkskulName, setNewEkskulName] = useState('');
  const [newEkskulPredicate, setNewEkskulPredicate] = useState<string>('Baik');
  const [newEkskulDesc, setNewEkskulDesc] = useState('');

  useEffect(() => {
    if (students.length === 0) {
      setSelectedStudentId('');
      return;
    }
    if (!students.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.nis || '').toLowerCase().includes(q),
    );
  }, [students, searchQuery]);

  const activeStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? students[0] ?? null,
    [students, selectedStudentId],
  );

  const activeStats = activeStudent ? statsMap[activeStudent.id] : undefined;

  const handleAddEkskul = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent) return;
    const trimmedName = newEkskulName.trim();
    if (!trimmedName) return;

    const item: ExtracurricularItem = {
      id: createId('eks'),
      name: trimmedName,
      predicate: newEkskulPredicate,
      description:
        newEkskulDesc.trim() ||
        `Mengikuti kegiatan ekstrakurikuler ${trimmedName} dengan predikat ${newEkskulPredicate.toLowerCase()}.`,
    };

    onUpdateStudent(activeStudent.id, (prev) => ({
      ...prev,
      extracurriculars: [...prev.extracurriculars, item],
    }));

    setNewEkskulName('');
    setNewEkskulPredicate('Baik');
    setNewEkskulDesc('');
  };

  const handleUpdateEkskul = (
    itemId: string,
    patch: Partial<ExtracurricularItem>,
  ) => {
    if (!activeStudent) return;
    onUpdateStudent(activeStudent.id, (prev) => ({
      ...prev,
      extracurriculars: prev.extracurriculars.map((item) =>
        item.id === itemId ? { ...item, ...patch } : item,
      ),
    }));
  };

  const handleDeleteEkskul = (itemId: string) => {
    if (!activeStudent) return;
    onUpdateStudent(activeStudent.id, (prev) => ({
      ...prev,
      extracurriculars: prev.extracurriculars.filter((item) => item.id !== itemId),
    }));
  };

  const handleAttendanceChange = (field: keyof AttendanceRecord, value: number) => {
    if (!activeStudent) return;
    const safeVal = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    onUpdateStudent(activeStudent.id, (prev) => ({
      ...prev,
      attendance: {
        ...prev.attendance,
        [field]: safeVal,
      },
    }));
  };

  const handleNoteChange = (note: string) => {
    if (!activeStudent) return;
    onUpdateStudent(activeStudent.id, (prev) => ({
      ...prev,
      teacherNote: note,
    }));
  };

  const handleAppendTemplate = (templateText: string) => {
    if (!activeStudent) return;
    onUpdateStudent(activeStudent.id, (prev) => {
      const current = prev.teacherNote.trim();
      const nextNote = current ? `${current} ${templateText}` : templateText;
      return { ...prev, teacherNote: nextNote };
    });
  };

  const handleGenerateAutoNote = () => {
    if (!activeStudent) return;
    const generated = generateAutoTeacherNote(activeStudent, subjects, activeStats);
    onUpdateStudent(activeStudent.id, (prev) => ({
      ...prev,
      teacherNote: generated,
    }));
  };

  const handleFillAllEmptyNotes = () => {
    for (const stu of students) {
      if (stu.teacherNote.trim()) continue;
      const generated = generateAutoTeacherNote(stu, subjects, statsMap[stu.id]);
      onUpdateStudent(stu.id, (prev) =>
        prev.teacherNote.trim() ? prev : { ...prev, teacherNote: generated },
      );
    }
  };

  const handlePromotionChange = (decision: string) => {
    if (!activeStudent) return;
    onUpdateStudent(activeStudent.id, (prev) => ({
      ...prev,
      promotionDecision: decision,
    }));
  };

  if (students.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-10 text-center shadow-xs">
        <Users className="mx-auto mb-3 h-10 w-10 text-[var(--text-muted)]" />
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Belum Ada Data Siswa
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Tambahkan data siswa terlebih dahulu untuk mengisi ekstrakurikuler, absensi, dan catatan wali kelas.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left Master List */}
      <div className="lg:col-span-4">
        <div className="flex h-full flex-col rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-xs">
          <div className="border-b border-[var(--border-default)] p-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari siswa..."
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none"
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>{filteredStudents.length} siswa</span>
              <span>Klik siswa untuk edit</span>
            </div>
          </div>

          <div className="max-h-[62vh] divide-y divide-[var(--border-default)] overflow-y-auto">
            {filteredStudents.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                Siswa tidak ditemukan.
              </div>
            ) : (
              filteredStudents.map((stu) => {
                const isSelected = activeStudent?.id === stu.id;
                const hasEkskul = stu.extracurriculars.length > 0;
                const hasNote = stu.teacherNote.trim().length > 0;
                const totalAbsent =
                  stu.attendance.sakit + stu.attendance.izin + stu.attendance.alpha;

                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => setSelectedStudentId(stu.id)}
                    className={`flex w-full items-start justify-between gap-2 px-3.5 py-3 text-left transition ${
                      isSelected
                        ? 'bg-[var(--primary-soft)]'
                        : 'hover:bg-[var(--bg-subtle)]/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className={`truncate text-sm font-semibold ${
                          isSelected
                            ? 'text-[var(--primary-text)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {stu.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`rounded px-1.5 py-0.5 font-medium ${
                            hasEkskul
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                          }`}
                        >
                          Ekskul: {stu.extracurriculars.length}
                        </span>
                        <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                          S:{stu.attendance.sakit} I:{stu.attendance.izin} A:{stu.attendance.alpha}
                        </span>
                        {totalAbsent === 0 && (
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                            Nihil
                          </span>
                        )}
                      </div>
                    </div>
                    {hasNote && (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-label="Catatan terisi"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right Detail Editor */}
      <div className="lg:col-span-8">
        {activeStudent && (
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-xs">
            {/* Student Header */}
            <div className="flex flex-col gap-2 border-b border-[var(--border-default)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {activeStudent.name}
                </h2>
                <p className="font-mono-num text-xs text-[var(--text-muted)]">
                  NIS: {activeStudent.nis || '-'} • NISN: {activeStudent.nisn || '-'}
                  {activeStats && activeStats.gradedCount > 0
                    ? ` • Rata-rata: ${activeStats.average.toFixed(1)} (Peringkat ${activeStats.rank})`
                    : ''}
                </p>
              </div>
              <span className="inline-flex w-fit items-center rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                Semester {school.semester}
              </span>
            </div>

            {/* 3 Tabs */}
            <div className="flex border-b border-[var(--border-default)] px-4">
              {(
                [
                  { id: 'ekskul', label: 'Ekstrakurikuler', icon: Award },
                  { id: 'absensi', label: 'Ketidakhadiran', icon: CalendarX2 },
                  { id: 'catatan', label: 'Catatan Wali Kelas & Keputusan', icon: FileText },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-semibold transition sm:text-sm ${
                      isActive
                        ? 'border-[var(--primary)] text-[var(--primary-text)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="p-5">
              {activeTab === 'ekskul' && (
                <div className="space-y-5">
                  {/* Quick Add Form */}
                  <form
                    onSubmit={handleAddEkskul}
                    className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 p-4 space-y-3"
                  >
                    <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      Tambah Kegiatan Ekstrakurikuler
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_EKSKUL_NAMES.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setNewEkskulName(name)}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                            newEkskulName === name
                              ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-text)]'
                              : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          + {name}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                          Nama Ekstrakurikuler
                        </label>
                        <input
                          type="text"
                          value={newEkskulName}
                          onChange={(e) => setNewEkskulName(e.target.value)}
                          placeholder="Contoh: Pramuka"
                          className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                          Predikat
                        </label>
                        <select
                          value={newEkskulPredicate}
                          onChange={(e) => setNewEkskulPredicate(e.target.value)}
                          className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                        >
                          {PREDICATE_OPTIONS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                        Deskripsi (opsional — otomatis dibuat jika dikosongkan)
                      </label>
                      <input
                        type="text"
                        value={newEkskulDesc}
                        onChange={(e) => setNewEkskulDesc(e.target.value)}
                        placeholder="Contoh: Aktif dan disiplin dalam kegiatan kepramukaan."
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={!newEkskulName.trim()}
                        className="rk-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
                      >
                        <Plus className="h-4 w-4" />
                        Tambah Ekskul
                      </button>
                    </div>
                  </form>

                  {/* Existing Ekskul List */}
                  {activeStudent.extracurriculars.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--text-muted)]">
                      Belum ada kegiatan ekstrakurikuler untuk siswa ini.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeStudent.extracurriculars.map((item, idx) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-muted)]">
                              Kegiatan #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteEkskul(item.id)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) =>
                                handleUpdateEkskul(item.id, { name: e.target.value })
                              }
                              aria-label="Nama ekstrakurikuler"
                              className="sm:col-span-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)]"
                            />
                            <select
                              value={item.predicate}
                              onChange={(e) =>
                                handleUpdateEkskul(item.id, { predicate: e.target.value })
                              }
                              aria-label="Predikat ekstrakurikuler"
                              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
                            >
                              {PREDICATE_OPTIONS.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                          </div>
                          <textarea
                            rows={2}
                            value={item.description}
                            onChange={(e) =>
                              handleUpdateEkskul(item.id, { description: e.target.value })
                            }
                            aria-label="Deskripsi ekstrakurikuler"
                            className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'absensi' && (
                <div className="space-y-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Catat jumlah hari ketidakhadiran selama 1 semester. Gunakan tombol{' '}
                    <strong>-</strong> / <strong>+</strong> atau ketik angka langsung.
                  </p>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {(
                      [
                        { key: 'sakit', label: 'Sakit', unit: 'hari' },
                        { key: 'izin', label: 'Izin', unit: 'hari' },
                        { key: 'alpha', label: 'Tanpa Keterangan (Alpha)', unit: 'hari' },
                      ] as const
                    ).map((field) => {
                      const val = activeStudent.attendance[field.key];
                      return (
                        <div
                          key={field.key}
                          className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-4"
                        >
                          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                            {field.label}
                          </label>
                          <div className="mt-3 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAttendanceChange(field.key, val - 1)}
                              disabled={val <= 0}
                              aria-label={`Kurangi ${field.label}`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              value={val}
                              onChange={(e) =>
                                handleAttendanceChange(
                                  field.key,
                                  Number.parseInt(e.target.value || '0', 10),
                                )
                              }
                              aria-label={field.label}
                              className="font-mono-num h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-center text-base font-bold text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleAttendanceChange(field.key, val + 1)}
                              aria-label={`Tambah ${field.label}`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="mt-1.5 text-right text-[11px] text-[var(--text-muted)]">
                            Satuan: {field.unit}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'catatan' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 p-3">
                    <div className="text-xs text-[var(--text-secondary)]">
                      Buat catatan otomatis berdasarkan nilai, KKM, dan peringkat siswa.
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleGenerateAutoNote}
                        className="rk-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold shadow-xs"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Buat Catatan Otomatis
                      </button>
                      <button
                        type="button"
                        onClick={handleFillAllEmptyNotes}
                        className="rk-btn-soft inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Isi Otomatis Semua Siswa
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--primary-text)]" />
                      Template Frasa Cepat
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {NOTE_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => handleAppendTemplate(tpl.text)}
                          className="rk-btn-soft rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
                        >
                          + {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="teacher-note-textarea"
                      className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Catatan Wali Kelas
                    </label>
                    <textarea
                      id="teacher-note-textarea"
                      rows={5}
                      value={activeStudent.teacherNote}
                      onChange={(e) => handleNoteChange(e.target.value)}
                      placeholder="Tuliskan catatan perkembangan, motivasi, atau pesan untuk orang tua/wali..."
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm leading-relaxed text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                    />
                  </div>

                  {school.semester === 'Genap' && (
                    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-4">
                      <label
                        htmlFor="promotion-decision-input"
                        className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        Keputusan Kenaikan Kelas / Kelulusan (Semester Genap)
                      </label>
                      <input
                        id="promotion-decision-input"
                        type="text"
                        value={activeStudent.promotionDecision ?? ''}
                        onChange={(e) => handlePromotionChange(e.target.value)}
                        placeholder={`Contoh: Naik ke Kelas ${school.grade + 1} / Lulus`}
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                      />
                      <div className="mt-2 flex flex-wrap gap-2">
                        {[
                          `Naik ke Kelas ${school.grade + 1}`,
                          `Tinggal di Kelas ${school.grade}`,
                          'Lulus',
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handlePromotionChange(preset)}
                            className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EkskulAttendanceView;

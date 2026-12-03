import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardPaste,
  CopyCheck,
  FileEdit,
  RotateCcw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { Student, Subject } from '../types/raport';
import {
  computeSubjectFinalScore,
  generateSubjectDescription,
  getPredicate,
  getPredicateLabel,
} from '../lib/calculations';

interface InputNilaiViewProps {
  students: Student[];
  subjects: Subject[];
  onUpdateStudent: (studentId: string, updater: (prev: Student) => Student) => void;
}

type ColumnTarget =
  | { kind: 'tp'; tpId: string; label: string }
  | { kind: 'uts'; label: string }
  | { kind: 'uas'; label: string }
  | { kind: 'final'; label: string };

function parseScoreInput(raw: string): { valid: boolean; value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: true, value: null };
  }
  const normalized = trimmed.replace(',', '.');
  const num = Number(normalized);
  if (!Number.isFinite(num)) {
    return { valid: false, value: null, error: 'Harus berupa angka' };
  }
  if (num < 0 || num > 100) {
    return { valid: false, value: null, error: 'Nilai harus 0–100' };
  }
  return { valid: true, value: Math.round(num) };
}

export const InputNilaiView: React.FC<InputNilaiViewProps> = ({
  students,
  subjects,
  onUpdateStudent,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    () => subjects[0]?.id ?? '',
  );
  const [activeColKey, setActiveColKey] = useState<string>('uts');
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [cellErrors, setCellErrors] = useState<Record<string, string>>({});

  // Quick Fill ("Isi Nilai Sama") state
  const [showFillModal, setShowFillModal] = useState(false);
  const [fillColKey, setFillColKey] = useState<string>('');
  const [fillScore, setFillScore] = useState<string>('80');
  const [fillOnlyEmpty, setFillOnlyEmpty] = useState<boolean>(true);
  const [fillError, setFillError] = useState<string>('');

  // Paste from Excel state
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteColKey, setPasteColKey] = useState<string>('');
  const [pasteText, setPasteText] = useState<string>('');
  const [pasteFeedback, setPasteFeedback] = useState<string>('');

  // Direct cell paste toast
  const [pasteToast, setPasteToast] = useState<string>('');
  const pasteToastTimerRef = useRef<number | null>(null);

  // Manual description modal state
  const [descModalStudentId, setDescModalStudentId] = useState<string | null>(null);
  const [descDraft, setDescDraft] = useState<string>('');

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    return () => {
      if (pasteToastTimerRef.current !== null) {
        window.clearTimeout(pasteToastTimerRef.current);
      }
    };
  }, []);

  const showToastMessage = (msg: string) => {
    setPasteToast(msg);
    if (pasteToastTimerRef.current !== null) {
      window.clearTimeout(pasteToastTimerRef.current);
    }
    pasteToastTimerRef.current = window.setTimeout(() => {
      setPasteToast('');
    }, 3500);
  };

  useEffect(() => {
    if (subjects.length === 0) {
      setSelectedSubjectId('');
      return;
    }
    if (!subjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0] ?? null,
    [subjects, selectedSubjectId],
  );

  const columns = useMemo<ColumnTarget[]>(() => {
    if (!activeSubject) return [];
    const tpCols: ColumnTarget[] = activeSubject.tps.map((tp, idx) => ({
      kind: 'tp',
      tpId: tp.id,
      label: tp.code || `TP ${idx + 1}`,
    }));
    return [
      ...tpCols,
      { kind: 'uts', label: 'UTS' },
      { kind: 'uas', label: 'UAS' },
      { kind: 'final', label: 'Nilai Akhir' },
    ];
  }, [activeSubject]);

  const getColKey = (col: ColumnTarget): string => {
    if (col.kind === 'tp') return `tp:${col.tpId}`;
    return col.kind;
  };

  useEffect(() => {
    if (!activeSubject) return;
    const firstEditable =
      activeSubject.tps.length > 0 ? `tp:${activeSubject.tps[0].id}` : 'uts';
    setActiveColKey(firstEditable);
    setFillColKey(firstEditable);
    setPasteColKey(firstEditable);
    setDraftValues({});
    setCellErrors({});
  }, [activeSubject?.id]);

  const getCellId = (studentId: string, colKey: string) => `${studentId}__${colKey}`;

  const getStoredScore = (student: Student, subject: Subject, colKey: string): number | undefined => {
    if (colKey.startsWith('tp:')) {
      const tpId = colKey.slice(3);
      return student.tpGrades[subject.id]?.[tpId];
    }
    if (colKey === 'uts') return student.utsGrades[subject.id];
    if (colKey === 'uas') return student.uasGrades[subject.id];
    if (colKey === 'final') return student.grades[subject.id];
    return undefined;
  };

  const hasComponentScores = (student: Student, subject: Subject): boolean => {
    const tpMap = student.tpGrades[subject.id] ?? {};
    const hasTp = subject.tps.some(
      (tp) => typeof tpMap[tp.id] === 'number' && Number.isFinite(tpMap[tp.id]),
    );
    const hasUts =
      typeof student.utsGrades[subject.id] === 'number' &&
      Number.isFinite(student.utsGrades[subject.id]);
    const hasUas =
      typeof student.uasGrades[subject.id] === 'number' &&
      Number.isFinite(student.uasGrades[subject.id]);
    return hasTp || hasUts || hasUas;
  };

  const applyScoreToStudent = (
    studentId: string,
    subject: Subject,
    colKey: string,
    value: number | null,
  ) => {
    onUpdateStudent(studentId, (prev) => {
      const next: Student = {
        ...prev,
        grades: { ...prev.grades },
        tpGrades: { ...prev.tpGrades },
        utsGrades: { ...prev.utsGrades },
        uasGrades: { ...prev.uasGrades },
      };

      if (colKey.startsWith('tp:')) {
        const tpId = colKey.slice(3);
        const prevMap = { ...(next.tpGrades[subject.id] ?? {}) };
        if (value === null) {
          delete prevMap[tpId];
        } else {
          prevMap[tpId] = value;
        }
        next.tpGrades[subject.id] = prevMap;
      } else if (colKey === 'uts') {
        if (value === null) {
          delete next.utsGrades[subject.id];
        } else {
          next.utsGrades[subject.id] = value;
        }
      } else if (colKey === 'uas') {
        if (value === null) {
          delete next.uasGrades[subject.id];
        } else {
          next.uasGrades[subject.id] = value;
        }
      } else if (colKey === 'final') {
        if (value === null) {
          delete next.grades[subject.id];
        } else {
          next.grades[subject.id] = value;
        }
        return next;
      }

      const computed = computeSubjectFinalScore(next, subject);
      if (computed === null) {
        delete next.grades[subject.id];
      } else {
        next.grades[subject.id] = computed;
      }
      return next;
    });
  };

  const handleCellChange = (studentId: string, colKey: string, raw: string) => {
    if (!activeSubject) return;
    const cellId = getCellId(studentId, colKey);
    setDraftValues((prev) => ({ ...prev, [cellId]: raw }));

    const parsed = parseScoreInput(raw);
    if (!parsed.valid) {
      setCellErrors((prev) => ({ ...prev, [cellId]: parsed.error ?? 'Nilai harus 0–100' }));
      return;
    }

    setCellErrors((prev) => {
      if (!(cellId in prev)) return prev;
      const copy = { ...prev };
      delete copy[cellId];
      return copy;
    });

    applyScoreToStudent(studentId, activeSubject, colKey, parsed.value);
  };

  const handleCellBlur = (studentId: string, colKey: string) => {
    const cellId = getCellId(studentId, colKey);
    if (!cellErrors[cellId]) {
      setDraftValues((prev) => {
        if (!(cellId in prev)) return prev;
        const copy = { ...prev };
        delete copy[cellId];
        return copy;
      });
    }
  };

  const focusCell = (rowIdx: number, colKey: string) => {
    if (rowIdx < 0 || rowIdx >= students.length) return;
    const targetStudent = students[rowIdx];
    const cellId = getCellId(targetStudent.id, colKey);
    const el = inputRefs.current[cellId];
    if (el && !el.disabled) {
      el.focus();
      el.select();
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    colKey: string,
  ) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      focusCell(rowIdx + 1, colKey);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusCell(rowIdx - 1, colKey);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const input = e.currentTarget;
      const selStart = input.selectionStart ?? 0;
      const selEnd = input.selectionEnd ?? 0;
      const len = input.value.length;
      const isAllSelected = selStart === 0 && selEnd === len;
      const atLeftEdge = (selStart === 0 && selEnd === 0) || isAllSelected;
      const atRightEdge = (selStart === len && selEnd === len) || isAllSelected;

      const colKeys = columns.map(getColKey);
      const curColIdx = colKeys.indexOf(colKey);
      if (curColIdx < 0) return;

      if (e.key === 'ArrowLeft' && atLeftEdge) {
        for (let c = curColIdx - 1; c >= 0; c--) {
          const targetKey = colKeys[c];
          const el = inputRefs.current[getCellId(students[rowIdx].id, targetKey)];
          if (el && !el.disabled) {
            e.preventDefault();
            el.focus();
            el.select();
            break;
          }
        }
      } else if (e.key === 'ArrowRight' && atRightEdge) {
        for (let c = curColIdx + 1; c < colKeys.length; c++) {
          const targetKey = colKeys[c];
          const el = inputRefs.current[getCellId(students[rowIdx].id, targetKey)];
          if (el && !el.disabled) {
            e.preventDefault();
            el.focus();
            el.select();
            break;
          }
        }
      }
    }
  };

  const handleCellPaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    startRowIdx: number,
    startColKey: string,
  ) => {
    if (!activeSubject) return;
    const rawClip = e.clipboardData.getData('text/plain');
    if (!rawClip || (!rawClip.includes('\n') && !rawClip.includes('\t'))) {
      return;
    }

    e.preventDefault();
    const colKeys = columns.map(getColKey);
    const startColIdx = colKeys.indexOf(startColKey);
    if (startColIdx < 0) return;

    const rows = rawClip
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n');
    if (rows.length > 1 && rows[rows.length - 1] === '') {
      rows.pop();
    }

    let applied = 0;
    let skipped = 0;

    rows.forEach((rowText, rOffset) => {
      const targetRowIdx = startRowIdx + rOffset;
      const targetStudent = students[targetRowIdx];
      if (!targetStudent) {
        skipped += rowText.split('\t').length;
        return;
      }

      const cells = rowText.split('\t');
      cells.forEach((cellText, cOffset) => {
        const targetColKey = colKeys[startColIdx + cOffset];
        if (!targetColKey) {
          skipped += 1;
          return;
        }
        if (targetColKey === 'final' && hasComponentScores(targetStudent, activeSubject)) {
          skipped += 1;
          return;
        }
        const parsed = parseScoreInput(cellText);
        if (!parsed.valid) {
          skipped += 1;
          return;
        }
        const cellId = getCellId(targetStudent.id, targetColKey);
        setDraftValues((prev) => {
          if (!(cellId in prev)) return prev;
          const copy = { ...prev };
          delete copy[cellId];
          return copy;
        });
        setCellErrors((prev) => {
          if (!(cellId in prev)) return prev;
          const copy = { ...prev };
          delete copy[cellId];
          return copy;
        });
        applyScoreToStudent(targetStudent.id, activeSubject, targetColKey, parsed.value);
        applied += 1;
      });
    });

    showToastMessage(
      `Berhasil menempel ${applied} sel nilai${skipped > 0 ? ` (${skipped} sel dilewati)` : ''}.`,
    );
  };

  const openDescModal = (student: Student) => {
    if (!activeSubject) return;
    setDescModalStudentId(student.id);
    setDescDraft(student.customDescriptions?.[activeSubject.id] ?? '');
  };

  const handleSaveCustomDesc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !descModalStudentId) return;
    const trimmed = descDraft.trim();
    onUpdateStudent(descModalStudentId, (prev) => {
      const nextCustom = { ...(prev.customDescriptions ?? {}) };
      if (trimmed) {
        nextCustom[activeSubject.id] = trimmed;
      } else {
        delete nextCustom[activeSubject.id];
      }
      return {
        ...prev,
        customDescriptions: nextCustom,
      };
    });
    setDescModalStudentId(null);
  };

  const handleResetCustomDesc = () => {
    if (!activeSubject || !descModalStudentId) return;
    setDescDraft('');
    onUpdateStudent(descModalStudentId, (prev) => {
      const nextCustom = { ...(prev.customDescriptions ?? {}) };
      delete nextCustom[activeSubject.id];
      return {
        ...prev,
        customDescriptions: nextCustom,
      };
    });
  };

  const completionStats = useMemo(() => {
    if (!activeSubject || students.length === 0) {
      return { filled: 0, total: students.length, percent: 0, belowKkm: 0 };
    }
    let filled = 0;
    let belowKkm = 0;
    for (const stu of students) {
      const score = stu.grades[activeSubject.id];
      if (typeof score === 'number' && Number.isFinite(score)) {
        filled += 1;
        if (score < activeSubject.kkm) belowKkm += 1;
      }
    }
    const percent = Math.round((filled / students.length) * 100);
    return { filled, total: students.length, percent, belowKkm };
  }, [students, activeSubject]);

  const handleApplyFillSame = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject) return;
    const parsed = parseScoreInput(fillScore);
    if (!parsed.valid || parsed.value === null) {
      setFillError('Masukkan angka valid antara 0–100.');
      return;
    }
    setFillError('');
    for (const stu of students) {
      if (fillColKey === 'final' && hasComponentScores(stu, activeSubject)) {
        continue;
      }
      const existing = getStoredScore(stu, activeSubject, fillColKey);
      if (fillOnlyEmpty && typeof existing === 'number' && Number.isFinite(existing)) {
        continue;
      }
      applyScoreToStudent(stu.id, activeSubject, fillColKey, parsed.value);
    }
    setShowFillModal(false);
  };

  const openPasteModal = async () => {
    setPasteColKey(activeColKey || (columns[0] ? getColKey(columns[0]) : 'uts'));
    setPasteFeedback('');
    setPasteText('');
    setShowPasteModal(true);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const clip = await navigator.clipboard.readText();
        if (clip && clip.trim()) {
          setPasteText(clip);
        }
      }
    } catch {
      // Clipboard permission may be blocked; user can paste manually into textarea
    }
  };

  const handleApplyPaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject) return;
    const lines = pasteText
      .split(/\r?\n/)
      .map((line) => line.split('\t')[0]?.trim() ?? '')
      .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''));

    if (lines.length === 0) {
      setPasteFeedback('Tidak ada baris nilai yang ditemukan.');
      return;
    }

    let applied = 0;
    let skipped = 0;
    lines.forEach((line, idx) => {
      const stu = students[idx];
      if (!stu) return;
      if (pasteColKey === 'final' && hasComponentScores(stu, activeSubject)) {
        skipped += 1;
        return;
      }
      const parsed = parseScoreInput(line);
      if (!parsed.valid) {
        skipped += 1;
        return;
      }
      applyScoreToStudent(stu.id, activeSubject, pasteColKey, parsed.value);
      applied += 1;
    });

    setPasteFeedback(
      `Berhasil menempel ${applied} nilai${skipped > 0 ? ` (${skipped} baris dilewati)` : ''}.`,
    );
    if (applied > 0 && skipped === 0) {
      setTimeout(() => setShowPasteModal(false), 600);
    }
  };

  if (subjects.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-10 text-center shadow-xs">
        <BookOpen className="mx-auto mb-3 h-10 w-10 text-[var(--text-muted)]" />
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Belum Ada Mata Pelajaran
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Tambahkan mata pelajaran terlebih dahulu di menu Mata Pelajaran sebelum menginput nilai.
        </p>
      </div>
    );
  }

  if (students.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-10 text-center shadow-xs">
        <Users className="mx-auto mb-3 h-10 w-10 text-[var(--text-muted)]" />
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Belum Ada Data Siswa
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Tambahkan atau import data siswa terlebih dahulu di menu Data Siswa.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sticky Toolbar */}
      <div className="md:sticky md:top-14 z-20 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[240px] flex-1 sm:flex-none">
              <label
                htmlFor="input-nilai-subject"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Mata Pelajaran
              </label>
              <select
                id="input-nilai-subject"
                value={activeSubject?.id ?? ''}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code ? `[${sub.code}] ` : ''}
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>

            {activeSubject && (
              <div className="flex items-center gap-2 pt-4 sm:pt-5">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--primary-border)] bg-[var(--primary-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--primary-text)]">
                  KKM: <span className="font-mono-num">{activeSubject.kkm}</span>
                </span>
                {completionStats.belowKkm > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {completionStats.belowKkm} di bawah KKM
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFillColKey(activeColKey || (columns[0] ? getColKey(columns[0]) : 'uts'));
                setFillError('');
                setShowFillModal(true);
              }}
              className="rk-btn-soft inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition"
            >
              <CopyCheck className="h-4 w-4" />
              Isi Nilai Sama
            </button>
            <button
              type="button"
              onClick={openPasteModal}
              className="rk-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold shadow-xs"
            >
              <ClipboardPaste className="h-4 w-4" />
              Tempel Nilai dari Excel
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-3 flex flex-col gap-1.5 border-t border-[var(--border-default)] pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              Kelengkapan Nilai:{' '}
              <strong className="font-mono-num text-[var(--text-primary)]">
                {completionStats.filled}/{completionStats.total}
              </strong>{' '}
              siswa terisi ({completionStats.percent}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)] sm:w-64">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
              style={{ width: `${completionStats.percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Keyboard Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-muted)]">
        <span>
          Navigasi cepat: <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px]">Enter</kbd> /{' '}
          <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px]">↑</kbd>{' '}
          <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px]">↓</kbd>{' '}
          <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px]">←</kbd>{' '}
          <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px]">→</kbd> pindah sel,{' '}
          <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px]">Ctrl+V</kbd> tempel langsung dari Excel.
        </span>
        <span>Rentang nilai valid: 0–100</span>
      </div>

      {/* Spreadsheet Matrix Table */}
      {activeSubject && (
        <div className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-xs">
          <div className="max-h-[68vh] overflow-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="sticky top-0 z-20 bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                <tr>
                  <th className="sticky left-0 z-30 w-12 border-b border-r border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2.5 text-center">
                    No
                  </th>
                  <th className="sticky left-12 z-30 min-w-[135px] sm:min-w-[210px] border-b border-r border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2.5 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">
                    Nama Siswa
                  </th>
                  {activeSubject.tps.map((tp, idx) => {
                    const colKey = `tp:${tp.id}`;
                    const isActive = activeColKey === colKey;
                    return (
                      <th
                        key={tp.id}
                        title={tp.description}
                        className={`min-w-[92px] border-b border-r border-[var(--border-default)] px-2 py-2.5 text-center ${
                          isActive ? 'bg-[var(--primary-soft)] text-[var(--primary-text)]' : ''
                        }`}
                      >
                        <div className="font-semibold">{tp.code || `TP ${idx + 1}`}</div>
                        <div className="truncate text-[10px] font-normal text-[var(--text-muted)] max-w-[90px] mx-auto">
                          {tp.description}
                        </div>
                      </th>
                    );
                  })}
                  <th
                    className={`min-w-[88px] border-b border-r border-[var(--border-default)] px-2 py-2.5 text-center ${
                      activeColKey === 'uts' ? 'bg-[var(--primary-soft)] text-[var(--primary-text)]' : ''
                    }`}
                  >
                    UTS
                  </th>
                  <th
                    className={`min-w-[88px] border-b border-r border-[var(--border-default)] px-2 py-2.5 text-center ${
                      activeColKey === 'uas' ? 'bg-[var(--primary-soft)] text-[var(--primary-text)]' : ''
                    }`}
                  >
                    UAS
                  </th>
                  <th className="min-w-[96px] border-b border-r border-[var(--border-default)] px-2 py-2.5 text-center">
                    Nilai Akhir
                  </th>
                  <th className="min-w-[84px] border-b border-r border-[var(--border-default)] px-2 py-2.5 text-center">
                    Predikat
                  </th>
                  <th className="min-w-[120px] border-b border-[var(--border-default)] px-3 py-2.5 text-center">
                    Status KKM
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {students.map((student, rowIdx) => {
                  const finalScore = student.grades[activeSubject.id];
                  const hasFinal = typeof finalScore === 'number' && Number.isFinite(finalScore);
                  const isBelowKkm = hasFinal && finalScore < activeSubject.kkm;
                  const predicate = getPredicate(finalScore, activeSubject.kkm);
                  const usesComponents = hasComponentScores(student, activeSubject);

                  const renderScoreInput = (colKey: string, disabled = false, title?: string) => {
                    const cellId = getCellId(student.id, colKey);
                    const stored = getStoredScore(student, activeSubject, colKey);
                    const displayVal =
                      cellId in draftValues
                        ? draftValues[cellId]
                        : typeof stored === 'number' && Number.isFinite(stored)
                          ? String(stored)
                          : '';
                    const err = cellErrors[cellId];
                    const cellBelowKkm =
                      !err &&
                      typeof stored === 'number' &&
                      Number.isFinite(stored) &&
                      stored < activeSubject.kkm;

                    return (
                      <div className="relative flex flex-col items-center">
                        <div className="relative w-full">
                          <input
                            ref={(el) => {
                              inputRefs.current[cellId] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            disabled={disabled}
                            title={title}
                            value={displayVal}
                            placeholder="–"
                            onFocus={(e) => {
                              setActiveColKey(colKey);
                              e.currentTarget.select();
                            }}
                            onChange={(e) => handleCellChange(student.id, colKey, e.target.value)}
                            onBlur={() => handleCellBlur(student.id, colKey)}
                            onKeyDown={(e) => handleKeyDown(e, rowIdx, colKey)}
                            onPaste={(e) => handleCellPaste(e, rowIdx, colKey)}
                            aria-label={`${student.name} ${colKey}`}
                            className={`font-mono-num h-8 w-full rounded-md border px-2 text-right text-[13px] font-medium transition focus:outline-none ${
                              disabled
                                ? 'cursor-not-allowed border-transparent bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                                : err
                                  ? 'border-red-500 bg-red-50 text-red-700 focus:ring-2 focus:ring-red-500/30 dark:bg-red-950/50 dark:text-red-300'
                                  : cellBelowKkm
                                    ? 'border-red-300 bg-red-50/80 text-red-700 focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-soft)] dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-soft)]'
                            }`}
                          />
                          {cellBelowKkm && !disabled && (
                            <AlertTriangle
                              className="pointer-events-none absolute left-1.5 top-2 h-3.5 w-3.5 text-red-600 dark:text-red-400"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        {err && (
                          <span className="mt-0.5 flex items-center gap-0.5 text-[10px] font-medium text-red-600 dark:text-red-400">
                            <AlertCircle className="h-2.5 w-2.5 shrink-0" />
                            {err}
                          </span>
                        )}
                      </div>
                    );
                  };

                  return (
                    <tr
                      key={student.id}
                      className="group transition-colors hover:bg-[var(--bg-subtle)]/60"
                    >
                      <td className="font-mono-num sticky left-0 z-10 border-r border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-center text-xs text-[var(--text-muted)] group-hover:bg-[var(--bg-subtle)]">
                        {rowIdx + 1}
                      </td>
                      <td className="sticky left-12 z-10 border-r border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 sm:px-3 py-1.5 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] group-hover:bg-[var(--bg-subtle)]">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[var(--text-primary)]">
                              {student.name}
                            </div>
                            {student.nis && (
                              <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                                NIS: {student.nis}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => openDescModal(student)}
                            title={
                              student.customDescriptions?.[activeSubject.id]?.trim()
                                ? 'Edit deskripsi capaian manual (aktif)'
                                : 'Edit deskripsi capaian manual'
                            }
                            aria-label={`Edit deskripsi ${student.name}`}
                            className={`shrink-0 rounded-md p-1.5 transition ${
                              student.customDescriptions?.[activeSubject.id]?.trim()
                                ? 'bg-[var(--primary-soft)] text-[var(--primary-text)]'
                                : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <FileEdit className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>

                      {activeSubject.tps.map((tp) => (
                        <td
                          key={tp.id}
                          className="border-r border-[var(--border-default)] px-1.5 py-1.5"
                        >
                          {renderScoreInput(`tp:${tp.id}`)}
                        </td>
                      ))}

                      <td className="border-r border-[var(--border-default)] px-1.5 py-1.5">
                        {renderScoreInput('uts')}
                      </td>
                      <td className="border-r border-[var(--border-default)] px-1.5 py-1.5">
                        {renderScoreInput('uas')}
                      </td>
                      <td className="border-r border-[var(--border-default)] px-1.5 py-1.5">
                        {renderScoreInput(
                          'final',
                          usesComponents,
                          usesComponents
                            ? 'Dihitung otomatis dari rata-rata TP, UTS, dan UAS'
                            : 'Isi langsung nilai akhir jika belum ada nilai TP/UTS/UAS',
                        )}
                      </td>
                      <td className="border-r border-[var(--border-default)] px-2 py-1.5 text-center">
                        <span
                          title={getPredicateLabel(predicate)}
                          className={`inline-flex h-6 min-w-[28px] items-center justify-center rounded-md px-2 text-xs font-bold ${
                            predicate === 'A'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : predicate === 'B'
                                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                                : predicate === 'C'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : predicate === 'D'
                                    ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                          }`}
                        >
                          {predicate}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        {!hasFinal ? (
                          <span className="text-xs text-[var(--text-muted)]">Belum diisi</span>
                        ) : isBelowKkm ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                            <AlertTriangle className="h-3 w-3" />
                            &lt; KKM
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Tuntas
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Isi Nilai Sama */}
      {showFillModal && activeSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--primary-text)]" />
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Isi Nilai Sama
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFillModal(false)}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleApplyFillSame} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Kolom Target
                </label>
                <select
                  value={fillColKey}
                  onChange={(e) => setFillColKey(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                >
                  {columns.map((col) => {
                    const key = getColKey(col);
                    return (
                      <option key={key} value={key}>
                        {col.label}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Nilai (0–100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={fillScore}
                  onChange={(e) => setFillScore(e.target.value)}
                  className="font-mono-num w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
                {fillError && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fillError}</p>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={fillOnlyEmpty}
                  onChange={(e) => setFillOnlyEmpty(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--border-strong)]"
                />
                Hanya isi sel yang masih kosong (jangan timpa nilai yang sudah ada)
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFillModal(false)}
                  className="rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rk-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
                >
                  Terapkan ke Siswa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Tempel Nilai dari Excel */}
      {showPasteModal && activeSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <div className="flex items-center gap-2">
                <ClipboardPaste className="h-4 w-4 text-[var(--primary-text)]" />
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Tempel Nilai dari Excel
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleApplyPaste} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Kolom Tujuan
                </label>
                <select
                  value={pasteColKey}
                  onChange={(e) => setPasteColKey(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                >
                  {columns.map((col) => {
                    const key = getColKey(col);
                    return (
                      <option key={key} value={key}>
                        {col.label}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Daftar Nilai (1 baris = 1 siswa sesuai urutan tabel, {students.length} siswa)
                </label>
                <textarea
                  rows={7}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={'85\n90\n78\n82'}
                  className="font-mono-num w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              {pasteFeedback && (
                <p className="rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]">
                  {pasteFeedback}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPasteModal(false)}
                  className="rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  className="rk-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
                >
                  Tempel ke Kolom
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Deskripsi Capaian Manual */}
      {descModalStudentId && activeSubject && (() => {
        const targetStudent = students.find((s) => s.id === descModalStudentId);
        if (!targetStudent) return null;
        const autoPreview = generateSubjectDescription(
          { ...targetStudent, customDescriptions: undefined },
          activeSubject,
          targetStudent.grades[activeSubject.id],
        );
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
              <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
                <div className="flex items-center gap-2">
                  <FileEdit className="h-4 w-4 text-[var(--primary-text)]" />
                  <div>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      Edit Deskripsi Capaian Manual
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {targetStudent.name} • {activeSubject.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDescModalStudentId(null)}
                  className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveCustomDesc} className="mt-4 space-y-4">
                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/60 p-3 text-xs">
                  <div className="mb-1 font-semibold text-[var(--text-secondary)]">
                    Pratinjau Deskripsi Otomatis:
                  </div>
                  <p className="text-[var(--text-primary)]">{autoPreview.highest}</p>
                  {autoPreview.lowest && (
                    <p className="mt-1 text-[var(--text-secondary)]">{autoPreview.lowest}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Deskripsi Manual (Baris 1 = Capaian Tertinggi, Baris 2 = Perlu Bimbingan)
                  </label>
                  <textarea
                    rows={4}
                    value={descDraft}
                    onChange={(e) => setDescDraft(e.target.value)}
                    placeholder={
                      'Baris 1: Ananda menunjukkan penguasaan yang sangat baik dalam...\nBaris 2: Ananda masih membutuhkan bimbingan dalam...'
                    }
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Kosongkan atau klik Reset ke Otomatis untuk menggunakan deskripsi otomatis dari nilai TP.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleResetCustomDesc}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset ke Otomatis
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDescModalStudentId(null)}
                      className="rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="rk-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
                    >
                      Simpan Deskripsi
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Toast: Direct Cell Paste Summary */}
      {pasteToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 shadow-lg dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{pasteToast}</span>
        </div>
      )}
    </div>
  );
};

export default InputNilaiView;

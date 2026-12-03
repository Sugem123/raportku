import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Check,
  CheckCircle2,
  CopyPlus,
  Library,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Fase, LearningObjective, SchoolIdentity, Semester, Subject } from '../types/raport';
import { OFFLINE_TP_BANK, type TpBankItem } from '../data/tpBank';
import { sanitizeMultilineString, sanitizeString } from '../utils/backup';

export interface TpViewProps {
  subjects: Subject[];
  school: SchoolIdentity;
  onAddTp: (
    subjectId: string,
    tp: { code: string; description: string; semester?: Semester },
  ) => void;
  onUpdateTp: (
    subjectId: string,
    tpId: string,
    data: { code: string; description: string; semester?: Semester },
  ) => void;
  onDeleteTp: (subjectId: string, tpId: string) => void;
  onBulkAddTps: (
    subjectId: string,
    items: Array<{ description: string; semester?: Semester }>,
  ) => number;
}

const FASE_OPTIONS: Array<'ALL' | Fase> = ['ALL', 'A', 'B', 'C', 'D', 'E', 'F'];

function getNextTpCode(tps: LearningObjective[]): string {
  let maxNum = 0;
  for (const tp of tps) {
    const match = tp.code.match(/(\d+)/);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num > maxNum) maxNum = num;
    }
  }
  return `TP ${Math.max(maxNum + 1, tps.length + 1)}`;
}

export const TpView: React.FC<TpViewProps> = ({
  subjects,
  school,
  onAddTp,
  onUpdateTp,
  onDeleteTp,
  onBulkAddTps,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id ?? '');

  // Keep selectedSubjectId valid when subjects list changes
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
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId],
  );

  // Left Form State
  const [editingTpId, setEditingTpId] = useState<string | null>(null);
  const [tpCode, setTpCode] = useState('TP 1');
  const [tpDescription, setTpDescription] = useState('');
  const [tpSemester, setTpSemester] = useState<'' | Semester>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const descriptionInputRef = useRef<HTMLTextAreaElement | null>(null);

  // Reset form when switching subject (unless editing)
  useEffect(() => {
    if (!activeSubject) return;
    setEditingTpId(null);
    setTpCode(getNextTpCode(activeSubject.tps));
    setTpDescription('');
    setTpSemester('');
    setFormError(null);
  }, [activeSubject?.id]);

  // Update auto code when TP count changes and not editing
  useEffect(() => {
    if (!activeSubject || editingTpId) return;
    setTpCode(getNextTpCode(activeSubject.tps));
  }, [activeSubject?.tps.length, editingTpId, activeSubject]);

  useEffect(() => {
    if (!feedbackMsg) return;
    const timer = window.setTimeout(() => setFeedbackMsg(null), 4000);
    return () => window.clearTimeout(timer);
  }, [feedbackMsg]);

  // Right Bank Filter State
  const [bankSearch, setBankSearch] = useState('');
  const [bankFase, setBankFase] = useState<'ALL' | Fase>(school.fase || 'ALL');
  const [bankGrade, setBankGrade] = useState<'ALL' | number>('ALL');
  const [bankSemester, setBankSemester] = useState<'ALL' | Semester>('ALL');
  const [bankSubjectCode, setBankSubjectCode] = useState<string>('ALL');
  const [bankElemen, setBankElemen] = useState<string>('ALL');

  const bankSubjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of OFFLINE_TP_BANK) {
      if (!map.has(item.subjectCode)) {
        map.set(item.subjectCode, item.subjectName);
      }
    }
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, []);

  const bankGradeOptions = useMemo(() => {
    const grades = new Set<number>();
    for (const item of OFFLINE_TP_BANK) {
      if (bankFase === 'ALL' || item.fase === bankFase) {
        grades.add(item.grade);
      }
    }
    return Array.from(grades).sort((a, b) => a - b);
  }, [bankFase]);

  const bankElemenOptions = useMemo(() => {
    const elemens = new Set<string>();
    for (const item of OFFLINE_TP_BANK) {
      if (bankFase !== 'ALL' && item.fase !== bankFase) continue;
      if (bankSubjectCode !== 'ALL' && item.subjectCode !== bankSubjectCode) continue;
      if (item.elemen.trim()) {
        elemens.add(item.elemen.trim());
      }
    }
    return Array.from(elemens).sort((a, b) => a.localeCompare(b, 'id'));
  }, [bankFase, bankSubjectCode]);

  useEffect(() => {
    if (bankGrade !== 'ALL' && !bankGradeOptions.includes(bankGrade)) {
      setBankGrade('ALL');
    }
  }, [bankGrade, bankGradeOptions]);

  useEffect(() => {
    if (bankElemen !== 'ALL' && !bankElemenOptions.includes(bankElemen)) {
      setBankElemen('ALL');
    }
  }, [bankElemen, bankElemenOptions]);

  const filteredBankItems = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return OFFLINE_TP_BANK.filter((item) => {
      if (bankFase !== 'ALL' && item.fase !== bankFase) return false;
      if (bankGrade !== 'ALL' && item.grade !== bankGrade) return false;
      if (bankSemester !== 'ALL' && item.semester !== bankSemester) return false;
      if (bankSubjectCode !== 'ALL' && item.subjectCode !== bankSubjectCode) return false;
      if (bankElemen !== 'ALL' && item.elemen !== bankElemen) return false;
      if (!q) return true;
      return (
        item.description.toLowerCase().includes(q) ||
        item.subjectName.toLowerCase().includes(q) ||
        item.subjectCode.toLowerCase().includes(q) ||
        item.elemen.toLowerCase().includes(q)
      );
    });
  }, [bankSearch, bankFase, bankGrade, bankSemester, bankSubjectCode, bankElemen]);

  const activeTpDescriptions = useMemo(() => {
    if (!activeSubject) return new Set<string>();
    return new Set(activeSubject.tps.map((tp) => tp.description.trim().toLowerCase()));
  }, [activeSubject]);

  const handleSaveTp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject) return;

    const cleanCode = sanitizeString(tpCode, 20) || getNextTpCode(activeSubject.tps);
    const cleanDesc = sanitizeMultilineString(tpDescription, 500);
    if (!cleanDesc) {
      setFormError('Deskripsi Tujuan Pembelajaran wajib diisi.');
      return;
    }

    const semesterVal: Semester | undefined = tpSemester === '' ? undefined : tpSemester;

    if (editingTpId) {
      onUpdateTp(activeSubject.id, editingTpId, {
        code: cleanCode,
        description: cleanDesc,
        semester: semesterVal,
      });
      setFeedbackMsg(`TP "${cleanCode}" berhasil diperbarui.`);
      setEditingTpId(null);
    } else {
      onAddTp(activeSubject.id, {
        code: cleanCode,
        description: cleanDesc,
        semester: semesterVal,
      });
      setFeedbackMsg(`TP "${cleanCode}" ditambahkan ke ${activeSubject.name}.`);
    }

    setTpDescription('');
    setTpSemester('');
    setFormError(null);
  };

  const handleStartEditTp = (tp: LearningObjective) => {
    setEditingTpId(tp.id);
    setTpCode(tp.code);
    setTpDescription(tp.description);
    setTpSemester(tp.semester ?? '');
    setFormError(null);
    descriptionInputRef.current?.focus();
  };

  const handleCancelEdit = () => {
    if (!activeSubject) return;
    setEditingTpId(null);
    setTpCode(getNextTpCode(activeSubject.tps));
    setTpDescription('');
    setTpSemester('');
    setFormError(null);
  };

  const handleUseBankItem = (item: TpBankItem) => {
    if (!activeSubject) return;
    if (activeTpDescriptions.has(item.description.trim().toLowerCase())) {
      setFeedbackMsg('TP tersebut sudah ada di mata pelajaran aktif.');
      return;
    }
    const nextCode = getNextTpCode(activeSubject.tps);
    onAddTp(activeSubject.id, {
      code: nextCode,
      description: item.description,
      semester: item.semester,
    });
    setFeedbackMsg(`TP dari Bank (${nextCode}) ditambahkan ke ${activeSubject.name}.`);
  };

  const handleEditBankItemFirst = (item: TpBankItem) => {
    if (!activeSubject) return;
    setEditingTpId(null);
    setTpCode(getNextTpCode(activeSubject.tps));
    setTpDescription(item.description);
    setTpSemester(item.semester);
    setFormError(null);
    descriptionInputRef.current?.focus();
  };

  const handleUseAllFiltered = () => {
    if (!activeSubject || filteredBankItems.length === 0) return;
    const itemsToAdd = filteredBankItems
      .filter((item) => !activeTpDescriptions.has(item.description.trim().toLowerCase()))
      .map((item) => ({
        description: item.description,
        semester: item.semester,
      }));

    if (itemsToAdd.length === 0) {
      setFeedbackMsg('Semua TP yang tampil sudah ada di mata pelajaran aktif.');
      return;
    }

    const addedCount = onBulkAddTps(activeSubject.id, itemsToAdd);
    setFeedbackMsg(`${addedCount} TP baru berhasil ditambahkan ke ${activeSubject.name}.`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Tujuan Pembelajaran (TP)
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Kelola TP per mata pelajaran atau ambil langsung dari Bank TP Kurikulum Merdeka
            Offline.
          </p>
        </div>
        {feedbackMsg && (
          <div
            role="status"
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}
      </div>

      {subjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-6 py-14 text-center shadow-sm">
          <BookMarked className="h-10 w-10 text-[var(--text-muted)]" />
          <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
            Belum ada mata pelajaran
          </h3>
          <p className="mt-1 max-w-sm text-xs text-[var(--text-muted)]">
            Tambahkan mata pelajaran terlebih dahulu di menu Mata Pelajaran sebelum menyusun Tujuan
            Pembelajaran.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* LEFT PANEL: Active Subject + Form + Active TP List */}
          <div className="space-y-4 xl:col-span-6">
            {/* Subject Selector */}
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-sm">
              <label
                htmlFor="tp-subject-select"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Mata Pelajaran Aktif
              </label>
              <select
                id="tp-subject-select"
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--bg-surface)]"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    [{sub.code}] {sub.name} ({sub.tps.length} TP)
                  </option>
                ))}
              </select>
            </div>

            {/* Add / Edit TP Form */}
            {activeSubject && (
              <form
                onSubmit={handleSaveTp}
                className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-sm"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {editingTpId ? 'Edit Tujuan Pembelajaran' : 'Tambah TP Baru'}
                  </h3>
                  {editingTpId && (
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Batal Edit
                    </button>
                  )}
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      Kode TP
                    </label>
                    <input
                      type="text"
                      maxLength={20}
                      value={tpCode}
                      onChange={(e) => setTpCode(e.target.value)}
                      placeholder="TP 1"
                      className="font-mono-num w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      Semester (Opsional)
                    </label>
                    <select
                      value={tpSemester}
                      onChange={(e) => setTpSemester(e.target.value as '' | Semester)}
                      className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                    >
                      <option value="">Semua Semester</option>
                      <option value="Ganjil">Ganjil</option>
                      <option value="Genap">Genap</option>
                    </select>
                  </div>
                </div>

                <div className="mt-3">
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Deskripsi Tujuan Pembelajaran <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    ref={descriptionInputRef}
                    rows={3}
                    required
                    maxLength={500}
                    value={tpDescription}
                    onChange={(e) => {
                      setFormError(null);
                      setTpDescription(e.target.value);
                    }}
                    placeholder="Contoh: Peserta didik mampu memahami dan menerapkan konsep..."
                    className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                  />
                </div>

                <div className="mt-3 flex justify-end">
                  <button
                    type="submit"
                    className="rk-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm"
                  >
                    {editingTpId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    {editingTpId ? 'Simpan Perubahan TP' : 'Tambahkan TP'}
                  </button>
                </div>
              </form>
            )}

            {/* Active Subject TP List */}
            {activeSubject && (
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    Daftar TP — {activeSubject.name}
                  </h3>
                  <span className="font-mono-num rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--primary-text)]">
                    {activeSubject.tps.length} TP
                  </span>
                </div>

                {activeSubject.tps.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border-default)] px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                    Belum ada TP untuk mata pelajaran ini. Tambahkan lewat form di atas atau pilih
                    dari Bank TP di sebelah kanan.
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {activeSubject.tps.map((tp) => (
                      <li
                        key={tp.id}
                        className={`rounded-xl border p-3 transition ${
                          editingTpId === tp.id
                            ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                            : 'border-[var(--border-default)] bg-[var(--bg-subtle)]/60 hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-num rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--primary-text)]">
                                {tp.code}
                              </span>
                              {tp.semester && (
                                <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                                  Semester {tp.semester}
                                </span>
                              )}
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                              {tp.description}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditTp(tp)}
                              aria-label={`Edit ${tp.code}`}
                              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-text)]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editingTpId === tp.id) handleCancelEdit();
                                onDeleteTp(activeSubject.id, tp.id);
                              }}
                              aria-label={`Hapus ${tp.code}`}
                              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950 dark:hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* RIGHT PANEL: Offline Kurikulum Merdeka TP Bank */}
          <div className="flex flex-col rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-sm xl:col-span-6">
            <div className="flex flex-col gap-3 border-b border-[var(--border-default)] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-text)]">
                  <Library className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    Bank TP Kurikulum Merdeka Offline
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Menampilkan {filteredBankItems.length} dari {OFFLINE_TP_BANK.length} referensi
                    TP
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!activeSubject || filteredBankItems.length === 0}
                onClick={handleUseAllFiltered}
                className="rk-btn-soft inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CopyPlus className="h-4 w-4" />
                Pakai Semua ({filteredBankItems.length})
              </button>
            </div>

            {/* Filters */}
            <div className="mt-3 space-y-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={bankSearch}
                  onChange={(e) => setBankSearch(e.target.value)}
                  placeholder="Cari kata kunci TP, elemen, atau nama mapel..."
                  aria-label="Cari di Bank TP"
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] py-2 pl-9 pr-8 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:bg-[var(--bg-surface)]"
                />
                {bankSearch && (
                  <button
                    type="button"
                    onClick={() => setBankSearch('')}
                    aria-label="Bersihkan pencarian Bank TP"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                <select
                  value={bankFase}
                  onChange={(e) => setBankFase(e.target.value as 'ALL' | Fase)}
                  aria-label="Filter Fase"
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] outline-none focus:border-[var(--primary)]"
                >
                  {FASE_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f === 'ALL' ? 'Semua Fase' : `Fase ${f}`}
                    </option>
                  ))}
                </select>

                <select
                  value={bankGrade}
                  onChange={(e) =>
                    setBankGrade(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                  }
                  aria-label="Filter Kelas"
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] outline-none focus:border-[var(--primary)]"
                >
                  <option value="ALL">Semua Kelas</option>
                  {bankGradeOptions.map((g) => (
                    <option key={g} value={g}>
                      Kelas {g}
                    </option>
                  ))}
                </select>

                <select
                  value={bankSemester}
                  onChange={(e) => setBankSemester(e.target.value as 'ALL' | Semester)}
                  aria-label="Filter Semester"
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] outline-none focus:border-[var(--primary)]"
                >
                  <option value="ALL">Semua Semester</option>
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>

                <select
                  value={bankSubjectCode}
                  onChange={(e) => setBankSubjectCode(e.target.value)}
                  aria-label="Filter Mapel Bank TP"
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] outline-none focus:border-[var(--primary)]"
                >
                  <option value="ALL">Semua Mapel</option>
                  {bankSubjectOptions.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.code} — {opt.name}
                    </option>
                  ))}
                </select>

                <select
                  value={bankElemen}
                  onChange={(e) => setBankElemen(e.target.value)}
                  aria-label="Filter Elemen Bank TP"
                  className="col-span-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] outline-none focus:border-[var(--primary)] sm:col-span-1"
                >
                  <option value="ALL">Semua Elemen</option>
                  {bankElemenOptions.map((el) => (
                    <option key={el} value={el}>
                      {el}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Bank Items List */}
            <div className="mt-4 max-h-[560px] flex-1 space-y-2.5 overflow-y-auto pr-1">
              {filteredBankItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-default)] px-4 py-10 text-center text-xs text-[var(--text-muted)]">
                  Tidak ada referensi TP yang cocok dengan filter saat ini. Coba ubah Fase ke
                  &ldquo;Semua Fase&rdquo; atau hapus kata kunci pencarian.
                </div>
              ) : (
                filteredBankItems.map((item) => {
                  const alreadyAdded = activeTpDescriptions.has(
                    item.description.trim().toLowerCase(),
                  );
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/60 p-3 transition hover:border-[var(--primary-border)] hover:bg-[var(--bg-surface)]"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-num rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary-text)]">
                          {item.subjectCode}
                        </span>
                        <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                          Fase {item.fase} • Kelas {item.grade}
                        </span>
                        <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                          {item.semester}
                        </span>
                        {item.elemen && (
                          <span className="rounded-md border border-[var(--primary-border)] bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--primary-text)]">
                            {item.elemen}
                          </span>
                        )}
                        <span className="truncate text-[11px] font-medium text-[var(--text-muted)]">
                          {item.subjectName}
                        </span>
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-[var(--text-primary)]">
                        {item.description}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={!activeSubject}
                          onClick={() => handleEditBankItemFirst(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                        >
                          <Pencil className="h-3 w-3" />
                          Ubah Dulu
                        </button>
                        <button
                          type="button"
                          disabled={!activeSubject || alreadyAdded}
                          onClick={() => handleUseBankItem(item)}
                          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-semibold transition ${
                            alreadyAdded
                              ? 'cursor-default bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'rk-btn-primary shadow-xs disabled:opacity-50'
                          }`}
                        >
                          {alreadyAdded ? (
                            <>
                              <Check className="h-3 w-3" />
                              Sudah Dipakai
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-3 w-3" />
                              Pakai TP
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TpView;

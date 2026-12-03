import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { SchoolIdentity, Subject } from '../types/raport';
import { sanitizeString } from '../utils/backup';

export interface SubjectsViewProps {
  subjects: Subject[];
  school: SchoolIdentity;
  onAddSubject: (subject: { code: string; name: string; kkm: number }) => void;
  onUpdateSubject: (subjectId: string, data: { code: string; name: string; kkm: number }) => void;
  onDeleteSubject: (subjectId: string) => void;
  onUndoDelete?: () => void;
  canUndoDelete?: boolean;
}

interface QuickSubjectPreset {
  code: string;
  name: string;
  kkm: number;
  category: 'Umum' | 'Muatan Lokal' | 'Pilihan';
}

const QUICK_SUBJECT_PRESETS: QuickSubjectPreset[] = [
  { code: 'BDA', name: 'Bahasa Daerah', kkm: 75, category: 'Muatan Lokal' },
  { code: 'BING', name: 'Bahasa Inggris', kkm: 75, category: 'Umum' },
  { code: 'INF', name: 'Informatika', kkm: 75, category: 'Umum' },
  { code: 'KAI', name: 'Koding & Kecerdasan Artifisial (AI)', kkm: 75, category: 'Pilihan' },
  { code: 'PKY', name: 'Prakarya & Kewirausahaan', kkm: 75, category: 'Umum' },
  { code: 'THF', name: 'Tahfidz Al-Qur’an', kkm: 75, category: 'Muatan Lokal' },
  { code: 'BAR', name: 'Bahasa Arab', kkm: 75, category: 'Muatan Lokal' },
  { code: 'BTQ', name: 'Baca Tulis Al-Qur’an (BTQ)', kkm: 75, category: 'Muatan Lokal' },
];

export const SubjectsView: React.FC<SubjectsViewProps> = ({
  subjects,
  school,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onUndoDelete,
  canUndoDelete = false,
}) => {
  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [kkm, setKkm] = useState<number>(75);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete Confirmation & Toasts
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);
  const [undoToastName, setUndoToastName] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget) setDeleteTarget(null);
      else if (isModalOpen) setIsModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deleteTarget, isModalOpen]);

  const existingKeys = useMemo(() => {
    const codes = new Set(subjects.map((s) => s.code.trim().toLowerCase()));
    const names = new Set(subjects.map((s) => s.name.trim().toLowerCase()));
    return { codes, names };
  }, [subjects]);

  const totalTps = useMemo(
    () => subjects.reduce((acc, sub) => acc + sub.tps.length, 0),
    [subjects],
  );

  const openAddModal = () => {
    setEditingId(null);
    setCode('');
    setName('');
    setKkm(75);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (subject: Subject) => {
    setEditingId(subject.id);
    setCode(subject.code);
    setName(subject.name);
    setKkm(subject.kkm);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = sanitizeString(code, 20).toUpperCase();
    const cleanName = sanitizeString(name, 120);
    const clampedKkm = Math.max(0, Math.min(100, Math.round(Number.isFinite(kkm) ? kkm : 75)));

    if (!cleanCode) {
      setFormError('Kode mata pelajaran wajib diisi.');
      return;
    }
    if (!cleanName) {
      setFormError('Nama mata pelajaran wajib diisi.');
      return;
    }

    const duplicate = subjects.find(
      (s) =>
        s.id !== editingId &&
        (s.code.trim().toLowerCase() === cleanCode.toLowerCase() ||
          s.name.trim().toLowerCase() === cleanName.toLowerCase()),
    );
    if (duplicate) {
      setFormError(`Mata pelajaran "${duplicate.name}" (${duplicate.code}) sudah ada.`);
      return;
    }

    if (editingId) {
      onUpdateSubject(editingId, { code: cleanCode, name: cleanName, kkm: clampedKkm });
      setToastMsg(`Mapel "${cleanName}" (${cleanCode}) berhasil diperbarui.`);
    } else {
      onAddSubject({ code: cleanCode, name: cleanName, kkm: clampedKkm });
      setToastMsg(`Mapel "${cleanName}" (${cleanCode}) berhasil ditambahkan.`);
    }
    setIsModalOpen(false);
  };

  const handleQuickAdd = (preset: QuickSubjectPreset) => {
    const exists =
      existingKeys.codes.has(preset.code.toLowerCase()) ||
      existingKeys.names.has(preset.name.toLowerCase());
    if (exists) return;
    onAddSubject({ code: preset.code, name: preset.name, kkm: preset.kkm });
    setToastMsg(`Mapel "${preset.name}" (${preset.code}) ditambahkan.`);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const deletedName = deleteTarget.name;
    onDeleteSubject(deleteTarget.id);
    setDeleteTarget(null);
    setUndoToastName(deletedName);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Mata Pelajaran & KKTP
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Jenjang {school.level} • Fase {school.fase} • {subjects.length} Mapel •{' '}
            <span className="font-mono-num">{totalTps}</span> Tujuan Pembelajaran
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="rk-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Tambah Mata Pelajaran
        </button>
      </div>

      {/* Quick Add Presets */}
      <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--primary-text)]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Tambah Cepat Mapel Umum & Muatan Lokal
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_SUBJECT_PRESETS.map((preset) => {
            const isAdded =
              existingKeys.codes.has(preset.code.toLowerCase()) ||
              existingKeys.names.has(preset.name.toLowerCase());
            return (
              <button
                key={preset.code}
                type="button"
                disabled={isAdded}
                onClick={() => handleQuickAdd(preset)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  isAdded
                    ? 'cursor-default border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--primary-border)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-text)]'
                }`}
              >
                {isAdded ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                <span>{preset.name}</span>
                <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                  {preset.category}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Subjects Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm">
        {subjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-muted)]">
              <BookOpen className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
              Belum ada mata pelajaran
            </h3>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-muted)]">
              Tambahkan mata pelajaran secara manual atau gunakan tombol tambah cepat di atas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="w-12 px-4 py-3 text-center">No</th>
                  <th className="w-28 px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Mata Pelajaran</th>
                  <th className="w-28 px-4 py-3 text-center">KKM / KKTP</th>
                  <th className="w-28 px-4 py-3 text-center">Jumlah TP</th>
                  <th className="w-28 px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {subjects.map((sub, idx) => (
                  <tr
                    key={sub.id}
                    className="transition hover:bg-[var(--bg-subtle)]/60"
                  >
                    <td className="font-mono-num px-4 py-3 text-center text-xs text-[var(--text-muted)]">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono-num inline-flex rounded-lg bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-bold text-[var(--primary-text)]">
                        {sub.code}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                      {sub.name}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-mono-num inline-flex rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                        {sub.kkm}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`font-mono-num inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          sub.tps.length > 0
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {sub.tps.length} TP
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(sub)}
                          aria-label={`Edit ${sub.name}`}
                          className="rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-[var(--primary-soft)] hover:text-[var(--primary-text)]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(sub)}
                          aria-label={`Hapus ${sub.name}`}
                          className="rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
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

      {/* Undo Toast */}
      {undoToastName && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-primary)] shadow-xl"
        >
          <span>
            Mapel <strong>{undoToastName}</strong> dihapus.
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

      {/* Add / Edit Subject Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="subject-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] px-5 py-4">
              <h3
                id="subject-modal-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                {editingId ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Tutup modal"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Kode <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={code}
                    onChange={(e) => {
                      setFormError(null);
                      setCode(e.target.value.toUpperCase());
                    }}
                    placeholder="MTK"
                    className="font-mono-num w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm uppercase text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    KKM / KKTP (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={kkm}
                    onChange={(e) => setKkm(Number(e.target.value))}
                    className="font-mono-num w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                  Nama Mata Pelajaran <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => {
                    setFormError(null);
                    setName(e.target.value);
                  }}
                  placeholder="Contoh: Matematika"
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rk-btn-primary rounded-xl px-5 py-2 text-xs font-semibold shadow-sm"
                >
                  {editingId ? 'Simpan Perubahan' : 'Tambah Mapel'}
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
          aria-labelledby="delete-subject-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="delete-subject-title"
                  className="text-base font-bold text-[var(--text-primary)]"
                >
                  Hapus Mata Pelajaran?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Anda akan menghapus <strong>{deleteTarget.name}</strong> ({deleteTarget.code})
                  beserta {deleteTarget.tps.length} Tujuan Pembelajaran di dalamnya.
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
    </div>
  );
};

export default SubjectsView;

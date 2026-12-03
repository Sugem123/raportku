import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Database,
  Download,
  History,
  ImagePlus,
  Palette,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  GRADE_OPTIONS_BY_LEVEL,
  MINISTRY_HEADER_OPTIONS,
  SCHOOL_TYPE_OPTIONS,
} from '../data/defaults';
import { computeThemeTokens, normalizeHex, THEME_PRESETS } from '../lib/theme';
import type {
  BackupSnapshot,
  EducationLevel,
  MinistryHeaderKey,
  PaperSize,
  RaportFontKey,
  SchoolIdentity,
  SchoolTypeKey,
  Semester,
} from '../types/raport';
import { isSafeImageDataUrl, validateAndProcessImageFile } from '../utils/image';

interface SettingsViewProps {
  school: SchoolIdentity;
  onUpdateSchool: (updater: (prev: SchoolIdentity) => SchoolIdentity) => void;
  snapshots: BackupSnapshot[];
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<void>;
  onRestoreSnapshot: (snapshot: BackupSnapshot) => void;
  onCreateManualSnapshot: () => void;
  onResetWorkspace: () => void;
  isDark: boolean;
  initialTab?: SettingsTab;
}

type SettingsTab = 'identitas' | 'tema' | 'backup';

const FONT_OPTIONS: Array<{ key: RaportFontKey; label: string; cssFamily: string }> = [
  { key: 'serif', label: 'Source Serif 4 (Resmi)', cssFamily: '"Source Serif 4", Georgia, serif' },
  { key: 'jakarta', label: 'Plus Jakarta Sans (Modern)', cssFamily: '"Plus Jakarta Sans", system-ui, sans-serif' },
  { key: 'times', label: 'Times New Roman (Klasik)', cssFamily: '"Times New Roman", Times, serif' },
  { key: 'arial', label: 'Arial / Sans', cssFamily: 'Arial, Helvetica, sans-serif' },
  { key: 'calibri', label: 'Calibri', cssFamily: 'Calibri, "Segoe UI", sans-serif' },
  { key: 'mono', label: 'IBM Plex Mono', cssFamily: '"IBM Plex Mono", monospace' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  school,
  onUpdateSchool,
  snapshots,
  onExportBackup,
  onImportBackup,
  onRestoreSnapshot,
  onCreateManualSnapshot,
  onResetWorkspace,
  isDark,
  initialTab = 'identitas',
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [backupStatus, setBackupStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [isImporting, setIsImporting] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const themeCheck = useMemo(
    () => computeThemeTokens(school.themeId, school.customThemeHex, isDark),
    [school.themeId, school.customThemeHex, isDark],
  );

  const filteredSchoolTypes = useMemo(
    () => SCHOOL_TYPE_OPTIONS.filter((opt) => opt.level === school.level),
    [school.level],
  );

  const gradeOptions = useMemo(() => GRADE_OPTIONS_BY_LEVEL[school.level], [school.level]);

  const handleLevelChange = (nextLevel: EducationLevel) => {
    const firstType = SCHOOL_TYPE_OPTIONS.find((opt) => opt.level === nextLevel);
    const firstGrade = GRADE_OPTIONS_BY_LEVEL[nextLevel][0];
    onUpdateSchool((prev) => ({
      ...prev,
      level: nextLevel,
      schoolType: firstType ? firstType.key : prev.schoolType,
      grade: firstGrade ? firstGrade.grade : prev.grade,
      fase: firstGrade ? firstGrade.fase : prev.fase,
    }));
  };

  const handleGradeChange = (nextGrade: number) => {
    const found = gradeOptions.find((g) => g.grade === nextGrade);
    onUpdateSchool((prev) => ({
      ...prev,
      grade: nextGrade,
      fase: found ? found.fase : prev.fase,
    }));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLogoError(null);
    setIsUploadingLogo(true);
    try {
      const dataUrl = await validateAndProcessImageFile(file, {
        maxDimension: 512,
        outputMime: 'image/png',
      });
      onUpdateSchool((prev) => ({ ...prev, schoolLogo: dataUrl }));
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Gagal memproses logo sekolah.');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupStatus(null);
    setIsImporting(true);
    try {
      await onImportBackup(file);
      setBackupStatus({ type: 'success', text: 'Data backup JSON berhasil dipulihkan.' });
    } catch (err) {
      setBackupStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengimpor file backup.',
      });
    } finally {
      setIsImporting(false);
    }
  };

  const recentSnapshots = useMemo(() => snapshots.slice(0, 5), [snapshots]);

  return (
    <div className="space-y-6">
      {/* Section Tabs */}
      <div
        role="tablist"
        aria-label="Kategori pengaturan"
        className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
      >
        {(
          [
            { id: 'identitas', label: 'Identitas Sekolah & Kop', icon: Building2 },
            { id: 'tema', label: 'Tampilan & Tema Warna', icon: Palette },
            { id: 'backup', label: 'Backup & Restore Lokal', icon: Database },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'rk-btn-primary'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Identitas Sekolah & Kop Kementerian */}
      {activeTab === 'identitas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs space-y-4">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Identitas Satuan Pendidikan & Kop Kementerian
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Kop Kementerian
                  </label>
                  <select
                    value={school.ministryHeader}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({
                        ...prev,
                        ministryHeader: e.target.value as MinistryHeaderKey,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  >
                    {MINISTRY_HEADER_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Nama Sekolah / Madrasah
                  </label>
                  <input
                    type="text"
                    value={school.schoolName}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, schoolName: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    NPSN
                  </label>
                  <input
                    type="text"
                    value={school.npsn}
                    onChange={(e) => onUpdateSchool((prev) => ({ ...prev, npsn: e.target.value }))}
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-num text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Telepon / Email Sekolah
                  </label>
                  <input
                    type="text"
                    value={school.phone}
                    onChange={(e) => onUpdateSchool((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="(021) ..."
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Alamat Lengkap Sekolah
                </label>
                <input
                  type="text"
                  value={school.address}
                  onChange={(e) => onUpdateSchool((prev) => ({ ...prev, address: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Kelurahan/Desa
                  </label>
                  <input
                    type="text"
                    value={school.village}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, village: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Kecamatan
                  </label>
                  <input
                    type="text"
                    value={school.district}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, district: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Kabupaten/Kota
                  </label>
                  <input
                    type="text"
                    value={school.city}
                    onChange={(e) => onUpdateSchool((prev) => ({ ...prev, city: e.target.value }))}
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Provinsi
                  </label>
                  <input
                    type="text"
                    value={school.province}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, province: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs space-y-4">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Kelas, Semester & Penandatangan Raport
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Jenjang
                  </label>
                  <select
                    value={school.level}
                    onChange={(e) => handleLevelChange(e.target.value as EducationLevel)}
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  >
                    <option value="SD">SD / MI</option>
                    <option value="SMP">SMP / MTs</option>
                    <option value="SMA">SMA / MA</option>
                    <option value="SMK">SMK</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Jenis Sekolah
                  </label>
                  <select
                    value={school.schoolType}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({
                        ...prev,
                        schoolType: e.target.value as SchoolTypeKey,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  >
                    {filteredSchoolTypes.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Tingkat & Fase
                  </label>
                  <select
                    value={school.grade}
                    onChange={(e) => handleGradeChange(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  >
                    {gradeOptions.map((opt) => (
                      <option key={opt.grade} value={opt.grade}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Rombel / Kelas
                  </label>
                  <input
                    type="text"
                    value={school.className}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, className: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Tahun Ajaran
                  </label>
                  <input
                    type="text"
                    value={school.academicYear}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, academicYear: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-num text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Semester
                  </label>
                  <select
                    value={school.semester}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({
                        ...prev,
                        semester: e.target.value as Semester,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Nama Wali Kelas
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={school.homeroomTeacher}
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] text-sm text-[var(--text-secondary)] cursor-not-allowed"
                  />
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    Tersinkronisasi dengan Profil Guru aktif. Ubah melalui menu <strong>Ganti Profil</strong>.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    NIP Wali Kelas
                  </label>
                  <input
                    type="text"
                    value={school.homeroomNip}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, homeroomNip: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-num text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Nama Kepala Sekolah
                  </label>
                  <input
                    type="text"
                    value={school.principalName}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, principalName: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    NIP Kepala Sekolah
                  </label>
                  <input
                    type="text"
                    value={school.principalNip}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, principalNip: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-num text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Tempat Cetak Raport
                  </label>
                  <input
                    type="text"
                    value={school.reportPlace}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, reportPlace: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Tanggal Raport
                  </label>
                  <input
                    type="text"
                    value={school.reportDate}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({ ...prev, reportDate: e.target.value }))
                    }
                    placeholder="Contoh: 19 Desember 2026"
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: School Logo Upload */}
          <div className="lg:col-span-4">
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs space-y-4">
              <h2 className="text-base font-bold text-[var(--text-primary)]">Logo Sekolah</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Ditampilkan pada kop surat raport dan sertifikat. Format PNG, JPG, atau WebP (maks.
                2 MB, otomatis dioptimalkan ke 512px).
              </p>

              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-6 flex flex-col items-center justify-center text-center min-h-[180px]">
                {isSafeImageDataUrl(school.schoolLogo) ? (
                  <img
                    src={school.schoolLogo}
                    alt="Logo Sekolah"
                    className="w-28 h-28 object-contain rounded-xl mb-3"
                  />
                ) : (
                  <ImagePlus className="w-10 h-10 text-[var(--text-muted)] mb-2" />
                )}
                <span className="text-xs text-[var(--text-secondary)]">
                  {isSafeImageDataUrl(school.schoolLogo)
                    ? 'Logo aktif siap cetak'
                    : 'Belum ada logo sekolah'}
                </span>
              </div>

              {logoError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {logoError}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={isUploadingLogo}
                  className="flex-1 rk-btn-primary py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {isUploadingLogo ? 'Memproses...' : school.schoolLogo ? 'Ganti Logo' : 'Upload Logo'}
                </button>
                {school.schoolLogo && (
                  <button
                    type="button"
                    onClick={() => onUpdateSchool((prev) => ({ ...prev, schoolLogo: undefined }))}
                    className="py-2 px-3 rounded-xl text-xs font-semibold border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>

              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: Tampilan & Tema Warna */}
      {activeTab === 'tema' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Preset Tema Warna (8 Pilihan + Custom Hex)
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Warna aksen otomatis menyesuaikan kontras Light & Dark mode.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {THEME_PRESETS.map((preset) => {
                const selected = school.themeId === preset.id;
                const swatch = isDark ? preset.darkHex : preset.lightHex;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateSchool((prev) => ({ ...prev, themeId: preset.id }))
                    }
                    className={`text-left p-3.5 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                      selected
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                        : 'border-[var(--border-default)] hover:border-[var(--border-strong)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-white"
                      style={{ backgroundColor: swatch }}
                    >
                      {selected && <Check className="w-4 h-4" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {preset.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {preset.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom Hex Picker + WCAG AA Guardrail */}
            <div className="pt-3 border-t border-[var(--border-default)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    Warna Custom Hex
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Gunakan warna identitas sekolah Anda sendiri.
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Pilih warna custom"
                    value={normalizeHex(school.customThemeHex)}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({
                        ...prev,
                        themeId: 'custom',
                        customThemeHex: e.target.value.toUpperCase(),
                      }))
                    }
                    className="w-10 h-9 rounded-lg border border-[var(--border-strong)] cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={school.customThemeHex}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({
                        ...prev,
                        themeId: 'custom',
                        customThemeHex: e.target.value,
                      }))
                    }
                    placeholder="#3730A3"
                    className="w-28 h-9 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-mono-num text-[var(--text-primary)]"
                  />
                </div>
              </div>

              {themeCheck.contrastWarning && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      Kontras warna custom di bawah standar WCAG AA (&lt; 4.5:1). Disarankan
                      sesuaikan agar teks tetap terbaca jelas.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSchool((prev) => ({
                        ...prev,
                        themeId: 'custom',
                        customThemeHex: themeCheck.suggestedHex,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Sesuaikan Otomatis ({themeCheck.suggestedHex})
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Print & Document Defaults */}
          <section className="lg:col-span-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Standar Dokumen Cetak Raport
            </h2>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Font Default Raport
              </label>
              <select
                value={school.raportFont}
                onChange={(e) =>
                  onUpdateSchool((prev) => ({
                    ...prev,
                    raportFont: e.target.value as RaportFontKey,
                  }))
                }
                className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Ukuran Font (pt)
                </label>
                <select
                  value={school.raportFontSizePt}
                  onChange={(e) =>
                    onUpdateSchool((prev) => ({
                      ...prev,
                      raportFontSizePt: Number(e.target.value),
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-num text-[var(--text-primary)]"
                >
                  {[9, 10, 11, 12, 13].map((pt) => (
                    <option key={pt} value={pt}>
                      {pt} pt
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Ukuran Kertas
                </label>
                <select
                  value={school.paperSize}
                  onChange={(e) =>
                    onUpdateSchool((prev) => ({
                      ...prev,
                      paperSize: e.target.value as PaperSize,
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                >
                  <option value="A4">A4 (210 × 297 mm)</option>
                  <option value="F4">F4 / Folio (215 × 330 mm)</option>
                </select>
              </div>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] cursor-pointer">
              <input
                type="checkbox"
                checked={school.showKokurikulerInRaport}
                onChange={(e) =>
                  onUpdateSchool((prev) => ({
                    ...prev,
                    showKokurikulerInRaport: e.target.checked,
                  }))
                }
                className="mt-0.5 w-4 h-4 rounded accent-[var(--primary)]"
              />
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Tampilkan Bagian Kokurikuler (P5) di Raport
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Menyertakan ringkasan capaian projek kokurikuler pada lembar cetak raport siswa.
                </div>
              </div>
            </label>

            {/* Pratinjau Tema Langsung */}
            <div className="pt-3 border-t border-[var(--border-default)] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  Pratinjau Tema Langsung
                </span>
                <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                  {school.paperSize} • {school.raportFontSizePt}pt
                </span>
              </div>

              <div className="rounded-xl border border-[var(--border-default)] overflow-hidden bg-[var(--bg-canvas)] flex min-h-[132px]">
                {/* Mini Sidebar */}
                <div
                  className="w-20 p-2.5 flex flex-col justify-between text-white shrink-0"
                  style={{
                    background: `linear-gradient(180deg, ${themeCheck.vars['--sidebar-from']}, ${themeCheck.vars['--sidebar-via']}, ${themeCheck.vars['--sidebar-to']})`,
                  }}
                >
                  <div className="text-[10px] font-bold tracking-tight truncate">RaportKu</div>
                  <div className="space-y-1.5">
                    <div
                      className="h-4 rounded px-1.5 flex items-center text-[9px] font-semibold"
                      style={{
                        backgroundColor: themeCheck.vars['--primary'],
                        color: themeCheck.vars['--primary-foreground'],
                      }}
                    >
                      Beranda
                    </div>
                    <div className="h-3 rounded bg-white/15 w-4/5" />
                    <div className="h-3 rounded bg-white/10 w-3/5" />
                  </div>
                </div>

                {/* Mini Header + Content */}
                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="h-8 px-3 border-b border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold text-[var(--text-primary)] truncate">
                      {school.schoolName || 'Nama Sekolah'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="px-2 py-0.5 rounded text-[9px] font-semibold border"
                        style={{
                          backgroundColor: themeCheck.vars['--primary-soft'],
                          color: themeCheck.vars['--primary-text'],
                          borderColor: themeCheck.vars['--primary-border'],
                        }}
                      >
                        Soft
                      </span>
                      <span
                        className="px-2 py-0.5 rounded text-[9px] font-semibold"
                        style={{
                          backgroundColor: themeCheck.vars['--primary'],
                          color: themeCheck.vars['--primary-foreground'],
                        }}
                      >
                        Primer
                      </span>
                    </div>
                  </div>

                  <div className="p-3 flex-1 flex flex-col justify-center">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                      Cuplikan Font Raport
                    </div>
                    <p
                      className="text-[var(--text-primary)] leading-snug"
                      style={{
                        fontFamily:
                          FONT_OPTIONS.find((f) => f.key === school.raportFont)?.cssFamily ??
                          'serif',
                        fontSize: `${Math.max(10, Math.min(14, school.raportFontSizePt))}px`,
                      }}
                    >
                      Ananda menunjukkan penguasaan yang sangat baik pada capaian pembelajaran.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: Backup & Restore Lokal */}
      {activeTab === 'backup' && (
        <div className="space-y-6">
          {backupStatus && (
            <div
              role="alert"
              className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                backupStatus.type === 'error'
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {backupStatus.text}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Export / Import / Snapshot Actions */}
            <section className="lg:col-span-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs space-y-4">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Cadangkan & Pulihkan Data JSON
              </h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Simpan salinan file JSON ke komputer atau flashdisk Anda secara berkala agar data
                aman saat berpindah perangkat atau membersihkan browser.
              </p>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onExportBackup();
                    setBackupStatus({
                      type: 'success',
                      text: 'File backup JSON berhasil diekspor ke perangkat Anda.',
                    });
                  }}
                  className="w-full rk-btn-primary py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Export Backup JSON
                </button>

                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  disabled={isImporting}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-4 h-4" />
                  {isImporting ? 'Mengimpor...' : 'Import Backup JSON'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCreateManualSnapshot();
                    setBackupStatus({
                      type: 'success',
                      text: 'Snapshot lokal baru berhasil dibuat.',
                    });
                  }}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold border rk-btn-soft inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <History className="w-4 h-4" />
                  Buat Snapshot Lokal Sekarang
                </button>

                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </div>

              {/* Pengaturan Auto-Backup Lokal */}
              <div className="pt-4 border-t border-[var(--border-default)] space-y-3">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  Auto-Backup Lokal
                </div>
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Aktifkan Auto-Backup
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Simpan snapshot pemulihan otomatis secara berkala.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={school.autoBackupEnabled ?? true}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({
                        ...prev,
                        autoBackupEnabled: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 rounded accent-[var(--primary)]"
                  />
                </label>

                <div>
                  <label
                    htmlFor="auto-backup-interval"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
                  >
                    Interval Auto-Backup
                  </label>
                  <select
                    id="auto-backup-interval"
                    disabled={!(school.autoBackupEnabled ?? true)}
                    value={school.autoBackupIntervalSec ?? 60}
                    onChange={(e) =>
                      onUpdateSchool((prev) => ({
                        ...prev,
                        autoBackupIntervalSec: Number(e.target.value) as 30 | 60 | 300,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] disabled:opacity-50"
                  >
                    <option value={30}>Setiap 30 detik</option>
                    <option value={60}>Setiap 1 menit</option>
                    <option value={300}>Setiap 5 menit</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--border-default)]">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Kembalikan Data Contoh Awal
                </button>
              </div>
            </section>

            {/* 5 Recent Auto-Backup Snapshots */}
            <section className="lg:col-span-7 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    5 Snapshot Auto-Backup Terakhir
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Titik pemulihan lokal otomatis di perangkat ini.
                  </p>
                </div>
                <span className="font-mono-num text-xs px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  {recentSnapshots.length}/5
                </span>
              </div>

              {recentSnapshots.length === 0 ? (
                <div className="py-10 text-center rounded-xl bg-[var(--bg-subtle)] border border-dashed border-[var(--border-strong)]">
                  <History className="w-8 h-8 mx-auto mb-2 text-[var(--text-muted)]" />
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    Belum ada snapshot tersimpan.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {recentSnapshots.map((snap) => (
                    <li
                      key={snap.id}
                      className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {snap.label}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] font-mono-num mt-0.5">
                          {new Date(snap.createdAt).toLocaleString('id-ID')} • {snap.studentCount}{' '}
                          siswa
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreSnapshot(snap);
                          setBackupStatus({
                            type: 'success',
                            text: `Snapshot "${snap.label}" berhasil dipulihkan.`,
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold rk-btn-soft border cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Pulihkan
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {confirmResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-xl">
            <h3 id="reset-modal-title" className="text-base font-bold text-[var(--text-primary)] mb-2">
              Kembalikan Data Contoh Awal?
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-5">
              Seluruh data siswa, nilai, dan kokurikuler pada profil aktif akan dikembalikan ke
              data contoh awal. Pastikan Anda sudah melakukan Export Backup JSON terlebih dahulu.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmResetOpen(false);
                  onResetWorkspace();
                  setBackupStatus({
                    type: 'success',
                    text: 'Data ruang kerja berhasil dikembalikan ke data contoh awal.',
                  });
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                Ya, Kembalikan Data Awal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Lock,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { GRADE_OPTIONS_BY_LEVEL, SCHOOL_TYPE_OPTIONS } from '../data/defaults';
import type { EducationLevel, Fase, SchoolTypeKey, TeacherProfile } from '../types/raport';
import { generateSalt, hashPin, verifyPin } from '../utils/crypto';

interface WelcomeScreenProps {
  profiles: TeacherProfile[];
  isDark: boolean;
  onToggleDark: () => void;
  onSelectProfile: (profile: TeacherProfile) => void;
  onCreateProfile: (profile: TeacherProfile, withDemo: boolean) => Promise<void>;
  onDeleteProfile: (profileId: string) => Promise<void>;
  onImportBackup: (file: File) => Promise<void>;
}

const MAX_PIN_ATTEMPTS = 5;
const COOLDOWN_SECONDS = 30;

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  profiles,
  isDark,
  onToggleDark,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  onImportBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Form state
  const [teacherName, setTeacherName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [level, setLevel] = useState<EducationLevel>('SD');
  const [schoolType, setSchoolType] = useState<SchoolTypeKey>('sd');
  const [grade, setGrade] = useState<number>(4);
  const [fase, setFase] = useState<Fase>('B');
  const [className, setClassName] = useState('4-A');
  const [pin, setPin] = useState('');
  const [withDemo, setWithDemo] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // PIN verification modal state (rate-limit tracked per profileId so closing modal cannot bypass)
  const [pinTarget, setPinTarget] = useState<TeacherProfile | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinGuardByProfile, setPinGuardByProfile] = useState<
    Record<string, { attempts: number; cooldownUntil: number }>
  >({});
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  const filteredSchoolTypes = useMemo(
    () => SCHOOL_TYPE_OPTIONS.filter((opt) => opt.level === level),
    [level],
  );

  const gradeOptions = useMemo(() => GRADE_OPTIONS_BY_LEVEL[level], [level]);

  useEffect(() => {
    if (!pinTarget) {
      setCooldownLeft(0);
      return;
    }
    const updateRemaining = () => {
      const guard = pinGuardByProfile[pinTarget.id];
      if (!guard || guard.cooldownUntil <= Date.now()) {
        setCooldownLeft(0);
        return;
      }
      setCooldownLeft(Math.ceil((guard.cooldownUntil - Date.now()) / 1000));
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [pinTarget, pinGuardByProfile]);

  const handleLevelChange = (nextLevel: EducationLevel) => {
    setLevel(nextLevel);
    const firstType = SCHOOL_TYPE_OPTIONS.find((opt) => opt.level === nextLevel);
    if (firstType) setSchoolType(firstType.key);
    const firstGrade = GRADE_OPTIONS_BY_LEVEL[nextLevel][0];
    if (firstGrade) {
      setGrade(firstGrade.grade);
      setFase(firstGrade.fase);
      setClassName(`${firstGrade.grade}-A`);
    }
  };

  const handleGradeChange = (nextGrade: number) => {
    setGrade(nextGrade);
    const found = gradeOptions.find((g) => g.grade === nextGrade);
    if (found) {
      setFase(found.fase);
      setClassName(`${found.grade}-A`);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setBannerMessage(null);

    const trimmedTeacher = teacherName.trim();
    if (!trimmedTeacher) {
      setFormError('Nama Guru wajib diisi.');
      return;
    }

    const trimmedPin = pin.trim();
    if (trimmedPin && (trimmedPin.length < 4 || trimmedPin.length > 12)) {
      setFormError('PIN keamanan harus terdiri dari 4–12 karakter.');
      return;
    }

    setIsSubmitting(true);
    try {
      let pinSalt: string | undefined;
      let pinHash: string | undefined;
      if (trimmedPin) {
        pinSalt = generateSalt();
        pinHash = await hashPin(trimmedPin, pinSalt);
      }

      const now = new Date().toISOString();
      const newProfile: TeacherProfile = {
        id: `prof_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        teacherName: trimmedTeacher,
        schoolName: schoolName.trim() || `${schoolType.toUpperCase()} Nusantara`,
        level,
        schoolType,
        grade,
        fase,
        className: className.trim() || `${grade}-A`,
        pinSalt,
        pinHash,
        createdAt: now,
        updatedAt: now,
      };

      await onCreateProfile(newProfile, withDemo);
      setTeacherName('');
      setSchoolName('');
      setPin('');
      setWithDemo(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal membuat profil baru.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInstantDemo = async () => {
    setBannerMessage(null);
    setIsDemoLoading(true);
    try {
      const now = new Date().toISOString();
      const demoProfile: TeacherProfile = {
        id: `prof_demo_${Date.now()}`,
        teacherName: 'Ibu Ratna Sari, S.Pd.',
        schoolName: 'SD Negeri Nusantara 01',
        level: 'SD',
        schoolType: 'sd',
        grade: 4,
        fase: 'B',
        className: '4-A',
        createdAt: now,
        updatedAt: now,
      };
      await onCreateProfile(demoProfile, true);
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memuat mode demo.',
      });
    } finally {
      setIsDemoLoading(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBannerMessage(null);
    setIsImporting(true);
    try {
      await onImportBackup(file);
      setBannerMessage({ type: 'success', text: 'Backup JSON berhasil diimpor.' });
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengimpor file backup JSON.',
      });
    } finally {
      setIsImporting(false);
    }
  };

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<TeacherProfile | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleCardClick = (profile: TeacherProfile) => {
    if (profile.pinHash) {
      const guard = pinGuardByProfile[profile.id];
      const remaining =
        guard && guard.cooldownUntil > Date.now()
          ? Math.ceil((guard.cooldownUntil - Date.now()) / 1000)
          : 0;
      setPinTarget(profile);
      setPinInput('');
      setCooldownLeft(remaining);
      setPinError(
        remaining > 0
          ? `Terlalu banyak percobaan gagal. Tunggu ${remaining} detik.`
          : null,
      );
      return;
    }
    onSelectProfile(profile);
  };

  const handleVerifyPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTarget) return;
    const currentGuard = pinGuardByProfile[pinTarget.id] ?? { attempts: 0, cooldownUntil: 0 };
    if (currentGuard.cooldownUntil > Date.now()) {
      const rem = Math.ceil((currentGuard.cooldownUntil - Date.now()) / 1000);
      setCooldownLeft(rem);
      setPinError(`Terlalu banyak percobaan gagal. Tunggu ${rem} detik.`);
      return;
    }

    setIsVerifyingPin(true);
    setPinError(null);
    try {
      const ok = await verifyPin(pinInput, pinTarget.pinSalt, pinTarget.pinHash);
      if (ok) {
        const target = pinTarget;
        setPinGuardByProfile((prev) => {
          const next = { ...prev };
          delete next[target.id];
          return next;
        });
        setPinTarget(null);
        setPinInput('');
        onSelectProfile(target);
      } else {
        const nextAttempts = currentGuard.attempts + 1;
        if (nextAttempts >= MAX_PIN_ATTEMPTS) {
          const cooldownUntil = Date.now() + COOLDOWN_SECONDS * 1000;
          setPinGuardByProfile((prev) => ({
            ...prev,
            [pinTarget.id]: { attempts: 0, cooldownUntil },
          }));
          setCooldownLeft(COOLDOWN_SECONDS);
          setPinError(`Terlalu banyak percobaan gagal. Tunggu ${COOLDOWN_SECONDS} detik.`);
        } else {
          setPinGuardByProfile((prev) => ({
            ...prev,
            [pinTarget.id]: { attempts: nextAttempts, cooldownUntil: 0 },
          }));
          setPinError(`PIN salah. Sisa percobaan: ${MAX_PIN_ATTEMPTS - nextAttempts}x.`);
        }
      }
    } catch {
      setPinError('Gagal memverifikasi PIN.');
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await onDeleteProfile(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghapus profil.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col lg:flex-row">
      {/* Left Branding Panel (45%) */}
      <aside className="lg:w-[45%] rk-sidebar text-white p-6 sm:p-10 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-4 mb-10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-white" />
              </div>
              <div>
                <span className="text-xl font-bold tracking-tight block leading-none">RaportKu</span>
                <span className="text-xs text-white/75">Kurikulum Merdeka • Fase A–F</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleDark}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="p-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div className="max-w-lg">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-white/90 mb-5">
              <ShieldCheck className="w-3.5 h-3.5" />
              100% Offline-First • Gratis • Data Tersimpan Lokal
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight mb-4">
              Kelola Raport Sekolah Lebih Tenang, Cepat, dan Presisi.
            </h1>

            <p className="text-sm sm:text-base text-white/80 leading-relaxed mb-8">
              Dirancang untuk guru SD/MI, SMP/MTs, SMA/MA, dan SMK (Fase A–F). Input nilai secepat
              spreadsheet, leger otomatis, penilaian kokurikuler, hingga cetak raport A4/F4 siap
              tanda tangan tanpa perlu koneksi internet.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
              <div className="rounded-xl bg-white/10 border border-white/15 p-3.5">
                <div className="flex items-center gap-2 text-sm font-semibold mb-1">
                  <BookOpen className="w-4 h-4 text-white/90" />
                  Umum Semua Jenjang
                </div>
                <p className="text-xs text-white/75">
                  Mendukung SD/MI, SMP/MTs, SMA/MA, dan SMK lengkap dengan mapel & TP bawaan.
                </p>
              </div>
              <div className="rounded-xl bg-white/10 border border-white/15 p-3.5">
                <div className="flex items-center gap-2 text-sm font-semibold mb-1">
                  <CheckCircle2 className="w-4 h-4 text-white/90" />
                  Privasi Terjaga
                </div>
                <p className="text-xs text-white/75">
                  Data siswa tersimpan di perangkat Anda dengan opsi kunci PIN terenkripsi lokal.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleInstantDemo}
                disabled={isDemoLoading}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-900 font-semibold text-sm hover:bg-slate-100 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[var(--primary-text)]" />
                {isDemoLoading ? 'Menyiapkan Demo...' : 'Mode Demo Instan (8 Siswa)'}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isImporting}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white font-medium text-sm transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                {isImporting ? 'Mengimpor...' : 'Import Backup JSON'}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-10 pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-white/70">
          <span>RaportKu • Aplikasi Pengelola Raport Lokal</span>
          <span>Format Cetak A4 & F4</span>
        </div>
      </aside>

      {/* Right Workspace Panel (55%) */}
      <main className="lg:w-[55%] p-6 sm:p-10 lg:p-12 overflow-y-auto">
        <div className="max-w-2xl mx-auto space-y-8">
          {bannerMessage && (
            <div
              role="alert"
              className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
                bannerMessage.type === 'error'
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <span>{bannerMessage.text}</span>
              <button
                type="button"
                onClick={() => setBannerMessage(null)}
                aria-label="Tutup pesan"
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Saved Profiles Section */}
          <section aria-labelledby="saved-profiles-heading">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 id="saved-profiles-heading" className="text-lg font-bold text-[var(--text-primary)]">
                  Profil Guru Tersimpan
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Pilih profil kelas untuk langsung masuk ke ruang kerja.
                </p>
              </div>
              <span className="font-mono-num text-xs px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-default)]">
                {profiles.length} Profil
              </span>
            </div>

            {profiles.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 text-center">
                <UserCheck className="w-8 h-8 mx-auto mb-2 text-[var(--text-muted)]" />
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Belum ada profil guru tersimpan
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Buat profil baru di bawah atau klik <strong>Mode Demo Instan</strong> di sebelah kiri.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {profiles.map((prof) => (
                  <div
                    key={prof.id}
                    className="group relative rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--primary)] transition-all shadow-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleCardClick(prof)}
                      className="w-full text-left p-4 pr-11 cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl rk-btn-soft border flex items-center justify-center font-bold text-sm shrink-0">
                          {prof.teacherName.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                              {prof.teacherName}
                            </span>
                            {prof.pinHash && (
                              <Lock
                                className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                                aria-label="Dilindungi PIN"
                              />
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                            {prof.schoolName}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                              {prof.schoolType.toUpperCase()} • Kelas {prof.className}
                            </span>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md rk-btn-soft border">
                              Fase {prof.fase}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(prof);
                      }}
                      aria-label={`Hapus profil ${prof.teacherName}`}
                      className="absolute top-3 right-3 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Create New Profile Form */}
          <section
            aria-labelledby="create-profile-heading"
            className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs"
          >
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-8 h-8 rounded-lg rk-btn-soft border flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <h2 id="create-profile-heading" className="text-base font-bold text-[var(--text-primary)]">
                  Buat Profil Baru
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Siapkan ruang kerja kelas baru sesuai jenjang dan fase Kurikulum Merdeka.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="wp-teacher" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Nama Guru / Wali Kelas <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="wp-teacher"
                    type="text"
                    required
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="Contoh: Budi Santoso, S.Pd."
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>

                <div>
                  <label htmlFor="wp-school" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Nama Sekolah / Madrasah
                  </label>
                  <input
                    id="wp-school"
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="Contoh: SD Negeri 01 Nusantara"
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="wp-level" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Jenjang Pendidikan
                  </label>
                  <select
                    id="wp-level"
                    value={level}
                    onChange={(e) => handleLevelChange(e.target.value as EducationLevel)}
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  >
                    <option value="SD">SD / MI</option>
                    <option value="SMP">SMP / MTs</option>
                    <option value="SMA">SMA / MA</option>
                    <option value="SMK">SMK</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="wp-school-type" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Jenis Sekolah
                  </label>
                  <select
                    id="wp-school-type"
                    value={schoolType}
                    onChange={(e) => setSchoolType(e.target.value as SchoolTypeKey)}
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  >
                    {filteredSchoolTypes.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="wp-grade" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Tingkat Kelas & Fase
                  </label>
                  <select
                    id="wp-grade"
                    value={grade}
                    onChange={(e) => handleGradeChange(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  >
                    {gradeOptions.map((opt) => (
                      <option key={opt.grade} value={opt.grade}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="wp-rombel" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Rombel / Kelas
                  </label>
                  <input
                    id="wp-rombel"
                    type="text"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="Contoh: 4-A"
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>

                <div>
                  <label htmlFor="wp-pin" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    PIN Keamanan (Opsional)
                  </label>
                  <input
                    id="wp-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="4–12 karakter"
                    className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={withDemo}
                  onChange={(e) => setWithDemo(e.target.checked)}
                  className="w-4 h-4 rounded border-[var(--border-strong)] accent-[var(--primary)]"
                />
                Isi otomatis dengan 8 data siswa & nilai contoh untuk simulasi
              </label>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rk-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {isSubmitting ? 'Menyimpan Profil...' : 'Buat & Masuk Ruang Kerja'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>

      {/* PIN Verification Modal */}
      {pinTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl rk-btn-soft border flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="pin-modal-title" className="text-sm font-bold text-[var(--text-primary)]">
                    Verifikasi PIN Profil
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] truncate max-w-[200px]">
                    {pinTarget.teacherName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPinTarget(null)}
                aria-label="Tutup modal PIN"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleVerifyPinSubmit} className="space-y-4">
              <div>
                <label htmlFor="verify-pin-input" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Masukkan PIN Keamanan
                </label>
                <input
                  id="verify-pin-input"
                  type="password"
                  autoFocus
                  disabled={cooldownLeft > 0 || isVerifyingPin}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="••••"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] disabled:opacity-50"
                />
              </div>

              {pinError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {pinError}
                </p>
              )}

              {cooldownLeft > 0 && (
                <p className="text-xs font-mono-num text-amber-600 dark:text-amber-400">
                  Terkunci sementara: {cooldownLeft} detik
                </p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPinTarget(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={cooldownLeft > 0 || isVerifyingPin || !pinInput.trim()}
                  className="rk-btn-primary px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isVerifyingPin ? 'Memeriksa...' : 'Buka Profil'}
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
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-xl">
            <h3 id="delete-modal-title" className="text-base font-bold text-[var(--text-primary)] mb-2">
              Hapus Profil Guru?
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-5">
              Profil <strong>{deleteTarget.teacherName}</strong> ({deleteTarget.schoolName}) beserta
              seluruh data siswa dan nilai di perangkat ini akan dihapus permanen.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Profil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

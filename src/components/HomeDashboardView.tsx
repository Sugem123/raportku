import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Circle,
  ImagePlus,
  ListChecks,
  PieChart,
  Printer,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';
import { computeWeightedReadiness } from '../lib/calculations';
import type {
  KokurikulerState,
  NavTabId,
  ReadinessIndicator,
  SchoolIdentity,
  Student,
  StudentStats,
  Subject,
} from '../types/raport';
import { isSafeImageDataUrl, validateAndProcessImageFile } from '../utils/image';

interface HomeDashboardViewProps {
  school: SchoolIdentity;
  students: Student[];
  subjects: Subject[];
  statsMap: Record<string, StudentStats>;
  kokurikuler?: KokurikulerState;
  onUpdateSchool?: (updater: (prev: SchoolIdentity) => SchoolIdentity) => void;
  onNavigate: (tab: NavTabId) => void;
  onLoadDemoData: () => void;
}

type HeroPresetId = 'indigo' | 'emerald' | 'ocean' | 'crimson';
type ReadinessViewMode = 'daftar' | 'batang' | 'lingkaran';
type StudentSortMode = 'rank' | 'name';

const HERO_PRESETS: Array<{
  id: HeroPresetId;
  label: string;
  gradientClass: string;
  swatchClass: string;
}> = [
  {
    id: 'indigo',
    label: 'Indigo',
    gradientClass: 'from-indigo-900 via-indigo-800 to-slate-900',
    swatchClass: 'bg-indigo-600',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    gradientClass: 'from-emerald-900 via-emerald-800 to-teal-950',
    swatchClass: 'bg-emerald-600',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    gradientClass: 'from-sky-900 via-cyan-800 to-slate-900',
    swatchClass: 'bg-sky-600',
  },
  {
    id: 'crimson',
    label: 'Crimson',
    gradientClass: 'from-rose-900 via-red-800 to-slate-950',
    swatchClass: 'bg-rose-600',
  },
];

const INDICATOR_TAB_MAP: Record<ReadinessIndicator['id'], NavTabId> = {
  identitas: 'identitas',
  siswa: 'siswa',
  mapel: 'tp',
  nilai: 'nilai',
  ekskul: 'ekskul',
  kokurikuler: 'kokurikuler',
};

const EMPTY_KOKURIKULER: KokurikulerState = {
  dimensions: [],
  activities: [],
  assessments: [],
  descriptions: [],
};

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  school,
  students,
  subjects,
  statsMap,
  kokurikuler,
  onUpdateSchool,
  onNavigate,
  onLoadDemoData,
}) => {
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [readinessMode, setReadinessMode] = useState<ReadinessViewMode>('daftar');
  const [studentSort, setStudentSort] = useState<StudentSortMode>('rank');

  const activeHeroPreset = useMemo(() => {
    const found = HERO_PRESETS.find((p) => p.id === school.heroBannerPreset);
    return found ?? HERO_PRESETS[0];
  }, [school.heroBannerPreset]);

  const hasSafeCustomBanner = isSafeImageDataUrl(school.heroBannerCustom);
  const hasSafeLogo = isSafeImageDataUrl(school.schoolLogo);

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdateSchool) return;

    setBannerError(null);
    setIsUploadingBanner(true);
    try {
      const dataUrl = await validateAndProcessImageFile(file, {
        maxDimension: 1200,
        outputMime: 'image/webp',
        quality: 0.86,
      });
      onUpdateSchool((prev) => ({ ...prev, heroBannerCustom: dataUrl }));
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Gagal memproses gambar banner.');
    } finally {
      setIsUploadingBanner(false);
    }
  };

  const kpi = useMemo(() => {
    const totalStudents = students.length;
    const totalSubjects = subjects.length;

    const gradedStats = students
      .map((s) => statsMap[s.id])
      .filter((st): st is StudentStats => Boolean(st && st.gradedCount > 0));

    const classAverage =
      gradedStats.length > 0
        ? gradedStats.reduce((acc, st) => acc + st.average, 0) / gradedStats.length
        : 0;

    const tuntasCount = gradedStats.filter((st) => st.belowKkmCount === 0).length;
    const tuntasPct =
      gradedStats.length > 0 ? Math.round((tuntasCount / gradedStats.length) * 100) : 0;

    return {
      totalStudents,
      totalSubjects,
      classAverage,
      tuntasCount,
      gradedStudentsCount: gradedStats.length,
      tuntasPct,
    };
  }, [students, subjects, statsMap]);

  const avgKkm = useMemo(() => {
    if (subjects.length === 0) return 75;
    return Math.round(subjects.reduce((acc, s) => acc + s.kkm, 0) / subjects.length);
  }, [subjects]);

  const subjectAverages = useMemo(() => {
    return subjects.map((sub) => {
      let sum = 0;
      let count = 0;
      for (const stu of students) {
        const val = stu.grades[sub.id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          sum += val;
          count += 1;
        }
      }
      const avg = count > 0 ? sum / count : 0;
      return {
        id: sub.id,
        code: sub.code,
        name: sub.name,
        kkm: sub.kkm,
        avg,
        count,
      };
    });
  }, [subjects, students]);

  const studentAchievements = useMemo(() => {
    const list = students.map((stu) => {
      const st = statsMap[stu.id];
      return {
        id: stu.id,
        name: stu.name,
        nis: stu.nis,
        average: st?.average ?? 0,
        gradedCount: st?.gradedCount ?? 0,
        rank: st?.rank ?? students.length,
        belowKkmCount: st?.belowKkmCount ?? 0,
      };
    });

    if (studentSort === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'id'));
    }
    return [...list].sort((a, b) => {
      if (b.gradedCount === 0 && a.gradedCount > 0) return -1;
      if (a.gradedCount === 0 && b.gradedCount > 0) return 1;
      if (b.average !== a.average) return b.average - a.average;
      return a.name.localeCompare(b.name, 'id');
    });
  }, [students, statsMap, studentSort]);

  const predicateDist = useMemo(() => {
    const counts: Record<'A' | 'B' | 'C' | 'D', number> = { A: 0, B: 0, C: 0, D: 0 };
    for (const stu of students) {
      const pred = statsMap[stu.id]?.overallPredicate;
      if (pred === 'A' || pred === 'B' || pred === 'C' || pred === 'D') {
        counts[pred] += 1;
      }
    }
    const total = counts.A + counts.B + counts.C + counts.D;
    return { counts, total };
  }, [students, statsMap]);

  const readiness = useMemo(
    () =>
      computeWeightedReadiness(
        school,
        students,
        subjects,
        kokurikuler ?? EMPTY_KOKURIKULER,
      ),
    [school, students, subjects, kokurikuler],
  );

  const donutRadius = 54;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutOffset = donutCircumference * (1 - readiness.totalPercent / 100);

  return (
    <div className="space-y-6">
      {/* Hero Banner Sekolah */}
      <section className="relative rounded-2xl overflow-hidden border border-[var(--border-default)] shadow-xs text-white">
        {hasSafeCustomBanner ? (
          <img
            src={school.heroBannerCustom}
            alt={`Banner ${school.schoolName}`}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div
            className={`absolute inset-0 bg-gradient-to-br ${activeHeroPreset.gradientClass}`}
          />
        )}
        <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[1px]" />

        <div className="relative z-10 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4 min-w-0">
              {hasSafeLogo && (
                <div className="w-14 h-14 rounded-xl bg-white/95 p-1.5 shrink-0 shadow-sm hidden sm:flex items-center justify-center">
                  <img
                    src={school.schoolLogo}
                    alt="Logo Sekolah"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div className="min-w-0">
                <div className="inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/15 border border-white/20 text-white mb-2">
                  <span>{school.schoolType.toUpperCase()}</span>
                  <span>•</span>
                  <span>Kelas {school.className}</span>
                  <span>•</span>
                  <span>Fase {school.fase}</span>
                  <span>•</span>
                  <span>Semester {school.semester}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Selamat Datang, {school.homeroomTeacher || 'Bapak/Ibu Guru'}
                </h2>
                <p className="text-xs sm:text-sm text-white/85 mt-1">
                  {school.schoolName} — Tahun Ajaran {school.academicYear}. Pantau progres nilai
                  dan kesiapan cetak raport kelas Anda di sini.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {students.length === 0 && (
                <button
                  type="button"
                  onClick={onLoadDemoData}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white cursor-pointer transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  Muat Data Demo (8 Siswa)
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('nilai')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold cursor-pointer transition-colors"
              >
                Input Nilai
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('raport')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white cursor-pointer transition-colors"
              >
                <Printer className="w-4 h-4" />
                Cetak Raport
              </button>
            </div>
          </div>

          {onUpdateSchool && (
            <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-white/75">Tema Banner:</span>
                {HERO_PRESETS.map((preset) => {
                  const isSelected = !hasSafeCustomBanner && activeHeroPreset.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateSchool((prev) => ({
                          ...prev,
                          heroBannerPreset: preset.id,
                          heroBannerCustom: undefined,
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-white text-slate-900 border-white'
                          : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${preset.swatchClass}`} />
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  disabled={isUploadingBanner}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/10 hover:bg-white/20 border border-white/20 text-white cursor-pointer disabled:opacity-60"
                >
                  {hasSafeCustomBanner ? (
                    <Upload className="w-3.5 h-3.5" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5" />
                  )}
                  {isUploadingBanner
                    ? 'Memproses...'
                    : hasSafeCustomBanner
                      ? 'Ganti Foto Banner'
                      : 'Upload Foto Banner'}
                </button>
                {hasSafeCustomBanner && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSchool((prev) => ({ ...prev, heroBannerCustom: undefined }))
                    }
                    aria-label="Hapus foto banner kustom"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-red-500/25 hover:bg-red-500/40 border border-red-300/30 text-white cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                )}
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleBannerUpload}
                  className="hidden"
                />
              </div>
            </div>
          )}

          {bannerError && (
            <p role="alert" className="text-xs text-red-200 bg-red-950/60 border border-red-400/40 rounded-lg px-3 py-1.5">
              {bannerError}
            </p>
          )}
        </div>
      </section>

      {/* 4 KPI Cards */}
      <section aria-label="Ringkasan statistik kelas" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Total Siswa</span>
            <div className="w-8 h-8 rounded-lg rk-btn-soft border flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
            {kpi.totalStudents}
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Peserta didik aktif kelas {school.className}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Mata Pelajaran</span>
            <div className="w-8 h-8 rounded-lg rk-btn-soft border flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
            {kpi.totalSubjects}
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Mapel aktif jenjang {school.level}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Rata-Rata Kelas</span>
            <div className="w-8 h-8 rounded-lg rk-btn-soft border flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
            {kpi.gradedStudentsCount > 0 ? kpi.classAverage.toFixed(1) : '–'}
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Dari {kpi.gradedStudentsCount} siswa yang sudah dinilai
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Ketuntasan KKM</span>
            <div className="w-8 h-8 rounded-lg rk-btn-soft border flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
            {kpi.gradedStudentsCount > 0 ? `${kpi.tuntasPct}%` : '–'}
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {kpi.tuntasCount} dari {kpi.gradedStudentsCount} siswa tuntas semua mapel
          </p>
        </div>
      </section>

      {/* Charts + Readiness Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Subject Average Bar Chart + Student Achievement Chart + Predicate Distribution */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2.5">
                <BarChart3 className="w-5 h-5 text-[var(--primary-text)]" />
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    Rata-Rata Nilai per Mata Pelajaran
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Perbandingan capaian rata-rata kelas terhadap KKM masing-masing mapel.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('leger')}
                className="text-xs font-semibold text-[var(--primary-text)] hover:underline cursor-pointer shrink-0"
              >
                Lihat Leger →
              </button>
            </div>

            {subjects.length === 0 || students.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-[var(--bg-subtle)] border border-dashed border-[var(--border-strong)]">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Grafik akan muncul setelah data siswa dan nilai diinput.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {subjectAverages.map((item) => {
                  const pct = Math.min(100, Math.max(0, item.avg));
                  const belowKkm = item.count > 0 && item.avg < item.kkm;
                  return (
                    <div key={item.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)] truncate pr-3">
                          <span className="font-mono-num text-[11px] text-[var(--text-muted)] mr-1.5">
                            [{item.code}]
                          </span>
                          {item.name}
                        </span>
                        <span className="font-mono-num shrink-0 flex items-center gap-2">
                          <span className="text-[11px] text-[var(--text-muted)]">
                            KKM {item.kkm}
                          </span>
                          <span
                            className={`font-semibold ${
                              item.count === 0
                                ? 'text-[var(--text-muted)]'
                                : belowKkm
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {item.count > 0 ? item.avg.toFixed(1) : '–'}
                          </span>
                        </span>
                      </div>
                      <div className="relative h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            belowKkm ? 'bg-red-500' : 'bg-[var(--primary)]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                        <div
                          title={`Batas KKM ${item.kkm}`}
                          className="absolute top-0 bottom-0 w-0.5 bg-slate-900/40 dark:bg-white/50"
                          style={{ left: `${Math.min(100, Math.max(0, item.kkm))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Grafik Capaian per Siswa */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Grafik Capaian per Siswa
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Rata-rata nilai siswa terhadap batas KKM rata-rata ({avgKkm}).
                </p>
              </div>

              <div
                role="group"
                aria-label="Urutkan capaian siswa"
                className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setStudentSort('rank')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    studentSort === 'rank'
                      ? 'rk-btn-primary'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  Peringkat
                </button>
                <button
                  type="button"
                  onClick={() => setStudentSort('name')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    studentSort === 'name'
                      ? 'rk-btn-primary'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  Nama A–Z
                </button>
              </div>
            </div>

            {students.length === 0 ? (
              <div className="py-8 text-center rounded-xl bg-[var(--bg-subtle)] border border-dashed border-[var(--border-strong)]">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Belum ada data siswa untuk ditampilkan.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {studentAchievements.map((stu) => {
                  const pct = Math.min(100, Math.max(0, stu.average));
                  const needsGuidance = stu.gradedCount > 0 && stu.belowKkmCount > 0;
                  return (
                    <div key={stu.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)] shrink-0">
                            #{stu.gradedCount > 0 ? stu.rank : '–'}
                          </span>
                          <span className="font-medium text-[var(--text-primary)] truncate">
                            {stu.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {stu.gradedCount > 0 && (
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                needsGuidance
                                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              }`}
                            >
                              {needsGuidance ? 'Perlu Bimbingan' : 'Tuntas'}
                            </span>
                          )}
                          <span className="font-mono-num font-semibold text-[var(--text-primary)] w-10 text-right">
                            {stu.gradedCount > 0 ? stu.average.toFixed(1) : '–'}
                          </span>
                        </div>
                      </div>
                      <div className="relative h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            needsGuidance ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                        <div
                          title={`Batas KKM rata-rata ${avgKkm}`}
                          className="absolute top-0 bottom-0 w-0.5 bg-slate-900/45 dark:bg-white/55"
                          style={{ left: `${Math.min(100, Math.max(0, avgKkm))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Predicate Distribution */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs">
            <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1">
              Distribusi Predikat Siswa
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Sebaran predikat keseluruhan (A: Sangat Baik, B: Baik, C: Cukup, D: Perlu Bimbingan).
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  { key: 'A', label: 'Sangat Baik', soft: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' },
                  { key: 'B', label: 'Baik', soft: 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800' },
                  { key: 'C', label: 'Cukup', soft: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800' },
                  { key: 'D', label: 'Perlu Bimbingan', soft: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800' },
                ] as const
              ).map((item) => {
                const count = predicateDist.counts[item.key];
                const pct =
                  predicateDist.total > 0 ? Math.round((count / predicateDist.total) * 100) : 0;
                return (
                  <div key={item.key} className={`rounded-xl border p-3.5 ${item.soft}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono-num text-lg font-bold">{item.key}</span>
                      <span className="font-mono-num text-xs font-semibold">{pct}%</span>
                    </div>
                    <div className="text-xs font-medium truncate">{item.label}</div>
                    <div className="font-mono-num text-[11px] opacity-80 mt-0.5">{count} siswa</div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right 5 cols: Progres Kesiapan Cetak Raport (Weighted + 3 Modes) */}
        <section className="lg:col-span-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Progres Kesiapan Cetak Raport
              </h3>
              <span className="font-mono-num text-xs font-semibold px-2.5 py-0.5 rounded-full rk-btn-soft border">
                {readiness.totalPercent}%
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mb-3">
              6 indikator berbobot (total 100%). Klik item untuk melengkapi data.
            </p>

            {/* 3 Mode Switcher */}
            <div
              role="tablist"
              aria-label="Mode tampilan progres kesiapan"
              className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] mb-4"
            >
              {(
                [
                  { id: 'daftar', label: 'Daftar', icon: ListChecks },
                  { id: 'batang', label: 'Batang', icon: BarChart3 },
                  { id: 'lingkaran', label: 'Lingkaran', icon: PieChart },
                ] as const
              ).map((mode) => {
                const Icon = mode.icon;
                const active = readinessMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setReadinessMode(mode.id)}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'rk-btn-primary'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {mode.label}
                  </button>
                );
              })}
            </div>

            <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden mb-5">
              <div
                className="h-full bg-[var(--primary)] transition-all duration-300"
                style={{ width: `${readiness.totalPercent}%` }}
              />
            </div>

            {readinessMode === 'daftar' && (
              <ul className="space-y-2.5">
                {readiness.indicators.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(INDICATOR_TAB_MAP[item.id])}
                      className="w-full text-left p-3 rounded-xl border border-[var(--border-default)] hover:border-[var(--primary)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] transition-colors flex items-start gap-3 cursor-pointer"
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {item.label}
                          </span>
                          <span className="font-mono-num text-[11px] font-semibold text-[var(--primary-text)] shrink-0">
                            {item.score}% ({item.weight}%)
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                          {item.detail}
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-1" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {readinessMode === 'batang' && (
              <div className="space-y-3.5">
                {readiness.indicators.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(INDICATOR_TAB_MAP[item.id])}
                    className="w-full text-left space-y-1.5 p-2.5 rounded-xl border border-[var(--border-default)] hover:border-[var(--primary)] bg-[var(--bg-canvas)] cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--text-primary)] truncate">
                        {item.label}
                      </span>
                      <span className="font-mono-num text-[11px] font-semibold text-[var(--text-secondary)] shrink-0">
                        {item.score}% • Bobot {item.weight}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          item.done ? 'bg-emerald-500' : 'bg-[var(--primary)]'
                        }`}
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {item.detail}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {readinessMode === 'lingkaran' && (
              <div className="space-y-4">
                <div className="flex flex-col items-center justify-center py-2">
                  <div className="relative w-36 h-36 flex items-center justify-center">
                    <svg
                      viewBox="0 0 140 140"
                      className="w-full h-full -rotate-90"
                      role="img"
                      aria-label={`Kesiapan cetak raport ${readiness.totalPercent} persen`}
                    >
                      <circle
                        cx="70"
                        cy="70"
                        r={donutRadius}
                        fill="none"
                        stroke="var(--bg-subtle)"
                        strokeWidth="14"
                      />
                      <circle
                        cx="70"
                        cy="70"
                        r={donutRadius}
                        fill="none"
                        stroke="var(--primary)"
                        strokeWidth="14"
                        strokeLinecap="round"
                        strokeDasharray={donutCircumference}
                        strokeDashoffset={donutOffset}
                        className="transition-all duration-500"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                        {readiness.totalPercent}%
                      </span>
                      <span className="text-[10px] font-medium text-[var(--text-muted)]">
                        Siap Cetak
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {readiness.indicators.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(INDICATOR_TAB_MAP[item.id])}
                      className="text-left p-2.5 rounded-xl border border-[var(--border-default)] hover:border-[var(--primary)] bg-[var(--bg-canvas)] cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-num text-xs font-bold text-[var(--primary-text)]">
                          {item.score}%
                        </span>
                        <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                          /{item.weight}%
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-[var(--text-primary)] truncate mt-0.5">
                        {item.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--border-default)]">
            <button
              type="button"
              onClick={() => onNavigate('raport')}
              className="w-full rk-btn-primary py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Buka Pratinjau & Cetak Raport
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

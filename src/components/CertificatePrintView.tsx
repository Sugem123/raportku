import React, { useMemo, useState } from 'react';
import { Award, Download, Printer, Sparkles, Users } from 'lucide-react';
import type { SchoolIdentity, Student, StudentStats } from '../types/raport';
import { getPredicateLabel } from '../lib/calculations';
import { isSafeImageDataUrl } from '../utils/image';
import { exportCertificatePdf } from '../utils/pdfExport';

export interface CertificatePrintViewProps {
  students: Student[];
  statsMap: Record<string, StudentStats>;
  school: SchoolIdentity;
}

type CertificateTemplateId = 'classic-gold' | 'royal-blue' | 'emerald-merdeka' | 'minimal-ink';
type RankFilter = 'top3' | 'top5' | 'top10' | 'all';
type PrintScope = 'batch' | 'single';

interface TemplateStyle {
  id: CertificateTemplateId;
  label: string;
  defaultTitle: string;
  outerBorder: string;
  innerBorder: string;
  cornerBorder: string;
  accentText: string;
  badgeBg: string;
  badgeText: string;
  headerBg: string;
  divider: string;
}

const TEMPLATES: Record<CertificateTemplateId, TemplateStyle> = {
  'classic-gold': {
    id: 'classic-gold',
    label: 'Emas Klasik',
    defaultTitle: 'PIAGAM PENGHARGAAN',
    outerBorder: 'border-[6px] border-amber-700',
    innerBorder: 'border-2 border-amber-500/80',
    cornerBorder: 'border-amber-700',
    accentText: 'text-amber-800',
    badgeBg: 'bg-amber-100 border-amber-600',
    badgeText: 'text-amber-900',
    headerBg: 'bg-amber-50/60',
    divider: 'bg-amber-600',
  },
  'royal-blue': {
    id: 'royal-blue',
    label: 'Biru Akademik',
    defaultTitle: 'SERTIFIKAT PRESTASI AKADEMIK',
    outerBorder: 'border-[6px] border-indigo-900',
    innerBorder: 'border-2 border-indigo-500/70',
    cornerBorder: 'border-indigo-900',
    accentText: 'text-indigo-900',
    badgeBg: 'bg-indigo-50 border-indigo-700',
    badgeText: 'text-indigo-900',
    headerBg: 'bg-indigo-50/50',
    divider: 'bg-indigo-800',
  },
  'emerald-merdeka': {
    id: 'emerald-merdeka',
    label: 'Zamrud Merdeka',
    defaultTitle: 'PIAGAM APRESIASI BELAJAR',
    outerBorder: 'border-[6px] border-emerald-800',
    innerBorder: 'border-2 border-emerald-500/70',
    cornerBorder: 'border-emerald-800',
    accentText: 'text-emerald-900',
    badgeBg: 'bg-emerald-50 border-emerald-700',
    badgeText: 'text-emerald-900',
    headerBg: 'bg-emerald-50/50',
    divider: 'bg-emerald-700',
  },
  'minimal-ink': {
    id: 'minimal-ink',
    label: 'Minimalis Elegan',
    defaultTitle: 'SERTIFIKAT PENGHARGAAN',
    outerBorder: 'border-[4px] border-slate-900',
    innerBorder: 'border border-slate-400',
    cornerBorder: 'border-slate-900',
    accentText: 'text-slate-900',
    badgeBg: 'bg-slate-100 border-slate-800',
    badgeText: 'text-slate-900',
    headerBg: 'bg-slate-50/60',
    divider: 'bg-slate-800',
  },
};

export const CertificatePrintView: React.FC<CertificatePrintViewProps> = ({
  students,
  statsMap,
  school,
}) => {
  const [templateId, setTemplateId] = useState<CertificateTemplateId>('classic-gold');
  const [rankFilter, setRankFilter] = useState<RankFilter>('top3');
  const [printScope, setPrintScope] = useState<PrintScope>('batch');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '');
  const [title, setTitle] = useState<string>(TEMPLATES['classic-gold'].defaultTitle);
  const [subtitle, setSubtitle] = useState<string>(
    'Diberikan sebagai bentuk apresiasi atas prestasi akademik dan keteladanan belajar',
  );
  const [showAverage, setShowAverage] = useState<boolean>(true);

  const sortedByRank = useMemo(() => {
    return [...students].sort((a, b) => {
      const rankA = statsMap[a.id]?.rank ?? 9999;
      const rankB = statsMap[b.id]?.rank ?? 9999;
      return rankA - rankB;
    });
  }, [students, statsMap]);

  const filteredRankedStudents = useMemo(() => {
    if (sortedByRank.length === 0) return [];
    if (rankFilter === 'top3') return sortedByRank.slice(0, 3);
    if (rankFilter === 'top5') return sortedByRank.slice(0, 5);
    if (rankFilter === 'top10') return sortedByRank.slice(0, 10);
    return sortedByRank;
  }, [sortedByRank, rankFilter]);

  const targetStudents = useMemo(() => {
    if (students.length === 0) return [];
    if (printScope === 'single') {
      const found =
        filteredRankedStudents.find((s) => s.id === selectedStudentId) ??
        students.find((s) => s.id === selectedStudentId) ??
        filteredRankedStudents[0] ??
        students[0];
      return found ? [found] : [];
    }
    return filteredRankedStudents;
  }, [students, filteredRankedStudents, printScope, selectedStudentId]);

  const tpl = TEMPLATES[templateId];
  const hasSafeLogo = isSafeImageDataUrl(school.schoolLogo);

  const handleSelectTemplate = (nextId: CertificateTemplateId) => {
    setTemplateId(nextId);
    setTitle(TEMPLATES[nextId].defaultTitle);
  };

  const handleExportPdf = () => {
    if (targetStudents.length === 0) return;
    const items = targetStudents
      .map((student) => {
        const stats = statsMap[student.id];
        if (!stats) return null;
        return { student, stats };
      })
      .filter((item): item is { student: Student; stats: StudentStats } => item !== null);

    if (items.length === 0) return;
    exportCertificatePdf({
      items,
      school,
      title: title || tpl.defaultTitle,
      subtitle,
      showAverage,
      templateId,
    });
  };

  return (
    <div className="space-y-6">
      <style>{'@page { size: A4 landscape; margin: 10mm; }'}</style>

      {/* Control Panel (no-print) */}
      <section className="no-print rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-text)]">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Cetak Piagam &amp; Sertifikat Prestasi
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Pilih template resmi, filter peringkat (Top 3 / 5 / 10 / Semua), dan cetak lanskap A4.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={targetStudents.length === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] shadow-sm transition hover:bg-[var(--border-default)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Ekspor PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={targetStudents.length === 0}
              className="rk-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Cetak Printer
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[var(--border-default)] pt-4 md:grid-cols-2 xl:grid-cols-4">
          {/* Template Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              Template Piagam
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.values(TEMPLATES) as TemplateStyle[]).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTemplate(item.id)}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition ${
                    templateId === item.id
                      ? 'rk-btn-primary border-transparent'
                      : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-default)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Target Students & Rank Filter */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              Filter Peringkat &amp; Jumlah Cetak
            </label>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  ['top3', 'Top 3'],
                  ['top5', 'Top 5'],
                  ['top10', 'Top 10'],
                  ['all', 'Semua'],
                ] as Array<[RankFilter, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setRankFilter(mode)}
                  className={`rounded-lg border px-1.5 py-1.5 text-xs font-semibold transition ${
                    rankFilter === mode
                      ? 'rk-btn-primary border-transparent'
                      : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setPrintScope('single')}
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                  printScope === 'single'
                    ? 'rk-btn-primary border-transparent'
                    : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                1 Sertifikat
              </button>
              <button
                type="button"
                onClick={() => setPrintScope('batch')}
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                  printScope === 'batch'
                    ? 'rk-btn-primary border-transparent'
                    : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                Semua ({filteredRankedStudents.length})
              </button>
            </div>

            {printScope === 'single' && (
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
              >
                {sortedByRank.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (Peringkat {statsMap[s.id]?.rank ?? '-'})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Title & Subtitle */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              Judul &amp; Subjudul Piagam
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="PIAGAM PENGHARGAAN"
              className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Subjudul piagam..."
              className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            />
          </div>

          {/* Options */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              Opsi Tampilan
            </label>
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={showAverage}
                onChange={(e) => setShowAverage(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--primary)]"
              />
              <Sparkles className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              Tampilkan Nilai Rata-Rata
            </label>
            <div className="flex items-center gap-1.5 pt-1 text-xs text-[var(--text-muted)]">
              <Users className="h-3.5 w-3.5" />
              <span>Total dicetak: {targetStudents.length} piagam</span>
            </div>
          </div>
        </div>
      </section>

      {/* Empty State */}
      {targetStudents.length === 0 ? (
        <div className="no-print rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-12 text-center">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Belum ada data siswa untuk dicetak sebagai piagam.
          </p>
        </div>
      ) : (
        <div className="print-only-container space-y-8">
          {targetStudents.map((student) => {
            const stats = statsMap[student.id];
            const rank = stats?.rank ?? '-';
            const predLabel = getPredicateLabel(stats?.overallPredicate ?? '–');
            const avgText =
              stats && stats.gradedCount > 0 ? stats.average.toFixed(2) : '–';

            return (
              <div key={student.id} className="raport-student-group">
                <article
                  className={`certificate-sheet relative mx-auto w-full max-w-[277mm] min-h-[188mm] bg-white p-4 text-slate-950 shadow-md ${tpl.outerBorder}`}
                >
                  {/* Corner Accents */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-2 left-2 h-6 w-6 border-t-4 border-l-4 ${tpl.cornerBorder}`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-2 right-2 h-6 w-6 border-t-4 border-r-4 ${tpl.cornerBorder}`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-2 left-2 h-6 w-6 border-b-4 border-l-4 ${tpl.cornerBorder}`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-2 right-2 h-6 w-6 border-b-4 border-r-4 ${tpl.cornerBorder}`}
                  />

                  <div
                    className={`flex h-full min-h-[176mm] flex-col justify-between p-8 ${tpl.innerBorder} ${tpl.headerBg}`}
                  >
                    {/* Header */}
                    <header className="flex flex-col items-center text-center">
                      {hasSafeLogo && (
                        <img
                          src={school.schoolLogo}
                          alt={`Logo ${school.schoolName}`}
                          className="mb-3 h-16 w-16 object-contain"
                        />
                      )}
                      <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-600">
                        {school.schoolName}
                      </p>
                      <h1
                        className={`mt-2 font-serif text-3xl font-bold uppercase tracking-[0.14em] ${tpl.accentText}`}
                      >
                        {title || tpl.defaultTitle}
                      </h1>
                      <div className={`mt-2 h-0.5 w-36 ${tpl.divider}`} />
                      <p className="mt-3 max-w-2xl text-sm text-slate-700">{subtitle}</p>
                    </header>

                    {/* Body */}
                    <main className="my-6 flex flex-col items-center text-center">
                      <p className="text-xs uppercase tracking-widest text-slate-600">
                        Diberikan Kepada:
                      </p>
                      <h2 className="mt-2 border-b-2 border-slate-800 px-8 pb-1.5 font-serif text-3xl font-bold uppercase tracking-wide text-slate-950">
                        {student.name}
                      </h2>
                      <p className="mt-2 text-xs text-slate-600 font-mono-num">
                        NIS: {student.nis || '-'} &middot; NISN: {student.nisn || '-'} &middot; Kelas{' '}
                        {school.className}
                      </p>

                      <div
                        className={`mt-5 inline-flex items-center gap-2.5 rounded-full border-2 px-6 py-2 text-sm font-bold ${tpl.badgeBg} ${tpl.badgeText}`}
                      >
                        <Award className="h-5 w-5" />
                        <span>
                          {predLabel} &middot; Peringkat ke-{rank} dari {students.length} Siswa
                        </span>
                      </div>

                      <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-800">
                        Atas capaian prestasi belajar pada Semester{' '}
                        <span className="font-semibold">{school.semester}</span> Tahun Pelajaran{' '}
                        <span className="font-semibold font-mono-num">{school.academicYear}</span>
                        {showAverage && (
                          <>
                            {' '}
                            dengan nilai rata-rata{' '}
                            <span className="font-bold font-mono-num">{avgText}</span>
                          </>
                        )}
                        .
                      </p>
                    </main>

                    {/* Signatures */}
                    <footer className="mt-4 grid grid-cols-2 gap-12 px-10 text-sm">
                      <div className="text-center">
                        <p>Mengetahui,</p>
                        <p>Kepala Sekolah</p>
                        <div className="h-16" />
                        <p className="font-bold underline">{school.principalName || '-'}</p>
                        <p className="text-xs text-slate-700">
                          NIP. {school.principalNip || '-'}
                        </p>
                      </div>

                      <div className="text-center">
                        <p>
                          {school.reportPlace || school.city || '-'}, {school.reportDate || '-'}
                        </p>
                        <p>Wali Kelas {school.className}</p>
                        <div className="h-16" />
                        <p className="font-bold underline">{school.homeroomTeacher || '-'}</p>
                        <p className="text-xs text-slate-700">
                          NIP. {school.homeroomNip || '-'}
                        </p>
                      </div>
                    </footer>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CertificatePrintView;

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
  Search,
  Users,
} from 'lucide-react';
import type { SchoolIdentity, Student, StudentStats, Subject } from '../types/raport';
import { exportLegerToCsv, exportLegerToExcel } from '../utils/excel';

interface LegerViewProps {
  students: Student[];
  subjects: Subject[];
  statsMap: Record<string, StudentStats>;
  school: SchoolIdentity;
}

type StatusFilter = 'all' | 'pass' | 'below_kkm';
type SortOption = 'original' | 'name_asc' | 'avg_desc' | 'rank_asc';

export const LegerView: React.FC<LegerViewProps> = ({
  students,
  subjects,
  statsMap,
  school,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('original');

  const summary = useMemo(() => {
    const graded = students
      .map((s) => statsMap[s.id])
      .filter((st): st is StudentStats => Boolean(st && st.gradedCount > 0));
    const classAvg =
      graded.length > 0
        ? graded.reduce((acc, st) => acc + st.average, 0) / graded.length
        : 0;
    const passAllCount = graded.filter((st) => st.belowKkmCount === 0).length;
    const belowKkmStudents = graded.filter((st) => st.belowKkmCount > 0).length;
    return {
      totalStudents: students.length,
      gradedStudents: graded.length,
      classAvg,
      passAllCount,
      belowKkmStudents,
    };
  }, [students, statsMap]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const indexed = students.map((student, originalIndex) => ({
      student,
      originalIndex,
      stat: statsMap[student.id],
    }));

    const filtered = indexed.filter(({ student, stat }) => {
      if (q) {
        const matchName = student.name.toLowerCase().includes(q);
        const matchNis = (student.nis || '').toLowerCase().includes(q);
        const matchNisn = (student.nisn || '').toLowerCase().includes(q);
        if (!matchName && !matchNis && !matchNisn) return false;
      }

      if (statusFilter === 'pass') {
        return Boolean(stat && stat.gradedCount > 0 && stat.belowKkmCount === 0);
      }
      if (statusFilter === 'below_kkm') {
        return Boolean(stat && stat.belowKkmCount > 0);
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'name_asc') {
        return a.student.name.localeCompare(b.student.name, 'id');
      }
      if (sortBy === 'avg_desc') {
        const avgA = a.stat?.gradedCount ? a.stat.average : -1;
        const avgB = b.stat?.gradedCount ? b.stat.average : -1;
        if (avgB !== avgA) return avgB - avgA;
        return a.originalIndex - b.originalIndex;
      }
      if (sortBy === 'rank_asc') {
        const rankA = a.stat?.gradedCount ? a.stat.rank : Number.MAX_SAFE_INTEGER;
        const rankB = b.stat?.gradedCount ? b.stat.rank : Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) return rankA - rankB;
        return a.originalIndex - b.originalIndex;
      }
      return a.originalIndex - b.originalIndex;
    });

    return filtered;
  }, [students, statsMap, searchQuery, statusFilter, sortBy]);

  if (students.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-10 text-center shadow-xs">
        <Users className="mx-auto mb-3 h-10 w-10 text-[var(--text-muted)]" />
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Belum Ada Data Siswa
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Tambahkan data siswa dan input nilai terlebih dahulu untuk melihat leger kelas.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Print-only Header */}
      <div className="hidden print:block mb-4 border-b-2 border-slate-900 pb-3">
        <h1 className="text-center text-base font-bold uppercase tracking-wide text-slate-900">
          LEGER NILAI PESERTA DIDIK
        </h1>
        <p className="text-center text-xs font-semibold text-slate-700">
          {school.schoolName || 'Sekolah'} • Kelas {school.className || '-'} • Semester{' '}
          {school.semester} • Tahun Pelajaran {school.academicYear || '-'}
        </p>
      </div>

      {/* Summary KPI Strip */}
      <div className="no-print grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 shadow-xs">
          <div className="text-xs text-[var(--text-muted)]">Total Siswa</div>
          <div className="font-mono-num mt-1 text-xl font-bold text-[var(--text-primary)]">
            {summary.totalStudents}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 shadow-xs">
          <div className="text-xs text-[var(--text-muted)]">Rata-Rata Kelas</div>
          <div className="font-mono-num mt-1 text-xl font-bold text-[var(--text-primary)]">
            {summary.gradedStudents > 0 ? summary.classAvg.toFixed(2) : '–'}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 shadow-xs">
          <div className="text-xs text-[var(--text-muted)]">Tuntas Semua KKM</div>
          <div className="font-mono-num mt-1 flex items-center gap-1.5 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {summary.passAllCount}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 shadow-xs">
          <div className="text-xs text-[var(--text-muted)]">Ada Nilai &lt; KKM</div>
          <div className="font-mono-num mt-1 flex items-center gap-1.5 text-xl font-bold text-red-600 dark:text-red-400">
            <AlertTriangle className="h-4 w-4" />
            {summary.belowKkmStudents}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="no-print rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            {/* Search */}
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau NIS..."
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none"
              />
            </div>

            {/* Filter Status */}
            <div className="inline-flex rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-0.5 text-xs font-medium">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'pass', label: 'Tuntas Semua KKM' },
                  { id: 'below_kkm', label: 'Ada Nilai < KKM' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`rounded-md px-2.5 py-1.5 transition ${
                    statusFilter === opt.id
                      ? 'bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Sort */}
            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="h-4 w-4 text-[var(--text-muted)]" />
              <select
                aria-label="Urutkan leger"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
              >
                <option value="original">Urutan Asli</option>
                <option value="name_asc">Nama A–Z</option>
                <option value="avg_desc">Rata-Rata Tertinggi</option>
                <option value="rank_asc">Peringkat</option>
              </select>
            </div>
          </div>

          {/* Export & Print */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportLegerToCsv(students, subjects, statsMap, school)}
              className="rk-btn-soft inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => exportLegerToExcel(students, subjects, statsMap, school)}
              className="rk-btn-soft inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="rk-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold shadow-xs"
            >
              <Printer className="h-4 w-4" />
              Cetak Leger
            </button>
          </div>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-xs print:rounded-none print:border-slate-400">
        <div className="max-h-[68vh] overflow-auto print:max-h-none print:overflow-visible">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="sticky top-0 z-20 bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)] print:static print:bg-slate-100">
              <tr>
                <th className="sticky left-0 z-30 w-12 border-b border-r border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-2.5 text-center print:static">
                  No
                </th>
                <th className="sticky left-12 z-30 min-w-[135px] sm:min-w-[200px] border-b border-r border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2.5 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)] print:static print:shadow-none">
                  Nama Siswa
                </th>
                {subjects.map((sub) => (
                  <th
                    key={sub.id}
                    title={`${sub.name} (KKM: ${sub.kkm})`}
                    className="min-w-[76px] border-b border-r border-[var(--border-default)] px-2 py-2 text-center"
                  >
                    <div className="font-semibold text-[var(--text-primary)]">
                      {sub.code || sub.name.slice(0, 6)}
                    </div>
                    <div className="font-mono-num text-[10px] font-normal text-[var(--text-muted)]">
                      KKM {sub.kkm}
                    </div>
                  </th>
                ))}
                <th className="sticky right-[156px] z-30 w-[76px] border-b border-l border-r border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 py-2.5 text-center shadow-[-2px_0_6px_-2px_rgba(15,23,42,0.08)] print:static print:shadow-none">
                  Jumlah
                </th>
                <th className="sticky right-[76px] z-30 w-[80px] border-b border-r border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-2.5 text-center print:static">
                  Rata-Rata
                </th>
                <th className="sticky right-0 z-30 w-[76px] border-b border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-2.5 text-center print:static">
                  Peringkat
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td
                    colSpan={subjects.length + 5}
                    className="px-4 py-10 text-center text-sm text-[var(--text-muted)]"
                  >
                    Tidak ada siswa yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map(({ student, stat }, idx) => {
                  const hasGrades = Boolean(stat && stat.gradedCount > 0);
                  return (
                    <tr
                      key={student.id}
                      className="group transition-colors hover:bg-[var(--bg-subtle)]/70"
                    >
                      <td className="font-mono-num sticky left-0 z-10 border-r border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 text-center text-xs text-[var(--text-muted)] group-hover:bg-[var(--bg-subtle)] print:static">
                        {idx + 1}
                      </td>
                      <td className="sticky left-12 z-10 border-r border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] group-hover:bg-[var(--bg-subtle)] print:static print:shadow-none">
                        <div className="font-medium text-[var(--text-primary)]">{student.name}</div>
                        {student.nis && (
                          <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                            {student.nis}
                          </div>
                        )}
                      </td>

                      {subjects.map((sub) => {
                        const score = student.grades[sub.id];
                        const hasScore = typeof score === 'number' && Number.isFinite(score);
                        const belowKkm = hasScore && score < sub.kkm;
                        return (
                          <td
                            key={sub.id}
                            className={`font-mono-num border-r border-[var(--border-default)] px-2 py-2 text-center ${
                              belowKkm
                                ? 'bg-red-50 font-bold text-red-700 dark:bg-red-950/50 dark:text-red-300'
                                : hasScore
                                  ? 'text-[var(--text-primary)]'
                                  : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {hasScore ? score : '–'}
                          </td>
                        );
                      })}

                      <td className="font-mono-num sticky right-[156px] z-10 border-l border-r border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-2 text-center font-semibold text-[var(--text-primary)] shadow-[-2px_0_6px_-2px_rgba(15,23,42,0.06)] group-hover:bg-[var(--bg-subtle)] print:static print:shadow-none">
                        {hasGrades ? stat.totalScore : '–'}
                      </td>
                      <td className="font-mono-num sticky right-[76px] z-10 border-r border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-2 text-center font-semibold text-[var(--text-primary)] group-hover:bg-[var(--bg-subtle)] print:static">
                        {hasGrades ? stat.average.toFixed(1) : '–'}
                      </td>
                      <td className="font-mono-num sticky right-0 z-10 bg-[var(--bg-surface)] px-2 py-2 text-center group-hover:bg-[var(--bg-subtle)] print:static">
                        {hasGrades ? (
                          <span
                            className={`inline-flex h-6 min-w-[28px] items-center justify-center rounded-full px-2 text-xs font-bold ${
                              stat.rank <= 3
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                            }`}
                          >
                            {stat.rank}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">–</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default LegerView;

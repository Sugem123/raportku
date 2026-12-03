import React, { useState } from 'react';
import { ClipboardList, Download, Printer } from 'lucide-react';
import type { SchoolIdentity, Student } from '../types/raport';
import { isSafeImageDataUrl } from '../utils/image';
import { exportRecipientListPdf } from '../utils/pdfExport';

export interface RaportRecipientPrintViewProps {
  students: Student[];
  school: SchoolIdentity;
}

export const RaportRecipientPrintView: React.FC<RaportRecipientPrintViewProps> = ({
  students,
  school,
}) => {
  const [autoFillParent, setAutoFillParent] = useState<boolean>(true);
  const [zigzagSignature, setZigzagSignature] = useState<boolean>(true);

  const hasSafeLogo = isSafeImageDataUrl(school.schoolLogo);
  const fontClass = `raport-font-${school.raportFont}`;
  const pageWidthClass = school.paperSize === 'F4' ? 'max-w-[215mm]' : 'max-w-[210mm]';
  const pageMinHeightClass = school.paperSize === 'F4' ? 'min-h-[330mm]' : 'min-h-[297mm]';
  const pageSizeCss =
    school.paperSize === 'F4'
      ? '@page { size: 215mm 330mm; margin: 12mm 14mm; }'
      : '@page { size: A4 portrait; margin: 12mm 14mm; }';

  const handleExportPdf = () => {
    if (students.length === 0) return;
    exportRecipientListPdf({
      students,
      school,
      prefillParentName: autoFillParent,
      zigzagSignature,
    });
  };

  return (
    <div className="space-y-6">
      <style>{pageSizeCss}</style>

      {/* Control Panel (no-print) */}
      <section className="no-print rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-text)]">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Daftar Nama Penerima Raport
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Lembar tanda terima pengambilan raport oleh orang tua / wali peserta didik.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={students.length === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] shadow-sm transition hover:bg-[var(--border-default)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Ekspor PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={students.length === 0}
              className="rk-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Cetak Printer
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-6 border-t border-[var(--border-default)] pt-4 text-xs font-medium text-[var(--text-primary)]">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={autoFillParent}
              onChange={(e) => setAutoFillParent(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--primary)]"
            />
            <span>Isi otomatis kolom Penerima Raport dari Nama Orang Tua</span>
          </label>

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={zigzagSignature}
              onChange={(e) => setZigzagSignature(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--primary)]"
            />
            <span>Nomor tanda tangan zig-zag (1. kiri, 2. kanan)</span>
          </label>
        </div>
      </section>

      {/* Empty State */}
      {students.length === 0 ? (
        <div className="no-print rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-12 text-center">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Belum ada data siswa untuk daftar penerima raport.
          </p>
        </div>
      ) : (
        <div className="print-only-container">
          <article
            className={`raport-page mx-auto ${pageWidthClass} ${pageMinHeightClass} ${fontClass} rounded-lg border border-slate-300 bg-white p-[14mm] text-[10.5pt] text-slate-950 shadow-md`}
          >
            {/* Header */}
            <header className="relative mb-5 flex min-h-[14mm] items-center justify-center border-b-2 border-slate-900 pb-3">
              {hasSafeLogo && (
                <img
                  src={school.schoolLogo}
                  alt={`Logo ${school.schoolName}`}
                  className="h-14 w-14 shrink-0 object-contain sm:absolute sm:left-0"
                />
              )}
              <div className="text-center">
                <h1 className="text-[1.15em] font-bold uppercase tracking-wide">
                  DAFTAR NAMA PENERIMA RAPORT
                </h1>
                <p className="text-[0.98em] font-bold uppercase">{school.schoolName}</p>
                <p className="mt-0.5 text-[0.85em] text-slate-700">
                  Kelas {school.className} &middot; Fase {school.fase} &middot; Semester{' '}
                  {school.semester} &middot; Tahun Pelajaran {school.academicYear}
                </p>
              </div>
            </header>

            {/* Table */}
            <table className="w-full border-collapse text-[0.9em]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="w-12 border border-slate-900 px-2 py-2 text-center font-bold">
                    Nomor
                  </th>
                  <th className="w-[32%] border border-slate-900 px-3 py-2 text-left font-bold">
                    Nama Siswa
                  </th>
                  <th className="w-[28%] border border-slate-900 px-3 py-2 text-left font-bold">
                    Penerima Raport
                  </th>
                  <th className="border border-slate-900 px-3 py-2 text-center font-bold">
                    Tanda Tangan
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, idx) => {
                  const rowNum = idx + 1;
                  const recipientName = autoFillParent
                    ? student.parentName ||
                      student.fatherName ||
                      student.motherName ||
                      student.guardianName ||
                      ''
                    : '';
                  const isRightZigzag = zigzagSignature && rowNum % 2 === 0;

                  return (
                    <tr key={student.id}>
                      <td className="border border-slate-900 px-2 py-2.5 text-center font-mono-num">
                        {rowNum}
                      </td>
                      <td className="border border-slate-900 px-3 py-2.5 font-medium">
                        {student.name}
                      </td>
                      <td className="border border-slate-900 px-3 py-2.5">{recipientName}</td>
                      <td className="border border-slate-900 px-3 py-2.5">
                        <div
                          className={`flex w-full items-center ${
                            isRightZigzag ? 'justify-end pr-2' : 'justify-start pl-1'
                          }`}
                        >
                          <span className="font-mono-num text-[0.9em] text-slate-700">
                            {rowNum}. ........................
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Kepala Sekolah & Wali Kelas Signatures */}
            <footer className="raport-keep-together mt-8 grid grid-cols-2 gap-8 px-4 text-[0.92em]">
              <div className="text-center">
                <p>Mengetahui,</p>
                <p>Kepala Sekolah</p>
                <div className="h-16" />
                <p className="font-bold">{school.principalName || '-'}</p>
                <p>NIP. {school.principalNip || '-'}</p>
              </div>

              <div className="text-center">
                <p>
                  {school.reportPlace || school.city || '-'}, {school.reportDate || '-'}
                </p>
                <p>Wali Kelas {school.className}</p>
                <div className="h-16" />
                <p className="font-bold">{school.homeroomTeacher || '-'}</p>
                <p>NIP. {school.homeroomNip || '-'}</p>
              </div>
            </footer>
          </article>
        </div>
      )}
    </div>
  );
};

export default RaportRecipientPrintView;

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { MINISTRY_HEADER_OPTIONS, SCHOOL_TYPE_OPTIONS } from '../data/defaults';
import {
  generateKokurikulerDescription,
  generateSubjectDescription,
  getCapaianLabel,
  getPredicate,
  getPredicateLabel,
  getStudentKokurikulerSummary,
} from '../lib/calculations';
import type {
  KokurikulerActivity,
  KokurikulerState,
  SchoolIdentity,
  Student,
  StudentStats,
  Subject,
} from '../types/raport';
import { isSafeImageDataUrl } from './image';

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

function getPaperFormat(school: SchoolIdentity): 'a4' | [number, number] {
  return school.paperSize === 'F4' ? [215, 330] : 'a4';
}

function getLastY(doc: jsPDF, fallbackY: number): number {
  return (doc as JsPdfWithAutoTable).lastAutoTable?.finalY ?? fallbackY;
}

function detectImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (dataUrl.startsWith('data:image/png')) return 'PNG';
  if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
  return 'JPEG';
}

function safeAddImage(
  doc: jsPDF,
  dataUrl: string | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  if (!isSafeImageDataUrl(dataUrl) || !dataUrl) return false;
  try {
    doc.addImage(dataUrl, detectImageFormat(dataUrl), x, y, w, h);
    return true;
  } catch {
    return false;
  }
}

function sanitizeFilePart(value: string, fallback: string): string {
  const cleaned = (value || fallback).replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

function getSchoolTypeMeta(school: SchoolIdentity) {
  return (
    SCHOOL_TYPE_OPTIONS.find((opt) => opt.key === school.schoolType) ??
    SCHOOL_TYPE_OPTIONS.find((opt) => opt.level === school.level) ??
    SCHOOL_TYPE_OPTIONS[0]
  );
}

function getMinistryMeta(school: SchoolIdentity) {
  return (
    MINISTRY_HEADER_OPTIONS.find((opt) => opt.key === school.ministryHeader) ??
    MINISTRY_HEADER_OPTIONS[0]
  );
}

function formatSchoolAddress(school: SchoolIdentity): string {
  return [school.address, school.village, school.district, school.city, school.province]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(', ');
}

function drawSignatureBlock(
  doc: jsPDF,
  xCenter: number,
  y: number,
  topLabel: string,
  roleLabel: string,
  name: string,
  nip?: string,
  emptyPlaceholder = 'Nama Terang & Tanda Tangan',
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  if (topLabel) {
    doc.text(topLabel, xCenter, y, { align: 'center' });
  }
  doc.text(roleLabel, xCenter, y + 4.5, { align: 'center' });

  const sigY = y + 22;
  if (name && name.trim() && name.trim() !== '-') {
    doc.setFont('helvetica', 'bold');
    doc.text(name.trim(), xCenter, sigY, { align: 'center' });
    if (nip && nip.trim() && nip.trim() !== '-') {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`NIP. ${nip.trim()}`, xCenter, sigY + 4.2, { align: 'center' });
    }
  } else {
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.3);
    doc.line(xCenter - 22, sigY, xCenter + 22, sigY);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(emptyPlaceholder, xCenter, sigY + 4, { align: 'center' });
    doc.setTextColor(15, 23, 42);
  }
}

export interface RaportVisibleCols {
  kkm?: boolean;
  nilai?: boolean;
  predikat?: boolean;
  deskripsi?: boolean;
}

export interface ExportRaportPdfParams {
  students: Student[];
  subjects: Subject[];
  statsMap: Record<string, StudentStats>;
  school: SchoolIdentity;
  kokurikuler?: KokurikulerState;
  visibleCols?: RaportVisibleCols;
  descMode?: 'auto' | 'compact';
  showRank?: boolean;
}

export function exportRaportPdf({
  students,
  subjects,
  statsMap,
  school,
  kokurikuler,
  visibleCols = { kkm: true, nilai: true, predikat: true, deskripsi: true },
  descMode = 'auto',
  showRank = true,
}: ExportRaportPdfParams): void {
  if (students.length === 0) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: getPaperFormat(school),
  });

  const showKkm = visibleCols.kkm !== false;
  const showNilai = visibleCols.nilai !== false;
  const showPredikat = visibleCols.predikat !== false;
  const showDeskripsi = visibleCols.deskripsi !== false;

  students.forEach((student, sIdx) => {
    if (sIdx > 0) doc.addPage();

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const marginX = 14;
    const contentW = pageW - marginX * 2;
    const stat = statsMap[student.id];

    // --- HALAMAN 1 ---
    safeAddImage(doc, school.schoolLogo, marginX, 10, 14, 14);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('LAPORAN HASIL BELAJAR (RAPORT)', pageW / 2, 17, { align: 'center' });

    // Identitas 2 kolom
    const idY = 27;
    doc.setFontSize(9);
    const leftRows: Array<[string, string]> = [
      ['Nama Peserta Didik', student.name || '-'],
      ['NISN / NIS', `${student.nisn || '-'} / ${student.nis || '-'}`],
      ['Nama Sekolah', school.schoolName || '-'],
      ['Alamat Sekolah', formatSchoolAddress(school) || '-'],
    ];
    const rightRows: Array<[string, string]> = [
      ['Kelas', school.className || '-'],
      ['Fase', `Fase ${school.fase}`],
      ['Semester', school.semester],
      ['Tahun Pelajaran', school.academicYear || '-'],
    ];

    const leftX = marginX;
    const rightX = marginX + contentW * 0.58;
    leftRows.forEach(([label, val], idx) => {
      const y = idY + idx * 5;
      doc.setFont('helvetica', 'normal');
      doc.text(label, leftX, y);
      doc.text(':', leftX + 34, y);
      doc.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
      const wrapped = doc.splitTextToSize(val, contentW * 0.55 - 38);
      doc.text(wrapped[0] || '-', leftX + 37, y);
    });
    rightRows.forEach(([label, val], idx) => {
      const y = idY + idx * 5;
      doc.setFont('helvetica', 'normal');
      doc.text(label, rightX, y);
      doc.text(':', rightX + 28, y);
      doc.setFont('helvetica', 'normal');
      doc.text(val, rightX + 31, y);
    });

    const dividerY = idY + 21;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.line(marginX, dividerY, pageW - marginX, dividerY);

    // A. INTRAKURIKULER
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('A. INTRAKURIKULER', marginX, dividerY + 6);

    const headRow: string[] = ['No', 'Mata Pelajaran'];
    if (showKkm) headRow.push('KKM');
    if (showNilai) headRow.push('Nilai Akhir');
    if (showPredikat) headRow.push('Predikat');
    if (showDeskripsi) headRow.push('Capaian Kompetensi');

    const bodyRows = subjects.map((sub, idx) => {
      const score = student.grades[sub.id];
      const hasScore = typeof score === 'number' && Number.isFinite(score);
      const pred = getPredicate(score, sub.kkm);
      const desc = generateSubjectDescription(student, sub, score, descMode);
      const descText = [desc.highest, desc.lowest].filter(Boolean).join('\n');

      const row: Array<string | number> = [idx + 1, sub.name];
      if (showKkm) row.push(sub.kkm);
      if (showNilai) row.push(hasScore ? score : '–');
      if (showPredikat) row.push(pred);
      if (showDeskripsi) row.push(descText || '-');
      return row;
    });

    const nilaiColIdx = showKkm ? 3 : 2;
    const footRows: Array<Array<{ content: string; colSpan?: number; styles?: Record<string, unknown> }>> = [];
    if (showNilai) {
      const totalRow: Array<{ content: string; colSpan?: number; styles?: Record<string, unknown> }> = [
        { content: 'Jumlah Nilai', colSpan: showKkm ? 3 : 2, styles: { halign: 'right', fontStyle: 'bold' } },
        {
          content: stat && stat.gradedCount > 0 ? String(stat.totalScore) : '–',
          styles: { halign: 'center', fontStyle: 'bold' },
        },
      ];
      if (showPredikat) totalRow.push({ content: '', styles: { halign: 'center' } });
      if (showDeskripsi) {
        totalRow.push({
          content: stat && stat.gradedCount > 0 ? `dari ${stat.gradedCount} mata pelajaran dinilai` : '',
          styles: { halign: 'left', fontStyle: 'normal' },
        });
      }
      footRows.push(totalRow);

      const avgRow: Array<{ content: string; colSpan?: number; styles?: Record<string, unknown> }> = [
        { content: 'Rata-Rata', colSpan: showKkm ? 3 : 2, styles: { halign: 'right', fontStyle: 'bold' } },
        {
          content: stat && stat.gradedCount > 0 ? stat.average.toFixed(2) : '–',
          styles: { halign: 'center', fontStyle: 'bold' },
        },
      ];
      if (showPredikat) {
        avgRow.push({
          content: stat && stat.gradedCount > 0 ? stat.overallPredicate : '–',
          styles: { halign: 'center', fontStyle: 'bold' },
        });
      }
      if (showDeskripsi) {
        const predLabel = stat ? getPredicateLabel(stat.overallPredicate) : 'Belum Dinilai';
        const rankText =
          showRank && stat && stat.gradedCount > 0
            ? ` · Peringkat ke-${stat.rank} dari ${students.length} siswa`
            : '';
        avgRow.push({
          content: `${predLabel}${rankText}`,
          styles: { halign: 'left', fontStyle: 'normal' },
        });
      }
      footRows.push(avgRow);
    }

    const colStyles: Record<number, Record<string, unknown>> = {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: showDeskripsi ? 38 : 'auto' },
    };
    let cIdx = 2;
    if (showKkm) {
      colStyles[cIdx++] = { cellWidth: 12, halign: 'center' };
    }
    if (showNilai) {
      colStyles[cIdx++] = { cellWidth: 16, halign: 'center', fontStyle: 'bold' };
    }
    if (showPredikat) {
      colStyles[cIdx++] = { cellWidth: 15, halign: 'center', fontStyle: 'bold' };
    }
    if (showDeskripsi) {
      colStyles[cIdx] = { cellWidth: 'auto', halign: 'left' };
    }

    autoTable(doc, {
      startY: dividerY + 9,
      margin: { left: marginX, right: marginX },
      head: [headRow],
      body: bodyRows,
      foot: footRows,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 2.2,
        textColor: [15, 23, 42],
        lineColor: [148, 163, 184],
        lineWidth: 0.2,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'center',
      },
      footStyles: {
        fillColor: [248, 250, 252],
        textColor: [15, 23, 42],
      },
      columnStyles: colStyles,
      didParseCell: (data) => {
        if (data.section === 'body' && showNilai && data.column.index === nilaiColIdx) {
          const sub = subjects[data.row.index];
          const score = sub ? student.grades[sub.id] : undefined;
          if (typeof score === 'number' && sub && score < sub.kkm) {
            data.cell.styles.textColor = [185, 28, 28];
          }
        }
      },
    });

    // --- HALAMAN 2 ---
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `${student.name} · NIS/NISN: ${student.nis || '-'}/${student.nisn || '-'}`,
      marginX,
      14,
    );
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Kelas ${school.className} · Fase ${school.fase} · Semester ${school.semester} ${school.academicYear}`,
      pageW - marginX,
      14,
      { align: 'right' },
    );
    doc.setDrawColor(203, 213, 225);
    doc.line(marginX, 16.5, pageW - marginX, 16.5);

    let curY = 22;

    // B. EKSTRAKURIKULER
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('B. EKSTRAKURIKULER', marginX, curY);
    const ekskulRows =
      student.extracurriculars.length > 0
        ? student.extracurriculars.map((ek, idx) => [
            idx + 1,
            ek.name || '-',
            ek.predicate || '-',
            ek.description || '-',
          ])
        : [['1', '-', '-', 'Belum mengikuti kegiatan ekstrakurikuler.']];

    autoTable(doc, {
      startY: curY + 2.5,
      margin: { left: marginX, right: marginX },
      head: [['No', 'Kegiatan Ekstrakurikuler', 'Predikat', 'Keterangan']],
      body: ekskulRows,
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 2.2, textColor: [15, 23, 42], lineColor: [148, 163, 184], lineWidth: 0.2 },
      headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 45 },
        2: { cellWidth: 26, halign: 'center' },
        3: { cellWidth: 'auto' },
      },
    });
    curY = getLastY(doc, curY + 20) + 6;

    // C. KOKURIKULER (opsional)
    const kokuItems =
      school.showKokurikulerInRaport && kokurikuler
        ? getStudentKokurikulerSummary({ student, school, kokurikuler })
        : [];
    if (school.showKokurikulerInRaport && kokuItems.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('C. KOKURIKULER', marginX, curY);
      autoTable(doc, {
        startY: curY + 2.5,
        margin: { left: marginX, right: marginX },
        head: [['No', 'Kegiatan / Tema', 'Deskripsi Capaian']],
        body: kokuItems.map((item, idx) => [
          idx + 1,
          `${item.kegiatan}${item.tema ? `\nTema: ${item.tema}` : ''}`,
          item.deskripsi,
        ]),
        theme: 'grid',
        styles: { fontSize: 8.5, cellPadding: 2.2, textColor: [15, 23, 42], lineColor: [148, 163, 184], lineWidth: 0.2 },
        headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', halign: 'center' },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 52 },
          2: { cellWidth: 'auto' },
        },
      });
      curY = getLastY(doc, curY + 20) + 6;
    }

    // KETIDAKHADIRAN
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('KETIDAKHADIRAN', marginX, curY);
    autoTable(doc, {
      startY: curY + 2.5,
      margin: { left: marginX, right: marginX },
      tableWidth: 95,
      body: [
        ['Sakit', `${student.attendance.sakit} hari`],
        ['Izin', `${student.attendance.izin} hari`],
        ['Tanpa Keterangan (Alpha)', `${student.attendance.alpha} hari`],
      ],
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 2, textColor: [15, 23, 42], lineColor: [148, 163, 184], lineWidth: 0.2 },
      columnStyles: {
        0: { cellWidth: 62 },
        1: { cellWidth: 33, halign: 'center' },
      },
    });
    curY = getLastY(doc, curY + 22) + 6;

    // CATATAN WALI KELAS
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('CATATAN WALI KELAS', marginX, curY);
    const noteText =
      student.teacherNote?.trim() ||
      'Terus tingkatkan semangat belajar dan kedisiplinan di sekolah.';
    const noteLines = doc.splitTextToSize(noteText, contentW - 6);
    const noteBoxH = Math.max(14, noteLines.length * 4.5 + 5);
    doc.setDrawColor(148, 163, 184);
    doc.rect(marginX, curY + 2, contentW, noteBoxH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(noteLines, marginX + 3, curY + 7);
    curY += noteBoxH + 7;

    // TANGGAPAN ORANG TUA / WALI MURID
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('TANGGAPAN ORANG TUA / WALI MURID', marginX, curY);
    doc.setDrawColor(148, 163, 184);
    doc.rect(marginX, curY + 2, contentW, 16);
    curY += 23;

    // KEPUTUSAN HASIL BELAJAR
    const passedAllKkm = !stat || stat.belowKkmCount === 0;
    const defaultDecision =
      school.semester === 'Genap'
        ? passedAllKkm
          ? `Berdasarkan pencapaian seluruh kompetensi, peserta didik dinyatakan NAIK KELAS / LULUS.`
          : `Berdasarkan pencapaian kompetensi, peserta didik memerlukan pendampingan khusus untuk ketuntasan belajar.`
        : passedAllKkm
          ? `Peserta didik telah menuntaskan seluruh capaian pembelajaran pada Semester ${school.semester}.`
          : `Peserta didik perlu meningkatkan capaian pada ${stat?.belowKkmCount ?? 0} mata pelajaran yang belum mencapai KKM.`;
    const decisionText = student.promotionDecision?.trim() || defaultDecision;
    const decLines = doc.splitTextToSize(decisionText, contentW - 6);
    const decBoxH = Math.max(13, decLines.length * 4.5 + 5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('KEPUTUSAN HASIL BELAJAR', marginX, curY);
    doc.setDrawColor(148, 163, 184);
    doc.rect(marginX, curY + 2, contentW, decBoxH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(decLines, marginX + 3, curY + 7);
    curY += decBoxH + 8;

    // 3 BLOK TANDA TANGAN
    if (curY + 52 > pageH - 10) {
      doc.addPage();
      curY = 20;
    }
    const parentDisplay =
      student.parentName?.trim() ||
      student.fatherName?.trim() ||
      student.motherName?.trim() ||
      student.guardianName?.trim() ||
      '';
    const placeDate = `${school.reportPlace || school.city || '-'}, ${school.reportDate || '-'}`;

    drawSignatureBlock(
      doc,
      marginX + contentW * 0.22,
      curY,
      'Mengetahui,',
      'Orang Tua / Wali',
      parentDisplay,
    );
    drawSignatureBlock(
      doc,
      marginX + contentW * 0.78,
      curY,
      placeDate,
      'Wali Kelas',
      school.homeroomTeacher,
      school.homeroomNip,
    );
    drawSignatureBlock(
      doc,
      pageW / 2,
      curY + 30,
      'Mengetahui,',
      'Kepala Sekolah',
      school.principalName,
      school.principalNip,
    );
  });

  const safeClass = sanitizeFilePart(school.className, 'Kelas');
  const fileName =
    students.length === 1
      ? `Raport_${sanitizeFilePart(students[0].name, 'Siswa')}_${safeClass}.pdf`
      : `Raport_Kelas_${safeClass}_${school.semester}.pdf`;
  doc.save(fileName);
}

export interface ExportSampulPdfParams {
  students: Student[];
  school: SchoolIdentity;
  logoMode?: 'tutwuri' | 'school';
}

export function exportSampulPdf({
  students,
  school,
  logoMode = 'school',
}: ExportSampulPdfParams): void {
  if (students.length === 0) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: getPaperFormat(school),
  });

  const schoolType = getSchoolTypeMeta(school);
  const ministry = getMinistryMeta(school);

  students.forEach((student, idx) => {
    if (idx > 0) doc.addPage();

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();

    // Outer decorative border
    doc.setDrawColor(30, 41, 59);
    doc.setLineWidth(0.6);
    doc.rect(12, 12, pageW - 24, pageH - 24);
    doc.setLineWidth(0.2);
    doc.rect(14, 14, pageW - 28, pageH - 28);

    // Logo
    const logoSize = 32;
    const logoX = (pageW - logoSize) / 2;
    const logoY = 34;
    const drewSchoolLogo =
      logoMode === 'school' && safeAddImage(doc, school.schoolLogo, logoX, logoY, logoSize, logoSize);

    if (!drewSchoolLogo) {
      // Clean vector crest placeholder for Tut Wuri Handayani
      doc.setDrawColor(30, 58, 138);
      doc.setLineWidth(0.8);
      doc.circle(pageW / 2, logoY + logoSize / 2, 15);
      doc.setLineWidth(0.3);
      doc.circle(pageW / 2, logoY + logoSize / 2, 12.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(30, 58, 138);
      doc.text('TUT WURI', pageW / 2, logoY + logoSize / 2 - 1.5, { align: 'center' });
      doc.text('HANDAYANI', pageW / 2, logoY + logoSize / 2 + 3, { align: 'center' });
    }

    // 4-line title
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text('R A P O R', pageW / 2, 86, { align: 'center' });
    doc.setFontSize(14.5);
    doc.text('PESERTA DIDIK', pageW / 2, 95, { align: 'center' });
    doc.text(schoolType.title, pageW / 2, 104, { align: 'center' });
    doc.text(schoolType.abbr, pageW / 2, 113, { align: 'center' });

    // Kotak Nama & NISN/NIS (174mm wide)
    const boxW = Math.min(174, pageW - 36);
    const boxX = (pageW - boxW) / 2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text('Nama Peserta Didik :', pageW / 2, 148, { align: 'center' });
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.45);
    doc.rect(boxX, 152, boxW, 13);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(student.name || '-', pageW / 2, 160.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text('NISN / NIS', pageW / 2, 178, { align: 'center' });
    doc.rect(boxX, 182, boxW, 13);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(`${student.nisn || '-'} / ${student.nis || '-'}`, pageW / 2, 190.5, {
      align: 'center',
    });

    // Footer Kementerian
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.text(ministry.line1, pageW / 2, pageH - 34, { align: 'center' });
    doc.text(ministry.line2, pageW / 2, pageH - 27, { align: 'center' });
  });

  const safeClass = sanitizeFilePart(school.className, 'Kelas');
  doc.save(`Sampul_Raport_${safeClass}.pdf`);
}

export interface ExportIdentitasPdfParams {
  students: Student[];
  school: SchoolIdentity;
  showPhotoFrame?: boolean;
}

export function exportIdentitasPdf({
  students,
  school,
  showPhotoFrame = true,
}: ExportIdentitasPdfParams): void {
  if (students.length === 0) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: getPaperFormat(school),
  });

  students.forEach((student, idx) => {
    if (idx > 0) doc.addPage();

    const pageW = doc.internal.pageSize.getWidth();
    const marginX = 16;

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('IDENTITAS PESERTA DIDIK', pageW / 2, 18, { align: 'center' });

    const rows: Array<[string, string, string]> = [
      ['Nama Lengkap Peserta Didik', ':', student.name || '-'],
      ['Nama Panggilan', ':', student.nickname || '-'],
      ['NISN / NIS', ':', `${student.nisn || '-'} / ${student.nis || '-'}`],
      [
        'Tempat, Tanggal Lahir',
        ':',
        [student.birthPlace, student.birthDate].filter(Boolean).join(', ') || '-',
      ],
      ['Jenis Kelamin', ':', student.gender === 'P' ? 'Perempuan' : 'Laki-laki'],
      ['Agama', ':', student.religion || '-'],
      ['Pendidikan Sebelumnya', ':', student.previousEducation || '-'],
      ['Alamat Peserta Didik', ':', student.address || '-'],
      ['Nama Orang Tua', '', ''],
      ['   a. Ayah', ':', student.fatherName || '-'],
      ['   b. Ibu', ':', student.motherName || '-'],
      ['Pekerjaan Orang Tua', '', ''],
      ['   a. Ayah', ':', student.fatherJob || '-'],
      ['   b. Ibu', ':', student.motherJob || '-'],
      ['Alamat Orang Tua', '', ''],
      ['   a. Jalan', ':', student.parentStreet || '-'],
      ['   b. Kelurahan / Desa', ':', student.parentVillage || '-'],
      ['   c. Kecamatan', ':', student.parentDistrict || '-'],
      ['   d. Kabupaten / Kota', ':', student.parentCity || '-'],
      ['   e. Provinsi', ':', student.parentProvince || '-'],
      ['Wali Peserta Didik', '', ''],
      ['   a. Nama Wali', ':', student.guardianName || '-'],
      ['   b. Pekerjaan Wali', ':', student.guardianJob || '-'],
      ['   c. Alamat Wali', ':', student.guardianAddress || '-'],
    ];

    autoTable(doc, {
      startY: 25,
      margin: { left: marginX, right: marginX },
      body: rows,
      theme: 'plain',
      styles: {
        font: 'helvetica',
        fontSize: 9.5,
        cellPadding: 1.6,
        textColor: [15, 23, 42],
      },
      columnStyles: {
        0: { cellWidth: 56 },
        1: { cellWidth: 5, halign: 'center' },
        2: { cellWidth: 'auto' },
      },
      didParseCell: (data) => {
        const rawRow = data.row.raw;
        const label = Array.isArray(rawRow) ? String(rawRow[0] ?? '') : '';
        if (
          label === 'Nama Orang Tua' ||
          label === 'Pekerjaan Orang Tua' ||
          label === 'Alamat Orang Tua' ||
          label === 'Wali Peserta Didik'
        ) {
          data.cell.styles.fontStyle = 'bold';
        }
      },
    });

    const afterY = getLastY(doc, 190) + 10;
    const rightEdge = pageW - marginX;

    // Pas Foto 3x4 (27mm x 36mm) + Tanda Tangan Kepala Sekolah di kanan
    const sigCenterX = rightEdge - 28;
    const photoX = sigCenterX - 62;
    const photoW = 27;
    const photoH = 36;

    const hasPhoto = safeAddImage(doc, student.photo, photoX, afterY, photoW, photoH);
    if (hasPhoto) {
      doc.setDrawColor(100, 116, 139);
      doc.setLineWidth(0.3);
      doc.rect(photoX, afterY, photoW, photoH);
    } else if (showPhotoFrame) {
      doc.setDrawColor(100, 116, 139);
      doc.setLineWidth(0.3);
      doc.rect(photoX, afterY, photoW, photoH);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('Pas Foto', photoX + photoW / 2, afterY + photoH / 2 - 1.5, { align: 'center' });
      doc.text('3 x 4', photoX + photoW / 2, afterY + photoH / 2 + 3, { align: 'center' });
      doc.setTextColor(15, 23, 42);
    }

    const placeDate = `${school.reportPlace || school.city || '-'}, ${school.reportDate || '-'}`;
    drawSignatureBlock(
      doc,
      sigCenterX,
      afterY + 2,
      placeDate,
      'Kepala Sekolah',
      school.principalName,
      school.principalNip,
    );
  });

  const safeClass = sanitizeFilePart(school.className, 'Kelas');
  doc.save(`Identitas_Peserta_Didik_${safeClass}.pdf`);
}

export interface ExportKokurikulerPdfParams {
  students: Student[];
  school: SchoolIdentity;
  kokurikuler: KokurikulerState;
  activities?: KokurikulerActivity[];
}

export function exportKokurikulerPdf({
  students,
  school,
  kokurikuler,
  activities,
}: ExportKokurikulerPdfParams): void {
  if (students.length === 0) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: getPaperFormat(school),
  });

  const activeActivities =
    activities && activities.length > 0 ? activities : kokurikuler.activities;
  const dimMap = new Map(kokurikuler.dimensions.map((d) => [d.id, d]));

  students.forEach((student, sIdx) => {
    if (sIdx > 0) doc.addPage();

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const marginX = 14;
    const contentW = pageW - marginX * 2;

    safeAddImage(doc, school.schoolLogo, marginX, 10, 13, 13);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.text('LAPORAN CAPAIAN KOKURIKULER', pageW / 2, 16.5, { align: 'center' });

    // Identitas 2 kolom
    const idY = 26;
    doc.setFontSize(9);
    const leftRows: Array<[string, string]> = [
      ['Nama Peserta Didik', student.name || '-'],
      ['NISN / NIS', `${student.nisn || '-'} / ${student.nis || '-'}`],
      ['Nama Sekolah', school.schoolName || '-'],
    ];
    const rightRows: Array<[string, string]> = [
      ['Kelas / Fase', `${school.className || '-'} / Fase ${school.fase}`],
      ['Semester', school.semester],
      ['Tahun Pelajaran', school.academicYear || '-'],
    ];

    leftRows.forEach(([label, val], idx) => {
      const y = idY + idx * 5;
      doc.setFont('helvetica', 'normal');
      doc.text(label, marginX, y);
      doc.text(':', marginX + 34, y);
      doc.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
      doc.text(val, marginX + 37, y);
    });
    const rightX = marginX + contentW * 0.58;
    rightRows.forEach(([label, val], idx) => {
      const y = idY + idx * 5;
      doc.setFont('helvetica', 'normal');
      doc.text(label, rightX, y);
      doc.text(':', rightX + 28, y);
      doc.text(val, rightX + 31, y);
    });

    let curY = idY + 18;
    doc.setDrawColor(203, 213, 225);
    doc.line(marginX, curY - 2, pageW - marginX, curY - 2);

    if (activeActivities.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9.5);
      doc.text('Belum ada kegiatan kokurikuler yang tercatat.', marginX, curY + 6);
      curY += 16;
    } else {
      activeActivities.forEach((keg, kIdx) => {
        if (curY > pageH - 70) {
          doc.addPage();
          curY = 18;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text(`${kIdx + 1}. ${keg.namaKegiatan}`, marginX, curY + 3);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.text(
          `Tema: ${keg.tema || '-'} · Guru Penilai: ${keg.guruPenilai || school.homeroomTeacher || '-'}`,
          marginX,
          curY + 7.5,
        );

        const assessments = kokurikuler.assessments.filter(
          (a) => a.studentId === student.id && a.kegiatanId === keg.id,
        );
        const tableRows =
          assessments.length > 0
            ? assessments.map((a, idx) => {
                const dim = dimMap.get(a.dimensiId);
                const code = a.capaian === 'SB' ? 'SAB' : a.capaian;
                return [
                  idx + 1,
                  dim?.name || a.dimensiId,
                  `${code} (${getCapaianLabel(a.capaian)})`,
                  a.catatan || '-',
                ];
              })
            : [['1', '-', '-', 'Belum ada penilaian dimensi untuk kegiatan ini.']];

        autoTable(doc, {
          startY: curY + 10,
          margin: { left: marginX, right: marginX },
          head: [['No', 'Dimensi Profil Lulusan', 'Capaian', 'Catatan']],
          body: tableRows,
          theme: 'grid',
          styles: { fontSize: 8.5, cellPadding: 2, textColor: [15, 23, 42], lineColor: [148, 163, 184], lineWidth: 0.2 },
          headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', halign: 'center' },
          columnStyles: {
            0: { cellWidth: 9, halign: 'center' },
            1: { cellWidth: 52 },
            2: { cellWidth: 42, halign: 'center' },
            3: { cellWidth: 'auto' },
          },
        });

        curY = getLastY(doc, curY + 25) + 3;

        const customDesc = kokurikuler.descriptions.find(
          (d) => d.studentId === student.id && d.kegiatanId === keg.id,
        );
        const descText =
          customDesc?.deskripsiFinal?.trim() ||
          generateKokurikulerDescription({
            student,
            kegiatan: keg,
            dimensiList: kokurikuler.dimensions,
            penilaianList: kokurikuler.assessments,
          }) ||
          '-';

        const descLines = doc.splitTextToSize(`Deskripsi Capaian: ${descText}`, contentW - 6);
        const boxH = Math.max(11, descLines.length * 4.2 + 4);
        doc.setDrawColor(203, 213, 225);
        doc.rect(marginX, curY, contentW, boxH);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.text(descLines, marginX + 3, curY + 5);
        curY += boxH + 6;
      });
    }

    // Legenda BB/MB/BSH/SAB
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Keterangan Capaian: BB = Belum Berkembang | MB = Mulai Berkembang | BSH = Berkembang Sesuai Harapan | SAB = Sangat Berkembang',
      marginX,
      curY,
    );
    doc.setTextColor(15, 23, 42);
    curY += 8;

    if (curY + 52 > pageH - 10) {
      doc.addPage();
      curY = 20;
    }

    const parentDisplay =
      student.parentName?.trim() ||
      student.fatherName?.trim() ||
      student.motherName?.trim() ||
      student.guardianName?.trim() ||
      '';
    const placeDate = `${school.reportPlace || school.city || '-'}, ${school.reportDate || '-'}`;

    drawSignatureBlock(
      doc,
      marginX + contentW * 0.22,
      curY,
      'Mengetahui,',
      'Orang Tua / Wali',
      parentDisplay,
    );
    drawSignatureBlock(
      doc,
      marginX + contentW * 0.78,
      curY,
      placeDate,
      'Wali Kelas',
      school.homeroomTeacher,
      school.homeroomNip,
    );
    drawSignatureBlock(
      doc,
      pageW / 2,
      curY + 30,
      'Mengetahui,',
      'Kepala Sekolah',
      school.principalName,
      school.principalNip,
    );
  });

  const safeClass = sanitizeFilePart(school.className, 'Kelas');
  doc.save(`Raport_Kokurikuler_${safeClass}_${school.semester}.pdf`);
}

export interface CertificatePdfItem {
  student: Student;
  stats: StudentStats;
}

export interface ExportCertificatePdfParams {
  items: CertificatePdfItem[];
  school: SchoolIdentity;
  title?: string;
  subtitle?: string;
  showAverage?: boolean;
  templateId?: string;
}

function getCertificatePalette(templateId?: string): {
  primary: [number, number, number];
  accent: [number, number, number];
} {
  switch (templateId) {
    case 'royal-blue':
    case 'biru':
      return { primary: [30, 58, 138], accent: [59, 130, 246] };
    case 'emerald-merdeka':
    case 'zamrud':
      return { primary: [6, 95, 70], accent: [16, 185, 129] };
    case 'minimal-ink':
    case 'minimalis':
      return { primary: [15, 23, 42], accent: [100, 116, 139] };
    case 'classic-gold':
    case 'emas':
    default:
      return { primary: [146, 64, 14], accent: [217, 119, 6] };
  }
}

export function exportCertificatePdf({
  items,
  school,
  title = 'PIAGAM PENGHARGAAN',
  subtitle = 'Diberikan sebagai bentuk apresiasi atas prestasi akademik peserta didik',
  showAverage = true,
  templateId = 'classic-gold',
}: ExportCertificatePdfParams): void {
  if (items.length === 0) return;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const palette = getCertificatePalette(templateId);

  items.forEach(({ student, stats }, idx) => {
    if (idx > 0) doc.addPage();

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();

    // Outer & inner borders
    doc.setDrawColor(...palette.primary);
    doc.setLineWidth(1.2);
    doc.rect(10, 10, pageW - 20, pageH - 20);
    doc.setDrawColor(...palette.accent);
    doc.setLineWidth(0.4);
    doc.rect(13.5, 13.5, pageW - 27, pageH - 27);

    // Corner accents
    const cLen = 10;
    doc.setLineWidth(1.4);
    doc.setDrawColor(...palette.primary);
    // Top-left
    doc.line(10, 10 + cLen, 10, 10);
    doc.line(10, 10, 10 + cLen, 10);
    // Top-right
    doc.line(pageW - 10 - cLen, 10, pageW - 10, 10);
    doc.line(pageW - 10, 10, pageW - 10, 10 + cLen);
    // Bottom-left
    doc.line(10, pageH - 10 - cLen, 10, pageH - 10);
    doc.line(10, pageH - 10, 10 + cLen, pageH - 10);
    // Bottom-right
    doc.line(pageW - 10 - cLen, pageH - 10, pageW - 10, pageH - 10);
    doc.line(pageW - 10, pageH - 10 - cLen, pageW - 10, pageH - 10);

    // Logo
    safeAddImage(doc, school.schoolLogo, pageW / 2 - 10, 19, 20, 20);

    doc.setTextColor(...palette.primary);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text(title.toUpperCase(), pageW / 2, 48, { align: 'center' });

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.text(subtitle, pageW / 2, 56, { align: 'center' });

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.text('Diberikan kepada:', pageW / 2, 70, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text(student.name || '-', pageW / 2, 82, { align: 'center' });

    doc.setDrawColor(...palette.accent);
    doc.setLineWidth(0.5);
    doc.line(pageW / 2 - 55, 85, pageW / 2 + 55, 85);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `NISN: ${student.nisn || '-'}  |  NIS: ${student.nis || '-'}  |  Kelas ${school.className || '-'}`,
      pageW / 2,
      92,
      { align: 'center' },
    );

    // Rank badge
    const predLabel = getPredicateLabel(stats.overallPredicate);
    const badgeText = `${predLabel} · Peringkat ke-${stats.rank} dari ${items.length} Siswa`;
    doc.setFillColor(...palette.primary);
    doc.roundedRect(pageW / 2 - 58, 99, 116, 10, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(badgeText, pageW / 2, 105.5, { align: 'center' });

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    const avgLine = showAverage
      ? `Dengan Rata-Rata Nilai ${stats.average.toFixed(2)} pada Semester ${school.semester} Tahun Pelajaran ${school.academicYear}`
      : `Pada Semester ${school.semester} Tahun Pelajaran ${school.academicYear}`;
    doc.text(avgLine, pageW / 2, 119, { align: 'center' });
    doc.text(school.schoolName || '-', pageW / 2, 125.5, { align: 'center' });

    const placeDate = `${school.reportPlace || school.city || '-'}, ${school.reportDate || '-'}`;
    drawSignatureBlock(
      doc,
      pageW * 0.26,
      142,
      'Mengetahui,',
      'Kepala Sekolah',
      school.principalName,
      school.principalNip,
    );
    drawSignatureBlock(
      doc,
      pageW * 0.74,
      142,
      placeDate,
      'Wali Kelas',
      school.homeroomTeacher,
      school.homeroomNip,
    );
  });

  const safeClass = sanitizeFilePart(school.className, 'Kelas');
  doc.save(`Sertifikat_Prestasi_${safeClass}.pdf`);
}

export interface ExportRecipientListPdfParams {
  students: Student[];
  school: SchoolIdentity;
  prefillParentName?: boolean;
  zigzagSignature?: boolean;
}

export function exportRecipientListPdf({
  students,
  school,
  prefillParentName = true,
  zigzagSignature = true,
}: ExportRecipientListPdfParams): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const marginX = 14;

  safeAddImage(doc, school.schoolLogo, marginX, 10, 13, 13);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.text('DAFTAR NAMA PENERIMA RAPORT', pageW / 2, 15.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `${school.schoolName || '-'} · Kelas ${school.className || '-'} · Semester ${school.semester} · Tahun Pelajaran ${school.academicYear || '-'}`,
    pageW / 2,
    21.5,
    { align: 'center' },
  );

  const rows = students.map((s, idx) => {
    const parent = prefillParentName
      ? s.parentName?.trim() ||
        s.fatherName?.trim() ||
        s.motherName?.trim() ||
        s.guardianName?.trim() ||
        ''
      : '';
    const sigText = zigzagSignature
      ? idx % 2 === 0
        ? `${idx + 1}. ................`
        : `                ${idx + 1}. ................`
      : `${idx + 1}. ................`;
    return [
      idx + 1,
      `${s.nis || '-'} / ${s.nisn || '-'}`,
      s.name || '-',
      parent,
      '',
      sigText,
    ];
  });

  autoTable(doc, {
    startY: 27,
    margin: { left: marginX, right: marginX },
    head: [['No', 'NIS / NISN', 'Nama Peserta Didik', 'Nama Orang Tua / Wali', 'Tanggal Terima', 'Tanda Tangan']],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.6,
      textColor: [15, 23, 42],
      lineColor: [148, 163, 184],
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 32, halign: 'center' },
      2: { cellWidth: 44 },
      3: { cellWidth: 38 },
      4: { cellWidth: 24, halign: 'center' },
      5: { cellWidth: 35 },
    },
  });

  const afterY = getLastY(doc, 120) + 10;
  const pageH = doc.internal.pageSize.getHeight();
  const sigY = afterY + 36 > pageH - 10 ? (doc.addPage(), 20) : afterY;
  const placeDate = `${school.reportPlace || school.city || '-'}, ${school.reportDate || '-'}`;

  drawSignatureBlock(
    doc,
    pageW * 0.25,
    sigY,
    'Mengetahui,',
    'Kepala Sekolah',
    school.principalName,
    school.principalNip,
  );
  drawSignatureBlock(
    doc,
    pageW * 0.75,
    sigY,
    placeDate,
    'Wali Kelas',
    school.homeroomTeacher,
    school.homeroomNip,
  );

  const safeClass = sanitizeFilePart(school.className, 'Kelas');
  doc.save(`Daftar_Penerima_Raport_${safeClass}_${school.semester}.pdf`);
}

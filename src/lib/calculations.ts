import type {
  KokurikulerActivity,
  KokurikulerAssessment,
  KokurikulerCapaian,
  KokurikulerDimension,
  KokurikulerState,
  ReadinessBreakdown,
  ReadinessIndicator,
  SchoolIdentity,
  Student,
  StudentStats,
  Subject,
} from '../types/raport';

export function computeSubjectFinalScore(student: Student, subject: Subject): number | null {
  const tpMap = student.tpGrades[subject.id] ?? {};
  const tpValues = subject.tps
    .map((tp) => tpMap[tp.id])
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

  const uts = student.utsGrades[subject.id];
  const uas = student.uasGrades[subject.id];
  const hasUts = typeof uts === 'number' && Number.isFinite(uts);
  const hasUas = typeof uas === 'number' && Number.isFinite(uas);

  const components: number[] = [];
  if (tpValues.length > 0) {
    const tpAvg = tpValues.reduce((a, b) => a + b, 0) / tpValues.length;
    components.push(tpAvg);
  }
  if (hasUts) components.push(uts);
  if (hasUas) components.push(uas);

  if (components.length > 0) {
    const avg = components.reduce((a, b) => a + b, 0) / components.length;
    return Math.round(avg);
  }

  const direct = student.grades[subject.id];
  if (typeof direct === 'number' && Number.isFinite(direct)) {
    return Math.round(direct);
  }

  return null;
}

export function getPredicate(score: number | undefined, kkm: number): 'A' | 'B' | 'C' | 'D' | '–' {
  if (typeof score !== 'number' || !Number.isFinite(score)) return '–';
  if (score < kkm) return 'D';
  const interval = (100 - kkm) / 3;
  if (score >= 100 - interval) return 'A';
  if (score >= kkm + interval) return 'B';
  return 'C';
}

export function getPredicateLabel(pred: 'A' | 'B' | 'C' | 'D' | '–'): string {
  switch (pred) {
    case 'A':
      return 'Sangat Baik';
    case 'B':
      return 'Baik';
    case 'C':
      return 'Cukup';
    case 'D':
      return 'Perlu Bimbingan';
    default:
      return 'Belum Dinilai';
  }
}

export function generateSubjectDescription(
  student: Student,
  subject: Subject,
  finalScore: number | undefined,
  mode: 'auto' | 'compact' = 'auto',
): { highest: string; lowest: string } {
  const customRaw = student.customDescriptions?.[subject.id]?.trim();
  if (customRaw) {
    const lines = customRaw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    return {
      highest: lines[0] ?? '',
      lowest: mode === 'auto' ? lines.slice(1).join(' ') : '',
    };
  }

  if (typeof finalScore !== 'number' || !Number.isFinite(finalScore)) {
    return {
      highest: 'Nilai mata pelajaran ini belum diinput.',
      lowest: '',
    };
  }

  const callName =
    student.nickname?.trim() || student.name.trim().split(/\s+/)[0] || student.name;

  const tpMap = student.tpGrades[subject.id] ?? {};
  const scoredTps = subject.tps
    .map((tp) => ({ tp, score: tpMap[tp.id] }))
    .filter((item): item is { tp: Subject['tps'][number]; score: number } =>
      typeof item.score === 'number' && Number.isFinite(item.score),
    );

  if (scoredTps.length === 0) {
    const pred = getPredicate(finalScore, subject.kkm);
    if (pred === 'A') {
      return {
        highest: `Ananda ${callName} menunjukkan penguasaan yang sangat baik pada mata pelajaran ${subject.name}.`,
        lowest: '',
      };
    }
    if (pred === 'B') {
      return {
        highest: `Ananda ${callName} menunjukkan penguasaan yang baik pada mata pelajaran ${subject.name}.`,
        lowest: '',
      };
    }
    if (pred === 'C') {
      return {
        highest: `Ananda ${callName} menunjukkan penguasaan yang cukup pada mata pelajaran ${subject.name}.`,
        lowest:
          mode === 'auto'
            ? `Ananda ${callName} masih membutuhkan bimbingan dalam penguatan latihan mandiri pada materi ${subject.name}.`
            : '',
      };
    }
    return {
      highest: `Ananda ${callName} mulai memahami konsep dasar pada mata pelajaran ${subject.name}.`,
      lowest: `Ananda ${callName} masih membutuhkan bimbingan dalam mencapai ketuntasan pada mata pelajaran ${subject.name}.`,
    };
  }

  const sorted = [...scoredTps].sort((a, b) => b.score - a.score);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  const cleanDesc = (text: string) => text.trim().replace(/\.$/, '');
  const bestPhrase = cleanDesc(best.tp.description);
  const bestLevel =
    best.score >= 88
      ? 'sangat baik'
      : best.score >= subject.kkm
        ? 'baik'
        : 'cukup';

  const highest = `Ananda ${callName} menunjukkan penguasaan yang ${bestLevel} dalam ${bestPhrase.charAt(0).toLowerCase()}${bestPhrase.slice(1)}.`;

  if (sorted.length === 1 || worst.tp.id === best.tp.id) {
    if (worst.score < subject.kkm) {
      return {
        highest,
        lowest: `Ananda ${callName} masih membutuhkan bimbingan dalam ${bestPhrase.charAt(0).toLowerCase()}${bestPhrase.slice(1)}.`,
      };
    }
    return { highest, lowest: '' };
  }

  const worstPhrase = cleanDesc(worst.tp.description);
  if (worst.score < subject.kkm || (mode === 'auto' && best.score - worst.score >= 8)) {
    return {
      highest,
      lowest: `Ananda ${callName} masih membutuhkan bimbingan dalam ${worstPhrase.charAt(0).toLowerCase()}${worstPhrase.slice(1)}.`,
    };
  }

  return { highest, lowest: '' };
}

export function computeAllStudentStats(
  students: Student[],
  subjects: Subject[],
): Record<string, StudentStats> {
  const rawList = students.map((student) => {
    let totalScore = 0;
    let gradedCount = 0;
    let belowKkmCount = 0;

    for (const sub of subjects) {
      const score = student.grades[sub.id];
      if (typeof score === 'number' && Number.isFinite(score)) {
        totalScore += score;
        gradedCount += 1;
        if (score < sub.kkm) belowKkmCount += 1;
      }
    }

    const average = gradedCount > 0 ? totalScore / gradedCount : 0;
    const avgKkm =
      subjects.length > 0
        ? subjects.reduce((acc, s) => acc + s.kkm, 0) / subjects.length
        : 75;
    const overallPredicate = gradedCount > 0 ? getPredicate(average, avgKkm) : '–';

    return {
      studentId: student.id,
      totalScore,
      gradedCount,
      average,
      rank: 0,
      overallPredicate,
      belowKkmCount,
    };
  });

  const sorted = [...rawList].sort((a, b) => {
    if (b.gradedCount === 0 && a.gradedCount > 0) return -1;
    if (a.gradedCount === 0 && b.gradedCount > 0) return 1;
    if (b.average !== a.average) return b.average - a.average;
    return b.totalScore - a.totalScore;
  });

  let currentRank = 0;
  let prevAvg = -1;
  sorted.forEach((item, idx) => {
    if (item.gradedCount === 0) {
      item.rank = sorted.length;
      return;
    }
    if (Math.abs(item.average - prevAvg) > 0.0001) {
      currentRank = idx + 1;
      prevAvg = item.average;
    }
    item.rank = currentRank;
  });

  const map: Record<string, StudentStats> = {};
  for (const item of rawList) {
    map[item.studentId] = item;
  }
  return map;
}

export function getCapaianLabel(capaian: KokurikulerCapaian): string {
  switch (capaian) {
    case 'SB':
      return 'Sangat Berkembang';
    case 'BSH':
      return 'Berkembang Sesuai Harapan';
    case 'MB':
      return 'Mulai Berkembang';
    case 'BB':
      return 'Belum Berkembang';
  }
}

export function generateKokurikulerDescription(params: {
  student: Student;
  kegiatan: KokurikulerActivity;
  dimensiList: KokurikulerDimension[];
  penilaianList: KokurikulerAssessment[];
}): string {
  const { student, kegiatan, dimensiList, penilaianList } = params;
  const dimMap = new Map(dimensiList.map((d) => [d.id, d]));
  const items = penilaianList.filter(
    (p) => p.studentId === student.id && p.kegiatanId === kegiatan.id,
  );

  if (items.length === 0) return '';

  const grouped: Record<KokurikulerCapaian, string[]> = {
    SB: [],
    BSH: [],
    MB: [],
    BB: [],
  };

  for (const item of items) {
    const dim = dimMap.get(item.dimensiId);
    if (dim) grouped[item.capaian].push(dim.name);
  }

  const parts: string[] = [];
  if (grouped.SB.length > 0) {
    parts.push(
      `Ananda ${student.name} menunjukkan capaian Sangat Berkembang pada dimensi ${grouped.SB.join(', ')}.`,
    );
  }
  if (grouped.BSH.length > 0) {
    parts.push(
      `Berkembang Sesuai Harapan pada dimensi ${grouped.BSH.join(', ')}.`,
    );
  }
  if (grouped.MB.length > 0) {
    parts.push(
      `Mulai Berkembang dan perlu penguatan pada dimensi ${grouped.MB.join(', ')}.`,
    );
  }
  if (grouped.BB.length > 0) {
    parts.push(
      `Memerlukan pendampingan intensif pada dimensi ${grouped.BB.join(', ')}.`,
    );
  }

  return parts.join(' ');
}

export function getStudentKokurikulerSummary(params: {
  student: Student;
  school: SchoolIdentity;
  kokurikuler: KokurikulerState;
}): Array<{ kegiatan: string; tema: string; deskripsi: string }> {
  const { student, school, kokurikuler } = params;
  const matching = kokurikuler.activities.filter(
    (a) =>
      (!a.semester || a.semester === school.semester) &&
      (!a.academicYear || a.academicYear === school.academicYear),
  );

  const list = matching.length > 0 ? matching : kokurikuler.activities;
  return list
    .map((keg) => {
      const custom = kokurikuler.descriptions.find(
        (d) => d.studentId === student.id && d.kegiatanId === keg.id,
      );
      const autoDesc = generateKokurikulerDescription({
        student,
        kegiatan: keg,
        dimensiList: kokurikuler.dimensions,
        penilaianList: kokurikuler.assessments,
      });
      const deskripsi = custom?.deskripsiFinal?.trim() || autoDesc;
      if (!deskripsi) return null;
      return {
        kegiatan: keg.namaKegiatan,
        tema: keg.tema,
        deskripsi,
      };
    })
    .filter((x): x is { kegiatan: string; tema: string; deskripsi: string } => x !== null);
}

export function generateAutoTeacherNote(
  student: Student,
  subjects: Subject[],
  stat?: StudentStats,
): string {
  if (!stat || stat.gradedCount === 0) {
    return 'Nilai akhir semester sedang dalam proses rekapitulasi.';
  }

  const { average, rank, belowKkmCount, gradedCount } = stat;

  if (belowKkmCount === 0 && gradedCount === subjects.length && subjects.length > 0) {
    if (average >= 88) {
      return `Selamat atas capaian belajar yang sangat membanggakan (rata-rata ${average.toFixed(2)}, peringkat ke-${rank}). Pertahankan semangat belajar dan keteladanan di kelas.`;
    }
    return `Hasil belajar sudah baik dan seluruh mata pelajaran telah memenuhi KKM dengan rata-rata ${average.toFixed(2)}. Terus tingkatkan ketekunan pada semester mendatang.`;
  }

  const failedSubjects = subjects
    .filter((sub) => {
      const score = student.grades[sub.id];
      return typeof score === 'number' && Number.isFinite(score) && score < sub.kkm;
    })
    .map((sub) => sub.name);

  const callName =
    student.nickname?.trim() || student.name.trim().split(/\s+/)[0] || student.name;

  if (failedSubjects.length > 0) {
    return `Ananda ${callName} perlu meningkatkan ketekunan dan pendampingan belajar, khususnya pada mata pelajaran ${failedSubjects.join(', ')} agar dapat mencapai ketuntasan minimal.`;
  }

  return `Capaian belajar sementara cukup baik dengan rata-rata ${average.toFixed(2)}. Lengkapi penilaian pada mata pelajaran yang tersisa.`;
}

export function computeWeightedReadiness(
  school: SchoolIdentity,
  students: Student[],
  subjects: Subject[],
  kokurikuler: KokurikulerState,
): ReadinessBreakdown {
  const isFilled = (val: string | undefined) => Boolean(val && val.trim() && val.trim() !== '-');

  // 1. Identitas Sekolah & Pengesahan (15%)
  const identityFields = [
    school.schoolName,
    school.npsn,
    school.academicYear,
    school.className,
    school.homeroomTeacher,
    school.principalName,
    school.reportPlace,
    school.reportDate,
  ];
  const filledIdentity = identityFields.filter(isFilled).length;
  const identityScore = Math.round((filledIdentity / identityFields.length) * 100);

  // 2. Data Siswa (15%)
  let studentScore = 0;
  let studentDetail = 'Belum ada data siswa';
  if (students.length > 0) {
    const completeStudents = students.filter(
      (s) => isFilled(s.name) && isFilled(s.nis) && isFilled(s.nisn),
    ).length;
    studentScore = Math.round(50 + (completeStudents / students.length) * 50);
    studentDetail = `${completeStudents}/${students.length} siswa lengkap NIS & NISN`;
  }

  // 3. Mapel & Tujuan Pembelajaran (15%)
  let subjectScore = 0;
  let subjectDetail = 'Belum ada mata pelajaran';
  if (subjects.length > 0) {
    const subjectsWithTp = subjects.filter((sub) => sub.tps.length > 0).length;
    subjectScore = Math.round((subjectsWithTp / subjects.length) * 100);
    subjectDetail = `${subjectsWithTp}/${subjects.length} mapel memiliki TP`;
  }

  // 4. Nilai Akademik & Deskripsi (30%)
  let gradeScore = 0;
  let gradeDetail = 'Belum ada nilai diinput';
  if (students.length > 0 && subjects.length > 0) {
    const totalCells = students.length * subjects.length;
    let gradedCells = 0;
    let descReadyCells = 0;
    for (const stu of students) {
      for (const sub of subjects) {
        const hasGrade =
          typeof stu.grades[sub.id] === 'number' && Number.isFinite(stu.grades[sub.id]);
        if (hasGrade) gradedCells += 1;

        const hasTpGrade = Object.values(stu.tpGrades[sub.id] ?? {}).some(
          (v) => typeof v === 'number' && Number.isFinite(v),
        );
        const hasCustomDesc = Boolean(stu.customDescriptions?.[sub.id]?.trim());
        if (hasTpGrade || hasCustomDesc || hasGrade) descReadyCells += 1;
      }
    }
    const scoreRatio = gradedCells / totalCells;
    const descRatio = descReadyCells / totalCells;
    gradeScore = Math.round((scoreRatio * 0.5 + descRatio * 0.5) * 100);
    gradeDetail = `${gradedCells}/${totalCells} nilai terisi`;
  }

  // 5. Ekskul, Kehadiran & Catatan (15%)
  let ekskulScore = 0;
  let ekskulDetail = 'Belum ada data siswa';
  if (students.length > 0) {
    let noteCount = 0;
    let ekskulCount = 0;
    for (const stu of students) {
      if (stu.teacherNote.trim().length > 0) noteCount += 1;
      if (stu.extracurriculars.length > 0) ekskulCount += 1;
    }
    ekskulScore = Math.round(
      ((noteCount / students.length) * 0.5 + (ekskulCount / students.length) * 0.5) * 100,
    );
    ekskulDetail = `${noteCount}/${students.length} catatan, ${ekskulCount}/${students.length} ekskul`;
  }

  // 6. Penilaian Kokurikuler (10%)
  let kokurikulerScore = 0;
  let kokurikulerDetail = 'Belum ada kegiatan kokurikuler';
  if (!school.showKokurikulerInRaport) {
    kokurikulerScore = 100;
    kokurikulerDetail = 'Dinonaktifkan di pengaturan raport';
  } else if (students.length > 0 && kokurikuler.activities.length > 0) {
    const assessedStudentIds = new Set(kokurikuler.assessments.map((a) => a.studentId));
    const describedStudentIds = new Set(
      kokurikuler.descriptions.filter((d) => d.deskripsiFinal.trim()).map((d) => d.studentId),
    );
    const covered = students.filter(
      (s) => assessedStudentIds.has(s.id) || describedStudentIds.has(s.id),
    ).length;
    kokurikulerScore = Math.round((covered / students.length) * 100);
    kokurikulerDetail = `${covered}/${students.length} siswa dinilai`;
  }

  const makeIndicator = (
    id: ReadinessIndicator['id'],
    label: string,
    weight: number,
    score: number,
    detail: string,
  ): ReadinessIndicator => ({
    id,
    label,
    weight,
    score,
    weightedScore: (score / 100) * weight,
    done: score >= 100,
    detail,
  });

  const indicators: ReadinessIndicator[] = [
    makeIndicator(
      'identitas',
      'Identitas Sekolah & Pengesahan',
      15,
      identityScore,
      `${filledIdentity}/${identityFields.length} kolom terisi`,
    ),
    makeIndicator('siswa', 'Data Siswa', 15, studentScore, studentDetail),
    makeIndicator('mapel', 'Mapel & Tujuan Pembelajaran', 15, subjectScore, subjectDetail),
    makeIndicator('nilai', 'Nilai Akademik & Deskripsi', 30, gradeScore, gradeDetail),
    makeIndicator('ekskul', 'Ekskul, Kehadiran & Catatan', 15, ekskulScore, ekskulDetail),
    makeIndicator('kokurikuler', 'Penilaian Kokurikuler', 10, kokurikulerScore, kokurikulerDetail),
  ];

  const totalPercent = Math.min(
    100,
    Math.round(indicators.reduce((sum, item) => sum + item.weightedScore, 0)),
  );

  return { totalPercent, indicators };
}

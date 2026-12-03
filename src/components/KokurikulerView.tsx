import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  FolderKanban,
  Layers,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  EducationLevel,
  KokurikulerActivity,
  KokurikulerAssessment,
  KokurikulerCapaian,
  KokurikulerDescription,
  KokurikulerDimension,
  KokurikulerState,
  SchoolIdentity,
  Student,
} from '../types/raport';
import {
  generateKokurikulerDescription,
  getCapaianLabel,
} from '../lib/calculations';
import { exportKokurikulerPdf } from '../utils/pdfExport';

interface KokurikulerViewProps {
  students: Student[];
  school: SchoolIdentity;
  kokurikuler: KokurikulerState;
  onUpdateKokurikuler: (updater: (prev: KokurikulerState) => KokurikulerState) => void;
}

type KokurikulerTab = 'dimensi' | 'kegiatan' | 'penilaian' | 'deskripsi' | 'cetak';

const CAPAIAN_OPTIONS: KokurikulerCapaian[] = ['BB', 'MB', 'BSH', 'SB'];

const INSPIRATION_ACTIVITIES: Array<{
  level: EducationLevel;
  namaKegiatan: string;
  tema: string;
  deskripsi: string;
}> = [
  {
    level: 'SD',
    namaKegiatan: 'Kebun Mini & Pilah Sampah Sekolah',
    tema: 'Gaya Hidup Berkelanjutan',
    deskripsi:
      'Peserta didik belajar memilah sampah organik/anorganik dan menanam tanaman obat keluarga di lingkungan sekolah.',
  },
  {
    level: 'SD',
    namaKegiatan: 'Festival Permainan & Kuliner Nusantara',
    tema: 'Bhinneka Tunggal Ika',
    deskripsi:
      'Mengenal keberagaman budaya daerah melalui permainan tradisional dan pameran makanan khas nusantara.',
  },
  {
    level: 'SMP',
    namaKegiatan: 'Kampanye Anti-Perundungan & Literasi Digital',
    tema: 'Bangunlah Jiwa dan Raganya',
    deskripsi:
      'Merancang poster, video pendek, dan deklarasi kelas ramah anak serta etika bermedia sosial.',
  },
  {
    level: 'SMP',
    namaKegiatan: 'Projek Kompos & Bank Sampah Kelas',
    tema: 'Gaya Hidup Berkelanjutan',
    deskripsi:
      'Mengolah sampah organik kantin menjadi kompos dan mencatat tabungan daur ulang kelas.',
  },
  {
    level: 'SMA',
    namaKegiatan: 'Simulasi Musyawarah & Suara Demokrasi OSIS',
    tema: 'Suara Demokrasi',
    deskripsi:
      'Praktik debat sehat, penyusunan visi-misi, dan pemungutan suara berbasis prinsip demokrasi.',
  },
  {
    level: 'SMK',
    namaKegiatan: 'Wirausaha Produk Kreatif & Pemasaran Digital',
    tema: 'Kewirausahaan',
    deskripsi:
      'Merancang prototipe produk/jasa kejuruan, menghitung HPP, dan memasarkan secara digital.',
  },
];

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export const KokurikulerView: React.FC<KokurikulerViewProps> = ({
  students,
  school,
  kokurikuler,
  onUpdateKokurikuler,
}) => {
  const [activeTab, setActiveTab] = useState<KokurikulerTab>('dimensi');

  // Tab 1: Dimensi state
  const [newDimKode, setNewDimKode] = useState('');
  const [newDimName, setNewDimName] = useState('');
  const [newDimDesc, setNewDimDesc] = useState('');
  const [newDimIndikator, setNewDimIndikator] = useState('');

  // Tab 2: Kegiatan state
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [actName, setActName] = useState('');
  const [actTema, setActTema] = useState('');
  const [actDesc, setActDesc] = useState('');
  const [actGuru, setActGuru] = useState(school.homeroomTeacher || '');
  const [actDimIds, setActDimIds] = useState<string[]>([]);

  // Tab 3 & 4: Selected activity
  const [selectedActivityId, setSelectedActivityId] = useState<string>(
    () => kokurikuler.activities[0]?.id ?? '',
  );
  const [bulkDimId, setBulkDimId] = useState<string>('');
  const [bulkCapaian, setBulkCapaian] = useState<KokurikulerCapaian>('BSH');

  // Tab 5: Print state
  const [printAllStudents, setPrintAllStudents] = useState(false);
  const [selectedPrintStudentId, setSelectedPrintStudentId] = useState<string>(
    () => students[0]?.id ?? '',
  );
  const [filterYear, setFilterYear] = useState<string>('ALL');
  const [filterSemester, setFilterSemester] = useState<string>('ALL');
  const [filterClass, setFilterClass] = useState<string>('ALL');
  const [filterActivityId, setFilterActivityId] = useState<string>('ALL');

  const sortedDimensions = useMemo(
    () => [...kokurikuler.dimensions].sort((a, b) => a.urutan - b.urutan),
    [kokurikuler.dimensions],
  );

  useEffect(() => {
    if (kokurikuler.activities.length === 0) {
      setSelectedActivityId('');
      return;
    }
    if (!kokurikuler.activities.some((a) => a.id === selectedActivityId)) {
      setSelectedActivityId(kokurikuler.activities[0].id);
    }
  }, [kokurikuler.activities, selectedActivityId]);

  useEffect(() => {
    if (students.length === 0) {
      setSelectedPrintStudentId('');
      return;
    }
    if (!students.some((s) => s.id === selectedPrintStudentId)) {
      setSelectedPrintStudentId(students[0].id);
    }
  }, [students, selectedPrintStudentId]);

  const activeActivity = useMemo(
    () =>
      kokurikuler.activities.find((a) => a.id === selectedActivityId) ??
      kokurikuler.activities[0] ??
      null,
    [kokurikuler.activities, selectedActivityId],
  );

  const activeActivityDimensions = useMemo(() => {
    if (!activeActivity) return [];
    const idSet = new Set(activeActivity.dimensiIds);
    return sortedDimensions.filter((d) => idSet.has(d.id) && d.isActive !== false);
  }, [activeActivity, sortedDimensions]);

  useEffect(() => {
    if (activeActivityDimensions.length === 0) {
      setBulkDimId('');
      return;
    }
    if (!activeActivityDimensions.some((d) => d.id === bulkDimId)) {
      setBulkDimId(activeActivityDimensions[0].id);
    }
  }, [activeActivityDimensions, bulkDimId]);

  // Tab 1 Handlers
  const handleAddDimension = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newDimName.trim();
    if (!name) return;
    const nextUrutan =
      sortedDimensions.length > 0
        ? sortedDimensions[sortedDimensions.length - 1].urutan + 1
        : 1;
    const indikatorList = newDimIndikator
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const newDim: KokurikulerDimension = {
      id: createId('dim'),
      kode: newDimKode.trim() || `D${nextUrutan}`,
      name,
      description: newDimDesc.trim(),
      indikator: indikatorList,
      isActive: true,
      urutan: nextUrutan,
    };
    onUpdateKokurikuler((prev) => ({
      ...prev,
      dimensions: [...prev.dimensions, newDim],
    }));
    setNewDimKode('');
    setNewDimName('');
    setNewDimDesc('');
    setNewDimIndikator('');
  };

  const handleUpdateDimension = (
    dimId: string,
    patch: Partial<KokurikulerDimension>,
  ) => {
    onUpdateKokurikuler((prev) => ({
      ...prev,
      dimensions: prev.dimensions.map((d) => (d.id === dimId ? { ...d, ...patch } : d)),
    }));
  };

  const handleMoveDimension = (dimId: string, direction: -1 | 1) => {
    const idx = sortedDimensions.findIndex((d) => d.id === dimId);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= sortedDimensions.length) return;

    const reordered = [...sortedDimensions];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);

    const updated = reordered.map((d, i) => ({ ...d, urutan: i + 1 }));
    onUpdateKokurikuler((prev) => ({
      ...prev,
      dimensions: updated,
    }));
  };

  const handleDeleteDimension = (dimId: string) => {
    onUpdateKokurikuler((prev) => ({
      ...prev,
      dimensions: prev.dimensions.filter((d) => d.id !== dimId),
      activities: prev.activities.map((a) => ({
        ...a,
        dimensiIds: a.dimensiIds.filter((id) => id !== dimId),
      })),
      assessments: prev.assessments.filter((as) => as.dimensiId !== dimId),
    }));
  };

  // Tab 2 Handlers
  const resetActivityForm = () => {
    setEditingActivityId(null);
    setActName('');
    setActTema('');
    setActDesc('');
    setActGuru(school.homeroomTeacher || '');
    setActDimIds([]);
  };

  const startEditActivity = (act: KokurikulerActivity) => {
    setEditingActivityId(act.id);
    setActName(act.namaKegiatan);
    setActTema(act.tema);
    setActDesc(act.deskripsi);
    setActGuru(act.guruPenilai);
    setActDimIds(act.dimensiIds);
  };

  const toggleActivityDim = (dimId: string) => {
    setActDimIds((prev) =>
      prev.includes(dimId) ? prev.filter((id) => id !== dimId) : [...prev, dimId],
    );
  };

  const handleSaveActivity = (e: React.FormEvent) => {
    e.preventDefault();
    const namaKegiatan = actName.trim();
    if (!namaKegiatan) return;

    if (editingActivityId) {
      onUpdateKokurikuler((prev) => ({
        ...prev,
        activities: prev.activities.map((a) =>
          a.id === editingActivityId
            ? {
                ...a,
                namaKegiatan,
                tema: actTema.trim(),
                deskripsi: actDesc.trim(),
                guruPenilai: actGuru.trim() || school.homeroomTeacher || '',
                dimensiIds: actDimIds,
              }
            : a,
        ),
      }));
    } else {
      const newAct: KokurikulerActivity = {
        id: createId('keg'),
        namaKegiatan,
        tema: actTema.trim(),
        deskripsi: actDesc.trim(),
        guruPenilai: actGuru.trim() || school.homeroomTeacher || '',
        semester: school.semester,
        academicYear: school.academicYear,
        className: school.className,
        dimensiIds: actDimIds,
      };
      onUpdateKokurikuler((prev) => ({
        ...prev,
        activities: [...prev.activities, newAct],
      }));
      setSelectedActivityId(newAct.id);
    }
    resetActivityForm();
  };

  const handleDeleteActivity = (actId: string) => {
    onUpdateKokurikuler((prev) => ({
      ...prev,
      activities: prev.activities.filter((a) => a.id !== actId),
      assessments: prev.assessments.filter((as) => as.kegiatanId !== actId),
      descriptions: prev.descriptions.filter((d) => d.kegiatanId !== actId),
    }));
    if (editingActivityId === actId) resetActivityForm();
  };

  const handleUseInspirationActivity = (tpl: (typeof INSPIRATION_ACTIVITIES)[number]) => {
    setEditingActivityId(null);
    setActName(tpl.namaKegiatan);
    setActTema(tpl.tema);
    setActDesc(tpl.deskripsi);
    setActGuru(school.homeroomTeacher || '');
    const activeDims = sortedDimensions.filter((d) => d.isActive !== false);
    setActDimIds(activeDims.slice(0, 3).map((d) => d.id));
  };

  const handleBulkSetDimension = () => {
    if (!activeActivity || !bulkDimId || students.length === 0) return;
    onUpdateKokurikuler((prev) => {
      const nextAssessments = [...prev.assessments];
      for (const stu of students) {
        const idx = nextAssessments.findIndex(
          (a) =>
            a.studentId === stu.id &&
            a.kegiatanId === activeActivity.id &&
            a.dimensiId === bulkDimId,
        );
        if (idx >= 0) {
          nextAssessments[idx] = { ...nextAssessments[idx], capaian: bulkCapaian };
        } else {
          nextAssessments.push({
            id: createId('ass'),
            studentId: stu.id,
            kegiatanId: activeActivity.id,
            dimensiId: bulkDimId,
            capaian: bulkCapaian,
            catatan: '',
          });
        }
      }
      return { ...prev, assessments: nextAssessments };
    });
  };

  // Tab 3 Handlers
  const getAssessment = (
    studentId: string,
    kegiatanId: string,
    dimensiId: string,
  ): KokurikulerAssessment | undefined =>
    kokurikuler.assessments.find(
      (a) =>
        a.studentId === studentId &&
        a.kegiatanId === kegiatanId &&
        a.dimensiId === dimensiId,
    );

  const handleSetAssessment = (
    studentId: string,
    kegiatanId: string,
    dimensiId: string,
    capaian: KokurikulerCapaian,
    catatan?: string,
  ) => {
    onUpdateKokurikuler((prev) => {
      const existingIdx = prev.assessments.findIndex(
        (a) =>
          a.studentId === studentId &&
          a.kegiatanId === kegiatanId &&
          a.dimensiId === dimensiId,
      );
      if (existingIdx >= 0) {
        const updated = [...prev.assessments];
        updated[existingIdx] = {
          ...updated[existingIdx],
          capaian,
          catatan: catatan !== undefined ? catatan : updated[existingIdx].catatan,
        };
        return { ...prev, assessments: updated };
      }
      const created: KokurikulerAssessment = {
        id: createId('ass'),
        studentId,
        kegiatanId,
        dimensiId,
        capaian,
        catatan: catatan ?? '',
      };
      return { ...prev, assessments: [...prev.assessments, created] };
    });
  };

  const handleSetAssessmentNote = (
    studentId: string,
    kegiatanId: string,
    dimensiId: string,
    catatan: string,
  ) => {
    onUpdateKokurikuler((prev) => {
      const existingIdx = prev.assessments.findIndex(
        (a) =>
          a.studentId === studentId &&
          a.kegiatanId === kegiatanId &&
          a.dimensiId === dimensiId,
      );
      if (existingIdx >= 0) {
        const updated = [...prev.assessments];
        updated[existingIdx] = { ...updated[existingIdx], catatan };
        return { ...prev, assessments: updated };
      }
      const created: KokurikulerAssessment = {
        id: createId('ass'),
        studentId,
        kegiatanId,
        dimensiId,
        capaian: 'BSH',
        catatan,
      };
      return { ...prev, assessments: [...prev.assessments, created] };
    });
  };

  // Tab 4 Handlers
  const getDescriptionRecord = (
    studentId: string,
    kegiatanId: string,
  ): KokurikulerDescription | undefined =>
    kokurikuler.descriptions.find(
      (d) => d.studentId === studentId && d.kegiatanId === kegiatanId,
    );

  const handleUpdateDescription = (
    studentId: string,
    kegiatanId: string,
    deskripsiFinal: string,
  ) => {
    onUpdateKokurikuler((prev) => {
      const idx = prev.descriptions.findIndex(
        (d) => d.studentId === studentId && d.kegiatanId === kegiatanId,
      );
      if (idx >= 0) {
        const updated = [...prev.descriptions];
        updated[idx] = { ...updated[idx], deskripsiFinal };
        return { ...prev, descriptions: updated };
      }
      return {
        ...prev,
        descriptions: [
          ...prev.descriptions,
          {
            id: createId('desc'),
            studentId,
            kegiatanId,
            deskripsiFinal,
          },
        ],
      };
    });
  };

  const handleGenerateAllDescriptions = () => {
    if (!activeActivity) return;
    onUpdateKokurikuler((prev) => {
      const nextDescriptions = [...prev.descriptions];
      for (const stu of students) {
        const generated = generateKokurikulerDescription({
          student: stu,
          kegiatan: activeActivity,
          dimensiList: prev.dimensions,
          penilaianList: prev.assessments,
        });
        if (!generated) continue;
        const idx = nextDescriptions.findIndex(
          (d) => d.studentId === stu.id && d.kegiatanId === activeActivity.id,
        );
        if (idx >= 0) {
          nextDescriptions[idx] = { ...nextDescriptions[idx], deskripsiFinal: generated };
        } else {
          nextDescriptions.push({
            id: createId('desc'),
            studentId: stu.id,
            kegiatanId: activeActivity.id,
            deskripsiFinal: generated,
          });
        }
      }
      return { ...prev, descriptions: nextDescriptions };
    });
  };

  const tabs: Array<{
    id: KokurikulerTab;
    step: number;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge: string;
    done: boolean;
  }> = [
    {
      id: 'dimensi',
      step: 1,
      label: 'Dimensi Profil',
      icon: Layers,
      badge: `${kokurikuler.dimensions.length}`,
      done: kokurikuler.dimensions.length > 0,
    },
    {
      id: 'kegiatan',
      step: 2,
      label: 'Kegiatan Kokurikuler',
      icon: FolderKanban,
      badge: `${kokurikuler.activities.length}`,
      done: kokurikuler.activities.length > 0,
    },
    {
      id: 'penilaian',
      step: 3,
      label: 'Input Penilaian',
      icon: ClipboardCheck,
      badge: `${kokurikuler.assessments.length}`,
      done: kokurikuler.assessments.length > 0,
    },
    {
      id: 'deskripsi',
      step: 4,
      label: 'Deskripsi Capaian',
      icon: FileText,
      badge: `${kokurikuler.descriptions.length}`,
      done: kokurikuler.descriptions.length > 0,
    },
    {
      id: 'cetak',
      step: 5,
      label: 'Cetak Rapor Kokurikuler',
      icon: Printer,
      badge: 'Siap',
      done: kokurikuler.activities.length > 0 && students.length > 0,
    },
  ];

  const studentsToPrint = useMemo(() => {
    if (printAllStudents) return students;
    const single = students.find((s) => s.id === selectedPrintStudentId);
    return single ? [single] : [];
  }, [printAllStudents, students, selectedPrintStudentId]);

  const printFilterOptions = useMemo(() => {
    const years = Array.from(
      new Set(
        [school.academicYear, ...kokurikuler.activities.map((a) => a.academicYear)].filter(Boolean),
      ),
    );
    const semesters = Array.from(
      new Set([school.semester, ...kokurikuler.activities.map((a) => a.semester)].filter(Boolean)),
    );
    const classes = Array.from(
      new Set([school.className, ...kokurikuler.activities.map((a) => a.className)].filter(Boolean)),
    );
    return { years, semesters, classes };
  }, [kokurikuler.activities, school.academicYear, school.semester, school.className]);

  const filteredPrintActivities = useMemo(() => {
    return kokurikuler.activities.filter((act) => {
      if (filterYear !== 'ALL' && act.academicYear !== filterYear) return false;
      if (filterSemester !== 'ALL' && act.semester !== filterSemester) return false;
      if (filterClass !== 'ALL' && act.className !== filterClass) return false;
      if (filterActivityId !== 'ALL' && act.id !== filterActivityId) return false;
      return true;
    });
  }, [kokurikuler.activities, filterYear, filterSemester, filterClass, filterActivityId]);

  return (
    <div className="space-y-4">
      {/* 5-Step Progress Tabs */}
      <div className="no-print rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 shadow-xs">
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition ${
                  isActive
                    ? 'rk-btn-primary shadow-xs'
                    : 'bg-[var(--bg-subtle)]/60 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : tab.done
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                    }`}
                  >
                    {tab.done && !isActive ? '✓' : tab.step}
                  </span>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate text-xs font-semibold">{tab.label}</span>
                </div>
                <span
                  className={`font-mono-num rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: DIMENSI PROFIL */}
      {activeTab === 'dimensi' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <form
              onSubmit={handleAddDimension}
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-3"
            >
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Tambah Dimensi Profil Lulusan
              </h2>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Kode
                  </label>
                  <input
                    type="text"
                    value={newDimKode}
                    onChange={(e) => setNewDimKode(e.target.value)}
                    placeholder={`D${sortedDimensions.length + 1}`}
                    className="font-mono-num w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Nama Dimensi
                  </label>
                  <input
                    type="text"
                    value={newDimName}
                    onChange={(e) => setNewDimName(e.target.value)}
                    placeholder="Contoh: Penalaran Kritis"
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Deskripsi Dimensi
                </label>
                <textarea
                  rows={2}
                  value={newDimDesc}
                  onChange={(e) => setNewDimDesc(e.target.value)}
                  placeholder="Deskripsi singkat capaian dimensi..."
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Indikator Capaian (1 baris = 1 indikator)
                </label>
                <textarea
                  rows={2}
                  value={newDimIndikator}
                  onChange={(e) => setNewDimIndikator(e.target.value)}
                  placeholder={'Mampu mengidentifikasi masalah\nMampu mengevaluasi informasi'}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!newDimName.trim()}
                className="rk-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Tambah Dimensi
              </button>
            </form>
          </div>

          <div className="lg:col-span-8">
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Daftar Dimensi ({sortedDimensions.length})
                </h2>
                <span className="text-xs text-[var(--text-muted)]">
                  Urutan tampil di rapor kokurikuler
                </span>
              </div>

              {sortedDimensions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-muted)]">
                  Belum ada dimensi profil. Tambahkan dimensi di panel kiri.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {sortedDimensions.map((dim, idx) => {
                    const isActive = dim.isActive !== false;
                    return (
                      <div
                        key={dim.id}
                        className={`rounded-xl border p-3 space-y-2 transition ${
                          isActive
                            ? 'border-[var(--border-default)] bg-[var(--bg-subtle)]/30'
                            : 'border-dashed border-[var(--border-default)] bg-[var(--bg-subtle)]/10 opacity-70'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num rounded bg-[var(--primary-soft)] px-2 py-0.5 text-xs font-bold text-[var(--primary-text)]">
                              #{idx + 1}
                            </span>
                            <input
                              type="text"
                              value={dim.kode ?? `D${idx + 1}`}
                              onChange={(e) =>
                                handleUpdateDimension(dim.id, { kode: e.target.value })
                              }
                              aria-label="Kode dimensi"
                              placeholder={`D${idx + 1}`}
                              className="font-mono-num w-16 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 text-center text-xs font-bold text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateDimension(dim.id, { isActive: !isActive })
                              }
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                isActive
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {isActive ? 'Aktif' : 'Nonaktif'}
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveDimension(dim.id, -1)}
                              disabled={idx === 0}
                              aria-label="Naikkan urutan"
                              className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveDimension(dim.id, 1)}
                              disabled={idx === sortedDimensions.length - 1}
                              aria-label="Turunkan urutan"
                              className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDimension(dim.id)}
                              aria-label="Hapus dimensi"
                              className="rounded-md p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <input
                          type="text"
                          value={dim.name}
                          onChange={(e) =>
                            handleUpdateDimension(dim.id, { name: e.target.value })
                          }
                          aria-label="Nama dimensi"
                          className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-semibold text-[var(--text-primary)]"
                        />
                        <input
                          type="text"
                          value={dim.description}
                          onChange={(e) =>
                            handleUpdateDimension(dim.id, { description: e.target.value })
                          }
                          placeholder="Deskripsi dimensi..."
                          aria-label="Deskripsi dimensi"
                          className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                        />
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">
                            Indikator (1 baris = 1 indikator)
                          </label>
                          <textarea
                            rows={2}
                            value={(dim.indikator ?? []).join('\n')}
                            onChange={(e) =>
                              handleUpdateDimension(dim.id, {
                                indikator: e.target.value
                                  .split(/\r?\n/)
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            placeholder="Tambahkan indikator capaian (1 per baris)..."
                            aria-label="Indikator dimensi"
                            className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: KEGIATAN KOKURIKULER */}
      {activeTab === 'kegiatan' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <form
              onSubmit={handleSaveActivity}
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {editingActivityId ? 'Edit Kegiatan Kokurikuler' : 'Tambah Kegiatan / Projek'}
                </h2>
                {editingActivityId && (
                  <button
                    type="button"
                    onClick={resetActivityForm}
                    className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Nama Kegiatan / Projek
                </label>
                <input
                  type="text"
                  value={actName}
                  onChange={(e) => setActName(e.target.value)}
                  placeholder="Contoh: Projek Pengolahan Sampah Organik"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Tema
                  </label>
                  <input
                    type="text"
                    value={actTema}
                    onChange={(e) => setActTema(e.target.value)}
                    placeholder="Gaya Hidup Berkelanjutan"
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Guru Penilai
                  </label>
                  <input
                    type="text"
                    value={actGuru}
                    onChange={(e) => setActGuru(e.target.value)}
                    placeholder={school.homeroomTeacher || 'Nama Guru'}
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Deskripsi Kegiatan
                </label>
                <textarea
                  rows={2}
                  value={actDesc}
                  onChange={(e) => setActDesc(e.target.value)}
                  placeholder="Ringkasan tujuan dan aktivitas projek..."
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Dimensi yang Dinilai ({actDimIds.length} dipilih)
                </label>
                {sortedDimensions.length === 0 ? (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    Tambahkan dimensi terlebih dahulu di Tab 1.
                  </p>
                ) : (
                  <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-[var(--border-default)] p-2.5">
                    {sortedDimensions.map((dim) => (
                      <label
                        key={dim.id}
                        className="flex cursor-pointer items-start gap-2 rounded-lg p-1.5 text-xs hover:bg-[var(--bg-subtle)]"
                      >
                        <input
                          type="checkbox"
                          checked={actDimIds.includes(dim.id)}
                          onChange={() => toggleActivityDim(dim.id)}
                          className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)]"
                        />
                        <span className="font-medium text-[var(--text-primary)]">
                          {dim.name}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={!actName.trim()}
                className="rk-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {editingActivityId ? 'Simpan Perubahan' : 'Tambah Kegiatan'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {/* Katalog Contoh Kegiatan Inspirasi Lintas Jenjang */}
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[var(--primary-text)]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    Contoh Kegiatan Inspirasi Lintas Jenjang
                  </h2>
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">
                  1-klik isi form
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {INSPIRATION_ACTIVITIES.map((tpl) => (
                  <button
                    key={tpl.namaKegiatan}
                    type="button"
                    onClick={() => handleUseInspirationActivity(tpl)}
                    className="flex flex-col items-start rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-3 text-left transition hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]/40"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="rounded bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--primary-text)]">
                        {tpl.level}
                      </span>
                      <span className="text-[10px] font-medium text-[var(--text-muted)]">
                        {tpl.tema}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs font-bold text-[var(--text-primary)]">
                      {tpl.namaKegiatan}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                      {tpl.deskripsi}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Daftar Kegiatan Kokurikuler ({kokurikuler.activities.length})
              </h2>

              {kokurikuler.activities.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-muted)]">
                  Belum ada kegiatan kokurikuler. Buat kegiatan baru di panel kiri.
                </div>
              ) : (
                <div className="space-y-3">
                  {kokurikuler.activities.map((act) => (
                    <div
                      key={act.id}
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/30 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-[var(--text-primary)]">
                            {act.namaKegiatan}
                          </h3>
                          <p className="text-xs text-[var(--text-secondary)]">
                            Tema: {act.tema || '-'} • Penilai: {act.guruPenilai || '-'} •{' '}
                            {act.semester} {act.academicYear}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditActivity(act)}
                            className="rk-btn-soft rounded-lg border px-2.5 py-1 text-xs font-semibold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteActivity(act.id)}
                            className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            aria-label="Hapus kegiatan"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      {act.deskripsi && (
                        <p className="mt-2 text-xs text-[var(--text-secondary)]">
                          {act.deskripsi}
                        </p>
                      )}
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {act.dimensiIds.length === 0 ? (
                          <span className="text-[11px] text-amber-600 dark:text-amber-400">
                            Belum ada dimensi dipilih
                          </span>
                        ) : (
                          act.dimensiIds.map((dId) => {
                            const dim = kokurikuler.dimensions.find((d) => d.id === dId);
                            if (!dim) return null;
                            return (
                              <span
                                key={dId}
                                className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--primary-text)]"
                              >
                                {dim.name}
                              </span>
                            );
                          })
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INPUT PENILAIAN */}
      {activeTab === 'penilaian' && (
        <div className="space-y-4">
          {kokurikuler.activities.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
              Buat kegiatan kokurikuler terlebih dahulu di Tab 2 sebelum mengisi penilaian.
            </div>
          ) : students.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
              Belum ada data siswa.
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-[260px]">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Pilih Kegiatan Kokurikuler
                  </label>
                  <select
                    value={activeActivity?.id ?? ''}
                    onChange={(e) => setSelectedActivityId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-medium text-[var(--text-primary)]"
                  >
                    {kokurikuler.activities.map((act) => (
                      <option key={act.id} value={act.id}>
                        {act.namaKegiatan} ({act.tema || 'Tanpa Tema'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px]">
                  {CAPAIAN_OPTIONS.map((c) => (
                    <span
                      key={c}
                      className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-1 text-[var(--text-secondary)]"
                    >
                      <strong className="text-[var(--text-primary)]">{c}</strong> ={' '}
                      {getCapaianLabel(c)}
                    </span>
                  ))}
                </div>
              </div>

              {activeActivity && activeActivityDimensions.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
                  Kegiatan ini belum memiliki dimensi aktif yang dicentang. Edit kegiatan di Tab 2 untuk memilih dimensi.
                </div>
              ) : (
                activeActivity && (
                  <>
                    {/* Input Massal per Dimensi */}
                    <div className="flex flex-col gap-2.5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                        <Sparkles className="h-4 w-4 text-[var(--primary-text)]" />
                        <span>Input Massal per Dimensi:</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Pilih dimensi untuk input massal"
                          value={bulkDimId}
                          onChange={(e) => setBulkDimId(e.target.value)}
                          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                        >
                          {activeActivityDimensions.map((dim) => (
                            <option key={dim.id} value={dim.id}>
                              {dim.kode ? `[${dim.kode}] ` : ''}
                              {dim.name}
                            </option>
                          ))}
                        </select>
                        <div className="inline-flex rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-0.5">
                          {CAPAIAN_OPTIONS.map((cap) => (
                            <button
                              key={cap}
                              type="button"
                              onClick={() => setBulkCapaian(cap)}
                              className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                                bulkCapaian === cap
                                  ? 'bg-[var(--bg-surface)] text-[var(--primary-text)] shadow-xs'
                                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {cap}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={handleBulkSetDimension}
                          className="rk-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold shadow-xs"
                        >
                          Terapkan ke Semua Siswa ({students.length})
                        </button>
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-xs">
                    <div className="max-h-[65vh] overflow-auto">
                      <table className="w-full border-collapse text-left text-[13px]">
                        <thead className="sticky top-0 z-20 bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                          <tr>
                            <th className="sticky left-0 z-30 w-12 border-b border-r border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-2.5 text-center">
                              No
                            </th>
                            <th className="sticky left-12 z-30 min-w-[190px] border-b border-r border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2.5">
                              Nama Siswa
                            </th>
                            {activeActivityDimensions.map((dim) => (
                              <th
                                key={dim.id}
                                className="min-w-[220px] border-b border-r border-[var(--border-default)] px-3 py-2.5"
                              >
                                {dim.name}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-default)]">
                          {students.map((stu, idx) => (
                            <tr key={stu.id} className="hover:bg-[var(--bg-subtle)]/50">
                              <td className="font-mono-num sticky left-0 z-10 border-r border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2.5 text-center text-xs text-[var(--text-muted)]">
                                {idx + 1}
                              </td>
                              <td className="sticky left-12 z-10 border-r border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2.5 font-medium text-[var(--text-primary)]">
                                {stu.name}
                              </td>
                              {activeActivityDimensions.map((dim) => {
                                const current = getAssessment(
                                  stu.id,
                                  activeActivity.id,
                                  dim.id,
                                );
                                return (
                                  <td
                                    key={dim.id}
                                    className="border-r border-[var(--border-default)] px-2.5 py-2"
                                  >
                                    <div className="flex items-center gap-1">
                                      {CAPAIAN_OPTIONS.map((cap) => {
                                        const selected = current?.capaian === cap;
                                        return (
                                          <button
                                            key={cap}
                                            type="button"
                                            title={getCapaianLabel(cap)}
                                            onClick={() =>
                                              handleSetAssessment(
                                                stu.id,
                                                activeActivity.id,
                                                dim.id,
                                                cap,
                                              )
                                            }
                                            className={`flex-1 rounded-md border py-1 text-[11px] font-bold transition ${
                                              selected
                                                ? cap === 'SB'
                                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                                  : cap === 'BSH'
                                                    ? 'border-sky-600 bg-sky-600 text-white'
                                                    : cap === 'MB'
                                                      ? 'border-amber-500 bg-amber-500 text-white'
                                                      : 'border-red-600 bg-red-600 text-white'
                                                : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                                            }`}
                                          >
                                            {cap}
                                          </button>
                                        );
                                      })}
                                    </div>
                                    <input
                                      type="text"
                                      value={current?.catatan ?? ''}
                                      onChange={(e) =>
                                        handleSetAssessmentNote(
                                          stu.id,
                                          activeActivity.id,
                                          dim.id,
                                          e.target.value,
                                        )
                                      }
                                      placeholder="Catatan opsional..."
                                      className="mt-1.5 w-full rounded border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none"
                                    />
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  </>
                )
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 4: DESKRIPSI CAPAIAN */}
      {activeTab === 'deskripsi' && (
        <div className="space-y-4">
          {kokurikuler.activities.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
              Belum ada kegiatan kokurikuler.
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-[260px]">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Kegiatan Kokurikuler
                  </label>
                  <select
                    value={activeActivity?.id ?? ''}
                    onChange={(e) => setSelectedActivityId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-medium text-[var(--text-primary)]"
                  >
                    {kokurikuler.activities.map((act) => (
                      <option key={act.id} value={act.id}>
                        {act.namaKegiatan}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateAllDescriptions}
                  className="rk-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold shadow-xs"
                >
                  <Sparkles className="h-4 w-4" />
                  Generate Otomatis Semua Siswa
                </button>
              </div>

              {activeActivity && (
                <div className="space-y-3">
                  {students.map((stu, idx) => {
                    const saved = getDescriptionRecord(stu.id, activeActivity.id);
                    const autoPreview = generateKokurikulerDescription({
                      student: stu,
                      kegiatan: activeActivity,
                      dimensiList: kokurikuler.dimensions,
                      penilaianList: kokurikuler.assessments,
                    });
                    const value = saved?.deskripsiFinal ?? autoPreview;

                    return (
                      <div
                        key={stu.id}
                        className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-xs font-semibold text-[var(--text-muted)]">
                              {idx + 1}.
                            </span>
                            <span className="text-sm font-bold text-[var(--text-primary)]">
                              {stu.name}
                            </span>
                            {saved?.deskripsiFinal && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                Tersimpan
                              </span>
                            )}
                          </div>
                          {autoPreview && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateDescription(
                                  stu.id,
                                  activeActivity.id,
                                  autoPreview,
                                )
                              }
                              className="rk-btn-soft rounded-lg border px-2.5 py-1 text-xs font-semibold"
                            >
                              Reset ke Otomatis
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={3}
                          value={value}
                          onChange={(e) =>
                            handleUpdateDescription(
                              stu.id,
                              activeActivity.id,
                              e.target.value,
                            )
                          }
                          placeholder="Belum ada penilaian untuk siswa ini pada kegiatan terpilih..."
                          className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm leading-relaxed text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 5: CETAK RAPOR KOKURIKULER */}
      {activeTab === 'cetak' && (
        <div className="space-y-4">
          <style>
            {school.paperSize === 'F4'
              ? '@page { size: 215mm 330mm; margin: 12mm 14mm; }'
              : '@page { size: A4 portrait; margin: 12mm 14mm; }'}
          </style>
          {/* Print Controls */}
          <div className="no-print space-y-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-[220px]">
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Pilih Siswa
                  </label>
                  <select
                    disabled={printAllStudents}
                    value={selectedPrintStudentId}
                    onChange={(e) => setSelectedPrintStudentId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] disabled:opacity-50"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2 pt-4 text-xs font-medium text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={printAllStudents}
                    onChange={(e) => setPrintAllStudents(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--border-strong)]"
                  />
                  Cetak Semua Siswa ({students.length})
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportKokurikulerPdf({
                      students: studentsToPrint,
                      school,
                      kokurikuler,
                      activities: filteredPrintActivities,
                    })
                  }
                  disabled={studentsToPrint.length === 0}
                  className="rk-btn-soft inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  Ekspor PDF Kokurikuler
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  disabled={studentsToPrint.length === 0}
                  className="rk-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold shadow-xs disabled:opacity-50"
                >
                  <Printer className="h-4 w-4" />
                  Cetak Rapor Kokurikuler
                </button>
              </div>
            </div>

            {/* Filter Tahun Pelajaran, Semester, Kelas, Kegiatan */}
            <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--border-default)] pt-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                  Tahun Pelajaran
                </label>
                <select
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="ALL">Semua Tahun Pelajaran</option>
                  {printFilterOptions.years.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                  Semester
                </label>
                <select
                  value={filterSemester}
                  onChange={(e) => setFilterSemester(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="ALL">Semua Semester</option>
                  {printFilterOptions.semesters.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                  Kelas
                </label>
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="ALL">Semua Kelas</option>
                  {printFilterOptions.classes.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                  Kegiatan Kokurikuler
                </label>
                <select
                  value={filterActivityId}
                  onChange={(e) => setFilterActivityId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="ALL">Semua Kegiatan ({kokurikuler.activities.length})</option>
                  {kokurikuler.activities.map((act) => (
                    <option key={act.id} value={act.id}>
                      {act.namaKegiatan}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {studentsToPrint.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
              <Users className="mx-auto mb-2 h-8 w-8" />
              Belum ada siswa untuk dicetak.
            </div>
          ) : (
            <div className="print-only-container space-y-6">
              {studentsToPrint.map((stu) => (
                <div
                  key={stu.id}
                  className="raport-student-group raport-page raport-font-serif mx-auto max-w-[210mm] rounded-2xl border border-[var(--border-default)] bg-white p-8 text-slate-900 shadow-sm print:rounded-none print:border-none print:p-0 print:shadow-none"
                >
                  {/* Header */}
                  <div className="border-b-2 border-slate-900 pb-3 text-center">
                    <h1 className="text-base font-bold uppercase tracking-wide">
                      LAPORAN CAPAIAN KOKURIKULER
                    </h1>
                    <p className="text-xs font-semibold text-slate-700">
                      Penguatan Dimensi Profil Lulusan Peserta Didik
                    </p>
                  </div>

                  {/* 2-Column Identity */}
                  <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-1 text-xs">
                    <div className="space-y-1">
                      <div className="flex">
                        <span className="w-32 shrink-0">Nama Peserta Didik</span>
                        <span className="mr-2">:</span>
                        <span className="font-bold">{stu.name}</span>
                      </div>
                      <div className="flex">
                        <span className="w-32 shrink-0">NIS / NISN</span>
                        <span className="mr-2">:</span>
                        <span>
                          {stu.nis || '-'} / {stu.nisn || '-'}
                        </span>
                      </div>
                      <div className="flex">
                        <span className="w-32 shrink-0">Sekolah</span>
                        <span className="mr-2">:</span>
                        <span>{school.schoolName || '-'}</span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex">
                        <span className="w-28 shrink-0">Kelas / Fase</span>
                        <span className="mr-2">:</span>
                        <span>
                          {school.className || '-'} / Fase {school.fase}
                        </span>
                      </div>
                      <div className="flex">
                        <span className="w-28 shrink-0">Semester</span>
                        <span className="mr-2">:</span>
                        <span>{school.semester}</span>
                      </div>
                      <div className="flex">
                        <span className="w-28 shrink-0">Tahun Pelajaran</span>
                        <span className="mr-2">:</span>
                        <span>{school.academicYear || '-'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Activities */}
                  <div className="mt-5 space-y-5">
                    {filteredPrintActivities.length === 0 ? (
                      <p className="text-center text-xs italic text-slate-500">
                        Belum ada kegiatan kokurikuler yang sesuai dengan filter.
                      </p>
                    ) : (
                      filteredPrintActivities.map((act, actIdx) => {
                        const actDims = sortedDimensions.filter(
                          (d) => act.dimensiIds.includes(d.id) && d.isActive !== false,
                        );
                        const customDesc = getDescriptionRecord(stu.id, act.id);
                        const autoDesc = generateKokurikulerDescription({
                          student: stu,
                          kegiatan: act,
                          dimensiList: kokurikuler.dimensions,
                          penilaianList: kokurikuler.assessments,
                        });
                        const finalDesc = customDesc?.deskripsiFinal?.trim() || autoDesc;

                        return (
                          <div key={act.id} className="raport-keep-together space-y-2">
                            <div className="rounded border border-slate-300 bg-slate-50 px-3 py-2 text-xs">
                              <div className="font-bold">
                                Kegiatan {actIdx + 1}: {act.namaKegiatan}
                              </div>
                              <div className="text-slate-700">
                                Tema: {act.tema || '-'} • Guru Penilai:{' '}
                                {act.guruPenilai || school.homeroomTeacher || '-'}
                              </div>
                            </div>

                            <table className="w-full border-collapse border border-slate-800 text-xs">
                              <thead>
                                <tr className="bg-slate-100">
                                  <th className="w-10 border border-slate-800 px-2 py-1.5 text-center">
                                    No
                                  </th>
                                  <th className="border border-slate-800 px-2.5 py-1.5 text-left">
                                    Dimensi Profil Lulusan
                                  </th>
                                  <th className="w-40 border border-slate-800 px-2.5 py-1.5 text-center">
                                    Capaian
                                  </th>
                                  <th className="border border-slate-800 px-2.5 py-1.5 text-left">
                                    Catatan Guru / Indikator
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {actDims.length === 0 ? (
                                  <tr>
                                    <td
                                      colSpan={4}
                                      className="border border-slate-800 px-3 py-2 text-center italic text-slate-500"
                                    >
                                      Belum ada dimensi yang dinilai.
                                    </td>
                                  </tr>
                                ) : (
                                  actDims.map((dim, dIdx) => {
                                    const ass = getAssessment(stu.id, act.id, dim.id);
                                    return (
                                      <tr key={dim.id}>
                                        <td className="border border-slate-800 px-2 py-1.5 text-center">
                                          {dIdx + 1}
                                        </td>
                                        <td className="border border-slate-800 px-2.5 py-1.5 font-medium">
                                          {dim.name}
                                        </td>
                                        <td className="border border-slate-800 px-2.5 py-1.5 text-center font-semibold">
                                          {ass
                                            ? `${ass.capaian} (${getCapaianLabel(ass.capaian)})`
                                            : '–'}
                                        </td>
                                        <td className="border border-slate-800 px-2.5 py-1.5">
                                          {ass?.catatan?.trim() || dim.description || '–'}
                                        </td>
                                      </tr>
                                    );
                                  })
                                )}
                              </tbody>
                            </table>

                            {finalDesc && (
                              <div className="rounded border border-slate-400 p-2.5 text-xs leading-relaxed">
                                <span className="font-bold">Deskripsi Capaian: </span>
                                {finalDesc}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Legenda Capaian */}
                  <div className="mt-4 rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-[11px] italic text-slate-700">
                    Keterangan Capaian: BB = Belum Berkembang | MB = Mulai Berkembang | BSH = Berkembang Sesuai Harapan | SAB = Sangat Berkembang
                  </div>

                  {/* Signatures (Layout Standar E-Raport: 2 kolom atas + 1 tengah bawah) */}
                  <div className="raport-keep-together mt-8 space-y-6 text-center text-xs">
                    <div className="grid grid-cols-2 gap-8">
                      <div>
                        <p>Mengetahui,</p>
                        <p>Orang Tua / Wali</p>
                        <div className="h-16" />
                        <p className="font-bold underline">
                          {stu.parentName || '................................'}
                        </p>
                      </div>
                      <div>
                        <p>
                          {school.reportPlace || school.city || '................'},{' '}
                          {school.reportDate || '................'}
                        </p>
                        <p>Wali Kelas</p>
                        <div className="h-16" />
                        <p className="font-bold underline">
                          {school.homeroomTeacher || '................................'}
                        </p>
                        {school.homeroomNip && <p>NIP. {school.homeroomNip}</p>}
                      </div>
                    </div>
                    <div className="mx-auto max-w-xs">
                      <p>Mengetahui,</p>
                      <p>Kepala Sekolah</p>
                      <div className="h-16" />
                      <p className="font-bold underline">
                        {school.principalName || '................................'}
                      </p>
                      {school.principalNip && <p>NIP. {school.principalNip}</p>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default KokurikulerView;

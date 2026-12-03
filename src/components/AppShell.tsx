import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Home,
  Layers,
  Loader2,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PenSquare,
  Printer,
  Search,
  Settings,
  Sparkles,
  Sun,
  Target,
  Users,
  X,
} from 'lucide-react';
import type { NavTabId, SchoolIdentity, Student, Subject, TeacherProfile } from '../types/raport';
import { APP_VERSION, CHANGELOG_ENTRIES } from '../data/version';

interface AppShellProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  school: SchoolIdentity;
  profile: TeacherProfile;
  students: Student[];
  subjects: Subject[];
  isDark: boolean;
  onToggleDark: () => void;
  saveStatus: 'saved' | 'saving' | 'error';
  lastSavedAt: string;
  onSwitchProfile: () => void;
  onSelectStudentFromSearch?: (studentId: string) => void;
  children: React.ReactNode;
}

interface NavItem {
  id: NavTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Utama',
    items: [{ id: 'beranda', label: 'Beranda', icon: Home, keywords: 'dashboard ringkasan kpi' }],
  },
  {
    title: 'Akademik & Nilai',
    items: [
      { id: 'siswa', label: 'Data Siswa', icon: Users, keywords: 'murid peserta didik nis nisn' },
      { id: 'mapel', label: 'Mata Pelajaran', icon: BookOpen, keywords: 'kkm kktp pelajaran' },
      { id: 'tp', label: 'Tujuan Pembelajaran', icon: Target, keywords: 'tp bank capaian' },
      { id: 'nilai', label: 'Input Nilai', icon: PenSquare, keywords: 'uts uas sumatif formatif' },
      { id: 'leger', label: 'Leger Nilai', icon: FileSpreadsheet, keywords: 'rekap peringkat ranking' },
    ],
  },
  {
    title: 'Penilaian Non-Akademik',
    items: [
      { id: 'ekskul', label: 'Ekskul & Absensi', icon: ClipboardCheck, keywords: 'sakit izin alpha catatan' },
      { id: 'kokurikuler', label: 'Kokurikuler (P5)', icon: Sparkles, keywords: 'projek dimensi p5' },
    ],
  },
  {
    title: 'Laporan & Cetak',
    items: [
      { id: 'raport', label: 'Cetak Raport', icon: Printer, keywords: 'print pdf a4 f4' },
      { id: 'sertifikat', label: 'Cetak Sertifikat', icon: Award, keywords: 'piagam prestasi juara' },
      { id: 'penerima', label: 'Tanda Terima', icon: FileText, keywords: 'serah terima wali' },
    ],
  },
  {
    title: 'Pengaturan',
    items: [
      { id: 'identitas', label: 'Identitas & Tema', icon: Settings, keywords: 'sekolah kop warna font' },
      { id: 'backup', label: 'Backup & Restore', icon: Database, keywords: 'json export import snapshot' },
    ],
  },
];

function formatSavedTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  school,
  profile,
  students,
  subjects,
  isDark,
  onToggleDark,
  saveStatus,
  lastSavedAt,
  onSwitchProfile,
  onSelectStudentFromSearch,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const activeMeta = useMemo(() => {
    for (const group of NAV_GROUPS) {
      const found = group.items.find((item) => item.id === activeTab);
      if (found) return { group: group.title, item: found };
    }
    return { group: 'Utama', item: NAV_GROUPS[0].items[0] };
  }, [activeTab]);

  const allNavItems = useMemo(
    () => NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.title }))),
    [],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        setSearchQuery('');
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredNav = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allNavItems;
    return allNavItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.toLowerCase().includes(q)),
    );
  }, [allNavItems, searchQuery]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students.slice(0, 5);
    return students
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.nisn.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [students, searchQuery]);

  const handleSelectNav = (tab: NavTabId) => {
    onSelectTab(tab);
    setMobileOpen(false);
    setPaletteOpen(false);
  };

  const renderSidebarContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full text-white select-none">
      {/* Brand Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <span className="font-bold text-sm tracking-tight block leading-none">RaportKu</span>
              <span className="text-[11px] text-white/70 truncate block mt-0.5">
                {school.schoolName}
              </span>
            </div>
          )}
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu"
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {(!collapsed || isMobile) && (
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/50">
                {group.title}
              </div>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectNav(item.id)}
                      title={collapsed && !isMobile ? item.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'rk-nav-active'
                          : 'text-white/75 hover:text-white hover:bg-white/10'
                      } ${collapsed && !isMobile ? 'justify-center' : ''}`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Sidebar Footer Summary */}
      {(!collapsed || isMobile) && (
        <div className="p-3 border-t border-white/10 text-[11px] text-white/70 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              {students.length} Siswa • {subjects.length} Mapel
            </span>
            <span className="font-mono-num">{school.academicYear}</span>
          </div>
          <div className="flex items-center justify-between text-[10px] text-white/55">
            <span>RaportKu Offline-First</span>
            <button
              type="button"
              onClick={() => setChangelogOpen(true)}
              className="font-mono-num underline decoration-white/30 hover:text-white cursor-pointer"
              title="Lihat catatan versi"
            >
              v{APP_VERSION}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const savedTime = formatSavedTime(lastSavedAt);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex">
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col shrink-0 rk-sidebar transition-all duration-200 sticky top-0 h-screen ${
          collapsed ? 'w-[72px]' : 'w-[256px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] h-full rk-sidebar shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Topbar 56px */}
        <header className="no-print sticky top-0 z-30 h-14 bg-[var(--bg-surface)] border-b border-[var(--border-default)] px-3 sm:px-5 flex items-center justify-between gap-3">
          {/* Left: Sidebar Toggle + Breadcrumb + Context Badge */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              className="hidden lg:inline-flex p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            <div className="min-w-0 flex items-center gap-2">
              <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
                {activeMeta.group} /
              </span>
              <h1 className="text-sm font-bold text-[var(--text-primary)] truncate">
                {activeMeta.item.label}
              </h1>
            </div>

            <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium rk-btn-soft border shrink-0">
              {school.level} • Kelas {school.className} • Fase {school.fase} • Sem. {school.semester}
            </span>
          </div>

          {/* Right: Quick Search, Auto-Save, Theme Toggle, Profile Pill */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPaletteOpen(true);
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-2 h-8 px-2.5 sm:px-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] text-xs text-[var(--text-secondary)] transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cari cepat...</span>
              <kbd className="hidden md:inline-block font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-muted)]">
                Ctrl+K
              </kbd>
            </button>

            {/* Auto-save status indicator (mobile compact) */}
            <div
              aria-live="polite"
              aria-label={
                saveStatus === 'saving'
                  ? 'Menyimpan data lokal'
                  : saveStatus === 'error'
                    ? 'Gagal menyimpan data lokal'
                    : `Tersimpan lokal${savedTime ? ` pukul ${savedTime}` : ''}`
              }
              title={
                saveStatus === 'saving'
                  ? 'Menyimpan...'
                  : saveStatus === 'error'
                    ? 'Gagal simpan'
                    : `Tersimpan lokal${savedTime ? ` • ${savedTime}` : ''}`
              }
              className={`sm:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border ${
                saveStatus === 'error'
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                  : saveStatus === 'saving'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {saveStatus === 'saving' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : saveStatus === 'error' ? (
                <AlertCircle className="w-3.5 h-3.5" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
            </div>

            {/* Auto-save status pill (desktop) */}
            <div
              aria-live="polite"
              className={`hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-medium border ${
                saveStatus === 'error'
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                  : saveStatus === 'saving'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {saveStatus === 'saving' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : saveStatus === 'error' ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Gagal simpan</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Tersimpan lokal{savedTime ? ` • ${savedTime}` : ''}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleDark}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="p-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Active Teacher Profile Pill */}
            <div className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]">
              <div className="w-6 h-6 rounded-lg rk-btn-primary flex items-center justify-center text-[10px] font-bold shrink-0">
                {profile.teacherName.slice(0, 2).toUpperCase()}
              </div>
              <span className="hidden xl:inline text-xs font-semibold text-[var(--text-primary)] max-w-[130px] truncate">
                {profile.teacherName}
              </span>
              <button
                type="button"
                onClick={onSwitchProfile}
                title="Ganti Profil Guru"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-surface)] hover:bg-[var(--bg-canvas)] border border-[var(--border-default)] text-[var(--text-secondary)] cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span className="hidden sm:inline">Ganti Profil</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Scrollable Canvas */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto print-only-container">
          {children}
        </main>
      </div>

      {/* Ctrl+K Command Palette Modal */}
      {paletteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pencarian cepat menu dan siswa"
          className="no-print fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-24 p-4"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-default)]">
              <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ketik nama menu atau nama/NIS siswa..."
                className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                aria-label="Tutup pencarian"
                className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 space-y-3">
              <div>
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Navigasi Modul
                </div>
                {filteredNav.length === 0 ? (
                  <p className="px-2.5 py-2 text-xs text-[var(--text-muted)]">
                    Tidak ada modul yang cocok.
                  </p>
                ) : (
                  <ul className="space-y-0.5">
                    {filteredNav.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectNav(item.id)}
                            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer"
                          >
                            <span className="flex items-center gap-2.5 font-medium">
                              <Icon className="w-4 h-4 text-[var(--primary-text)]" />
                              {item.label}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">{item.group}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {students.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Siswa ({students.length})
                  </div>
                  {filteredStudents.length === 0 ? (
                    <p className="px-2.5 py-2 text-xs text-[var(--text-muted)]">
                      Siswa tidak ditemukan.
                    </p>
                  ) : (
                    <ul className="space-y-0.5">
                      {filteredStudents.map((stu) => (
                        <li key={stu.id}>
                          <button
                            type="button"
                            onClick={() => {
                              if (onSelectStudentFromSearch) {
                                onSelectStudentFromSearch(stu.id);
                                setMobileOpen(false);
                                setPaletteOpen(false);
                              } else {
                                handleSelectNav('raport');
                              }
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer"
                          >
                            <span className="font-medium truncate">{stu.name}</span>
                            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                              NIS {stu.nis || '-'} • Cetak Raport
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Changelog / Version Notes Modal */}
      {changelogOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setChangelogOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-default)]">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Catatan Versi RaportKu
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Versi aktif: <span className="font-mono-num font-semibold">v{APP_VERSION}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChangelogOpen(false)}
                aria-label="Tutup catatan versi"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto p-5 space-y-4">
              {CHANGELOG_ENTRIES.map((entry) => (
                <div
                  key={entry.version}
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold font-mono-num rk-btn-soft border">
                      v{entry.version}
                    </span>
                    <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                      {entry.date}
                    </span>
                  </div>
                  <h3 className="text-xs font-bold text-[var(--text-primary)]">{entry.title}</h3>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
                    {entry.highlights.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import { CertificatePrintView } from './components/CertificatePrintView';
import { EkskulAttendanceView } from './components/EkskulAttendanceView';
import { HomeDashboardView } from './components/HomeDashboardView';
import { InputNilaiView } from './components/InputNilaiView';
import { KokurikulerView } from './components/KokurikulerView';
import { LegerView } from './components/LegerView';
import { RaportPrintView } from './components/RaportPrintView';
import { RaportRecipientPrintView } from './components/RaportRecipientPrintView';
import { SettingsView } from './components/SettingsView';
import { StudentsView } from './components/StudentsView';
import { SubjectsView } from './components/SubjectsView';
import { TpView } from './components/TpView';
import { WelcomeScreen } from './components/WelcomeScreen';
import { createDemoStudents, createInitialWorkspace } from './data/defaults';
import { computeAllStudentStats } from './lib/calculations';
import {
  createSnapshot,
  deleteProfile,
  getDarkModePreference,
  getLastActiveProfileId,
  listProfiles,
  listSnapshots,
  loadWorkspace,
  saveProfile,
  saveWorkspace,
  setDarkModePreference,
  setLastActiveProfileId,
} from './lib/storage';
import { applyThemeToDocument } from './lib/theme';
import type {
  AppWorkspaceData,
  BackupSnapshot,
  NavTabId,
  SchoolIdentity,
  Semester,
  Student,
  Subject,
  TeacherProfile,
} from './types/raport';
import { createBackupEnvelope, readBackupFile } from './utils/backup';
import type { ImportedStudentRow } from './utils/excel';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Terjadi kesalahan tak terduga.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6 text-[var(--text-primary)]">
          <div className="max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm">
            <h1 className="text-lg font-bold">Terjadi Gangguan Tampilan</h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rk-btn-primary mt-4 rounded-lg px-4 py-2 text-sm font-semibold"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function downloadJsonFile(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function App() {
  const [isBooting, setIsBooting] = useState(true);
  const [profiles, setProfiles] = useState<TeacherProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<TeacherProfile | null>(null);
  const [workspace, setWorkspace] = useState<AppWorkspaceData | null>(null);
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>([]);
  const [activeTab, setActiveTab] = useState<NavTabId>('beranda');
  const [selectedRaportStudentId, setSelectedRaportStudentId] = useState<string | undefined>(undefined);
  const [isDark, setIsDark] = useState<boolean>(() => getDarkModePreference());
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<string>('');

  const [deletedStudents, setDeletedStudents] = useState<Array<{ student: Student; index: number }>>([]);
  const [deletedSubjects, setDeletedSubjects] = useState<Array<{ subject: Subject; index: number }>>([]);

  const lastSnapshotHashRef = useRef<string>('');

  // Apply theme tokens whenever dark mode or school theme changes
  useEffect(() => {
    const themeId = workspace?.school.themeId ?? 'kemendikbud';
    const customHex = workspace?.school.customThemeHex ?? '#3730A3';
    applyThemeToDocument(themeId, customHex, isDark);
    setDarkModePreference(isDark);
  }, [isDark, workspace?.school.themeId, workspace?.school.customThemeHex]);

  // Initial boot: load profiles and auto-open last unlocked profile
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loadedProfiles = await listProfiles();
        if (cancelled) return;
        setProfiles(loadedProfiles);

        const lastId = getLastActiveProfileId();
        if (lastId) {
          const found = loadedProfiles.find((p) => p.id === lastId);
          if (found && !found.pinHash) {
            const ws = (await loadWorkspace(found.id)) ?? createInitialWorkspace(found);
            const snaps = await listSnapshots(found.id);
            if (cancelled) return;
            setActiveProfile(found);
            setWorkspace(ws);
            setSnapshots(snaps);
            setLastSavedAt(ws.updatedAt);
            lastSnapshotHashRef.current = JSON.stringify(ws);
          }
        }
      } finally {
        if (!cancelled) setIsBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced auto-save workspace to IndexedDB/localStorage
  useEffect(() => {
    if (!activeProfile || !workspace) return;
    setSaveStatus('saving');
    const timer = window.setTimeout(async () => {
      try {
        await saveWorkspace(activeProfile.id, workspace);
        setSaveStatus('saved');
        setLastSavedAt(new Date().toISOString());
      } catch {
        setSaveStatus('error');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeProfile, workspace]);

  // Periodic auto-backup snapshot based on school.autoBackupEnabled & autoBackupIntervalSec
  useEffect(() => {
    if (!activeProfile || !workspace) return;
    if (workspace.school.autoBackupEnabled === false) return;
    const intervalMs = (workspace.school.autoBackupIntervalSec ?? 60) * 1000;
    const interval = window.setInterval(async () => {
      const serialized = JSON.stringify(workspace);
      if (serialized === lastSnapshotHashRef.current) return;
      lastSnapshotHashRef.current = serialized;
      await createSnapshot(activeProfile.id, workspace, 'Auto-Backup Berkala');
      const updatedSnaps = await listSnapshots(activeProfile.id);
      setSnapshots(updatedSnaps);
    }, intervalMs);
    return () => window.clearInterval(interval);
  }, [
    activeProfile,
    workspace,
    workspace?.school.autoBackupEnabled,
    workspace?.school.autoBackupIntervalSec,
  ]);

  const openProfileWorkspace = useCallback(async (profile: TeacherProfile) => {
    const existing = await loadWorkspace(profile.id);
    const ws = existing ?? createInitialWorkspace(profile);
    if (!existing) {
      await saveWorkspace(profile.id, ws);
    }
    const updatedProfile: TeacherProfile = {
      ...profile,
      updatedAt: new Date().toISOString(),
    };
    await saveProfile(updatedProfile);
    setProfiles((prev) => [updatedProfile, ...prev.filter((p) => p.id !== updatedProfile.id)]);
    setActiveProfile(updatedProfile);
    setWorkspace(ws);
    setSnapshots(await listSnapshots(profile.id));
    setLastActiveProfileId(profile.id);
    setLastSavedAt(ws.updatedAt);
    setActiveTab('beranda');
    setDeletedStudents([]);
    setDeletedSubjects([]);
    lastSnapshotHashRef.current = JSON.stringify(ws);
  }, []);

  const handleCreateProfile = useCallback(
    async (profile: TeacherProfile, withDemo: boolean) => {
      const ws = createInitialWorkspace(profile, { withDemoStudents: withDemo });
      await saveProfile(profile);
      await saveWorkspace(profile.id, ws);
      setProfiles((prev) => [profile, ...prev.filter((p) => p.id !== profile.id)]);
      setActiveProfile(profile);
      setWorkspace(ws);
      setSnapshots(await listSnapshots(profile.id));
      setLastActiveProfileId(profile.id);
      setLastSavedAt(ws.updatedAt);
      setActiveTab('beranda');
      lastSnapshotHashRef.current = JSON.stringify(ws);
    },
    [],
  );

  const handleDeleteProfile = useCallback(async (profileId: string) => {
    await deleteProfile(profileId);
    setProfiles((prev) => prev.filter((p) => p.id !== profileId));
    if (getLastActiveProfileId() === profileId) {
      setLastActiveProfileId(null);
    }
  }, []);

  const handleImportBackupFromWelcome = useCallback(async (file: File) => {
    const now = new Date().toISOString();
    const tempProfile: TeacherProfile = {
      id: `prof_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      teacherName: 'Guru Impor',
      schoolName: 'Sekolah Impor',
      level: 'SD',
      schoolType: 'sd',
      grade: 5,
      fase: 'C',
      className: 'V-A',
      createdAt: now,
      updatedAt: now,
    };
    const fallbackWs = createInitialWorkspace(tempProfile);
    const envelope = await readBackupFile(file, fallbackWs);
    const importedSchool = envelope.data.school;
    const newProfile: TeacherProfile = {
      ...tempProfile,
      teacherName: importedSchool.homeroomTeacher || 'Guru Impor',
      schoolName: importedSchool.schoolName || 'Sekolah Impor',
      level: importedSchool.level,
      schoolType: importedSchool.schoolType,
      grade: importedSchool.grade,
      fase: importedSchool.fase,
      className: importedSchool.className,
    };
    await saveProfile(newProfile);
    await saveWorkspace(newProfile.id, envelope.data);
    setProfiles((prev) => [newProfile, ...prev]);
    setActiveProfile(newProfile);
    setWorkspace(envelope.data);
    setSnapshots(await listSnapshots(newProfile.id));
    setLastActiveProfileId(newProfile.id);
    setActiveTab('beranda');
    lastSnapshotHashRef.current = JSON.stringify(envelope.data);
  }, []);

  const handleSwitchProfile = useCallback(() => {
    setActiveProfile(null);
    setWorkspace(null);
    setLastActiveProfileId(null);
  }, []);

  const updateSchool = useCallback(
    (updater: (prev: SchoolIdentity) => SchoolIdentity) => {
      if (!workspace) return;
      const nextSchool = updater(workspace.school);
      setWorkspace((prev) =>
        prev ? { ...prev, school: nextSchool, updatedAt: new Date().toISOString() } : prev,
      );
      if (activeProfile) {
        const syncedProfile: TeacherProfile = {
          ...activeProfile,
          teacherName: nextSchool.homeroomTeacher || activeProfile.teacherName,
          schoolName: nextSchool.schoolName || activeProfile.schoolName,
          level: nextSchool.level,
          schoolType: nextSchool.schoolType,
          grade: nextSchool.grade,
          fase: nextSchool.fase,
          className: nextSchool.className,
          updatedAt: new Date().toISOString(),
        };
        setActiveProfile(syncedProfile);
        setProfiles((prev) => [
          syncedProfile,
          ...prev.filter((p) => p.id !== syncedProfile.id),
        ]);
        void saveProfile(syncedProfile);
      }
    },
    [workspace, activeProfile],
  );

  const handleAddStudent = useCallback((student: Student) => {
    setWorkspace((prev) =>
      prev
        ? { ...prev, students: [...prev.students, student], updatedAt: new Date().toISOString() }
        : prev,
    );
  }, []);

  const handleUpdateStudent = useCallback(
    (studentId: string, updater: (prev: Student) => Student) => {
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              students: prev.students.map((s) => (s.id === studentId ? updater(s) : s)),
              updatedAt: new Date().toISOString(),
            }
          : prev,
      );
    },
    [],
  );

  const handleDeleteStudent = useCallback(
    (studentId: string) => {
      if (!workspace) return;
      const idx = workspace.students.findIndex((s) => s.id === studentId);
      if (idx === -1) return;
      const removed = workspace.students[idx];
      setDeletedStudents((stack) => [...stack.slice(-9), { student: removed, index: idx }]);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              students: prev.students.filter((s) => s.id !== studentId),
              updatedAt: new Date().toISOString(),
            }
          : prev,
      );
    },
    [workspace],
  );

  const handleUndoDeleteStudent = useCallback(() => {
    if (deletedStudents.length === 0) return;
    const last = deletedStudents[deletedStudents.length - 1];
    setDeletedStudents((stack) => stack.slice(0, -1));
    setWorkspace((prev) => {
      if (!prev) return prev;
      if (prev.students.some((s) => s.id === last.student.id)) return prev;
      const next = [...prev.students];
      next.splice(Math.min(last.index, next.length), 0, last.student);
      return { ...prev, students: next, updatedAt: new Date().toISOString() };
    });
  }, [deletedStudents]);

  const handleImportStudents = useCallback(
    (
      rows: ImportedStudentRow[],
      mode: 'skip-duplicates' | 'update-duplicates' | 'replace-all',
    ): { added: number; updated: number } => {
      if (!workspace) return { added: 0, updated: 0 };

      const toStudent = (row: ImportedStudentRow, idx: number): Student => ({
        id: `stu_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        nis: row.nis,
        nisn: row.nisn,
        name: row.name,
        nickname: row.nickname,
        birthPlace: row.birthPlace,
        birthDate: row.birthDate,
        gender: row.gender,
        religion: row.religion || 'Islam',
        previousEducation: row.previousEducation,
        address: row.address,
        parentName: row.parentName,
        fatherName: row.fatherName,
        motherName: row.motherName,
        fatherJob: row.fatherJob,
        motherJob: row.motherJob,
        parentStreet: row.parentStreet,
        parentVillage: row.parentVillage,
        parentDistrict: row.parentDistrict,
        parentCity: row.parentCity,
        parentProvince: row.parentProvince,
        guardianName: row.guardianName,
        guardianJob: row.guardianJob,
        guardianAddress: row.guardianAddress,
        grades: {},
        tpGrades: {},
        utsGrades: {},
        uasGrades: {},
        attendance: { sakit: 0, izin: 0, alpha: 0 },
        extracurriculars: [],
        teacherNote: '',
      });

      if (mode === 'replace-all') {
        const nextStudents = rows.map((r, i) => toStudent(r, i));
        setWorkspace((prev) =>
          prev ? { ...prev, students: nextStudents, updatedAt: new Date().toISOString() } : prev,
        );
        return { added: nextStudents.length, updated: 0 };
      }

      let added = 0;
      let updated = 0;
      const nextStudents = [...workspace.students];
      rows.forEach((row, idx) => {
        const matchIdx = nextStudents.findIndex(
          (s) =>
            (row.nisn && s.nisn && s.nisn === row.nisn) ||
            (row.nis && s.nis && s.nis === row.nis) ||
            s.name.toLowerCase() === row.name.toLowerCase(),
        );
        if (matchIdx >= 0) {
          if (mode === 'update-duplicates') {
            const existing = nextStudents[matchIdx];
            nextStudents[matchIdx] = {
              ...existing,
              nis: row.nis || existing.nis,
              nisn: row.nisn || existing.nisn,
              name: row.name,
              nickname: row.nickname || existing.nickname,
              gender: row.gender,
              birthPlace: row.birthPlace || existing.birthPlace,
              birthDate: row.birthDate || existing.birthDate,
              religion: row.religion || existing.religion,
              previousEducation: row.previousEducation || existing.previousEducation,
              address: row.address || existing.address,
              fatherName: row.fatherName || existing.fatherName,
              motherName: row.motherName || existing.motherName,
              fatherJob: row.fatherJob || existing.fatherJob,
              motherJob: row.motherJob || existing.motherJob,
              parentStreet: row.parentStreet || existing.parentStreet,
              parentVillage: row.parentVillage || existing.parentVillage,
              parentDistrict: row.parentDistrict || existing.parentDistrict,
              parentCity: row.parentCity || existing.parentCity,
              parentProvince: row.parentProvince || existing.parentProvince,
              guardianName: row.guardianName || existing.guardianName,
              guardianJob: row.guardianJob || existing.guardianJob,
              guardianAddress: row.guardianAddress || existing.guardianAddress,
              parentName: row.parentName || existing.parentName,
            };
            updated += 1;
          }
        } else {
          nextStudents.push(toStudent(row, idx));
          added += 1;
        }
      });

      setWorkspace((prev) =>
        prev ? { ...prev, students: nextStudents, updatedAt: new Date().toISOString() } : prev,
      );
      return { added, updated };
    },
    [workspace],
  );

  const handleAddSubject = useCallback((data: { code: string; name: string; kkm: number }) => {
    const newSub: Subject = {
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      code: data.code,
      name: data.name,
      kkm: data.kkm,
      tps: [],
    };
    setWorkspace((prev) =>
      prev
        ? { ...prev, subjects: [...prev.subjects, newSub], updatedAt: new Date().toISOString() }
        : prev,
    );
  }, []);

  const handleUpdateSubject = useCallback(
    (subjectId: string, data: { code: string; name: string; kkm: number }) => {
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              subjects: prev.subjects.map((s) => (s.id === subjectId ? { ...s, ...data } : s)),
              updatedAt: new Date().toISOString(),
            }
          : prev,
      );
    },
    [],
  );

  const handleDeleteSubject = useCallback(
    (subjectId: string) => {
      if (!workspace) return;
      const idx = workspace.subjects.findIndex((s) => s.id === subjectId);
      if (idx === -1) return;
      const removed = workspace.subjects[idx];
      setDeletedSubjects((stack) => [...stack.slice(-9), { subject: removed, index: idx }]);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              subjects: prev.subjects.filter((s) => s.id !== subjectId),
              updatedAt: new Date().toISOString(),
            }
          : prev,
      );
    },
    [workspace],
  );

  const handleUndoDeleteSubject = useCallback(() => {
    if (deletedSubjects.length === 0) return;
    const last = deletedSubjects[deletedSubjects.length - 1];
    setDeletedSubjects((stack) => stack.slice(0, -1));
    setWorkspace((prev) => {
      if (!prev) return prev;
      if (prev.subjects.some((s) => s.id === last.subject.id)) return prev;
      const next = [...prev.subjects];
      next.splice(Math.min(last.index, next.length), 0, last.subject);
      return { ...prev, subjects: next, updatedAt: new Date().toISOString() };
    });
  }, [deletedSubjects]);

  const handleAddTp = useCallback(
    (subjectId: string, tp: { code: string; description: string; semester?: Semester }) => {
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              subjects: prev.subjects.map((s) =>
                s.id === subjectId
                  ? {
                      ...s,
                      tps: [
                        ...s.tps,
                        {
                          id: `tp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                          code: tp.code,
                          description: tp.description,
                          semester: tp.semester,
                        },
                      ],
                    }
                  : s,
              ),
              updatedAt: new Date().toISOString(),
            }
          : prev,
      );
    },
    [],
  );

  const handleUpdateTp = useCallback(
    (
      subjectId: string,
      tpId: string,
      data: { code: string; description: string; semester?: Semester },
    ) => {
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              subjects: prev.subjects.map((s) =>
                s.id === subjectId
                  ? {
                      ...s,
                      tps: s.tps.map((tp) => (tp.id === tpId ? { ...tp, ...data } : tp)),
                    }
                  : s,
              ),
              updatedAt: new Date().toISOString(),
            }
          : prev,
      );
    },
    [],
  );

  const handleDeleteTp = useCallback((subjectId: string, tpId: string) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            subjects: prev.subjects.map((s) =>
              s.id === subjectId ? { ...s, tps: s.tps.filter((tp) => tp.id !== tpId) } : s,
            ),
            updatedAt: new Date().toISOString(),
          }
        : prev,
    );
  }, []);

  const handleBulkAddTps = useCallback(
    (subjectId: string, items: Array<{ description: string; semester?: Semester }>): number => {
      if (!workspace) return 0;
      const targetSubject = workspace.subjects.find((s) => s.id === subjectId);
      if (!targetSubject) return 0;

      const existingSet = new Set(
        targetSubject.tps.map((t) => t.description.trim().toLowerCase()),
      );
      const newTps = [...targetSubject.tps];
      let addedCount = 0;

      items.forEach((item) => {
        const norm = item.description.trim().toLowerCase();
        if (!norm || existingSet.has(norm)) return;
        existingSet.add(norm);
        addedCount += 1;
        newTps.push({
          id: `tp_${Date.now()}_${newTps.length}_${Math.random().toString(36).slice(2, 5)}`,
          code: `TP ${newTps.length + 1}`,
          description: item.description.trim(),
          semester: item.semester,
        });
      });

      if (addedCount > 0) {
        setWorkspace((prev) =>
          prev
            ? {
                ...prev,
                subjects: prev.subjects.map((s) =>
                  s.id === subjectId ? { ...s, tps: newTps } : s,
                ),
                updatedAt: new Date().toISOString(),
              }
            : prev,
        );
      }
      return addedCount;
    },
    [workspace],
  );

  const handleLoadDemoData = useCallback(() => {
    setWorkspace((prev) => {
      if (!prev) return prev;
      const demoStudents = createDemoStudents(prev.subjects);
      return {
        ...prev,
        students: demoStudents,
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const handleExportBackup = useCallback(() => {
    if (!workspace) return;
    const envelope = createBackupEnvelope(workspace);
    const safeClass = (workspace.school.className || 'Kelas').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const dateStr = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`Backup_RaportKu_${safeClass}_${dateStr}.json`, envelope);
  }, [workspace]);

  const handleImportBackupInWorkspace = useCallback(
    async (file: File) => {
      if (!workspace || !activeProfile) return;
      const envelope = await readBackupFile(file, workspace);
      await createSnapshot(activeProfile.id, workspace, 'Sebelum Import Backup');
      setWorkspace(envelope.data);
      setSnapshots(await listSnapshots(activeProfile.id));
    },
    [workspace, activeProfile],
  );

  const handleRestoreSnapshot = useCallback(
    async (snapshot: BackupSnapshot) => {
      if (!activeProfile || !workspace) return;
      await createSnapshot(activeProfile.id, workspace, 'Sebelum Pulihkan Snapshot');
      setWorkspace(snapshot.data);
      setSnapshots(await listSnapshots(activeProfile.id));
    },
    [activeProfile, workspace],
  );

  const handleCreateManualSnapshot = useCallback(async () => {
    if (!activeProfile || !workspace) return;
    await createSnapshot(activeProfile.id, workspace, 'Snapshot Manual');
    setSnapshots(await listSnapshots(activeProfile.id));
  }, [activeProfile, workspace]);

  const handleResetWorkspace = useCallback(async () => {
    if (!activeProfile || !workspace) return;
    await createSnapshot(activeProfile.id, workspace, 'Sebelum Reset Data');
    const fresh = createInitialWorkspace(activeProfile, { withDemoStudents: false });
    setWorkspace(fresh);
    setSnapshots(await listSnapshots(activeProfile.id));
  }, [activeProfile, workspace]);

  const statsMap = useMemo(() => {
    if (!workspace) return {};
    return computeAllStudentStats(workspace.students, workspace.subjects);
  }, [workspace]);

  if (isBooting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
        <div className="text-sm font-medium">Memuat data lokal RaportKu...</div>
      </div>
    );
  }

  if (!activeProfile || !workspace) {
    return (
      <AppErrorBoundary>
        <WelcomeScreen
          profiles={profiles}
          isDark={isDark}
          onToggleDark={() => setIsDark((d) => !d)}
          onSelectProfile={openProfileWorkspace}
          onCreateProfile={handleCreateProfile}
          onDeleteProfile={handleDeleteProfile}
          onImportBackup={handleImportBackupFromWelcome}
        />
      </AppErrorBoundary>
    );
  }

  return (
    <AppErrorBoundary>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        school={workspace.school}
        profile={activeProfile}
        students={workspace.students}
        subjects={workspace.subjects}
        isDark={isDark}
        onToggleDark={() => setIsDark((d) => !d)}
        saveStatus={saveStatus}
        lastSavedAt={lastSavedAt}
        onSwitchProfile={handleSwitchProfile}
        onSelectStudentFromSearch={(studentId) => {
          setSelectedRaportStudentId(studentId);
          setActiveTab('raport');
        }}
      >
        {activeTab === 'beranda' && (
          <HomeDashboardView
            school={workspace.school}
            students={workspace.students}
            subjects={workspace.subjects}
            statsMap={statsMap}
            kokurikuler={workspace.kokurikuler}
            onUpdateSchool={updateSchool}
            onNavigate={setActiveTab}
            onLoadDemoData={handleLoadDemoData}
          />
        )}

        {activeTab === 'siswa' && (
          <StudentsView
            students={workspace.students}
            school={workspace.school}
            onAddStudent={handleAddStudent}
            onUpdateStudent={handleUpdateStudent}
            onDeleteStudent={handleDeleteStudent}
            onImportStudents={handleImportStudents}
            onUndoDelete={handleUndoDeleteStudent}
            canUndoDelete={deletedStudents.length > 0}
          />
        )}

        {activeTab === 'mapel' && (
          <SubjectsView
            subjects={workspace.subjects}
            school={workspace.school}
            onAddSubject={handleAddSubject}
            onUpdateSubject={handleUpdateSubject}
            onDeleteSubject={handleDeleteSubject}
            onUndoDelete={handleUndoDeleteSubject}
            canUndoDelete={deletedSubjects.length > 0}
          />
        )}

        {activeTab === 'tp' && (
          <TpView
            subjects={workspace.subjects}
            school={workspace.school}
            onAddTp={handleAddTp}
            onUpdateTp={handleUpdateTp}
            onDeleteTp={handleDeleteTp}
            onBulkAddTps={handleBulkAddTps}
          />
        )}

        {activeTab === 'nilai' && (
          <InputNilaiView
            students={workspace.students}
            subjects={workspace.subjects}
            onUpdateStudent={handleUpdateStudent}
          />
        )}

        {activeTab === 'leger' && (
          <LegerView
            students={workspace.students}
            subjects={workspace.subjects}
            statsMap={statsMap}
            school={workspace.school}
          />
        )}

        {activeTab === 'ekskul' && (
          <EkskulAttendanceView
            students={workspace.students}
            statsMap={statsMap}
            school={workspace.school}
            subjects={workspace.subjects}
            onUpdateStudent={handleUpdateStudent}
          />
        )}

        {activeTab === 'kokurikuler' && (
          <KokurikulerView
            students={workspace.students}
            school={workspace.school}
            kokurikuler={workspace.kokurikuler}
            onUpdateKokurikuler={(updater) =>
              setWorkspace((prev) =>
                prev
                  ? {
                      ...prev,
                      kokurikuler: updater(prev.kokurikuler),
                      updatedAt: new Date().toISOString(),
                    }
                  : prev,
              )
            }
          />
        )}

        {activeTab === 'raport' && (
          <RaportPrintView
            students={workspace.students}
            subjects={workspace.subjects}
            statsMap={statsMap}
            school={workspace.school}
            kokurikuler={workspace.kokurikuler}
            onUpdateSchool={updateSchool}
            initialStudentId={selectedRaportStudentId}
            onNavigateToStudents={() => setActiveTab('siswa')}
          />
        )}

        {activeTab === 'sertifikat' && (
          <CertificatePrintView
            students={workspace.students}
            statsMap={statsMap}
            school={workspace.school}
          />
        )}

        {activeTab === 'penerima' && (
          <RaportRecipientPrintView students={workspace.students} school={workspace.school} />
        )}

        {(activeTab === 'identitas' || activeTab === 'backup') && (
          <SettingsView
            school={workspace.school}
            onUpdateSchool={updateSchool}
            snapshots={snapshots}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackupInWorkspace}
            onRestoreSnapshot={handleRestoreSnapshot}
            onCreateManualSnapshot={handleCreateManualSnapshot}
            onResetWorkspace={handleResetWorkspace}
            isDark={isDark}
            initialTab={activeTab === 'backup' ? 'backup' : 'identitas'}
          />
        )}
      </AppShell>
    </AppErrorBoundary>
  );
}

export default App;

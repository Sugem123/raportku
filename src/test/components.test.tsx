import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { WelcomeScreen } from '../components/WelcomeScreen';
import { InputNilaiView } from '../components/InputNilaiView';
import { LegerView } from '../components/LegerView';
import { RaportPrintView } from '../components/RaportPrintView';
import { CertificatePrintView } from '../components/CertificatePrintView';
import { RaportRecipientPrintView } from '../components/RaportRecipientPrintView';
import { createInitialWorkspace } from '../data/defaults';
import { computeAllStudentStats } from '../lib/calculations';
import type { TeacherProfile } from '../types/raport';

const baseProfile: TeacherProfile = {
  id: 'prof_test_1',
  teacherName: 'Ibu Siti Aminah, S.Pd.',
  schoolName: 'SD Negeri Nusantara 01',
  level: 'SD',
  schoolType: 'sd',
  grade: 4,
  fase: 'B',
  className: '4-A',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

function createDemoFixture() {
  const ws = createInitialWorkspace(baseProfile, { withDemoStudents: true });
  const statsMap = computeAllStudentStats(ws.students, ws.subjects);
  return { ws, statsMap };
}

describe('WelcomeScreen', () => {
  it('renders create profile form with SD/SMP/SMA/SMK options and submits valid profile', async () => {
    const onCreateProfile = vi.fn().mockResolvedValue(undefined);
    render(
      <WelcomeScreen
        profiles={[]}
        isDark={false}
        onToggleDark={vi.fn()}
        onSelectProfile={vi.fn()}
        onCreateProfile={onCreateProfile}
        onDeleteProfile={vi.fn()}
        onImportBackup={vi.fn()}
      />,
    );

    const levelSelect = screen.getByLabelText(/Jenjang Pendidikan/i) as HTMLSelectElement;
    const optionValues = Array.from(levelSelect.options).map((o) => o.value);
    expect(optionValues).toEqual(['SD', 'SMP', 'SMA', 'SMK']);

    fireEvent.change(levelSelect, { target: { value: 'SMP' } });
    expect((screen.getByLabelText(/Jenis Sekolah/i) as HTMLSelectElement).value).toBe('smp');

    fireEvent.change(screen.getByLabelText(/Nama Guru \/ Wali Kelas/i), {
      target: { value: 'Pak Budi Santoso, S.Pd.' },
    });
    fireEvent.change(screen.getByLabelText(/Nama Sekolah \/ Madrasah/i), {
      target: { value: 'SMP Negeri 2 Nusantara' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Buat & Masuk Ruang Kerja/i }));

    await waitFor(() => {
      expect(onCreateProfile).toHaveBeenCalledTimes(1);
    });
    const [createdProfile, withDemo] = onCreateProfile.mock.calls[0];
    expect(createdProfile.teacherName).toBe('Pak Budi Santoso, S.Pd.');
    expect(createdProfile.schoolName).toBe('SMP Negeri 2 Nusantara');
    expect(createdProfile.level).toBe('SMP');
    expect(withDemo).toBe(false);
  });

  it('validates that teacher name is required when submitting empty/whitespace', async () => {
    const onCreateProfile = vi.fn().mockResolvedValue(undefined);
    render(
      <WelcomeScreen
        profiles={[]}
        isDark={false}
        onToggleDark={vi.fn()}
        onSelectProfile={vi.fn()}
        onCreateProfile={onCreateProfile}
        onDeleteProfile={vi.fn()}
        onImportBackup={vi.fn()}
      />,
    );

    const teacherInput = screen.getByLabelText(/Nama Guru \/ Wali Kelas/i);
    fireEvent.change(teacherInput, { target: { value: '   ' } });
    const form = teacherInput.closest('form')!;
    fireEvent.submit(form);

    expect(await screen.findByRole('alert')).toHaveTextContent('Nama Guru wajib diisi.');
    expect(onCreateProfile).not.toHaveBeenCalled();
  });

  it('triggers instant demo mode when clicking Mode Demo Instan button', async () => {
    const onCreateProfile = vi.fn().mockResolvedValue(undefined);
    render(
      <WelcomeScreen
        profiles={[]}
        isDark={false}
        onToggleDark={vi.fn()}
        onSelectProfile={vi.fn()}
        onCreateProfile={onCreateProfile}
        onDeleteProfile={vi.fn()}
        onImportBackup={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Mode Demo Instan/i }));

    await waitFor(() => {
      expect(onCreateProfile).toHaveBeenCalledTimes(1);
    });
    const [demoProfile, withDemo] = onCreateProfile.mock.calls[0];
    expect(demoProfile.teacherName).toBeTruthy();
    expect(withDemo).toBe(true);
  });
});

describe('InputNilaiView', () => {
  it('renders student & subject table, updates student on valid score (0-100), and shows error on invalid score (>100)', () => {
    const { ws } = createDemoFixture();
    const onUpdateStudent = vi.fn();

    render(
      <InputNilaiView
        students={ws.students}
        subjects={ws.subjects}
        onUpdateStudent={onUpdateStudent}
      />,
    );

    const subjectSelect = screen.getByLabelText(/Mata Pelajaran/i) as HTMLSelectElement;
    expect(subjectSelect.options.length).toBe(ws.subjects.length);

    const firstStudent = ws.students[0];
    expect(screen.getByText(firstStudent.name)).toBeInTheDocument();

    const utsInput = screen.getByLabelText(`${firstStudent.name} uts`) as HTMLInputElement;
    fireEvent.change(utsInput, { target: { value: '88' } });

    expect(onUpdateStudent).toHaveBeenCalledTimes(1);
    expect(onUpdateStudent.mock.calls[0][0]).toBe(firstStudent.id);

    // Invalid score > 100
    fireEvent.change(utsInput, { target: { value: '105' } });
    expect(screen.getByText('Nilai harus 0–100')).toBeInTheDocument();
    expect(onUpdateStudent).toHaveBeenCalledTimes(1);
  });
});

describe('LegerView', () => {
  it('renders grade matrix, filters by KKM status, and displays student rankings', () => {
    const { ws } = createDemoFixture();
    const firstSubject = ws.subjects[0];

    // Ensure student 0 passes all KKM and student 1 has a score below KKM
    const students = ws.students.slice(0, 3).map((stu, idx) => {
      const grades: Record<string, number> = {};
      for (const sub of ws.subjects) {
        grades[sub.id] = idx === 1 && sub.id === firstSubject.id ? 50 : 85 + idx;
      }
      return { ...stu, grades };
    });
    const statsMap = computeAllStudentStats(students, ws.subjects);

    render(
      <LegerView
        students={students}
        subjects={ws.subjects}
        statsMap={statsMap}
        school={ws.school}
      />,
    );

    const table = screen.getByRole('table');
    expect(within(table).getByText(students[0].name)).toBeInTheDocument();
    expect(within(table).getByText(students[1].name)).toBeInTheDocument();
    expect(within(table).getByText(students[2].name)).toBeInTheDocument();

    // Verify rank column and sorting by Peringkat
    expect(within(table).getByText('Peringkat')).toBeInTheDocument();
    const sortSelect = screen.getByLabelText(/Urutkan/i) as HTMLSelectElement;
    fireEvent.change(sortSelect, { target: { value: 'rank_asc' } });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(within(rows[0]).getByText(students[2].name)).toBeInTheDocument();
    const firstRowCells = within(rows[0]).getAllByRole('cell');
    expect(firstRowCells[firstRowCells.length - 1]).toHaveTextContent('1');
    const thirdRowCells = within(rows[2]).getAllByRole('cell');
    expect(thirdRowCells[thirdRowCells.length - 1]).toHaveTextContent('3');

    // Filter: Tuntas Semua KKM
    fireEvent.click(screen.getByRole('button', { name: 'Tuntas Semua KKM' }));
    expect(within(table).getByText(students[0].name)).toBeInTheDocument();
    expect(within(table).queryByText(students[1].name)).not.toBeInTheDocument();
    expect(within(table).getByText(students[2].name)).toBeInTheDocument();

    // Filter: Ada Nilai < KKM
    fireEvent.click(screen.getByRole('button', { name: 'Ada Nilai < KKM' }));
    expect(within(table).queryByText(students[0].name)).not.toBeInTheDocument();
    expect(within(table).getByText(students[1].name)).toBeInTheDocument();
    expect(within(table).queryByText(students[2].name)).not.toBeInTheDocument();

    // Filter: Semua
    fireEvent.click(screen.getByRole('button', { name: 'Semua' }));
    expect(within(table).getByText(students[0].name)).toBeInTheDocument();
    expect(within(table).getByText(students[1].name)).toBeInTheDocument();
  });
});

describe('RaportPrintView', () => {
  it('renders standard e-raport sections, signatures, and switches to Sampul & Identitas Peserta Didik mode', () => {
    const { ws, statsMap } = createDemoFixture();

    render(
      <RaportPrintView
        students={ws.students}
        subjects={ws.subjects}
        statsMap={statsMap}
        school={ws.school}
        kokurikuler={ws.kokurikuler}
      />,
    );

    expect(screen.getByText('LAPORAN HASIL BELAJAR (RAPORT)')).toBeInTheDocument();
    expect(screen.getByText('A. Intrakurikuler')).toBeInTheDocument();
    expect(screen.getByText('B. Ekstrakurikuler')).toBeInTheDocument();
    expect(screen.getByText(/Ketidakhadiran/)).toBeInTheDocument();
    expect(screen.getByText(/Catatan Wali Kelas/)).toBeInTheDocument();
    expect(screen.getByText(/Tanggapan Orang Tua \/ Wali Murid/)).toBeInTheDocument();

    // Signatures for Wali Kelas & Kepala Sekolah
    expect(screen.getByText(ws.school.homeroomTeacher)).toBeInTheDocument();
    expect(screen.getByText(ws.school.principalName)).toBeInTheDocument();

    // Switch to Cetak Sampul Raport tab
    fireEvent.click(screen.getByRole('button', { name: /Cetak Sampul Raport/i }));
    expect(screen.getByText('R A P O R')).toBeInTheDocument();
    expect(screen.getByText('PESERTA DIDIK')).toBeInTheDocument();

    // Switch to Identitas Peserta Didik tab
    fireEvent.click(screen.getByRole('button', { name: /Identitas Peserta Didik/i }));
    expect(screen.getByText('IDENTITAS PESERTA DIDIK')).toBeInTheDocument();
    expect(screen.getByText('Alamat Orang Tua')).toBeInTheDocument();
    expect(screen.getByText('Wali Peserta Didik')).toBeInTheDocument();
  });
});

describe('CertificatePrintView & RaportRecipientPrintView', () => {
  it('renders CertificatePrintView with piagam title and top-3 ranked students', () => {
    const { ws, statsMap } = createDemoFixture();

    render(
      <CertificatePrintView
        students={ws.students}
        statsMap={statsMap}
        school={ws.school}
      />,
    );

    expect(screen.getAllByText('PIAGAM PENGHARGAAN').length).toBeGreaterThan(0);
    const topStudent = [...ws.students].sort(
      (a, b) => (statsMap[a.id]?.rank ?? 999) - (statsMap[b.id]?.rank ?? 999),
    )[0];
    expect(screen.getAllByText(topStudent.name).length).toBeGreaterThan(0);
  });

  it('renders RaportRecipientPrintView with recipient table and parent names', () => {
    const { ws } = createDemoFixture();

    render(<RaportRecipientPrintView students={ws.students} school={ws.school} />);

    expect(screen.getByText('DAFTAR NAMA PENERIMA RAPORT')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getByText('Nama Siswa')).toBeInTheDocument();
    expect(within(table).getByText('Penerima Raport')).toBeInTheDocument();
    expect(within(table).getByText('Tanda Tangan')).toBeInTheDocument();

    const firstStudent = ws.students[0];
    expect(within(table).getByText(firstStudent.name)).toBeInTheDocument();
    if (firstStudent.parentName) {
      expect(within(table).getByText(firstStudent.parentName)).toBeInTheDocument();
    }
  });
});

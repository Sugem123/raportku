import { describe, expect, it } from 'vitest';
import {
  computeAllStudentStats,
  computeSubjectFinalScore,
  computeWeightedReadiness,
  generateAutoTeacherNote,
  generateSubjectDescription,
  getPredicate,
} from '../lib/calculations';
import { contrastRatio, ensureAccessibleAccent } from '../lib/theme';
import { createInitialWorkspace } from '../data/defaults';
import type { TeacherProfile } from '../types/raport';
import { parseAndValidateBackupJson } from '../utils/backup';
import { generateSalt, hashPin, sha256Pure, verifyPin } from '../utils/crypto';
import { hasZipMagicBytes, sanitizeExcelTextCell } from '../utils/excel';
import { detectImageMagicBytes, isSafeImageDataUrl } from '../utils/image';

const sampleProfile: TeacherProfile = {
  id: 'prof_test',
  teacherName: 'Ibu Siti Aminah, S.Pd',
  schoolName: 'SD Negeri 01',
  level: 'SD',
  schoolType: 'sd',
  grade: 5,
  fase: 'C',
  className: 'V-A',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('Crypto & PIN Security', () => {
  it('hashes and verifies PIN with per-profile salt', async () => {
    const salt = generateSalt();
    expect(salt).toHaveLength(32);
    const hash = await hashPin('123456', salt);
    expect(hash).toHaveLength(64);
    expect(await verifyPin('123456', salt, hash)).toBe(true);
    expect(await verifyPin('654321', salt, hash)).toBe(false);
  });

  it('pure-TS SHA-256 matches standard test vector', () => {
    const digest = sha256Pure(new TextEncoder().encode('abc'));
    expect(digest).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('Backup JSON Validation & Prototype Pollution Guard', () => {
  it('strips __proto__ and validates valid backup envelope', () => {
    const ws = createInitialWorkspace(sampleProfile, { withDemoStudents: true });
    const maliciousJson = JSON.stringify({
      app: 'raportku',
      schemaVersion: 1,
      exportedAt: '2026-12-01T00:00:00.000Z',
      data: {
        ...ws,
        __proto__: { polluted: true },
      },
    });

    const validated = parseAndValidateBackupJson(maliciousJson, ws);
    expect(validated.data.students.length).toBe(ws.students.length);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('rejects backup from another app or malformed JSON', () => {
    const ws = createInitialWorkspace(sampleProfile);
    expect(() => parseAndValidateBackupJson('{bad json', ws)).toThrow();
    expect(() =>
      parseAndValidateBackupJson(JSON.stringify({ app: 'other', data: ws }), ws),
    ).toThrow();
  });
});

describe('Excel Formula Injection & Magic Bytes', () => {
  it('neutralizes formula triggers with leading apostrophe', () => {
    expect(sanitizeExcelTextCell('=CMD()')).toBe("'=CMD()");
    expect(sanitizeExcelTextCell('  +1+1')).toBe("'  +1+1");
    expect(sanitizeExcelTextCell('-100')).toBe("'-100");
    expect(sanitizeExcelTextCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(sanitizeExcelTextCell('\t=1')).toBe("'\t=1");
    expect(sanitizeExcelTextCell('Budi Santoso')).toBe('Budi Santoso');
  });

  it('detects ZIP/XLSX magic bytes', () => {
    expect(hasZipMagicBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(true);
    expect(hasZipMagicBytes(new Uint8Array([0x3c, 0x73, 0x76, 0x67]))).toBe(false);
  });
});

describe('Image Magic Bytes & Data URL Guard', () => {
  it('accepts PNG/JPEG/WebP magic bytes and rejects SVG', () => {
    expect(
      detectImageMagicBytes(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
      ),
    ).toBe('png');
    expect(
      detectImageMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
    ).toBe('jpeg');
    expect(
      detectImageMagicBytes(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
      ),
    ).toBe('webp');
    expect(
      detectImageMagicBytes(new TextEncoder().encode('<svg onload=alert(1)>')),
    ).toBeNull();
  });

  it('rejects svg data URLs', () => {
    expect(isSafeImageDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isSafeImageDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
  });
});

describe('Grade Calculations, Ranking & Theme Contrast', () => {
  it('computes final score, predicate, rank, and description accurately', () => {
    const ws = createInitialWorkspace(sampleProfile, { withDemoStudents: true });
    const sub = ws.subjects[0];
    const stu = ws.students[0];
    const score = computeSubjectFinalScore(stu, sub);
    expect(score).not.toBeNull();
    expect(getPredicate(95, 75)).toBe('A');
    expect(getPredicate(70, 75)).toBe('D');

    const stats = computeAllStudentStats(ws.students, ws.subjects);
    expect(Object.keys(stats)).toHaveLength(ws.students.length);
    const ranks = Object.values(stats).map((s) => s.rank);
    expect(Math.min(...ranks)).toBe(1);

    const desc = generateSubjectDescription(stu, sub, score ?? 85);
    expect(desc.highest.length).toBeGreaterThan(10);
    expect(desc.highest).toContain('Ananda');

    // Custom description override
    const stuCustom = {
      ...stu,
      customDescriptions: { [sub.id]: 'Capaian khusus baris 1\nPerlu latihan baris 2' },
    };
    const customDesc = generateSubjectDescription(stuCustom, sub, 85, 'auto');
    expect(customDesc.highest).toBe('Capaian khusus baris 1');
    expect(customDesc.lowest).toBe('Perlu latihan baris 2');

    // Auto teacher note & weighted readiness
    const note = generateAutoTeacherNote(stu, ws.subjects, stats[stu.id]);
    expect(note.length).toBeGreaterThan(10);

    const readiness = computeWeightedReadiness(ws.school, ws.students, ws.subjects, ws.kokurikuler);
    expect(readiness.totalPercent).toBeGreaterThan(0);
    expect(readiness.totalPercent).toBeLessThanOrEqual(100);
    expect(readiness.indicators).toHaveLength(6);
  });

  it('ensures accessible WCAG AA contrast for custom accent colors', () => {
    const lightSafe = ensureAccessibleAccent('#FACC15', false);
    expect(contrastRatio(lightSafe, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    const darkSafe = ensureAccessibleAccent('#1E1B4B', true);
    expect(contrastRatio(darkSafe, '#111827')).toBeGreaterThanOrEqual(4.5);
  });
});

import type { ThemePresetId } from '../types/raport';

export interface ThemePreset {
  id: Exclude<ThemePresetId, 'custom'>;
  name: string;
  description: string;
  lightHex: string;
  darkHex: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'kemendikbud',
    name: 'Nusantara Indigo',
    description: 'Formal, tenang, standar akademik',
    lightHex: '#3730A3',
    darkHex: '#6366F1',
  },
  {
    id: 'madrasah',
    name: 'Zamrud Pendidikan',
    description: 'Segar, ramah mata, madrasah & umum',
    lightHex: '#047857',
    darkHex: '#10B981',
  },
  {
    id: 'bahari',
    name: 'Biru Samudra',
    description: 'Bersih, modern, terpercaya',
    lightHex: '#0369A1',
    darkHex: '#0EA5E9',
  },
  {
    id: 'garuda',
    name: 'Merah Marun Resmi',
    description: 'Tegas, klasik, seragam sekolah',
    lightHex: '#9F1239',
    darkHex: '#F43F5E',
  },
  {
    id: 'tosca',
    name: 'Teal Modern',
    description: 'Seimbang dan kontemporer',
    lightHex: '#0F766E',
    darkHex: '#14B8A6',
  },
  {
    id: 'ungu',
    name: 'Ungu Cendekia',
    description: 'Kreatif dan elegan',
    lightHex: '#6D28D9',
    darkHex: '#8B5CF6',
  },
  {
    id: 'jingga',
    name: 'Amber Hangat',
    description: 'Hangat dengan kontras terjaga',
    lightHex: '#B45309',
    darkHex: '#F59E0B',
  },
  {
    id: 'slate',
    name: 'Slate Monokrom',
    description: 'Minimalis, fokus penuh pada data',
    lightHex: '#334155',
    darkHex: '#64748B',
  },
];

export function normalizeHex(hex: string, fallback = '#3730A3'): string {
  const cleaned = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[1];
    const g = cleaned[2];
    const b = cleaned[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex(hex);
  return {
    r: parseInt(norm.slice(1, 3), 16),
    g: parseInt(norm.slice(3, 5), 16),
    b: parseInt(norm.slice(5, 7), 16),
  };
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function ensureAccessibleAccent(hex: string, isDark: boolean): string {
  const norm = normalizeHex(hex);
  const { r, g, b } = hexToRgb(norm);
  const hsl = rgbToHsl(r, g, b);

  if (isDark) {
    let l = Math.max(52, Math.min(68, hsl.l));
    let candidate = hslToHex(hsl.h, Math.max(45, hsl.s), l);
    while (contrastRatio(candidate, '#111827') < 4.5 && l < 82) {
      l += 3;
      candidate = hslToHex(hsl.h, Math.max(45, hsl.s), l);
    }
    return candidate;
  }

  let l = Math.min(44, hsl.l);
  let candidate = hslToHex(hsl.h, hsl.s, l);
  while (contrastRatio(candidate, '#FFFFFF') < 4.5 && l > 14) {
    l -= 3;
    candidate = hslToHex(hsl.h, hsl.s, l);
  }
  return candidate;
}

export function computeThemeTokens(
  themeId: ThemePresetId,
  customHex: string,
  isDark: boolean,
): {
  vars: Record<string, string>;
  contrastWarning: boolean;
  suggestedHex: string;
} {
  const preset = THEME_PRESETS.find((p) => p.id === themeId) ?? THEME_PRESETS[0];
  const rawHex = themeId === 'custom' ? normalizeHex(customHex) : isDark ? preset.darkHex : preset.lightHex;

  const fgWhiteRatio = contrastRatio(rawHex, '#FFFFFF');
  const fgDarkRatio = contrastRatio(rawHex, '#0F172A');
  const surfaceRatio = contrastRatio(rawHex, isDark ? '#111827' : '#FFFFFF');
  const contrastWarning = themeId === 'custom' && surfaceRatio < 4.5;
  const suggestedHex = ensureAccessibleAccent(rawHex, isDark);

  const accent = themeId === 'custom' ? rawHex : rawHex;
  const { r, g, b } = hexToRgb(accent);
  const hsl = rgbToHsl(r, g, b);
  const hoverHex = isDark
    ? hslToHex(hsl.h, hsl.s, Math.min(76, hsl.l + 7))
    : hslToHex(hsl.h, hsl.s, Math.max(14, hsl.l - 7));
  const accentFg = fgWhiteRatio >= fgDarkRatio ? '#FFFFFF' : '#0F172A';

  const sidebarFrom = isDark ? '#0F172A' : hslToHex(hsl.h, Math.min(72, Math.max(22, hsl.s * 0.85)), 20);
  const sidebarVia = isDark ? '#0F172A' : hslToHex((hsl.h + 8) % 360, Math.min(70, Math.max(20, hsl.s * 0.8)), 16);
  const sidebarTo = isDark ? '#0F172A' : hslToHex((hsl.h + 14) % 360, Math.min(52, Math.max(16, hsl.s * 0.65)), 12);

  const textAccent = isDark
    ? ensureAccessibleAccent(accent, true)
    : ensureAccessibleAccent(accent, false);

  return {
    vars: {
      '--primary': accent,
      '--primary-hover': hoverHex,
      '--primary-foreground': accentFg,
      '--primary-soft': `rgba(${r}, ${g}, ${b}, ${isDark ? 0.16 : 0.09})`,
      '--primary-soft-hover': `rgba(${r}, ${g}, ${b}, ${isDark ? 0.25 : 0.16})`,
      '--primary-border': `rgba(${r}, ${g}, ${b}, ${isDark ? 0.36 : 0.26})`,
      '--primary-text': textAccent,
      '--sidebar-from': sidebarFrom,
      '--sidebar-via': sidebarVia,
      '--sidebar-to': sidebarTo,
    },
    contrastWarning,
    suggestedHex,
  };
}

export function applyThemeToDocument(
  themeId: ThemePresetId,
  customHex: string,
  isDark: boolean,
): { contrastWarning: boolean; suggestedHex: string } {
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  const { vars, contrastWarning, suggestedHex } = computeThemeTokens(themeId, customHex, isDark);
  for (const [key, val] of Object.entries(vars)) {
    root.style.setProperty(key, val);
  }
  return { contrastWarning, suggestedHex };
}

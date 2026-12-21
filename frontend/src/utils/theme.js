/**
 * utils/theme.js — Token Warna Tema Biru Terpusat (Single Source of Truth untuk JS, Chart.js & ExcelJS)
 * Selaras 100% dengan CSS Variables pada src/index.css.
 */

export const THEME_LIGHT = {
  primary: '#2563EB',
  primaryHover: '#1D4ED8',
  primaryActive: '#1E40AF',
  primarySoft: '#EFF6FF',
  primaryFg: '#FFFFFF',
  bg: '#F5F7FA',
  surface: '#FFFFFF',
  surfaceSubtle: '#F8FAFC',
  border: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#475569',
  sidebarBg: '#0F2A4A',
  sidebarText: '#CBD5E1',
  sidebarGroup: '#94A3B8',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  info: '#0369A1',
  infoSoft: '#E0F2FE',
  chartIn: '#2563EB',
  chartInFill: 'rgba(37, 99, 235, 0.10)',
  chartOut: '#F59E0B',
  chartOutFill: 'rgba(245, 158, 11, 0.10)',
  chartSky: '#0EA5E9',
  chartSkyFill: 'rgba(14, 165, 233, 0.10)',
  chartGrid: 'rgba(148, 163, 184, 0.22)'
};

export const THEME_DARK = {
  primary: '#60A5FA',
  primaryHover: '#3B82F6',
  primaryActive: '#2563EB',
  primarySoft: 'rgba(96, 165, 250, 0.14)',
  primaryFg: '#0B1220',
  bg: '#0B1220',
  surface: '#111C2E',
  surfaceSubtle: '#162338',
  border: '#1F2E45',
  text: '#E2E8F0',
  textSecondary: '#94A3B8',
  sidebarBg: '#0A1628',
  sidebarText: '#CBD5E1',
  sidebarGroup: '#94A3B8',
  success: '#4ADE80',
  successSoft: 'rgba(21, 128, 61, 0.22)',
  warning: '#FBBF24',
  warningSoft: 'rgba(180, 83, 9, 0.24)',
  danger: '#F87171',
  dangerSoft: 'rgba(185, 28, 28, 0.24)',
  info: '#38BDF8',
  infoSoft: 'rgba(3, 105, 161, 0.24)',
  chartIn: '#60A5FA',
  chartInFill: 'rgba(96, 165, 250, 0.10)',
  chartOut: '#F59E0B',
  chartOutFill: 'rgba(245, 158, 11, 0.10)',
  chartSky: '#38BDF8',
  chartSkyFill: 'rgba(56, 189, 248, 0.10)',
  chartGrid: 'rgba(148, 163, 184, 0.14)'
};

/**
 * Palet kategori resmi (tanpa pink, magenta, atau ungu).
 * Kategori baru otomatis mengambil warna berikutnya secara berurutan.
 */
export const CATEGORY_PALETTE = [
  '#2563EB',
  '#0EA5E9',
  '#14B8A6',
  '#F59E0B',
  '#64748B',
  '#22C55E',
  '#EF4444',
  '#1E3A8A'
];

// Warna lama bernuansa pink/ungu/magenta yang dipetakan ulang otomatis ke palet biru netral
const LEGACY_DISALLOWED_HEX = [
  '#7c3aed', '#8b5cf6', '#a855f7', '#c084fc', '#d946ef',
  '#ec4899', '#db2777', '#f472b6', '#be185d', '#4f46e5', '#6366f1'
];

export function getThemeTokens(isDark = false) {
  return isDark ? THEME_DARK : THEME_LIGHT;
}

export function getCategoryColor(rawHex, fallbackIndex = 0) {
  const hex = String(rawHex || '').trim().toLowerCase();
  if (!hex || LEGACY_DISALLOWED_HEX.includes(hex)) {
    return CATEGORY_PALETTE[Math.abs(fallbackIndex) % CATEGORY_PALETTE.length];
  }
  return rawHex;
}

export function getNextCategoryColor(existingCount = 0) {
  return CATEGORY_PALETTE[Math.abs(existingCount) % CATEGORY_PALETTE.length];
}

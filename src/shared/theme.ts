import type { AppearancePrefs, PrimaryColorId, SurfaceId } from './types';

export const PRIMARY_OPTIONS: Array<{ id: PrimaryColorId; label: string; swatch: string }> = [
  { id: 'indigo', label: 'Índigo', swatch: '#6366f1' },
  { id: 'blue', label: 'Azul Royal', swatch: '#3b82f6' },
  { id: 'sky', label: 'Ciano', swatch: '#0ea5e9' },
  { id: 'teal', label: 'Turquesa', swatch: '#14b8a6' },
  { id: 'emerald', label: 'Esmeralda', swatch: '#10b981' },
  { id: 'violet', label: 'Violeta', swatch: '#8b5cf6' },
  { id: 'fuchsia', label: 'Magenta', swatch: '#d946ef' },
  { id: 'amber', label: 'Âmbar', swatch: '#f59e0b' },
  { id: 'orange', label: 'Laranja', swatch: '#f97316' },
  { id: 'rose', label: 'Rosa', swatch: '#f43f5e' },
];

export const SURFACE_OPTIONS: Array<{ id: SurfaceId; label: string; swatch: string }> = [
  { id: 'slate', label: 'Slate', swatch: '#1e293b' },
  { id: 'zinc', label: 'Grafite', swatch: '#27272a' },
  { id: 'stone', label: 'Stone', swatch: '#44403c' },
  { id: 'midnight', label: 'Meia-noite', swatch: '#09090b' },
  { id: 'ocean', label: 'Oceano', swatch: '#16345e' },
  { id: 'forest', label: 'Floresta', swatch: '#14532d' },
  { id: 'plum', label: 'Ameixa', swatch: '#4c1d95' },
  { id: 'espresso', label: 'Café', swatch: '#78350f' },
];

const PRIMARY_TOKENS: Record<
  PrimaryColorId,
  { accent: string; hover: string; textDark: string; textLight: string; soft: string }
> = {
  indigo: { accent: '#4f46e5', hover: '#6366f1', textDark: '#818cf8', textLight: '#4338ca', soft: 'rgba(99, 102, 241, 0.16)' },
  blue: { accent: '#2563eb', hover: '#3b82f6', textDark: '#60a5fa', textLight: '#1d4ed8', soft: 'rgba(59, 130, 246, 0.16)' },
  sky: { accent: '#0284c7', hover: '#0ea5e9', textDark: '#38bdf8', textLight: '#0369a1', soft: 'rgba(14, 165, 233, 0.16)' },
  teal: { accent: '#0d9488', hover: '#14b8a6', textDark: '#2dd4bf', textLight: '#0f766e', soft: 'rgba(20, 184, 166, 0.16)' },
  emerald: { accent: '#059669', hover: '#10b981', textDark: '#34d399', textLight: '#047857', soft: 'rgba(16, 185, 129, 0.16)' },
  violet: { accent: '#7c3aed', hover: '#8b5cf6', textDark: '#a78bfa', textLight: '#6d28d9', soft: 'rgba(139, 92, 246, 0.16)' },
  fuchsia: { accent: '#c026d3', hover: '#d946ef', textDark: '#e879f9', textLight: '#a21caf', soft: 'rgba(217, 70, 239, 0.16)' },
  amber: { accent: '#d97706', hover: '#f59e0b', textDark: '#fbbf24', textLight: '#b45309', soft: 'rgba(245, 158, 11, 0.16)' },
  orange: { accent: '#ea580c', hover: '#f97316', textDark: '#fb923c', textLight: '#c2410c', soft: 'rgba(249, 115, 22, 0.16)' },
  rose: { accent: '#e11d48', hover: '#f43f5e', textDark: '#fb7185', textLight: '#be123c', soft: 'rgba(244, 63, 94, 0.16)' },
};

const SURFACE_TOKENS: Record<
  SurfaceId,
  {
    dark: { bg: string; card: string; elevated: string; border: string };
    light: { bg: string; card: string; elevated: string; border: string };
  }
> = {
  slate: {
    dark: { bg: '#020617', card: '#0f172a', elevated: '#1e293b', border: '#1e293b' },
    light: { bg: '#f8fafc', card: '#ffffff', elevated: '#e2e8f0', border: '#cbd5e1' },
  },
  zinc: {
    dark: { bg: '#09090b', card: '#141417', elevated: '#27272a', border: '#27272a' },
    light: { bg: '#fafafa', card: '#ffffff', elevated: '#e4e4e7', border: '#d4d4d8' },
  },
  stone: {
    dark: { bg: '#0c0a09', card: '#1c1917', elevated: '#292524', border: '#292524' },
    light: { bg: '#fafaf9', card: '#ffffff', elevated: '#e7e5e4', border: '#d6d3d1' },
  },
  midnight: {
    dark: { bg: '#000000', card: '#0a0a0a', elevated: '#171717', border: '#262626' },
    light: { bg: '#ffffff', card: '#f8fafc', elevated: '#e2e8f0', border: '#cbd5e1' },
  },
  ocean: {
    dark: { bg: '#06101e', card: '#0c192c', elevated: '#162742', border: '#1e3557' },
    light: { bg: '#f0f7ff', card: '#ffffff', elevated: '#dbeafe', border: '#bfdbfe' },
  },
  forest: {
    dark: { bg: '#05120c', card: '#0a1f15', elevated: '#133122', border: '#19402d' },
    light: { bg: '#f0fdf4', card: '#ffffff', elevated: '#dcfce7', border: '#bbf7d0' },
  },
  plum: {
    dark: { bg: '#0d0617', card: '#170d26', elevated: '#27173f', border: '#352054' },
    light: { bg: '#faf5ff', card: '#ffffff', elevated: '#f3e8ff', border: '#e9d5ff' },
  },
  espresso: {
    dark: { bg: '#120b07', card: '#1c120c', elevated: '#2b1c14', border: '#3d281c' },
    light: { bg: '#fffbeb', card: '#ffffff', elevated: '#fef3c7', border: '#fde68a' },
  },
};

export function applyAppearance(prefs: AppearancePrefs): void {
  const root = document.documentElement;
  const primary = PRIMARY_TOKENS[prefs.primary] ?? PRIMARY_TOKENS.indigo;
  const surfaceGroup = SURFACE_TOKENS[prefs.surface] ?? SURFACE_TOKENS.slate;
  const surface = prefs.theme === 'light' ? surfaceGroup.light : surfaceGroup.dark;

  root.classList.toggle('theme-light', prefs.theme === 'light');
  root.style.colorScheme = prefs.theme;
  root.style.setProperty('--zp-accent', primary.accent);
  root.style.setProperty('--zp-accent-hover', primary.hover);
  root.style.setProperty('--zp-accent-text', prefs.theme === 'light' ? primary.textLight : primary.textDark);
  root.style.setProperty('--zp-accent-soft', primary.soft);
  root.style.setProperty('--zp-bg', surface.bg);
  root.style.setProperty('--zp-card', surface.card);
  root.style.setProperty('--zp-elevated', surface.elevated);
  root.style.setProperty('--zp-border', surface.border);
}

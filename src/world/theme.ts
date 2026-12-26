import user from '../../wrapped.config';
import type { WrappedConfig } from '../config';
import type { Chapter } from '../scenes/types';
/** Colors are art-directed in display space, so the renderer runs without color management. */
export interface Theme { sky: [string, string, string]; top: string; left: string; right: string; shade: string; mist: string; ink: string; soft: string; accent: string; scrim: string; dark: boolean }
export type ThemeName = Chapter | 'landing';
const BASE: Record<ThemeName, Theme> = {
  landing: { sky: ['#0f5866', '#1f8a8c', '#a9dccb'], top: '#fffaf0', left: '#ffe3cf', right: '#a39bc9', shade: '#7f86b8', mist: '#a9dccb', ink: '#fffbef', soft: '#d8f0e6', accent: '#ffd59a', scrim: '10,62,74', dark: true },
  scale: { sky: ['#115e6b', '#1d7f85', '#9fd6c6'], top: '#fffaf0', left: '#ffe3cf', right: '#a39bc9', shade: '#7f86b8', mist: '#9fd6c6', ink: '#fffbef', soft: '#d8f0e6', accent: '#ffd59a', scrim: '12,70,80', dark: true },
  lineup: { sky: ['#1c3566', '#2b6390', '#f0c287'], top: '#fff6e4', left: '#ffd9b8', right: '#8f95cf', shade: '#6c78b4', mist: '#f0c287', ink: '#fffaf0', soft: '#d7e6f5', accent: '#ffcf86', scrim: '22,48,92', dark: true },
  work: { sky: ['#b9a9d2', '#dfc3d2', '#fae3bd'], top: '#fffaf0', left: '#ffe2c0', right: '#b3a0cf', shade: '#9a8cc4', mist: '#fae3bd', ink: '#2a2348', soft: '#4a4069', accent: '#8a3f35', scrim: '230,212,230', dark: false },
  habits: { sky: ['#241f4d', '#51397b', '#d9849c'], top: '#ffeef0', left: '#f7b9b5', right: '#7d6fc0', shade: '#5a4f9e', mist: '#d9849c', ink: '#fff7f3', soft: '#e6d6f0', accent: '#ffc98f', scrim: '36,28,78', dark: true },
  reflection: { sky: ['#f7bfa2', '#fbdcbc', '#bfe3d2'], top: '#fffcf2', left: '#ffe0c4', right: '#a9b3cf', shade: '#93a3c4', mist: '#bfe3d2', ink: '#2b2a45', soft: '#4c4a63', accent: '#92392f', scrim: '252,222,192', dark: false },
};
/** Built-in colors with any overrides from wrapped.config.ts on top. */
export function applyColors(base: Record<ThemeName, Theme>, over: WrappedConfig['colors']): Record<ThemeName, Theme> {
  const out = { ...base }; const ok = (v: unknown) => typeof v !== 'string' || /^#[0-9a-f]{6}$/i.test(v);
  for (const [k, v] of Object.entries(over) as [ThemeName, Partial<Theme>][]) {
    if (!base[k]) throw new Error(`wrapped.config.ts: "${k}" is not a chapter. Use ${Object.keys(base).join(', ')}.`);
    for (const [f, c] of Object.entries(v)) if (f !== 'scrim' && !(Array.isArray(c) ? c.length === 3 && c.every(ok) : ok(c))) throw new Error(`wrapped.config.ts: colors.${k}.${f} needs six-digit hex colors, such as #1d7f85.`);
    out[k] = { ...base[k], ...v };
  }
  return out;
}
export const THEMES = applyColors(BASE, user.colors);
export const PAL = { ivory: '#f7ead0', porcelain: '#fbf5e6', stone: '#e9d7b6', coral: '#ee7c6b', saffron: '#e9b45c', teal: '#5dbfa9', lagoon: '#2f8e95', lilac: '#b8a5d0', mauve: '#cda6bf', rose: '#f3b3a6', sky: '#8fc6dd', leaf: '#7fbf96', leafDark: '#5aa183', gold: '#f3cf86', ink: '#5b5f8d', pearl: '#fffdf6', blue: '#7f93d6', glow: '#fff1c4' };

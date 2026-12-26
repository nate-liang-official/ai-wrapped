import type { Metric } from '../data/contracts';
export type Chapter = 'scale' | 'lineup' | 'work' | 'habits' | 'reflection';
export const CHAPTERS: { id: Chapter; label: string }[] = [
  { id: 'scale', label: 'The scale' }, { id: 'lineup', label: 'Your AI lineup' }, { id: 'work', label: 'The work' }, { id: 'habits', label: 'Your habits' }, { id: 'reflection', label: 'The year in review' },
];
export type Layout = 'left' | 'right' | 'top';
export interface Tint { label: string; color: string }
export type Art =
  | { kind: 'seed' } | { kind: 'terrace'; userShare: number; tiles: number } | { kind: 'doors'; doors: number }
  | { kind: 'calendar'; start: string; days: number[] } | { kind: 'months'; values: (number | null)[]; labels: string[]; top: number }
  | { kind: 'towers'; items: { label: string; share: number; color: string }[] } | { kind: 'medals'; items: { label: string; share: number }[] }
  | { kind: 'viaduct'; months: { label: string; parts: { color: string; share: number }[] | null }[] }
  | { kind: 'districts'; products: { label: string; color: string; topics: { label: string; share: number; color: string }[] }[] }
  | { kind: 'topics'; items: { id: string; label: string; share: number }[] }
  | { kind: 'graph'; nodes: { label: string; weight: number; color: string }[]; links: [number, number, number][] }
  | { kind: 'crane'; done: number } | { kind: 'clocktower'; hours: number } | { kind: 'parallel'; lanes: number }
  | { kind: 'workshop'; items: { label: string; share: number }[] } | { kind: 'prisms'; pools: { label: string; share: number; color: string }[]; vault: boolean }
  | { kind: 'vessels'; items: { label: string; share: number }[] } | { kind: 'dial'; hours: number[] } | { kind: 'stairwell'; steps: number }
  | { kind: 'echo'; blocks: number } | { kind: 'rotator'; turns: number } | { kind: 'mirror'; a: number; b: number; la: string; lb: string }
  | { kind: 'eras'; items: { label: string; months: number; color: string; topic: string }[] } | { kind: 'emblem'; id: string } | { kind: 'world' };

export interface Row { label: string; value: string; share?: number; color?: string; muted?: boolean }
export interface SceneVM {
  id: string; chapter: Chapter; layout: Layout; headline: string; hero: { text: string; n?: number; suffix?: string } | null; unit?: string; body?: string;
  facts: { value: string; label: string }[]; rows?: Row[]; rowsTitle?: string; badge?: string; art: Art; alt: string; receipts: string[];
  /** The user's own words or names. Shown only after a local, explicit reveal. */
  secret?: { button: string; text: string }; /** Safe for a still export without review. */ shareable: boolean;
}
export interface Moment { id: string; label: string; text: string; detail: string }
export interface Story {
  scenes: SceneVM[]; metrics: Record<string, Metric<any>>; moments: Moment[]; demo: boolean; year: number; range: { start: string; end: string; label: string }; name: string;
  topics: { id: string; label: string; n: number; private: boolean }[]; projects: string[]; phrases: string[]; sources: { label: string; kind: string; from?: string; to?: string; caps: string[]; warnings: string[] }[];
  notes: string[]; empty: boolean; archetype: { id: string; name: string; line: string; why: string[]; secondary?: string } | null; privateTopTopic: boolean;
}

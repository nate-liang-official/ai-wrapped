import type { ImportedSource, Prefs, SourceRecord } from './contracts';
import { importFiles, type Issue, type Limits, type Progress } from './ingest';
import { mergeSources } from './dedupe';
import { SourceBuilder } from './adapters/shared';
import { billingRow, runRow, usageRow } from './adapters/tabular';
import { aggregate } from '../analytics/aggregate';
import { buildStory } from '../analytics/scenePlan';
import { demoSources } from '../demo/generate';
import { clearAll, loadAll, saveAll } from './storage';

export interface SourceSummary extends SourceRecord { prompts: number; replies: number; runs: number; tools: number; usage: number; billing: number; rejected: number }
export type ManualKind = 'usage' | 'billing' | 'runtime';
export interface ManualEntry { id: string; kind: ManualKind; fields: Record<string, string> }
const summary = (s: ImportedSource): SourceSummary => ({ ...s.source, prompts: s.messages.filter((m) => m.userAuthored).length, replies: s.messages.filter((m) => m.visibleResponse).length, runs: s.runs.length, tools: s.tools.length, usage: s.usage.length, billing: s.billing.length, rejected: s.rejected });

/** Holds imported records. Runs inside the worker; the page only ever receives summaries and finished story text. */
export class Engine {
  private sources: ImportedSource[] = []; private manual: ManualEntry[] = []; private cancel = false; private demo: ImportedSource[] | null = null; private remember = false;
  cancelImport() { this.cancel = true; }
  list() { return this.sources.map(summary); }

  async import(files: File[], onProgress?: (p: Progress) => void, limits?: Limits): Promise<{ sources: SourceSummary[]; issues: Issue[]; added: number }> {
    this.cancel = false; const res = await importFiles(files, { known: new Set(this.sources.map((s) => s.source.contentHash)), onProgress, cancelled: () => this.cancel, limits });
    this.sources.push(...res.sources); let issues = res.issues; if (this.remember) issues = [...issues, ...(await this.persist())]; return { sources: this.list(), issues, added: res.sources.length };
  }
  async remove(id: string) { this.sources = this.sources.filter((s) => s.source.id !== id); if (this.remember) await this.persist(); return this.list(); }
  years() { const y = new Set<number>(); for (const s of this.sources) { for (const m of s.messages) if (m.timestamp) y.add(Number(m.timestamp.slice(0, 4))); for (const u of [...s.billing.map((b) => b.chargedAt), ...s.usage.map((x) => x.periodStart)]) y.add(Number(u.slice(0, 4))); } return [...y].sort((a, b) => b - a); }

  async addManual(kind: ManualKind, fields: Record<string, string>): Promise<{ error?: string; entries: ManualEntry[] }> {
    const e: ManualEntry = { id: `m${Date.now().toString(36)}${this.manual.length}`, kind, fields }; const b = this.manualSource([e]); const n = b.rec.usage.length + b.rec.billing.length;
    if (n !== 1) return { error: b.build().source.warnings[0]?.replace(/^Some \w+ records were skipped: /, '') ?? 'Check the dates and the amount.', entries: this.manual }; this.manual = [...this.manual, e]; if (this.remember) await this.persist(); return { entries: this.manual };
  }
  async removeManual(id: string) { this.manual = this.manual.filter((e) => e.id !== id); if (this.remember) await this.persist(); return this.manual; }
  private manualSource(entries: ManualEntry[]) {
    const b = new SourceBuilder({ id: 'manual', provider: 'other', surface: 'other', accountKey: 'local', kind: 'manual', filename: 'Entered by you', contentHash: 'manual' });
    for (const e of entries) { const f: Record<string, string> = { ...e.fields, id: e.id }; if (e.kind === 'billing') billingRow({ ...f, transaction_id: e.id }, b, 'manual'); else { if (e.kind === 'usage' && !f.unit) { b.rejected++; b.warn('A unit is required'); continue; } usageRow(e.kind === 'runtime' ? { ...f, metric: 'agent_seconds', amount: f.amount ? String(Number(f.amount) * 60) : '', unit: 'seconds' } : f, b, 'manual'); } }
    void runRow; return b;
  }

  story(prefs: Prefs, demo: boolean) {
    const src = demo ? (this.demo ??= demoSources(Number(prefs.start.slice(0, 4)))) : [...this.sources, ...(this.manual.length ? [this.manualSource(this.manual).build()] : [])];
    const merged = mergeSources(src); return buildStory(aggregate(merged, src, prefs, demo ? new Date(`${prefs.end}T00:00:00Z`) : new Date()), src, prefs, demo);
  }
  async setRemember(on: boolean) { this.remember = on; if (on) return this.persist(); await clearAll(); return []; }
  private async persist(): Promise<Issue[]> { try { await saveAll({ sources: this.sources, manual: this.manual }); return []; } catch { return [{ file: 'This browser', level: 'warning', text: 'Your records could not be saved here. They stay available until you close the tab.' }]; } }
  async restore() { const d = await loadAll(); if (d) { this.sources = d.sources; this.manual = d.manual; this.remember = true; } return { sources: this.list(), entries: this.manual, restored: !!d }; }
  async clear() { this.sources = []; this.manual = []; this.remember = false; await clearAll(); }
}

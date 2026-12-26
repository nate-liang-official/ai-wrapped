import { AgentRun, BillingEvent, Conversation, ImportedSource, Message, Records, SourceRecord, ToolEvent, UsageEvent, emptyRecords } from '../contracts';
import type { ZodType } from 'zod';

export const MAX_TEXT = 6000;

/** cyrb53: fast non-cryptographic fingerprint. Used for identity only. */
export function hash(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
export function hashBytes(b: Uint8Array, seed = 7): string {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < b.length; i++) { h1 = Math.imul(h1 ^ b[i], 2654435761); h2 = Math.imul(h2 ^ b[i], 1597334677); }
  return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36));
}

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069\ufeff]/g;
export const clean = (s: string) => s.replace(CONTROL, '');
export const words = (s: string) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) ?? []).length;

export function toIso(v: unknown): string | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v <= 0) return null;
    const d = new Date(v > 1e11 ? v : v * 1000);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof v !== 'string') return null;
  if (/^\d{9,13}(\.\d+)?$/.test(v)) return toIso(Number(v));
  const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T00:00:00Z' : v);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

export const isObj = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

export function textFields(raw: string) {
  const t = clean(raw);
  return { text: t.slice(0, MAX_TEXT), wordCount: words(t), textHash: hash(t.trim().replace(/\s+/g, ' ')) };
}

export function categorize(name: string, input?: any): { category: ToolEvent['category']; isTest: boolean } {
  const n = name.toLowerCase();
  const cmd = typeof input === 'string' ? input : isObj(input) ? String(input.command ?? input.cmd ?? '') : '';
  const isShell = /bash|shell|exec|terminal|run_script|javascript_tool|repl|code_interpreter|run-command|apply_command/.test(n);
  // Conservative: only recognised test runners in command position.
  const isTest = isShell && /(^|[;&|]\s*|\s)(npm (run )?test|npx (vitest|jest|playwright test)|vitest( run)?|jest|pytest|python3? -m (pytest|unittest)|go test|cargo test|mvn test|gradle test|rspec|yarn test|pnpm test)\b/.test(cmd);
  let category: ToolEvent['category'] = 'other';
  if (isTest) category = 'test';
  else if (/chrome|browser|navigate|computer|screenshot|get_page|read_page|webview/.test(n)) category = 'browser';
  else if (/write|edit|str_replace|create_file|apply_patch|dc_|notebookedit|update_file|delete_file|copy_file/.test(n)) category = 'write';
  else if (isShell) category = 'shell';
  else if (/search|web_fetch|webfetch|fetch|grep|glob|find/.test(n)) category = 'search';
  else if (/image|draw|show_widget|figma|canva/.test(n)) category = 'image';
  else if (/read|view|cat|list|ls\b|open/.test(n)) category = 'read';
  return { category, isTest };
}
export const isWriteTool = (name: string) => /^(write|edit|multiedit|create_file|str_replace|str_replace_based_edit_tool|write_file|dc_write|notebookedit|apply_patch)$/i.test(name);

export interface AdapterContext {
  sourceId: string; filename: string; accountKey: string; warn: (code: string, n?: number) => void;
}

/** Accumulates validated records for one imported file. */
export class SourceBuilder {
  rec: Records = emptyRecords();
  rejected = 0;
  private warnings = new Map<string, number>();
  private seen = new Set<string>();
  caps = new Set<string>();
  constructor(public meta: Omit<SourceRecord, 'warnings' | 'capabilities' | 'coverageStart' | 'coverageEnd' | 'importedAt' | 'coverageKnown'> & { coverageKnown?: boolean }) {}
  warn(text: string, n = 1) { this.warnings.set(text, (this.warnings.get(text) ?? 0) + n); }
  private put<T extends { id: string }>(schema: ZodType<T>, list: T[], v: T, what: string) {
    const key = what + v.id;
    if (this.seen.has(key)) return false;
    const r = schema.safeParse(v);
    if (!r.success) { this.rejected++; this.warn(`Some ${what} records were skipped: ${r.error.issues[0]?.message ?? 'invalid'}`); return false; }
    this.seen.add(key); list.push(r.data); return true;
  }
  conversation(v: Conversation) { return this.put(Conversation, this.rec.conversations, v, 'conversation'); }
  message(v: Message) { return this.put(Message, this.rec.messages, v, 'message'); }
  run(v: AgentRun) { return this.put(AgentRun, this.rec.runs, v, 'agent run'); }
  tool(v: ToolEvent) { return this.put(ToolEvent, this.rec.tools, v, 'tool'); }
  usage(v: UsageEvent) { return this.put(UsageEvent as any, this.rec.usage, v, 'usage'); }
  billing(v: BillingEvent) { return this.put(BillingEvent, this.rec.billing, v, 'billing'); }
  get empty() { return Object.values(this.rec).every((l) => l.length === 0); }

  build(): ImportedSource {
    const { rec } = this;
    const dates: string[] = [];
    for (const m of rec.messages) if (m.timestamp) dates.push(m.timestamp);
    for (const r of rec.runs) if (r.startedAt) dates.push(r.startedAt);
    for (const t of rec.tools) if (t.timestamp) dates.push(t.timestamp);
    for (const u of rec.usage) dates.push(u.periodStart);
    for (const b of rec.billing) dates.push(b.chargedAt);
    let lo: string | undefined, hi: string | undefined;
    for (const d of dates) { if (!lo || d < lo) lo = d; if (!hi || d > hi) hi = d; }
    if (rec.messages.some((m) => m.userAuthored)) this.caps.add('prompts');
    if (rec.messages.some((m) => m.visibleResponse)) this.caps.add('replies');
    if (rec.messages.some((m) => m.modelId)) this.caps.add('models');
    if (rec.runs.length) this.caps.add('agent runs');
    if (rec.runs.some((r) => r.durationQuality !== 'unavailable')) this.caps.add('agent timing');
    if (rec.tools.length) this.caps.add('tool actions');
    if (rec.usage.some((u) => /credits|allowance/.test(u.metric))) this.caps.add('credits');
    if (rec.usage.some((u) => /tokens/.test(u.metric))) this.caps.add('tokens');
    if (rec.billing.length) this.caps.add('spending');
    const undated = rec.messages.filter((m) => !m.timestamp && (m.userAuthored || m.visibleResponse)).length;
    if (undated) this.warn(`${undated} messages have no date. They are kept out of every dated metric.`);
    if (this.rejected) this.warn(`${this.rejected} malformed records were skipped.`);
    return {
      ...rec, rejected: this.rejected, undated,
      source: {
        ...this.meta, coverageKnown: this.meta.coverageKnown ?? false, importedAt: new Date().toISOString(),
        coverageStart: lo, coverageEnd: hi, capabilities: [...this.caps],
        warnings: [...this.warnings].map(([t, n]) => (n > 1 && !/^\d/.test(t) ? `${t} (${n.toLocaleString('en-US')})` : t)),
      },
    };
  }
}

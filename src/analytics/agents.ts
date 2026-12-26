import type { AgentRun, Interval, ToolEvent, UsageEvent } from '../data/contracts';
type Iv = [number, number];
export const toIv = (l: Interval[] | undefined): Iv[] => (l ?? []).map((i) => [Date.parse(i.start), Date.parse(i.end)] as Iv).filter(([a, b]) => b > a);
export function union(l: Iv[]): Iv[] {
  const s = [...l].sort((a, b) => a[0] - b[0]); const out: Iv[] = [];
  for (const [a, b] of s) { const t = out.at(-1); if (t && a <= t[1]) t[1] = Math.max(t[1], b); else out.push([a, b]); } return out;
}
export const total = (l: Iv[]) => l.reduce((n, [a, b]) => n + b - a, 0);
export const clip = (l: Iv[], lo: number, hi: number): Iv[] => l.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)] as Iv).filter(([a, b]) => b > a);
export function subtract(a: Iv[], b: Iv[]): Iv[] {
  let out = union(a);
  for (const [s, e] of union(b)) out = out.flatMap(([x, y]) => (e <= x || s >= y ? [[x, y] as Iv] : [[x, s] as Iv, [e, y] as Iv].filter(([p, q]) => q > p)));
  return out;
}
export function peak(per: Map<string, Iv[]>) {
  const ev: [number, number][] = []; for (const l of per.values()) for (const [a, b] of union(l)) ev.push([a, 1], [b, -1]);
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let n = 0, best = 0, at = 0; for (const [t, d] of ev) { n += d; if (n > best) { best = n; at = t; } } return { peak: best, at };
}
const INFER_CAP = 30 * 60_000;

export function agentStats(runs: AgentRun[], tools: ToolEvent[], usage: UsageEvent[], lo: number, hi: number) {
  const inRange = (t: string | null) => !!t && Date.parse(t) >= lo && Date.parse(t) < hi;
  const top = runs.filter((r) => r.kind === 'explicit_task' && !r.parentRunId);
  const started = top.filter((r) => inRange(r.startedAt)); const completed = top.filter((r) => r.status === 'completed' && inRange(r.endedAt));
  const terminal = started.filter((r) => ['completed', 'failed', 'cancelled'].includes(r.status) && r.endedAt && Date.parse(r.endedAt) < hi);
  const turns = runs.filter((r) => r.kind === 'inferred_turn' && inRange(r.startedAt)); const subs = new Set(runs.filter((r) => r.kind === 'subagent' && inRange(r.startedAt)).map((r) => r.agentId ?? r.id));

  // Active work, unioned per execution. A child-inclusive parent only keeps its own share.
  const kids = new Map<string, Iv[]>(); for (const r of runs) if (r.parentRunId) kids.set(r.parentRunId, [...(kids.get(r.parentRunId) ?? []), ...toIv(r.activeIntervals)]);
  const reported = usage.filter((u) => u.metric === 'agent_seconds'); const active = new Map<string, Iv[]>();
  for (const r of runs) {
    if (r.durationQuality !== 'explicit_active') continue;
    let iv = clip(toIv(r.activeIntervals), lo, hi); if (r.childInclusive) iv = subtract(iv, kids.get(r.id) ?? []);
    if (r.excludedIntervals) iv = subtract(iv, toIv(r.excludedIntervals));
    const cover = reported.filter((u) => u.provider === r.provider && (!u.surface || u.surface === r.surface)).map((u) => [Date.parse(u.periodStart), Date.parse(u.periodEnd)] as Iv);
    if (cover.length) iv = subtract(iv, cover); // the provider total already covers this window
    if (!iv.length) continue; const key = r.id; active.set(key, [...(active.get(key) ?? []), ...iv]);
  }
  let activeMs = 0; for (const l of active.values()) activeMs += total(union(l));
  const repSec = reported.filter((u) => Date.parse(u.periodStart) >= lo && Date.parse(u.periodEnd) <= hi).reduce((n, u) => n + u.amount * (/min/i.test(u.unit) ? 60 : /hour/i.test(u.unit) ? 3600 : 1), 0);
  const hasActive = active.size > 0 || repSec > 0;

  const timed = runs.filter((r) => (r.durationQuality === 'explicit_elapsed' || r.durationQuality === 'explicit_active') && r.startedAt && r.endedAt && r.status !== 'running');
  const span = (r: AgentRun) => [Date.parse(r.startedAt!), Date.parse(r.endedAt!)] as Iv; const spans = timed.map(span).filter(([a, b]) => b > a);
  const elapsedMs = total(union(clip(spans, lo, hi))); const topSpans = timed.filter((r) => r.kind !== 'subagent').map(span).filter(([a, b]) => b > a); const sumMs = total(clip(topSpans, lo, hi));
  const est = runs.filter((r) => r.durationQuality === 'inferred_elapsed' && inRange(r.startedAt) && r.endedAt).map(span).filter(([a, b]) => b > a && b - a <= INFER_CAP);

  const pool = (l: AgentRun[]) => l.filter((r) => inRange(r.startedAt)).map((r) => ({ r, ms: Date.parse(r.endedAt!) - Date.parse(r.startedAt!) })).filter((x) => x.ms > 0).sort((a, b) => b.ms - a.ms || a.r.id.localeCompare(b.r.id))[0];
  const longestTask = pool(timed.filter((r) => r.kind === 'explicit_task')); const longestTurn = pool(timed.filter((r) => r.kind === 'inferred_turn'));
  const pk = peak(active); let par = { ...pk, basis: 'active' as 'active' | 'open' };
  if (pk.peak < 2) { const open = new Map<string, Iv[]>(); for (const r of timed) open.set(r.id, clip([span(r)], lo, hi)); const o = peak(open); if (o.peak > pk.peak) par = { ...o, basis: 'open' }; }

  const calls = tools.filter((t) => t.isCall && inRange(t.timestamp)); const cat: Record<string, number> = {}; for (const c of calls) cat[c.category] = (cat[c.category] ?? 0) + 1;
  const files = new Set(calls.filter((c) => c.fileKey && c.status !== 'failure').map((c) => c.fileKey)); const taskIds = new Set(started.map((r) => r.id));
  return {
    started: started.length, completed: completed.length, terminal: terminal.length, terminalCompleted: terminal.filter((r) => r.status === 'completed').length, unknownStatus: started.length - terminal.length,
    turns: turns.length, subagents: subs.size, activeMs: activeMs + repSec * 1000, hasActive, reportedActive: repSec > 0, timedRuns: active.size, allRuns: runs.filter((r) => inRange(r.startedAt)).length,
    elapsedMs, sumMs, hasElapsed: spans.length > 0, estimatedMs: total(est), hasEstimate: est.length > 0, estimatedRuns: est.length, longestTask, longestTurn, parallel: par,
    calls: calls.length, categories: Object.entries(cat).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), files: files.size, tests: calls.filter((c) => c.isTest).length, matched: calls.filter((c) => c.runId && taskIds.has(c.runId)).length,
  };
}
export type AgentStats = ReturnType<typeof agentStats>;
export const fmtMinutes = (ms: number) => { const m = Math.round(ms / 60000); if (ms > 0 && ms < 60000) return `${Math.round(ms / 1000)} seconds`; const h = Math.floor(m / 60); return h ? `${h.toLocaleString('en-US')}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`; };

import type { BillingEvent, ImportedSource, Message, Records, UsageEvent } from './contracts';
import { emptyRecords } from './contracts';

export interface Merged extends Records { notes: string[]; duplicates: number; ambiguous: number }

const byId = <T extends { id: string }>(lists: T[][], onDup: () => void): T[] => {
  const m = new Map<string, T>(); for (const l of lists) for (const x of l) if (m.has(x.id)) onDup(); else m.set(x.id, x); return [...m.values()];
};

export function mergeSources(sources: ImportedSource[]): Merged {
  let duplicates = 0, ambiguous = 0; const notes: string[] = []; const dup = () => { duplicates++; };
  if (!sources.length) return { ...emptyRecords(), notes, duplicates, ambiguous };
  const conversations = byId(sources.map((s) => s.conversations), dup), runs = byId(sources.map((s) => s.runs), dup), tools = byId(sources.map((s) => s.tools), dup);
  let messages = byId(sources.map((s) => s.messages), dup);
  if (sources.length > 1) ({ messages, collapsed: duplicates, ambiguous } = crossSource(messages, conversations, duplicates));
  const prov = new Map(sources.map((s) => [s.source.id, s.source.provider]));
  void prov;
  const usage = reconcileUsage(byId(sources.map((s) => s.usage), dup));
  const billing = reconcileBilling(byId(sources.map((s) => s.billing), dup));
  if (usage.dropped) notes.push(`${usage.dropped} overlapping usage records were set aside so nothing is counted twice.`);
  if (billing.dropped) notes.push(`${billing.dropped} repeated invoice records were set aside.`);
  if (ambiguous) notes.push(`${ambiguous} messages look alike across sources but could not be confirmed as copies, so both were kept.`);
  return { conversations, messages, runs, tools, usage: usage.kept, billing: billing.kept, notes, duplicates, ambiguous };
}

/** Collapses copies across different sources only when text, time and a neighbour all agree. */
function crossSource(messages: Message[], conversations: { id: string; provider: string }[], base: number) {
  const provider = new Map(conversations.map((c) => [c.id, c.provider]));
  const next = new Map<string, string | undefined>(), prev = new Map<string, string | undefined>(); const byConv = new Map<string, Message[]>();
  for (const m of messages) { const l = byConv.get(m.conversationId); if (l) l.push(m); else byConv.set(m.conversationId, [m]); }
  for (const l of byConv.values()) { l.sort((a, b) => (a.timestamp ?? '').localeCompare(b.timestamp ?? '')); l.forEach((m, i) => { next.set(m.id, l[i + 1]?.textHash); prev.set(m.id, l[i - 1]?.textHash); }); }
  const buckets = new Map<string, Message[]>(); const drop = new Set<string>(); let ambiguous = 0;
  for (const m of messages) {
    if (!m.timestamp || !m.textHash || !(m.userAuthored || m.visibleResponse)) continue;
    const key = `${provider.get(m.conversationId)}|${m.role}|${m.textHash}`; const near = buckets.get(key) ?? [];
    const twin = near.find((o) => o.sourceId !== m.sourceId && o.conversationId !== m.conversationId && Math.abs(Date.parse(o.timestamp!) - Date.parse(m.timestamp!)) <= 2000);
    if (twin) {
      const same = (a?: string, b?: string) => a !== undefined && a === b;
      if (same(next.get(m.id), next.get(twin.id)) || same(prev.get(m.id), prev.get(twin.id))) drop.add(m.id); else ambiguous++;
    }
    near.push(m); buckets.set(key, near);
  }
  return { messages: drop.size ? messages.filter((m) => !drop.has(m.id)) : messages, collapsed: base + drop.size, ambiguous };
}

const RANK = { event: 0, day: 1, month: 2, interval: 3 } as const;
/** Keeps the finest complete partition of each pool. Coarser records survive only where nothing finer overlaps. */
export function reconcileUsage(list: UsageEvent[]) {
  const groups = new Map<string, UsageEvent[]>(); const kept: UsageEvent[] = []; let dropped = 0; const exact = new Set<string>();
  for (const u of list) {
    const e = JSON.stringify([u.provider, u.surface, u.poolId, u.metric, u.unit, u.periodStart, u.periodEnd, u.modelId, u.dimensions, u.amount]);
    if (u.granularity !== 'event' && exact.has(e)) { dropped++; continue; } exact.add(e);
    const k = [u.provider, u.poolId ?? u.surface ?? '', u.metric, u.unit].join('|'); const g = groups.get(k); if (g) g.push(u); else groups.set(k, [u]);
  }
  for (const g of groups.values()) {
    // A model breakdown and a total for the same period describe the same usage.
    const totals = new Set(g.filter((u) => !u.modelId && u.granularity !== 'event').map((u) => u.periodStart + u.periodEnd));
    const flat = g.filter((u) => { const drop = u.modelId && u.granularity !== 'event' && totals.has(u.periodStart + u.periodEnd); if (drop) dropped++; return !drop; });
    flat.sort((a, b) => RANK[a.granularity] - RANK[b.granularity] || a.periodStart.localeCompare(b.periodStart));
    const taken: UsageEvent[] = [];
    for (const u of flat) {
      const clash = u.granularity !== 'event' && taken.some((t) => t.granularity !== u.granularity && t.periodStart < u.periodEnd && u.periodStart < t.periodEnd);
      if (clash) dropped++; else taken.push(u);
    }
    kept.push(...taken);
  }
  return { kept, dropped };
}

export function reconcileBilling(list: BillingEvent[]) {
  const seen = new Set<string>(); let dropped = 0;
  const kept = list.filter((b) => { if (!b.transactionId) return true; const k = `${b.provider}|${b.transactionId}|${b.kind === 'refund'}`; if (seen.has(k)) { dropped++; return false; } seen.add(k); return true; });
  return { kept, dropped };
}

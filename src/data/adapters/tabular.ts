import { BILLING_KINDS, USAGE_METRICS, type Provider, type Surface } from '../contracts';
import type { SourceBuilder } from './shared';
import { hash, isObj, str, textFields, toIso } from './shared';

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some((x) => x.trim())) rows.push(row);
  const head = (rows.shift() ?? []).map((h) => h.replace(/^\ufeff/, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_'));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

export const provider = (v: unknown): Provider => { const s = String(v ?? '').toLowerCase(); return /openai|chatgpt|codex/.test(s) ? 'openai' : /anthropic|claude/.test(s) ? 'anthropic' : /google|gemini/.test(s) ? 'google' : 'other'; };
export const surface = (v: unknown): Surface => { const s = String(v ?? '').toLowerCase(); return /claude[ _-]?code/.test(s) ? 'claude-code' : /codex/.test(s) ? 'codex' : /chatgpt|openai/.test(s) ? 'chatgpt' : /claude|anthropic/.test(s) ? 'claude' : /gemini|google/.test(s) ? 'gemini' : 'other'; };

/** Decimal-safe money parsing: works on digits, never on floats. */
export function toMinor(v: unknown, currency: string): number | null {
  const s = String(v ?? '').replace(/[,\s$€£¥]/g, '').replace(/^\((.*)\)$/, '-$1');
  const m = /^(-?)(\d*)(?:\.(\d*))?$/.exec(s); if (!m || (!m[2] && !m[3])) return null;
  const digits = ['JPY', 'KRW', 'VND', 'CLP'].includes(currency) ? 0 : 2;
  const frac = (m[3] ?? '').padEnd(digits, '0'); if (/[1-9]/.test(frac.slice(digits))) return null;
  return (m[1] ? -1 : 1) * Number((m[2] || '0') + frac.slice(0, digits));
}
const DAY = 864e5;
export const isUsageRow = (r: any) => isObj(r) && ('metric' in r) && ('amount' in r) && ('period_start' in r || 'date' in r || 'periodStart' in r);
export const isBillingRow = (r: any) => isObj(r) && ('currency' in r) && ('amount' in r || 'amount_minor' in r || 'amountMinor' in r) && ('charged_at' in r || 'date' in r || 'chargedAt' in r);
export const isMessageRow = (r: any) => isObj(r) && 'role' in r && ('text' in r || 'content' in r || 'prompt' in r);
export const isRunRow = (r: any) => isObj(r) && ('started_at' in r || 'startedAt' in r) && ('ended_at' in r || 'endedAt' in r);

export function usageRow(r: any, b: SourceBuilder, origin: 'provider' | 'manual' = 'provider') {
  const start = toIso(r.period_start ?? r.periodStart ?? r.date); let end = toIso(r.period_end ?? r.periodEnd);
  if (start && !end) end = new Date(Date.parse(start) + DAY).toISOString();
  const metric = String(r.metric).toLowerCase().replace(/[^a-z]+/g, '_');
  const amount = r.amount === '' || r.amount == null ? NaN : Number(String(r.amount).replace(/,/g, ''));
  if (!start || !end || !(USAGE_METRICS as readonly string[]).includes(metric) || !Number.isFinite(amount)) { b.rejected++; return false; }
  const days = (Date.parse(end) - Date.parse(start)) / DAY;
  const gran = str(r.granularity) ?? (days <= 1.05 ? 'day' : days >= 27.5 && days <= 31.5 ? 'month' : 'interval');
  const sf = r.surface || r.product ? surface(r.surface || r.product) : undefined;
  return b.usage({
    id: str(r.id) ? `usage:${r.id}` : `usage:${hash(JSON.stringify([provider(r.provider), sf, start, end, metric, amount, r.unit, r.pool ?? r.pool_id ?? r.poolId, r.model ?? r.model_id]))}`,
    sourceId: b.meta.id, provider: provider(r.provider ?? r.surface), surface: sf, periodStart: start, periodEnd: end, metric: metric as any, amount,
    unit: String(r.unit ?? '').trim(), poolId: str(r.pool ?? r.pool_id ?? r.poolId), modelId: str(r.model ?? r.model_id ?? r.modelId), granularity: gran as any, origin,
  });
}
export function billingRow(r: any, b: SourceBuilder, origin: 'invoice' | 'manual' = 'invoice') {
  const at = toIso(r.charged_at ?? r.chargedAt ?? r.date); const currency = String(r.currency ?? '').trim().toUpperCase();
  const minor = r.amountMinor ?? r.amount_minor; const amount = minor !== undefined && minor !== '' ? Number(minor) : toMinor(r.amount, currency);
  const raw = String(r.kind ?? r.type ?? 'other').toLowerCase().replace(/[^a-z]+/g, '_');
  const kind = (BILLING_KINDS as readonly string[]).includes(raw) ? raw : /refund/.test(raw) ? 'refund' : /credit/.test(raw) ? 'paid_credit_purchase' : /subscr|plan/.test(raw) ? 'subscription' : /api/.test(raw) ? 'direct_api_usage' : 'other';
  if (!at || amount === null || !Number.isInteger(amount)) { b.rejected++; return false; }
  const tx = str(r.transaction_id ?? r.transactionId ?? r.invoice ?? r.invoice_number); const p = provider(r.provider);
  return b.billing({ id: tx ? `${p}:tx:${tx}` : `${p}:tx:${b.meta.id}:${hash(JSON.stringify([at, amount, currency, kind]))}:${b.rec.billing.length}`, sourceId: b.meta.id, provider: p, transactionId: tx, chargedAt: at, amountMinor: amount, currency, kind: kind as any, refundOf: str(r.refund_of ?? r.refundOf), origin });
}
export function runRow(r: any, b: SourceBuilder) {
  const s = toIso(r.started_at ?? r.startedAt), e = toIso(r.ended_at ?? r.endedAt); const p = provider(r.provider ?? r.surface);
  const status = ['completed', 'failed', 'cancelled', 'running'].includes(r.status) ? r.status : 'unknown';
  const active = Array.isArray(r.activeIntervals) ? r.activeIntervals : String(r.active) === 'true' && s && e ? [{ start: s, end: e }] : undefined;
  return b.run({
    id: str(r.id) ? `run:${r.id}` : `run:${hash(JSON.stringify([s, e, r.name, r.agent_id]))}`, sourceId: b.meta.id, provider: p, surface: surface(r.surface ?? r.provider), startedAt: s, endedAt: e, status,
    kind: r.kind === 'subagent' ? 'subagent' : 'explicit_task', agentId: str(r.agent_id ?? r.agentId), parentRunId: str(r.parent_run_id ?? r.parentRunId) ? `run:${r.parent_run_id ?? r.parentRunId}` : undefined, activeIntervals: active,
    completionEvidence: status === 'completed' ? 'status field' : undefined, childInclusive: r.childInclusive === true || undefined,
    durationQuality: active ? 'explicit_active' : s && e && e > s ? 'explicit_elapsed' : 'unavailable',
  });
}
export function messageRows(rows: any[], b: SourceBuilder) {
  const convs = new Map<string, any>();
  rows.forEach((r, i) => {
    const p = provider(r.provider ?? r.surface), sf = surface(r.surface ?? r.provider); const raw = String(r.conversation_id ?? r.conversationId ?? 'single');
    const cid = `${p}:${b.meta.accountKey}:${sf}:${raw}`; const role = /^(user|human)$/i.test(r.role) ? 'user' : /^(assistant|ai|model)$/i.test(r.role) ? 'assistant' : null;
    if (!role) { b.rejected++; return; }
    const ts = toIso(r.timestamp ?? r.created_at ?? r.date), text = String(r.text ?? r.content ?? r.prompt ?? ''); const f = textFields(text);
    if (!text.trim()) return;
    b.message({ id: `${cid}:${str(r.id) ?? str(r.message_id) ?? `${hash([ts, role, text].join('|'))}:${i}`}`, conversationId: cid, sourceId: b.meta.id, role, timestamp: ts, ...f, text: role === 'user' ? f.text : null, modelId: str(r.model ?? r.model_id) ?? null, userAuthored: role === 'user', visibleResponse: role === 'assistant', isToolResult: false, contentKinds: ['text'] });
    if (!convs.has(cid)) convs.set(cid, { id: cid, provider: p, surface: sf, sourceIds: [b.meta.id], title: str(r.title ?? r.conversation_title), projectLabel: str(r.project), startedAt: ts ?? undefined });
  });
  for (const c of convs.values()) b.conversation(c);
}
export function toolRow(r: any, b: SourceBuilder) {
  const cat = ['read', 'write', 'search', 'browser', 'shell', 'test', 'image'].includes(r.category) ? r.category : 'other';
  return b.tool({ id: `tool:${str(r.id) ?? hash(JSON.stringify(r))}`, sourceId: b.meta.id, runId: str(r.run_id ?? r.runId) ? `run:${r.run_id ?? r.runId}` : undefined, timestamp: toIso(r.timestamp), name: String(r.name ?? 'tool').slice(0, 80), category: cat, isTest: cat === 'test', status: r.status === 'success' || r.status === 'failure' ? r.status : 'unknown', isCall: r.isCall !== false });
}
export const isGenericBundle = (v: any) => isObj(v) && ['messages', 'runs', 'usage', 'billing', 'tools'].some((k) => Array.isArray(v[k])) && !isObj(v.project) && !v.mapping;

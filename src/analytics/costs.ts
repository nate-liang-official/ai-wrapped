import type { BillingEvent, Prefs, UsageEvent } from '../data/contracts';
import { PROVIDER_LABEL, SURFACE_LABEL } from '../data/contracts';
import { zoner } from './calendar';

export const money = (minor: number, cur: string) => { const f = new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }); const d = f.resolvedOptions().maximumFractionDigits ?? 2; const v = minor / 10 ** d; return Number.isInteger(v) && Math.abs(v) >= 100 ? new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(v) : f.format(v); };
export const KIND_LABEL: Record<string, string> = { subscription: 'Subscriptions', paid_credit_purchase: 'Credits', direct_api_usage: 'API usage', other: 'Other charges', refund: 'Refunds' };

export interface Pool { key: string; label: string; provider: string; unit: string; consumed: number | null; purchased: number | null; included: number | null; topSurface?: string; origin: string }
export function creditStats(usage: UsageEvent[], lo: string, hi: string) {
  const pools = new Map<string, Pool & { by: Record<string, number> }>(); let partial = 0;
  for (const u of usage) {
    if (!['credits_consumed', 'credits_purchased', 'included_allowance_used'].includes(u.metric)) continue;
    if (u.periodEnd <= lo || u.periodStart >= hi) continue;
    if (u.periodStart < lo || u.periodEnd > hi) { partial++; continue; } // never prorated
    const key = `${u.provider}|${u.poolId ?? u.surface ?? 'default'}|${u.unit}`;
    const p = pools.get(key) ?? { key, label: u.poolId ?? (u.surface ? SURFACE_LABEL[u.surface] : PROVIDER_LABEL[u.provider]), provider: PROVIDER_LABEL[u.provider], unit: u.unit, consumed: null, purchased: null, included: null, by: {}, origin: u.origin };
    if (u.metric === 'credits_consumed') { p.consumed = (p.consumed ?? 0) + u.amount; if (u.surface) p.by[u.surface] = (p.by[u.surface] ?? 0) + u.amount; }
    else if (u.metric === 'credits_purchased') p.purchased = (p.purchased ?? 0) + u.amount; else p.included = (p.included ?? 0) + u.amount;
    if (u.origin === 'manual') p.origin = 'manual'; pools.set(key, p);
  }
  const list = [...pools.values()].map(({ by, ...p }) => { const s = Object.entries(by).sort((a, b) => b[1] - a[1]); return { ...p, topSurface: s.length > 1 ? SURFACE_LABEL[s[0][0] as keyof typeof SURFACE_LABEL] : undefined }; });
  return { pools: list.sort((a, b) => (b.consumed ?? -1) - (a.consumed ?? -1) || a.key.localeCompare(b.key)), partial };
}

export interface CurrencySpend { currency: string; total: number; byKind: Record<string, number>; byProvider: Record<string, number>; byMonth: Record<string, number>; charges: number; credits: number | null; subscriptions: number | null; api: number | null }
export function spendStats(billing: BillingEvent[], prefs: Prefs) {
  const z = zoner(prefs.timezone), lo = z.midnight(prefs.start), hi = z.midnight(prefs.end); const cur = new Map<string, CurrencySpend>(); const byTx = new Map(billing.map((b) => [b.transactionId ?? b.id, b])); let unresolved = 0;
  for (const b of billing) {
    if (b.chargedAt < lo || b.chargedAt >= hi) continue;
    const refund = b.kind === 'refund' || b.amountMinor < 0; const linked = b.refundOf ? byTx.get(b.refundOf) : undefined; const kind = refund ? linked?.kind ?? (b.kind === 'refund' ? 'other' : b.kind) : b.kind;
    if (refund && !linked) unresolved++;
    const amt = refund ? -Math.abs(b.amountMinor) : b.amountMinor;
    const c = cur.get(b.currency) ?? { currency: b.currency, total: 0, byKind: {}, byProvider: {}, byMonth: {}, charges: 0, credits: null, subscriptions: null, api: null };
    c.total += amt; c.byKind[kind] = (c.byKind[kind] ?? 0) + amt; const p = PROVIDER_LABEL[b.provider]; c.byProvider[p] = (c.byProvider[p] ?? 0) + amt; const m = z.local(b.chargedAt).date.slice(0, 7); c.byMonth[m] = (c.byMonth[m] ?? 0) + amt; if (!refund) c.charges++;
    if (kind === 'paid_credit_purchase') c.credits = (c.credits ?? 0) + amt; if (kind === 'subscription') c.subscriptions = (c.subscriptions ?? 0) + amt; if (kind === 'direct_api_usage') c.api = (c.api ?? 0) + amt;
    cur.set(b.currency, c);
  }
  const list = [...cur.values()].sort((a, b) => Number(b.currency === prefs.currency) - Number(a.currency === prefs.currency) || b.total - a.total); return { currencies: list, unresolved };
}

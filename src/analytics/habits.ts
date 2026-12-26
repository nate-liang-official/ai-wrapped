import type { Conversation, Message } from '../data/contracts';
import { stripPasted } from './topics';

const STOP = new Set('a an and are as at be been but by can could did do does for from get had has have he her him his how i if in into is it its just like me my no not of on or our out she so some than that the their them then there these they this to up us was we were what when which who will with would you your yes ok okay please also about all any more one im dont it\'s i\'m'.split(' '));
export const REVISION = /\b(make (it|this|that|them) (more|less|shorter|longer|simpler|better|sound|a bit|slightly|bigger|smaller|cleaner|punchier)|(re)?word (it|this|that)|re-?(write|do|phrase|vise|generate|word)|try again|one more (time|version|try)|another (version|try|pass)|change (the|it|this|that)|shorten|tighten|too (long|short|formal|wordy|generic|complicated)|not quite|instead of|remove the|get rid of|less (formal|wordy|generic)|more (concise|casual|natural|specific|professional|human)|fix (the|this|that)|keep (it|the) .{0,30}but|tweak|adjust)\b/i;
export const isRevision = (t: string | null) => !!t && REVISION.test(stripPasted(t).slice(0, 700));

export interface Phrase { phrase: string; prompts: number; conversations: number; evidence: string[] }
/** Repeated 2 to 5 word phrases, counted at most once per prompt. */
export function catchphrases(messages: Message[], minPrompts = 3, minConvs = 2, limit = 6): Phrase[] {
  const seen = new Map<string, { p: number; c: Set<string>; ev: string[] }>();
  for (const m of messages) {
    if (!m.text || (m.wordCount ?? 0) > 400) continue; // long pastes are rarely the user's own voice
    const t = stripPasted(m.text).replace(/["“][^"”]{0,400}["”]/g, ' | ').toLowerCase().replace(/’/g, "'"); const mine = new Set<string>();
    for (const seg of t.split(/[.,!?;:()[\]{}|\n\r\t*#<>/\\=]+/)) {
      const w = seg.match(/[\p{L}][\p{L}']*/gu) ?? [];
      for (let n = 2; n <= 5; n++) for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n); if (g.every((x) => STOP.has(x))) continue; if (n > 2 ? false : STOP.has(g[0]) && STOP.has(g[1])) continue; mine.add(g.join(' ')); }
    }
    for (const g of mine) { let o = seen.get(g); if (!o) seen.set(g, (o = { p: 0, c: new Set(), ev: [] })); o.p++; o.c.add(m.conversationId); if (o.ev.length < 5) o.ev.push(m.id); }
    if (seen.size > 600_000) for (const [k, v] of seen) if (v.p === 1) seen.delete(k);
  }
  const all = [...seen].filter(([, v]) => v.p >= minPrompts && v.c.size >= minConvs).map(([phrase, v]) => ({ phrase, prompts: v.p, conversations: v.c.size, evidence: v.ev }))
    .sort((a, b) => b.prompts - a.prompts || b.conversations - a.conversations || b.phrase.length - a.phrase.length || a.phrase.localeCompare(b.phrase));
  const strong = all.filter((a) => a.phrase.split(' ').filter((w) => !STOP.has(w)).length >= 1 && (a.phrase.split(' ').length >= 3 || a.phrase.split(' ').every((w) => !STOP.has(w))));
  const out: Phrase[] = []; for (const p of strong) { if (out.some((o) => o.phrase.includes(p.phrase) || p.phrase.includes(o.phrase))) continue; out.push(p); if (out.length >= limit) break; } return out;
}

const TITLE_STOP = new Set([...STOP, ...'new chat help question questions request guide tips analysis overview summary review writing using create creating making make understanding explained explanation discussion plan draft version update vs'.split(' ')]);
export interface Project { label: string; conversations: number; prompts: number; days: number; explicit: boolean; first: string; last: string }
/** Recurring names: explicit project labels first, then title terms that return on several days. */
export function projects(convs: Conversation[], byConv: Map<string, { n: number; dates: Set<string> }>, hidden: string[]): Project[] {
  const g = new Map<string, { c: Set<string>; n: number; d: Set<string>; explicit: boolean; label: string }>();
  const add = (k: string, label: string, explicit: boolean, c: Conversation) => { const s = byConv.get(c.id); if (!s) return; const o = g.get(k) ?? { c: new Set(), n: 0, d: new Set(), explicit, label }; if (o.c.has(c.id)) return; o.c.add(c.id); o.n += s.n; s.dates.forEach((x) => o.d.add(x)); g.set(k, o); };
  for (const c of convs) {
    if (c.projectLabel) { add('p:' + c.projectLabel, c.projectLabel, true, c); continue; }
    const w = (c.title ?? '').match(/[\p{L}][\p{L}\p{N}'’-]+/gu) ?? []; const ok = (x: string) => !TITLE_STOP.has(x.toLowerCase()) && x.length > 2;
    for (let i = 0; i + 1 < w.length; i++) if (ok(w[i]) && ok(w[i + 1])) add('t:' + (w[i] + ' ' + w[i + 1]).toLowerCase(), `${w[i]} ${w[i + 1]}`, false, c);
  }
  return [...g.values()].filter((o) => (o.explicit ? o.c.size >= 2 : o.c.size >= 3) && o.d.size >= 3 && !hidden.includes(o.label)).map((o) => { const d = [...o.d].sort(); return { label: o.label, conversations: o.c.size, prompts: o.n, days: o.d.size, explicit: o.explicit, first: d[0], last: d.at(-1)! }; })
    .sort((a, b) => b.days - a.days || b.conversations - a.conversations || a.label.localeCompare(b.label)).slice(0, 8);
}

const median = (l: number[]) => { if (!l.length) return 0; const s = [...l].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const CONSTRAINT = /\b(must|should|don'?t|do not|avoid|only|at least|at most|no more than|under \d+|exactly|make sure|keep it|limit|format|in \d+ (words|sentences|bullets?))\b/i;
export const EXAMPLE = /\b(for example|e\.g\.|such as|here'?s an example|like this|example:|for instance)\b/i;
export function style(ms: Message[]) { const t = ms.filter((m) => m.text); return { n: t.length, median: Math.round(median(t.map((m) => m.wordCount ?? 0))), constraints: t.filter((m) => CONSTRAINT.test(m.text!)).length / (t.length || 1), examples: t.filter((m) => EXAMPLE.test(m.text!)).length / (t.length || 1) }; }

export const LEARN_STYLES: [string, RegExp][] = [
  ['Explanations', /\b(explain|what (is|does|are)|why|help me understand|meaning of)\b/i], ['Step by step', /\b(step[- ]by[- ]step|walk me through|show (your|the) (work|steps)|how do (i|you))\b/i], ['Practice', /\b(practice|quiz me|test me|flashcards?|mock|problems? (to|for))\b/i], ['Examples', /\b(example|analogy|like i'?m|eli5|in simple terms|simpl(er|ify))\b/i], ['Feedback', /\b(is this (right|correct)|check my|feedback|grade (this|my)|did i|what did i (do|get) wrong)\b/i],
];

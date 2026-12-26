export const ARCHETYPES = {
  architect: { name: 'The Architect', line: 'You arrive with a blueprint and leave with something that runs.' },
  scholar: { name: 'The Scholar', line: 'You ask until the idea finally clicks.' },
  editor: { name: 'The Editor', line: 'The first draft is where you start talking.' },
  strategist: { name: 'The Strategist', line: 'You think three moves ahead, out loud.' },
  researcher: { name: 'The Researcher', line: 'You follow the evidence down every corridor.' },
  explorer: { name: 'The Explorer', line: 'You open doors just to see what is behind them.' },
  operator: { name: 'The Operator', line: 'You hand off the work and keep it moving.' },
  sprinter: { name: 'The Deadline Sprinter', line: 'Your best ideas arrive in bursts.' },
} as const;
export type ArchetypeId = keyof typeof ARCHETYPES;
export interface Signals {
  n: number; coverage: number; topicShare: Record<string, number>; intentShare: Record<string, number>; projects: number; revisionRate: number | null; breadth: number;
  practiceShare: number | null; actionsPerPrompt: number | null; evidenceShare: number; topDaysShare: number;
}
const c1 = (x: number) => Math.max(0, Math.min(1, x));
const pct = (x: number) => `${Math.round(x * 100)}%`;
/** 70% subject or intent share, 30% matching behaviour. Missing features renormalise. */
export function archetypes(s: Signals) {
  if (s.n < 30 || s.coverage < 0.25) return null;
  const T = (k: string) => s.topicShare[k] ?? 0, I = (k: string) => s.intentShare[k] ?? 0;
  const mix = (main: number, feat: number | null) => (feat === null ? main : 0.7 * main + 0.3 * feat);
  const r: { id: ArchetypeId; score: number; why: string[] }[] = [
    { id: 'architect', score: mix(c1(0.5 * T('technology') + 0.5 * (I('build') + I('troubleshoot')) * 1.4), c1(s.projects / 6)), why: [`${pct(T('technology'))} of your classified prompts were about technology and coding`, `${pct(I('build') + I('troubleshoot'))} asked AI to build or fix something`] },
    { id: 'scholar', score: mix(c1(0.5 * T('education') + 0.5 * I('learn') * 1.2), s.practiceShare), why: [`${pct(I('learn'))} of prompts with a clear intent were about learning`, `${pct(T('education'))} of classified prompts were about education`] },
    { id: 'editor', score: mix(c1(0.5 * T('content') + 0.5 * I('edit')), s.revisionRate === null ? null : c1(s.revisionRate * 2.5)), why: [`${pct(I('edit'))} of prompts with a clear intent created or edited something`, `About ${pct(s.revisionRate ?? 0)} of your follow-ups asked for a revision`] },
    { id: 'strategist', score: mix(c1(0.6 * T('finance') + 0.4 * I('plan') * 1.6), c1(I('plan') * 3)), why: [`${pct(T('finance'))} of classified prompts were about finance and career`, `${pct(I('plan'))} asked for a plan or a decision`] },
    { id: 'researcher', score: mix(c1(0.5 * T('research') * 1.4 + 0.5 * I('research') * 1.4), c1(s.evidenceShare * 4)), why: [`${pct(I('research'))} of prompts with a clear intent were research`, `${pct(s.evidenceShare)} of prompts asked for sources or evidence`] },
    { id: 'explorer', score: mix(c1(s.breadth) * 0.55, c1(I('brainstorm') * 5)), why: [`Your topics were spread evenly, scoring ${Math.round(s.breadth * 100)} out of 100 for variety`, `${pct(I('brainstorm'))} of prompts went looking for ideas`] },
    { id: 'operator', score: mix(c1(0.4 * T('productivity') + 0.6 * I('operate') * 2), s.actionsPerPrompt === null ? null : c1(s.actionsPerPrompt / 2)), why: [`${pct(I('operate'))} of prompts asked AI to do a task directly`, s.actionsPerPrompt !== null ? `Your AIs took ${s.actionsPerPrompt.toFixed(1)} recorded actions for every prompt` : `${pct(T('productivity'))} of classified prompts were about productivity`] },
    { id: 'sprinter', score: c1((s.topDaysShare - 0.15) * 1.6), why: [`Your 10 busiest days held ${pct(s.topDaysShare)} of the year's prompts`, 'Your activity arrived in concentrated bursts'] },
  ];
  r.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return { primary: r[0], secondary: r[1] && r[1].score >= r[0].score * 0.75 ? r[1] : null, all: r };
}

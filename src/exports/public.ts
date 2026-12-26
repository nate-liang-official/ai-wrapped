import { config } from '../config';
import type { Story } from '../scenes/types';
import { fmtMinutes } from '../analytics/agents';
import { money } from '../analytics/costs';
import { isPrivateTopic } from '../analytics/topics';
import { hour12 } from '../analytics/scenePlan';

export interface ShareOptions { name: boolean; platforms: boolean; topic: boolean; agents: boolean; spend: boolean; archetype: boolean; hiddenTopics: string[]; excerpt: string | null }
export const defaultShare: ShareOptions = { name: false, platforms: true, topic: true, agents: true, spend: false, archetype: true, hiddenTopics: [], excerpt: null };
export interface PublicStat { id: string; label: string; value: string; status: string; scope: string }
export interface PublicSummary { schema: 'ai-wrapped/public-1'; title: string; demo: boolean; period: string; name?: string; hero: PublicStat | null; stats: PublicStat[]; archetype?: { name: string; line: string }; excerpt?: string; scenes: string[] }

const SAFE_SCENES = new Set(['intro', 'prompts', 'conversations', 'days', 'months', 'platforms', 'models', 'era-shift', 'roles', 'topics', 'map', 'delegated', 'minutes', 'parallel', 'actions', 'clock', 'rabbit-hole', 'revisions', 'evolution', 'eras', 'archetype', 'finale']);
/** Builds the public payload field by field from an allowlist. Nothing is copied wholesale from private data. */
export function publicSummary(s: Story, o: ShareOptions): PublicSummary {
  const M = s.metrics; const val = (id: string) => M[id]?.value ?? null; const n = (v: number) => Math.round(v).toLocaleString('en-US'); const stats: PublicStat[] = [];
  const stat = (id: string, label: string, value: string): PublicStat => ({ id, label, value, status: M[id].status, scope: 'Imported records' });
  const total = val('prompts_exchanged'), sent = val('user_prompts'); const hero = total ? stat('prompts_exchanged', 'prompts exchanged', n(total)) : sent ? stat('user_prompts', 'prompts sent', n(sent)) : val('tool_calls') ? stat('tool_calls', 'recorded actions', n(val('tool_calls'))) : null;
  if (o.platforms && val('platform_rank')) stats.push(stat('platform_rank', 'Favorite AI', String(val('platform_rank'))));
  const topic = s.topics.find((t) => !t.private && !isPrivateTopic(t.id) && !o.hiddenTopics.includes(t.id)); if (o.topic && topic && val('top_topics')) stats.push(stat('top_topics', 'Top subject', topic.label));
  const act = val('agent_minutes_active'), el = val('agent_elapsed_minutes'); if (o.agents && act) stats.push(stat('agent_minutes_active', 'Active agent time', fmtMinutes(act * 60000))); else if (o.agents && el) stats.push(stat('agent_elapsed_minutes', 'Elapsed agent time', fmtMinutes(el * 60000)));
  if (o.spend && val('recorded_ai_spend') !== null) stats.push(stat('recorded_ai_spend', 'Recorded spending', money(val('recorded_ai_spend'), M.recorded_ai_spend.unit.slice(-3))));
  if (val('active_days')) stats.push(stat('active_days', 'Active days', n(val('active_days')))); if (stats.length < 4 && val('busiest_hour') !== null) stats.push(stat('busiest_hour', 'Peak hour', hour12(val('busiest_hour'))));
  const moment = o.excerpt ? s.moments.find((m) => m.id === o.excerpt) : undefined;
  return { schema: 'ai-wrapped/public-1', title: `${config.title} ${s.year}`, demo: s.demo, period: s.range.label, ...(o.name && s.name.trim() ? { name: s.name.trim().slice(0, 40) } : {}), hero, stats: stats.slice(0, 4), ...(o.archetype && s.archetype ? { archetype: { name: s.archetype.name, line: s.archetype.line } } : {}), ...(moment ? { excerpt: moment.text } : {}), scenes: s.scenes.map((x) => x.id).filter((x) => SAFE_SCENES.has(x)) };
}

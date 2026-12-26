import type { Metric } from '../data/contracts';
import type { SceneVM, Story } from '../scenes/types';
import { money } from '../analytics/costs';
import { fmtMinutes } from '../analytics/agents';
import { ARCHETYPES } from '../analytics/archetypes';
import { hour12 } from '../analytics/scenePlan';
import { Sheet } from './ui';

export function showValue(m: Metric<any>): string {
  if (m.value === null) return 'Not available'; const v = m.value; if (typeof v === 'string') return m.id === 'archetype' ? ARCHETYPES[v as keyof typeof ARCHETYPES].name : v;
  if (m.unit.startsWith('minor units')) return money(v, m.unit.slice(-3)); if (m.unit === 'share') return `${(v * 100).toFixed(1).replace(/\.0$/, '')}%`; if (m.unit === 'minutes') return `${Math.round(v).toLocaleString('en-US')} min (${fmtMinutes(v * 60000)})`; if (m.unit === 'hour of day') return hour12(v);
  return `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })} ${m.unit}`;
}
const STATUS: Record<string, string> = { measured: 'Counted from your records', reported: 'Reported by you or a provider', estimated: 'Estimated by local rules', partial: 'Partial coverage', unavailable: 'Not available' };
export const Receipt = ({ m }: { m: Metric<any> }) => <article className="receipt"><h3>{m.label}</h3><p className="rv">{showValue(m)}</p><p className={`status ${m.status}`}>{STATUS[m.status]}</p><p>{m.definition}</p>
  <dl>{m.numerator !== undefined && m.denominator !== undefined && <><dt>Based on</dt><dd>{m.numerator.toLocaleString('en-US')} of {m.denominator.toLocaleString('en-US')}{m.population ? ` (${m.population})` : ''}</dd></>}{m.numerator === undefined && m.denominator !== undefined && <><dt>Out of</dt><dd>{m.denominator.toLocaleString('en-US')}</dd></>}{m.sources.length > 0 && <><dt>Sources</dt><dd>{m.sources.join(', ')}</dd></>}<dt>Period</dt><dd>{m.periodStart} up to {m.periodEnd}</dd></dl>{m.notes.filter(Boolean).map((n) => <p className="note" key={n}>{n}</p>)}</article>;

export function Receipts({ story, scene, onClose }: { story: Story; scene: SceneVM; onClose: () => void }) {
  const rest = Object.values(story.metrics).filter((m) => !scene.receipts.includes(m.id)); const has = rest.filter((m) => m.value !== null), none = rest.filter((m) => m.value === null);
  return <Sheet title="How we calculated this" onClose={onClose}>
    {story.demo && <p className="banner">Demo data. Every number here comes from a fictional person.</p>}
    {scene.receipts.map((id) => story.metrics[id] && <Receipt key={id} m={story.metrics[id]} />)}
    {scene.rows && <article className="receipt"><h3>{scene.rowsTitle ?? 'Exact values'}</h3><table><tbody>{scene.rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.value}{r.share !== undefined ? ` (${(r.share * 100).toFixed(1)}%)` : ''}</td></tr>)}</tbody></table></article>}
    <details><summary>Sources and coverage</summary>{story.sources.map((s, i) => <div className="src" key={i}><b>{s.label}</b><p>Earliest to latest imported activity: {s.from?.slice(0, 10) ?? 'unknown'} to {s.to?.slice(0, 10) ?? 'unknown'}. This does not prove full coverage between those dates.</p><p>Contains {s.caps.join(', ') || 'no usable records'}.</p>{s.warnings.map((w) => <p className="note" key={w}>{w}</p>)}</div>)}{story.notes.map((n) => <p className="note" key={n}>{n}</p>)}</details>
    <details><summary>All other metrics ({has.length})</summary>{has.map((m) => <Receipt key={m.id} m={m} />)}</details>
    {none.length > 0 && <details><summary>Not available from your sources ({none.length})</summary><ul>{none.map((m) => <li key={m.id}>{m.label}</li>)}</ul><p className="note">These need extra records, such as agent logs or invoices. Missing values are never shown as zero.</p></details>}
  </Sheet>;
}

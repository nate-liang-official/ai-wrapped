import { useEffect, useRef, useState } from 'react';
import type { Story } from '../scenes/types';
import { defaultShare, publicSummary, type ShareOptions } from '../exports/public';
import { drawCard, save, savePng } from '../exports/card';
import { Icon, Sheet, Switch } from './ui';

export function Share({ story, onClose }: { story: Story; onClose: () => void }) {
  const [o, set] = useState<ShareOptions>(defaultShare); const [shape, setShape] = useState<'portrait' | 'square'>('portrait'); const [ask, setAsk] = useState<string | null>(null); const [state, setState] = useState(''); const host = useRef<HTMLDivElement>(null); const canvas = useRef<HTMLCanvasElement | null>(null);
  const summary = publicSummary(story, o); const sig = JSON.stringify(summary) + shape;
  useEffect(() => { let on = true; const id = setTimeout(async () => { const c = await drawCard(summary, shape); if (!on || !host.current) return; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Preview of your share card. ${summary.hero ? `${summary.hero.value} ${summary.hero.label}.` : ''} ${summary.stats.map((s) => `${s.label}: ${s.value}.`).join(' ')}`); canvas.current = c; host.current.replaceChildren(c); host.current.dataset.ready = '1'; }, 30); return () => { on = false; clearTimeout(id); }; }, [sig]);
  const up = (p: Partial<ShareOptions>) => { if (host.current) delete host.current.dataset.ready; set({ ...o, ...p }); }; const topics = story.topics.filter((t) => !t.private).slice(0, 5); const fname = `ai-wrapped-${story.year}${story.demo ? '-demo' : ''}`;
  return <Sheet title="Share your year" onClose={onClose} kind="center"><div className="share">
    <div className="preview" ref={host} data-shape={shape}><p>Drawing your card…</p></div>
    <div className="opts">
      <p>You are looking at the exact image that will be saved. It holds totals only, unless you add an excerpt.</p>
      <div className="seg" role="group" aria-label="Card shape"><button aria-pressed={shape === 'portrait'} onClick={() => setShape('portrait')}>Story, 9:16</button><button aria-pressed={shape === 'square'} onClick={() => setShape('square')}>Square</button></div>
      <Switch label="Name" hint={story.name ? undefined : 'Add a display name in Review first'} disabled={!story.name} checked={o.name} onChange={(v) => up({ name: v })} /><Switch label="Favorite AI" checked={o.platforms} onChange={(v) => up({ platforms: v })} /><Switch label="Top subject" checked={o.topic} onChange={(v) => up({ topic: v })} />
      {o.topic && topics.length > 1 && <label className="field"><span>Subject to show</span><select value={topics.find((t) => !o.hiddenTopics.includes(t.id))?.id} onChange={(e) => up({ hiddenTopics: topics.map((t) => t.id).filter((x) => x !== e.target.value) })}>{topics.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>}
      <Switch label="Agent time" checked={o.agents} onChange={(v) => up({ agents: v })} /><Switch label="Archetype" checked={o.archetype} onChange={(v) => up({ archetype: v })} /><Switch label="Spending" hint="Off by default" disabled={story.metrics.recorded_ai_spend.value === null} checked={o.spend} onChange={(v) => up({ spend: v })} />
      {story.moments.length > 0 && <label className="field"><span>Excerpt in your own words</span><select value={o.excerpt ?? ''} onChange={(e) => (e.target.value ? setAsk(e.target.value) : up({ excerpt: null }))}><option value="">None</option>{story.moments.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>}
      {ask && <div className="warn" role="alertdialog" aria-label="Confirm excerpt"><p>This puts your private text on a public image: “{story.moments.find((m) => m.id === ask)?.text}”</p><div><button className="plain" onClick={() => setAsk(null)}>Leave it out</button><button className="tile small" onClick={() => { up({ excerpt: ask }); setAsk(null); }}>Add to card</button></div></div>}
      <div className="acts"><button className="tile" onClick={async () => { if (!canvas.current) return; try { await savePng(canvas.current, `${fname}-${shape}.png`); setState('Card saved'); } catch (e: any) { setState(e.message); } }}><Icon name="download" />Save card</button><button className="tile alt" onClick={() => { save(new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' }), `${fname}-summary.json`); setState('Summary saved'); }}>Save summary file</button></div><p role="status" className="note">{state}</p>
    </div></div></Sheet>;
}

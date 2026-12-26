import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS, type SceneVM, type Story } from '../scenes/types';
import type { WorldScene } from '../world/WorldCanvas';
import { config } from '../config';
import { setAddress } from './address';
import { Stage } from './Stage';
import { Icon, IconButton, NumberReveal, Sheet, Switch } from '../components/ui';
import { Receipts } from '../components/Receipts';
import { drawScene, savePng } from '../exports/card';
import { Share } from '../components/Share';

const DURATION = 6000;
function Panel({ s, reduced, panelRef, secretOpen, onSecret, capture, children }: { s: SceneVM; reduced: boolean; panelRef: React.RefObject<HTMLDivElement | null>; secretOpen: boolean; onSecret: () => void; capture: boolean; children?: React.ReactNode }) {
  const longest = s.hero ? Math.max(...s.hero.text.split(' ').map((w) => w.length)) : 1; const words = s.hero && /[a-z]/i.test(s.hero.text) ; const showRows = s.rows && s.rows.length <= 6;
  return <div className="panel" ref={panelRef} key={s.id} data-animate={!reduced} data-lines={(s.rows?.length ?? 0) + s.facts.length}>
    <div className="said"><h1><span className="headline">{s.headline}</span>{s.hero && <span className={`hero ${words ? 'words' : ''}`} style={{ '--n': Math.max(longest, words ? 5 : 3) } as React.CSSProperties}><NumberReveal value={s.hero.n} text={s.hero.text} animate={!reduced} /></span>}{s.unit && <span className="unit">{s.unit}</span>}</h1></div>
    {s.body && <p className="body">{s.body}</p>}
    {s.facts.length > 0 && <ul className="facts">{s.facts.map((f) => <li key={f.label}>{f.value && <b className={f.value.length > 14 ? 'long' : ''}>{f.value}</b>} <span>{f.label}</span></li>)}</ul>}
    {s.rows && <div className={showRows ? 'rows' : 'rows sr'}>{s.rowsTitle && <h2>{s.rowsTitle}</h2>}<ul>{s.rows.map((r) => <li key={r.label + r.value}><i style={{ background: r.color ?? 'var(--accent)' }} aria-hidden /><span>{r.label}</span><b>{r.value}</b>{r.share !== undefined && <em aria-hidden><u style={{ width: `${Math.max(2, r.share * 100)}%`, background: r.color ?? 'var(--accent)' }} /></em>}</li>)}</ul></div>}
    {s.secret && !capture && (secretOpen ? <p className="secret" role="status">{s.secret.text}</p> : <button className="reveal" onClick={onSecret}>{s.secret.button}</button>)}
    {children}<p className="sr">{s.alt}</p>
  </div>;
}

export function StoryShell({ story, showQuotes, systemReduced, onExit, onSetup, startAt }: { story: Story; showQuotes: boolean; systemReduced: boolean; onExit: () => void; onSetup: () => void; startAt: number }) {
  const [i, setI] = useState(startAt); const [auto, setAuto] = useState(false); const [sheet, setSheet] = useState<null | 'receipts' | 'menu' | 'share'>(null); const [capture, setCapture] = useState(false); const [hidden, setHidden] = useState(false); const [motion, setMotion] = useState<boolean | null>(null); const [opened, setOpened] = useState<Set<string>>(new Set()); const [saved, setSaved] = useState('');
  const panel = useRef<HTMLDivElement>(null); const reduced = motion === null ? systemReduced : !motion; const S = story.scenes, s = S[i], last = i === S.length - 1; const drag = useRef<{ x: number; y: number; t: number } | null>(null);
  const go = useCallback((n: number) => { setSaved(''); setI(Math.max(0, Math.min(S.length - 1, n))); }, [S.length]); const world = useMemo<WorldScene[]>(() => S.map((x) => ({ id: x.id, art: x.art, theme: x.chapter })), [S]);
  useEffect(() => { setAddress(s.id); document.title = `${s.headline} | ${config.title} ${story.year}`; }, [s]);
  useEffect(() => { const f = () => { const n = S.findIndex((x) => x.id === location.hash.slice(1)); if (n >= 0) setI(n); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, [S]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (sheet || e.metaKey || e.ctrlKey || e.altKey) return; const el = e.target as HTMLElement; if (el.closest?.('input,select,textarea,dialog')) return; if (e.key === ' ' && el.closest?.('button')) return;
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(i + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); } else if (e.key === 'Escape') { if (hidden) setHidden(false); else if (capture) setCapture(false); else onExit(); } else if (e.key.toLowerCase() === 'h' && capture) setHidden((h) => !h); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [i, sheet, capture, hidden, go, onExit]);
  // Autoplay rests while a panel is open or the tab is hidden.
  const [vis, setVis] = useState(!document.hidden); useEffect(() => { const f = () => setVis(!document.hidden); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  const running = auto && !sheet && vis; useEffect(() => { if (!running) return; if (last) { setAuto(false); return; } const id = setTimeout(() => go(i + 1), DURATION); return () => clearTimeout(id); }, [running, i, last, go]);
  const chapter = CHAPTERS.find((c) => c.id === s.chapter)!; const firstOf = (c: string) => S.findIndex((x) => x.chapter === c);
  const down = (e: React.PointerEvent) => { drag.current = (e.target as HTMLElement).closest('button,a,dialog,input') ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp }; };
  const up = (e: React.PointerEvent) => { const d = drag.current; drag.current = null; if (!d || sheet) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) return go(i + (dx < 0 ? 1 : -1)); if (e.pointerType !== 'touch' || Math.hypot(dx, dy) > 10 || e.timeStamp - d.t > 400) return; const r = e.currentTarget.getBoundingClientRect(); const p = (e.clientX - r.left) / r.width; if (p > 0.7) go(i + 1); else if (p < 0.3) go(i - 1); };
  const saveScene = async () => { setSaved('Drawing…'); try { await savePng(await drawScene(s, story), `ai-wrapped-${story.year}-${s.id}.png`); setSaved('Still saved'); } catch (e: any) { setSaved(e.message); } };

  return <main className={`story ${capture ? 'capture' : ''} ${hidden ? 'bare' : ''}`} onPointerDown={down} onPointerUp={up}>
    <Stage scenes={world} index={i} layout={s.layout} reduced={reduced} capture={capture} panelRef={panel} panelKey={`${s.id}${capture}${opened.has(s.id)}`} className={capture ? 'tall' : ''}>
      <div className="scrim" aria-hidden />
      <header className="top"><nav aria-label="Story progress" className="progress">{CHAPTERS.filter((c) => firstOf(c.id) >= 0).map((c) => { const list = S.map((x, n) => ({ x, n })).filter((y) => y.x.chapter === c.id); return <button key={c.id} style={{ flex: list.length }} aria-label={`Go to chapter: ${c.label}`} aria-current={c.id === s.chapter ? 'step' : undefined} onClick={() => go(firstOf(c.id))}>{list.map((y) => <i key={y.n} data-on={y.n <= i} data-run={running && y.n === i} />)}</button>; })}</nav>
        <div className="where"><span>{chapter.label}</span>{(story.demo || s.badge) && <span className="badges">{s.badge && <em>{s.badge}</em>}{story.demo && <em className="demo">Demo data</em>}</span>}</div></header>
      <Panel s={s} reduced={reduced} panelRef={panel} capture={capture} secretOpen={showQuotes || opened.has(s.id)} onSecret={() => setOpened(new Set(opened).add(s.id))}>
        {last && !capture && <div className="ends"><button className="tile" onClick={() => setSheet('share')}><Icon name="share" />Share card</button><button className="tile alt" onClick={() => go(0)}><Icon name="again" />Replay</button>{story.demo && <button className="tile alt" onClick={onSetup}>Create my recap</button>}</div>}
      </Panel>
      <p className="sr" aria-live="polite">{`Scene ${i + 1} of ${S.length}`}</p>
      <footer className="controls"><div><IconButton icon="receipt" label="How we calculated this" onClick={() => setSheet('receipts')} /><IconButton icon="menu" label="Chapters and settings" onClick={() => setSheet('menu')} /></div>
        <div><IconButton icon="prev" label="Previous" disabled={i === 0} onClick={() => go(i - 1)} /><IconButton icon={auto ? 'pause' : 'play'} label={auto ? 'Pause autoplay' : 'Start autoplay'} pressed={auto} onClick={() => setAuto(!auto)} /><IconButton icon="next" label="Next" className="go" disabled={last} onClick={() => go(i + 1)} /></div></footer>
    </Stage>
    {capture && !hidden && <aside className="capbar"><b>Capture mode</b><p>Record the tall frame. Press H to hide or show every control.</p><button className="tile small" disabled={!s.shareable} onClick={saveScene}><Icon name="download" />Save this still</button>{!s.shareable && <p className="note">This scene holds spending or a private subject, so stills are off.</p>}<button className="plain" onClick={() => setHidden(true)}>Hide controls</button><button className="plain" onClick={() => setCapture(false)}>Leave capture mode</button><p role="status" className="note">{saved}</p></aside>}
    {sheet === 'receipts' && <Receipts story={story} scene={s} onClose={() => setSheet(null)} />}{sheet === 'share' && <Share story={story} onClose={() => setSheet(null)} />}
    {sheet === 'menu' && <Sheet title="Your story" onClose={() => setSheet(null)}><div className="menu">
      {CHAPTERS.filter((c) => firstOf(c.id) >= 0).map((c) => <section key={c.id}><h3>{c.label}</h3><ul>{S.map((x, n) => x.chapter === c.id && <li key={x.id}><button aria-current={n === i ? 'true' : undefined} onClick={() => { go(n); setSheet(null); }}>{x.headline.replace(/[.,]$/, '')}{x.hero ? <span>{x.hero.text}</span> : null}</button></li>)}</ul></section>)}
      <section><h3>Viewing</h3><Switch label="Motion" hint="Turn off for still scenes and simple fades" checked={!reduced} onChange={setMotion} /><button className="line" onClick={() => { setCapture(true); setAuto(false); setSheet(null); }}><Icon name="frame" />Capture mode, 9:16</button><button className="line" onClick={() => setSheet('share')}><Icon name="share" />Share card</button><button className="line" onClick={onSetup}><Icon name="plus" />{story.demo ? 'Create my recap' : 'Sources and review'}</button><button className="line" onClick={onExit}><Icon name="exit" />Leave the story</button></section></div></Sheet>}
  </main>;
}

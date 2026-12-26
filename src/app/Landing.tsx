import { useRef } from 'react';
import { config } from '../config';
import { Stage } from './Stage';
import type { Story } from '../scenes/types';
import type { WorldScene } from '../world/WorldCanvas';
const WORLD: WorldScene[] = [{ id: 'landing', art: { kind: 'world' }, theme: 'landing' }];
export function Landing({ mine, onMine, onDemo, onSetup, reduced, busy, resume, onResume, error }: { mine: Story | null; onMine: () => void; onDemo: () => void; onSetup: () => void; reduced: boolean; busy: boolean; resume: boolean; onResume: () => void; error: string }) {
  const panel = useRef<HTMLDivElement>(null);
  return <main className="landing"><Stage scenes={WORLD} index={0} layout="left" reduced={reduced} capture={false} panelRef={panel} panelKey="landing" behind={<div className="year" aria-hidden>{mine?.year ?? config.year}</div>}>
    <div className="scrim" aria-hidden />
    <div className="panel" ref={panel} data-animate={!reduced}><h1 className="title">{config.title} <span className="sr">{config.year}</span></h1><p className="lead">{mine ? `${mine.name ? `${mine.name}, this` : 'This'} is the world your ${mine.year} built.` : 'Turn a year of conversations and agent work into a world you can walk through.'}</p>
      <div className="ends">{mine ? <button className="tile" onClick={onMine}>Open my recap</button> : <><button className="tile" onClick={onDemo} disabled={busy}>Explore demo</button><button className="tile alt" onClick={onSetup}>Create my recap</button></>}</div>
      {error && <p className="body" role="alert">{error}</p>}
      {resume && <button className="reveal" onClick={onResume}>Open my saved recap</button>}
      <p className="fine">{mine ? 'This page holds totals from your exports. ' + (mine.scenes.some((s) => s.secret) ? 'It also holds some of your own words, so keep it private.' : 'Your titles, phrases and prompts were left out of it.') : 'The demo follows a fictional person. Your own files are read on this device and never uploaded.'}{config.credit && <span className="credit">{/^https:\/\//.test(config.creditUrl) ? <a href={config.creditUrl} target="_blank" rel="noreferrer noopener">{config.credit}</a> : config.credit}</span>}</p></div>
  </Stage></main>;
}

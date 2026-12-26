import { useCallback, useEffect, useRef, useState } from 'react';
import { PAGE_TITLE, config } from '../config';
import { client } from '../data/client';
import { defaultPrefs, type Prefs } from '../data/contracts';
import type { ManualEntry, SourceSummary } from '../data/engine';
import type { Story } from '../scenes/types';
import { embeddedStory } from '../exports/personal';
import { setAddress } from './address';
import { useMedia } from './hooks';
import { Landing } from './Landing';
import { Setup } from './Setup';
import { StoryShell } from './StoryShell';

type View = 'landing' | 'setup' | 'story';
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const YEAR = config.year; const mineByDefault = () => ({ ...defaultPrefs(YEAR, TZ), name: config.name });
const MINE = embeddedStory();
export function App() {
  const reduced = useMedia('(prefers-reduced-motion: reduce)'); const [view, setView] = useState<View>('landing'); const [story, setStory] = useState<Story | null>(null); const [start, setStart] = useState(0); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [sources, setSources] = useState<SourceSummary[]>([]); const [entries, setEntries] = useState<ManualEntry[]>([]); const [prefs, setPrefs] = useState<Prefs>(mineByDefault); const [remember, setRemember] = useState(false); const boot = useRef(false);
  const open = useCallback(async (demo: boolean, p: Prefs, hash = '') => { setBusy(true); setError(''); try { const s = await client.story(demo ? { ...defaultPrefs(YEAR, TZ), compact: p.compact } : p, demo); if (s.empty) { setError('No records fall inside this date range. Choose another range or add more files.'); return false; } setStory(s); setStart(Math.max(0, s.scenes.findIndex((x) => x.id === hash))); setView('story'); return true; } catch (e: any) { setError(e.message); return false; } finally { setBusy(false); } }, []);
  const mine = useCallback((hash = '') => { if (!MINE) return; setStory(MINE); setStart(Math.max(0, MINE.scenes.findIndex((x) => x.id === hash))); setView('story'); }, []);
  useEffect(() => { if (boot.current) return; boot.current = true; document.title = PAGE_TITLE; const h = location.hash.slice(1); if (MINE && h) return mine(h); client.restore().then((r) => { if (r.restored) { setSources(r.sources); setEntries(r.entries); setRemember(true); } if (h) void open(!r.restored, prefs, h); }).catch(() => undefined); }, []);
  const home = useCallback(() => { setAddress(); document.title = PAGE_TITLE; setView('landing'); }, []); const setup = useCallback(() => { setAddress(); document.title = `Create my recap | ${PAGE_TITLE}`; setView('setup'); }, []);
  if (view === 'story' && story) return <StoryShell key={story.demo ? 'demo' : 'mine'} story={story} startAt={start} showQuotes={!story.demo && prefs.showQuotes} systemReduced={reduced} onExit={home} onSetup={setup} />;
  if (view === 'setup') return <Setup {...{ sources, setSources, entries, setEntries, prefs, setPrefs, remember, setRemember, busy, error, setError }} onHome={home} onBuild={() => open(false, prefs)} onDemo={() => open(true, prefs)} onCleared={() => { setStory(null); setSources([]); setEntries([]); setPrefs(mineByDefault()); setRemember(false); setError(''); }} />;
  return <Landing mine={MINE} onMine={() => mine()} error={error} reduced={reduced} busy={busy} resume={sources.length > 0} onResume={() => open(false, prefs)} onDemo={() => open(true, prefs)} onSetup={setup} />;
}

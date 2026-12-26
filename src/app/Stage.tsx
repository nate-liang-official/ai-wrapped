import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { SoftWorld, WorldCanvas, hasWebGL, type Rect, type WorldScene } from '../world/WorldCanvas';
import type { Layout } from '../scenes/types';
import { THEMES } from '../world/theme';

const grain = (() => { let u = ''; return () => { if (u) return u; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const d = x.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 13; } x.putImageData(d, 0, 0); return (u = `url(${c.toDataURL()})`); }; })();

/** One persistent world. It measures the text panel and frames each scene in the space that is left. */
export function Stage({ scenes, index, layout, reduced, capture, panelRef, panelKey, behind, children, className = '' }: { scenes: WorldScene[]; index: number; layout: Layout; reduced: boolean; capture: boolean; panelRef: RefObject<HTMLElement | null>; panelKey: string; behind?: ReactNode; children: ReactNode; className?: string }) {
  const host = useRef<HTMLElement>(null), sky = useRef<HTMLDivElement>(null), labels = useRef<HTMLDivElement>(null); const [gl, setGl] = useState(hasWebGL); const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: 0, h: 0 }); const theme = THEMES[scenes[index].theme];
  const measure = useCallback(() => {
    const h = host.current, p = panelRef.current; if (!h) return; const W = h.clientWidth, H = h.clientHeight; const top = capture ? H * 0.06 : 56, bot = capture ? H * 0.125 : 96; const portrait = W / H < 0.85; let r: Rect;
    if (!p) r = { x: 0, y: top, w: W, h: H - top - bot };
    else { const x = p.offsetLeft, y = p.offsetTop, w = p.offsetWidth, ph = p.offsetHeight; if (portrait) r = { x: 14, y: y + ph + 14, w: W - 28, h: H - bot - (y + ph + 14) }; else if (layout === 'top') r = { x: 24, y: y + ph + 6, w: W - 48, h: H - bot + 20 - (y + ph + 6) }; else if (layout === 'left') r = { x: x + w + 28, y: top + 14, w: W - (x + w) - 64, h: H - top - bot - 14 }; else r = { x: 36, y: top + 14, w: x - 64, h: H - top - bot - 14 }; }
    r = { x: Math.round(r.x), y: Math.round(r.y), w: Math.max(40, Math.round(r.w)), h: Math.max(40, Math.round(r.h)) }; setRect((o) => (o.x === r.x && o.y === r.y && o.w === r.w && o.h === r.h ? o : r));
  }, [layout, capture, panelRef]);
  useLayoutEffect(() => { measure(); const ro = new ResizeObserver(measure); if (host.current) ro.observe(host.current); if (panelRef.current) ro.observe(panelRef.current); document.fonts?.ready.then(measure); return () => ro.disconnect(); }, [measure, panelKey]);
  const style = useMemo(() => ({ '--ink': theme.ink, '--soft': theme.soft, '--accent': theme.accent, '--scrim': theme.scrim }) as React.CSSProperties, [theme]);
  return <section ref={host} className={`stage ${theme.dark ? 'dark' : 'light'} ${className}`} data-layout={layout} style={style}>
    <div className="sky" ref={sky} />{behind}
    {rect.w > 0 && (gl ? <WorldCanvas scenes={scenes} index={index} rect={rect} reduced={reduced} skyRef={sky} labelRef={labels} hostRef={host} onLost={() => setGl(false)} /> : <SoftWorld scenes={scenes} index={index} rect={rect} skyRef={sky} hostRef={host} />)}
    <div className="labels" ref={labels} aria-hidden /><div className="grain" style={{ backgroundImage: grain() }} />{children}
  </section>;
}

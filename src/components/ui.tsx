import { useEffect, useId, useRef, type ReactNode } from 'react';

const P: Record<string, ReactNode> = {
  next: <path d="M5 12h13M12.5 6l6 6-6 6" />, prev: <path d="M19 12H6M11.500 6l-6 6 6 6" />, play: <path d="M8 5.500l10 6.500-10 6.500z" />, pause: <path d="M9 6v12M15 6v12" />, close: <path d="M6 6l12 12M18 6L6 18" />, receipt: <path d="M6 4h12v16l-3-2-3 2-3-2-3 2zM9 9h6M9 13h6" />, menu: <path d="M5 8h14M5 16h14" />, share: <path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6" />, frame: <path d="M8 4h8v16H8zM4 8v8M20 8v8" />, exit: <path d="M10 5H5v14h5M14 8l5 4-5 4M19 12H9" />, download: <path d="M12 4v11M8 11l4 4 4-4M5 19h14" />, again: <path d="M5 12a7 7 0 1 0 2.500-5.300M5 4v4h4" />, plus: <path d="M12 5v14M5 12h14" />,
};
export const Icon = ({ name }: { name: keyof typeof P | string }) => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{P[name]}</svg>;
export const IconButton = ({ icon, label, onClick, pressed, disabled, className = '' }: { icon: string; label: string; onClick: () => void; pressed?: boolean; disabled?: boolean; className?: string }) => <button type="button" className={`icon ${className}`} aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}><Icon name={icon} /></button>;

/** Native dialog: focus is trapped while open and returns to the opener on close. */
export function Sheet({ title, onClose, children, kind = 'side' }: { title: string; onClose: () => void; children: ReactNode; kind?: 'side' | 'center' }) {
  const ref = useRef<HTMLDialogElement>(null); const id = useId();
  useEffect(() => { const d = ref.current!; const back = document.activeElement as HTMLElement | null; d.showModal(); return () => { if (d.open) d.close(); back?.isConnected && back.focus(); }; }, []);
  return <dialog ref={ref} className={`sheet ${kind}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}><div className="sheet-body"><header><h2 id={id}>{title}</h2><IconButton icon="close" label="Close" onClick={onClose} /></header>{children}</div></dialog>;
}

export function NumberReveal({ value, text, animate }: { value?: number; text: string; animate: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!; if (!animate || value === undefined || value < 4) { el.textContent = text; return; } let raf = 0; const t0 = performance.now() + 350; el.textContent = '0';
    const step = (t: number) => { const p = Math.max(0, Math.min(1, (t - t0) / 1050)); const e = 1 - (1 - p) ** 4; el.textContent = p >= 1 ? text : Math.round(value * e).toLocaleString('en-US'); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [value, text, animate]);
  return <><span className="sr">{text}</span><span className="num" aria-hidden><span className="ghost">{text}</span><span className="live" ref={ref}>{text}</span></span></>;
}
export const Switch = ({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => <label className={`switch ${disabled ? 'off' : ''}`}><input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /><i aria-hidden /><span>{label}{hint && <small>{hint}</small>}</span></label>;

import { expect, test } from 'vitest';
import { Engine } from '../data/engine';
import { prefs } from './fixtures';
import { buildStation } from '../world/dioramas';
test('every demo diorama builds finite, repeatable geometry', () => {
  const st = new Engine().story(prefs(), true); for (const s of st.scenes) { const a = buildStation(s.art, s.id), b = buildStation(s.art, s.id); let n = 0; a.parts.forEach((p, i) => { const x = p.geometry.getAttribute('position').array, y = b.parts[i].geometry.getAttribute('position').array; n += x.length / 9; expect(x.length).toBe(y.length); for (let k = 0; k < x.length; k += 97) { if (!Number.isFinite(x[k]) || x[k] !== y[k]) throw new Error(`${s.id} vertex ${k}`); } }); expect(n).toBeLessThan(140_000); expect(a.parts.length).toBeLessThan(40); }
});
test('dioramas accept the smallest possible data', () => { for (const art of [{ kind: 'terrace', userShare: 1, tiles: 16 }, { kind: 'doors', doors: 1 }, { kind: 'towers', items: [{ label: 'A', share: 1, color: '#5dbfa9' }] }, { kind: 'vessels', items: [{ label: 'A', share: 0 }] }, { kind: 'stairwell', steps: 5 }, { kind: 'echo', blocks: 3 }, { kind: 'parallel', lanes: 2 }, { kind: 'calendar', start: '2026-01-01', days: [1] }, { kind: 'prisms', pools: [{ label: 'x', share: 1, color: '#5dbfa9' }], vault: false }] as any[]) { const b = buildStation(art, 'x').bounds; expect(Object.values(b).every(Number.isFinite)).toBe(true); } });

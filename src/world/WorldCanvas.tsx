import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import type { Art } from '../scenes/types';
import { buildStation } from './dioramas';
import { depthMaterial, shared, worldMaterial } from './material';
import { LIGHT, RIGHT, TOWARD, UP, type Anchor, type Station } from './station';
import { THEMES, type Theme } from './theme';
import { hex, renderSoft, skyCss } from './soft';

export interface WorldScene { id: string; art: Art; theme: keyof typeof THEMES }
export interface Rect { x: number; y: number; w: number; h: number }
interface Props { scenes: WorldScene[]; index: number; rect: Rect; reduced: boolean; skyRef: RefObject<HTMLDivElement | null>; labelRef: RefObject<HTMLDivElement | null>; hostRef: RefObject<HTMLElement | null>; onLost: () => void }

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const outCubic = (t: number) => 1 - (1 - Math.min(1, t)) ** 3;
/** Ground position whose screen-plane coordinates are (u, v). */
const ground = (u: number, v: number) => { const s = -v / 0.40825, d = u * Math.SQRT2; return new THREE.Vector3((s + d) / 2, 0, (s - d) / 2); };

interface Live { st: Station; reveal: { value: number }; home: THREE.Vector3; mats: THREE.Material[]; from: number; to: number; t0: number; dur: number; delay: number }

function Rig({ scenes, index, rect, reduced, skyRef, labelRef, hostRef }: Omit<Props, 'onLost'>) {
  const { scene, camera, gl, size, invalidate } = useThree(); const live = useRef(new Map<string, Live>()); const light = useRef<THREE.DirectionalLight>(null!);
  const cam = useRef({ u: 0, v: 0, z: 40, fu: 0, fv: 0, fz: 40, tu: 0, tv: 0, tz: 40, t0: -10, first: true }); const theme = useRef<{ from: Theme; to: Theme; t0: number; done: boolean }>({ from: THEMES.landing, to: THEMES.landing, t0: -10, done: false });
  const clock = useRef(0); const gather = useRef({ v: 0, from: 0, to: 0, t0: 0 }); const settled = useRef(false); const slots = useRef(new Map<string, { p: THREE.Vector3; s: number }>()); const anchors = useRef<{ a: Anchor; el: HTMLElement; w: number }[]>([]);
  const key = scenes.map((s) => s.id).join();

  const ensure = (i: number): Live => {
    const s = scenes[i]; let l = live.current.get(s.id); if (l) return l; const st = buildStation(s.art, s.id); const reveal = { value: 0 }; const mat = worldMaterial(reveal), dep = depthMaterial(reveal);
    for (const p of st.parts) { const m = new THREE.Mesh(p.geometry, mat); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = dep; m.frustumCulled = false; p.group.add(m); }
    const home = ground(i * 46, (i % 3) * 5); st.root.position.copy(home); st.root.visible = false; scene.add(st.root); l = { st, reveal, home, mats: [mat, dep], from: 0, to: 0, t0: 0, dur: 1, delay: 0 }; live.current.set(s.id, l); return l;
  };
  // A new story replaces every island.
  useEffect(() => { const map = live.current; cam.current.first = true; return () => { for (const l of map.values()) { scene.remove(l.st.root); l.st.parts.forEach((p) => p.geometry.dispose()); l.mats.forEach((m) => m.dispose()); } map.clear(); }; }, [key, scene]);

  const current = scenes[Math.min(index, scenes.length - 1)]; const isWorld = current.art.kind === 'world' && scenes.length > 1;
  const aim = (instant: boolean) => {
    const c = cam.current; const l = ensure(index); const b = l.st.bounds; let u0 = b.u0, u1 = b.u1, v0 = b.v0, v1 = b.v1; const hu = l.home.dot(RIGHT), hv = l.home.dot(UP);
    if (isWorld) { // Pull every island together around the citadel, shaped to the free space.
      const others = scenes.map((s, i) => ({ s, i })).filter((x) => x.i !== index); const cw = 11.5, ch = 10; const asp = (rect.w / rect.h) || 1; const pts: { u: number; v: number; d: number }[] = []; for (let r = -9; r <= 9; r++) for (let q = -12; q <= 12; q++) { const u = (q + (r % 2 ? 0.5 : 0)) * cw, v = r * ch * 0.82; const d = Math.hypot(u / Math.sqrt(asp), v * Math.sqrt(asp)); if (Math.hypot(u / 14, v / 10.5) > 1) pts.push({ u, v, d }); } pts.sort((a, b2) => a.d - b2.d || a.u - b2.u); u0 = v0 = 1e9; u1 = v1 = -1e9; slots.current.clear(); slots.current.set(current.id, { p: l.home.clone(), s: 1.25 }); u0 = b.u0 * 1.25; u1 = b.u1 * 1.25; v0 = b.v0 * 1.25; v1 = b.v1 * 1.25;
      others.forEach(({ s }, j) => { const o = ensure(others[j].i).st.bounds; const p = pts[j]; const sc = Math.min(1, 12 / (o.u1 - o.u0), 13 / (o.v1 - o.v0)); const cu = ((o.u0 + o.u1) / 2) * sc; slots.current.set(s.id, { p: l.home.clone().add(ground(p.u - cu, p.v - 3)), s: sc }); u0 = Math.min(u0, p.u - 6); u1 = Math.max(u1, p.u + 6); v0 = Math.min(v0, p.v - 5); v1 = Math.max(v1, p.v + 8); });
    }
    const z = Math.min(rect.w / (u1 - u0), rect.h / (v1 - v0)); const px = rect.x + rect.w / 2 - size.width / 2, py = size.height / 2 - (rect.y + rect.h / 2); c.fu = c.u; c.fv = c.v; c.fz = c.z; c.tz = z; c.tu = hu + (u0 + u1) / 2 - px / z; c.tv = hv + (v0 + v1) / 2 - py / z; c.t0 = instant ? -10 : clock.current; if (instant) { c.u = c.tu; c.v = c.tv; c.z = z; }
  };
  const last = useRef(-1);
  useEffect(() => {
    const changed = last.current !== index || cam.current.first; const instant = reduced || cam.current.first; const now = clock.current;
    if (changed) {
      settled.current = false; hostRef.current?.removeAttribute('data-settled'); const l = ensure(index); if (index + 1 < scenes.length && !reduced) setTimeout(() => { if (live.current.size) ensure(index + 1); }, 1600);
      if (isWorld) scenes.forEach((_, i) => ensure(i)); for (const [id, x] of live.current) { const on = id === current.id || isWorld; if (x.to !== (on ? 1 : 0) || reduced) { x.from = x.reveal.value; x.to = on ? 1 : 0; x.t0 = now; x.dur = on ? 2.1 : 0.7; x.delay = on ? (cam.current.first ? 0.1 : isWorld ? 0.2 : 0.35) : 0; if (reduced) { x.reveal.value = x.to; x.t0 = -10; } } } l.st.root.visible = true;
      gather.current = { v: gather.current.v, from: gather.current.v, to: isWorld ? 1 : 0, t0: now }; if (reduced) gather.current.v = isWorld ? 1 : 0;
      const T = THEMES[current.theme]; const cur = theme.current; theme.current = { from: cur.to, to: T, t0: instant ? -10 : now, done: false }; last.current = index;
      const host = labelRef.current; if (host) { host.replaceChildren(); anchors.current = l.st.anchors.map((a) => { const el = document.createElement('div'); el.className = 'tag'; const t = document.createElement('b'); t.textContent = a.label; el.append(t); if (a.sub) { const s = document.createElement('span'); s.textContent = a.sub; el.append(s); } host.append(el); return { a, el, w: 0 }; }); }
    }
    aim(instant); cam.current.first = false; invalidate();
  }, [index, key, rect.x, rect.y, rect.w, rect.h, size.width, size.height, reduced]);

  const tmp = useMemo(() => ({ v: new THREE.Vector3(), a: new THREE.Color(), b: new THREE.Color() }), []);
  useFrame((_, dt) => {
    clock.current += Math.min(dt, 0.1); const t = clock.current; const c = cam.current; const D = isWorld ? 2 : 1.35; const p = Math.min(1, (t - c.t0) / D);
    if (p < 1) { const e = ease(p); c.u = c.fu + (c.tu - c.fu) * e; c.v = c.fv + (c.tv - c.fv) * e; c.z = Math.exp(Math.log(c.fz) + (Math.log(c.tz) - Math.log(c.fz)) * e) * (1 - 0.22 * Math.sin(p * Math.PI) * Number(Math.abs(c.tu - c.fu) > 20)); } else { c.u = c.tu; c.v = c.tv; c.z = c.tz; }
    const o = camera as THREE.OrthographicCamera; const center = ground(0, 0).addScaledVector(RIGHT, c.u).addScaledVector(UP, c.v); o.position.copy(center).addScaledVector(TOWARD, 260); o.up.set(0, 1, 0); o.lookAt(center); o.zoom = c.z; o.near = 1; o.far = 640; o.updateProjectionMatrix();
    const g = gather.current; if (g.v !== g.to) { const q = Math.min(1, (t - g.t0) / 2.2); g.v = g.from + (g.to - g.from) * ease(q); }
    let busy = p < 1 || g.v !== g.to;
    for (const [id, l] of live.current) {
      if (l.reveal.value !== l.to) { const q = Math.max(0, Math.min(1, (t - l.t0 - l.delay) / l.dur)); l.reveal.value = l.from + (l.to - l.from) * (l.to ? outCubic(q) * 0.6 + q * 0.4 : q); busy = true; } l.st.root.visible = l.reveal.value > 0.001; const s = slots.current.get(id);
      if (s && g.v > 0) { l.st.root.position.lerpVectors(l.home, s.p, g.v === g.to && g.to ? 1 : g.v); l.st.root.scale.setScalar(1 + (s.s - 1) * g.v); } else { l.st.root.position.copy(l.home); l.st.root.scale.setScalar(1); }
      if (l.st.root.visible) for (const k of l.st.ticks) k(reduced ? 0 : t, l.reveal.value);
    }
    const L = live.current.get(current.id); if (L && light.current) { const b = L.st.bounds; const R = isWorld ? 58 : Math.max(b.u1 - b.u0, b.v1 - b.v0) * 0.72 + 2; const tgt = tmp.v.copy(L.home).add(new THREE.Vector3(0, isWorld ? 0 : 2.5, 0)); light.current.position.copy(tgt).addScaledVector(LIGHT, 120); light.current.target.position.copy(tgt); light.current.target.updateMatrixWorld(); const sc = light.current.shadow.camera; if (Math.abs(sc.right - R) > 0.01) { sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 20; sc.far = 260; sc.updateProjectionMatrix(); light.current.shadow.normalBias = R / 420; } }
    const th = theme.current; if (!th.done) { const q = Math.min(1, (t - th.t0) / 1.4); const mixTo = (u: { value: THREE.Color }, a: string, b: string) => { const A = hex(a), B = hex(b); u.value.setRGB(A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q, A[2] + (B[2] - A[2]) * q); }; const f = th.from, to = th.to; mixTo(shared.uSky0, f.sky[0], to.sky[0]); mixTo(shared.uSky1, f.sky[1], to.sky[1]); mixTo(shared.uSky2, f.sky[2], to.sky[2]); mixTo(shared.uTop, f.top, to.top); mixTo(shared.uLeft, f.left, to.left); mixTo(shared.uRight, f.right, to.right); mixTo(shared.uShade, f.shade, to.shade); if (skyRef.current) skyRef.current.style.background = skyCss([shared.uSky0, shared.uSky1, shared.uSky2].map((x) => `rgb(${x.value.toArray().map((v) => Math.round(v * 255)).join(',')})`)); if (q >= 1) th.done = true; else busy = true; }
    gl.getDrawingBufferSize(shared.uRes.value);
    // Labels follow their anchors. When two would collide, the later one hides.
    if (L && anchors.current.length) { L.st.root.updateWorldMatrix(true, false); const placed: number[][] = []; const op = Math.max(0, Math.min(1, (L.reveal.value - 0.75) * 4)); for (const x of anchors.current) { if (!x.w) x.w = x.el.offsetWidth; tmp.v.copy(x.a.pos).applyMatrix4(L.st.root.matrixWorld); const sx = size.width / 2 + (tmp.v.dot(RIGHT) - c.u) * c.z, sy = size.height / 2 - (tmp.v.dot(UP) - c.v) * c.z; const h = x.a.sub ? 38 : 22; const box = [sx - x.w / 2 - 2, sy - h / 2, sx + x.w / 2 + 2, sy + h / 2]; const hit = placed.some((r) => box[0] < r[2] && box[2] > r[0] && box[1] < r[3] && box[3] > r[1]) || box[0] < 4 || box[2] > size.width - 4; if (!hit) placed.push(box); x.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -50%)`; x.el.style.opacity = hit ? '0' : String(op); } }
    if (reduced && busy) invalidate(); if (!busy && !settled.current) { settled.current = true; hostRef.current?.setAttribute('data-settled', '1'); }
  });
  const res = size.width < 700 ? 1024 : 2048;
  return <directionalLight ref={light} castShadow intensity={1} shadow-mapSize-width={res} shadow-mapSize-height={res} shadow-radius={2.2} shadow-bias={-0.0006} />;
}

export function hasWebGL() { try { if (/[?&]nowebgl/.test(location.search)) return false; const c = document.createElement('canvas'); const g = c.getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; } }

export function WorldCanvas(p: Props) {
  const [dpr, setDpr] = useState(Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 1.75));
  return (
    <Canvas orthographic legacy flat linear shadows="percentage" dpr={dpr} frameloop={p.reduced ? 'demand' : 'always'} gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      onCreated={({ gl }) => { gl.setClearColor(0, 0); gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (gl.domElement.isConnected) p.onLost(); }); }}>
      {!p.reduced && <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.8, d * 0.8))} flipflops={3} />}
      <Rig {...p} />
    </Canvas>
  );
}

/** Still version of the same world for browsers without WebGL. */
export function SoftWorld({ scenes, index, rect, skyRef, hostRef }: Pick<Props, 'scenes' | 'index' | 'rect' | 'skyRef' | 'hostRef'>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current, frame = hostRef.current; if (!host || !frame || rect.w < 10 || rect.h < 10) return; const s = scenes[index]; const theme = THEMES[s.theme]; if (skyRef.current) skyRef.current.style.background = skyCss(theme.sky); frame.removeAttribute('data-settled');
    const id = setTimeout(() => { const st = buildStation(s.art, s.id); const w = frame.clientWidth, h = frame.clientHeight; const { canvas, project } = renderSoft(st, { width: w, height: h, rect, theme, ss: Math.min(2, Math.max(1, devicePixelRatio || 1) * 1.4) }); canvas.className = 'soft'; const tags = st.anchors.map((a) => { const q = project(a.pos); const el = document.createElement('div'); el.className = 'tag'; el.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -50%)`; const t = document.createElement('b'); t.textContent = a.label; el.append(t); if (a.sub) { const x = document.createElement('span'); x.textContent = a.sub; el.append(x); } return el; }); host.replaceChildren(canvas, ...tags); st.parts.forEach((x) => x.geometry.dispose()); frame.setAttribute('data-settled', '1'); }, 20); return () => clearTimeout(id);
  }, [scenes, index, rect.x, rect.y, rect.w, rect.h]);
  return <div ref={ref} className="softworld" aria-hidden />;
}

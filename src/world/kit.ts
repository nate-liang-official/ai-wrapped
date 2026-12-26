import * as THREE from 'three';
import { PAL } from './theme';
import { rng } from './seed';

type V3 = [number, number, number];
const rgb = (() => { const c = new Map<string, V3>(); return (h: string): V3 => { let v = c.get(h); if (!v) { const n = parseInt(h.slice(1), 16); v = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; c.set(h, v); } return v; }; })();
const cache = new Map<string, { p: Float32Array; n: Float32Array }>();
const flat = (key: string, make: () => THREE.BufferGeometry) => {
  let g = cache.get(key); if (g) return g; const src = make(); const ni = src.index ? src.toNonIndexed() : src;
  g = { p: ni.getAttribute('position').array as Float32Array, n: ni.getAttribute('normal').array as Float32Array }; cache.set(key, g); src.dispose(); if (ni !== src) ni.dispose(); return g;
};

/** Collects low-poly pieces into one merged mesh. Each vertex carries a color, a reveal delay and a glow. */
export class Kit {
  pos: number[] = []; nor: number[] = []; col: number[] = []; fx: number[] = []; delay = 0; glow = 0; r: () => number;
  private m = new THREE.Matrix4(); private stack: THREE.Matrix4[] = [];
  constructor(seed = 1) { this.r = rng(seed); }
  at(x: number, y: number, z: number, f: () => void, ry = 0, s = 1) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); f(); this.m = this.stack.pop()!; return this; }
  tilt(rx: number, rz: number, f: () => void) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz))); f(); this.m = this.stack.pop()!; }
  put(g: { p: Float32Array; n: Float32Array }, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, ry = 0) {
    const c = rgb(color), e = this.m.elements, cs = Math.cos(ry), sn = Math.sin(ry); const sc = Math.hypot(e[0], e[1], e[2]);
    for (let i = 0; i < g.p.length; i += 3) {
      let a = g.p[i] * sx, b = g.p[i + 1] * sy, d = g.p[i + 2] * sz; let u = a * cs + d * sn, w = -a * sn + d * cs; a = u + x; b += y; d = w + z;
      this.pos.push(e[0] * a + e[4] * b + e[8] * d + e[12], e[1] * a + e[5] * b + e[9] * d + e[13], e[2] * a + e[6] * b + e[10] * d + e[14]);
      let na = g.n[i] / sx, nb = g.n[i + 1] / sy, nd = g.n[i + 2] / sz; const l = Math.hypot(na, nb, nd) || 1; na /= l; nb /= l; nd /= l; u = na * cs + nd * sn; w = -na * sn + nd * cs;
      this.nor.push((e[0] * u + e[4] * nb + e[8] * w) / sc, (e[1] * u + e[5] * nb + e[9] * w) / sc, (e[2] * u + e[6] * nb + e[10] * w) / sc);
      this.col.push(c[0], c[1], c[2]); this.fx.push(this.delay, this.glow);
    }
  }
  /** Box with y at its base and softly cut edges. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, c = 0.05, ry = 0) {
    c = Math.min(c, w / 2.2, h / 2.2, d / 2.2);
    if (c < 0.012) return this.put(flat('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y + h / 2, z, w, h, d, color, ry);
    this.put(flat(`cb${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${c.toFixed(3)}`, () => chamfer(w, h, d, c)), x, y + h / 2, z, 1, 1, 1, color, ry);
  }
  lit(g: number, f: () => void) { const o = this.glow; this.glow = g; f(); this.glow = o; }
  cyl(x: number, y: number, z: number, r: number, h: number, color: string, r2 = r, seg = 28) { const k = r2 / r; this.put(flat(`cy${k.toFixed(3)},${seg}`, () => { const g = new THREE.CylinderGeometry(k, 1, 1, seg); return seg <= 8 ? facet(g) : g; }), x, y + h / 2, z, r, h, r, color, seg <= 8 ? Math.PI / seg : 0); }
  cone(x: number, y: number, z: number, r: number, h: number, color: string, seg = 28) { this.put(flat(`co${seg}`, () => { const g = new THREE.ConeGeometry(1, 1, seg); return seg <= 8 ? facet(g) : g; }), x, y + h / 2, z, r, h, r, color, seg <= 8 ? Math.PI / seg : 0); }
  ball(x: number, y: number, z: number, r: number, color: string, sy = 1) { this.put(flat('ball', () => new THREE.SphereGeometry(1, 22, 14)), x, y, z, r, r * sy, r, color); }
  dome(x: number, y: number, z: number, r: number, color: string, sy = 1) { this.put(flat('dome', () => new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2)), x, y, z, r, r * sy, r, color); }
  onion(x: number, y: number, z: number, r: number, color: string) { this.put(flat('onion', () => new THREE.LatheGeometry([[0.72, 0], [0.96, 0.22], [1, 0.5], [0.86, 0.86], [0.52, 1.24], [0.2, 1.58], [0.06, 1.86], [0, 2.1]].map(([a, b]) => new THREE.Vector2(a, b)), 28)), x, y, z, r, r, r, color); }
  ring(x: number, y: number, z: number, r: number, t: number, color: string, face: 'y' | 'x' | 'z' = 'y') { this.put(flat(`ring${(t / r).toFixed(3)}${face}`, () => { const g = new THREE.TorusGeometry(1, t / r, 10, 44); if (face === 'y') g.rotateX(Math.PI / 2); if (face === 'x') g.rotateY(Math.PI / 2); return g; }), x, y, z, r, r, r, color); }
  gem(x: number, y: number, z: number, r: number, h: number, color: string, ry = 0) { this.put(flat('gem', () => facet(new THREE.LatheGeometry([[0, 0], [0.62, 0.16], [1, 0.5], [0.62, 0.86], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b)), 6))), x, y, z, r, h, r, color, ry); }
  disc(x: number, y: number, z: number, r: number, t: number, color: string, face: 'x' | 'z') { this.put(flat(`disc${face}`, () => { const g = new THREE.CylinderGeometry(1, 1, 1, 40); if (face === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); return g; }), x, y, z, face === 'x' ? t : r, r, face === 'x' ? r : t, color); }
  /** Bar between two points. */
  rod(a: V3, b: V3, t: number, color: string) { const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = v.length(); this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()), new THREE.Vector3(1, 1, 1))); this.cyl(0, 0, 0, t, L, color, t, 10); this.m = this.stack.pop()!; }

  /** Wall block with an arched passage. The opening runs along z, or along x when turned. */
  arch(x: number, y: number, z: number, w: number, h: number, d: number, color: string, ow = w * 0.56, oh = h * 0.72, ry = 0) {
    this.put(flat(`ar${[w, h, d, ow, oh].map((v) => v.toFixed(2))}`, () => { const s = new THREE.Shape(); const r = ow / 2; s.moveTo(-w / 2, 0); s.lineTo(-r, 0); s.lineTo(-r, oh - r); s.absarc(0, oh - r, r, Math.PI, 0, true); s.lineTo(r, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -d / 2); return g; }), x, y, z, 1, 1, 1, color, ry);
  }
  /** Arched inlay set on a face: 'z' faces the viewer's left, 'x' faces the viewer's right. */
  inlay(x: number, y: number, z: number, w: number, h: number, color: string, face: 'x' | 'z', t = 0.05) { this.put(flat(`in${w.toFixed(3)},${h.toFixed(3)},${t}`, () => { const s = new THREE.Shape(); const r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 12 }); }), x, y, z, 1, 1, 1, color, face === 'x' ? Math.PI / 2 : 0); }
  window(x: number, y: number, z: number, w: number, h: number, face: 'x' | 'z', lit = false, frame = PAL.porcelain) { this.inlay(x, y - 0.05, z, w + 0.12, h + 0.12, frame, face, 0.04); const o = face === 'x' ? [0.012, 0] : [0, 0.012]; this.lit(lit ? 0.9 : 0, () => this.inlay(x + o[0], y, z + o[1], w, h, lit ? PAL.gold : PAL.ink, face, 0.045)); }

  stairs(x: number, y: number, z: number, n: number, width: number, run: number, rise: number, dir: 0 | 1 | 2 | 3, color: string, solid = true, spread = 0) {
    this.at(x, y, z, () => { for (let i = 0; i < n; i++) { const d0 = this.delay; this.delay = Math.min(1, d0 + (spread * i) / n); const h = solid ? rise * (i + 1) : rise * 2.4; this.box(0, solid ? 0 : rise * (i + 1) - h, -run * (i + 0.5), width, h, run, color, 0.02); this.delay = d0; } }, (dir * Math.PI) / 2);
  }
  /** Row of small blocks below an edge, on the two visible sides. */
  dentils(w: number, d: number, y: number, color: string, s = 0.16, gap = 0.34) { for (let a = -w / 2 + gap / 2; a < w / 2; a += gap) this.box(a, y, d / 2, s, s, s * 0.6, color, 0); for (let a = -d / 2 + gap / 2; a < d / 2; a += gap) this.box(w / 2, y, a, s * 0.6, s, s, color, 0); }
  /** Floating ground: slab, molding and a stepped foundation hanging into the mist. */
  island(w: number, d: number, o: { top?: string; side?: string; depth?: number; y?: number } = {}) {
    const top = o.top ?? PAL.ivory, side = o.side ?? PAL.stone, y = o.y ?? 0; const dep = o.depth ?? Math.max(2.2, Math.min(w, d) * 0.5);
    this.box(0, y - 0.34, 0, w, 0.34, d, top, 0.06); this.box(0, y - 0.86, 0, w - 0.28, 0.54, d - 0.28, side, 0.03); this.dentils(w - 0.28, d - 0.28, y - 0.58, top);
    let cw = w - 0.8, cd = d - 0.8, yy = y - 0.86; const n = Math.max(3, Math.round(dep / 0.75));
    for (let i = 0; i < n; i++) { const h = dep / n; this.box(0, yy - h, 0, cw, h, cd, i % 2 ? side : PAL.mauve, 0.04); yy -= h; cw = Math.max(0.5, cw * (0.86 - i * 0.02)); cd = Math.max(0.5, cd * (0.86 - i * 0.02)); }
    const legs = Math.min(5, Math.floor(w / 1.8)); for (let i = 0; i < legs; i++) { const a = ((i + 0.5) / legs - 0.5) * (w - 1.2); const h = 0.8 + this.r() * 1.6; this.box(a, y - 0.86 - h, d / 2 - 0.42, 0.42, h, 0.42, side, 0.03); } const l2 = Math.min(5, Math.floor(d / 1.8)); for (let i = 0; i < l2; i++) { const a = ((i + 0.5) / l2 - 0.5) * (d - 1.2); const h = 0.8 + this.r() * 1.6; this.box(w / 2 - 0.42, y - 0.86 - h, a, 0.42, h, 0.42, side, 0.03); }
  }
  tree(x: number, y: number, z: number, s = 1, round = this.r() > 0.45) { this.cyl(x, y, z, 0.06 * s, 0.5 * s, '#b98a6b', 0.05 * s, 8); if (round) { this.ball(x, y + 0.82 * s, z, 0.42 * s, PAL.leaf); this.ball(x + 0.16 * s, y + 1.16 * s, z - 0.08 * s, 0.27 * s, PAL.leaf); } else { this.cone(x, y + 0.34 * s, z, 0.4 * s, 0.95 * s, PAL.leafDark, 24); this.cone(x, y + 0.82 * s, z, 0.29 * s, 0.8 * s, PAL.leaf, 24); } }
  /** Original visitor: a pearl drifting above a shell, circled by a thin halo. */
  pearl(x: number, y: number, z: number, s = 1, tint: string = PAL.coral) { this.dome(x, y, z, 0.24 * s, tint, 1.15); this.ring(x, y + 0.05 * s, z, 0.245 * s, 0.035 * s, PAL.gold); this.lit(0.35, () => this.ball(x, y + 0.48 * s, z, 0.17 * s, PAL.pearl)); this.ring(x, y + 0.49 * s, z, 0.27 * s, 0.016 * s, PAL.gold); }
  lamp(x: number, y: number, z: number, s = 1) { this.cyl(x, y, z, 0.05 * s, 0.7 * s, PAL.stone, 0.035 * s, 8); this.lit(1, () => this.ball(x, y + 0.84 * s, z, 0.15 * s, PAL.glow)); }
  roof(kind: string, x: number, y: number, z: number, r: number, color: string, accent: string = PAL.gold) {
    if (kind === 'dome') { this.cyl(x, y, z, r * 0.92, 0.22, PAL.porcelain); this.dome(x, y + 0.22, z, r * 0.86, color, 1.05); this.cone(x, y + 0.2 + r * 0.88, z, 0.07, 0.6, accent, 12); this.ball(x, y + 0.85 + r * 0.86, z, 0.09, accent); }
    else if (kind === 'onion') { this.cyl(x, y, z, r * 0.7, 0.3, PAL.porcelain); this.onion(x, y + 0.26, z, r * 0.8, color); this.ball(x, y + 0.3 + r * 1.7, z, 0.08, accent); }
    else if (kind === 'spire') { this.cone(x, y, z, r * 1.2, r * 3, color, 8); this.ball(x, y + r * 3.02, z, 0.09, accent); }
    else if (kind === 'steps') { let s = r * 1.9; for (let i = 0; i < 4; i++) { this.box(x, y + i * 0.3, z, s, 0.3, s, i % 2 ? PAL.porcelain : color, 0.03); s *= 0.7; } this.lit(0.8, () => this.gem(x, y + 1.2, z, 0.24, 0.62, accent)); }
    else if (kind === 'lantern') { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.cyl(x + a * r * 0.62, y, z + b * r * 0.62, 0.09, 1, PAL.porcelain, 0.09, 12); this.lit(1, () => this.ball(x, y + 0.5, z, r * 0.36, PAL.glow)); this.box(x, y + 1, z, r * 1.9, 0.16, r * 1.9, PAL.porcelain, 0.03); this.cone(x, y + 1.16, z, r * 1.2, r * 1.1, color, 4); }
    else { const s = r * 1.9; this.box(x, y, z, s, 0.2, s, PAL.porcelain, 0.03); for (let i = 0; i < 4; i++) { const o = (i / 3 - 0.5) * (s - 0.24); this.box(x + o, y + 0.2, z + s / 2 - 0.12, 0.2, 0.26, 0.24, color, 0.02); this.box(x + s / 2 - 0.12, y + 0.2, z + o, 0.24, 0.26, 0.2, color, 0.02); } }
  }
  tower(x: number, z: number, w: number, h: number, color: string, roof: string, roofColor: string, o: { y?: number; lit?: number; windows?: boolean } = {}) {
    const y = o.y ?? 0; this.box(x, y, z, w + 0.34, 0.3, w + 0.34, PAL.porcelain, 0.04); this.box(x, y + 0.3, z, w, h - 0.3, w, color, 0.07);
    const floors = Math.max(1, Math.floor(h / 1.7)); for (let i = 1; i < floors; i++) this.box(x, y + (h * i) / floors, z, w + 0.12, 0.1, w + 0.12, PAL.porcelain, 0.02);
    if (o.windows !== false) for (let i = 0; i < floors; i++) { const fy = y + (h * i) / floors + (h / floors) * 0.32; const wh = Math.min(0.72, (h / floors) * 0.46); const k = w > 1.5 ? 2 : 1; for (let j = 0; j < k; j++) { const u = k === 2 ? (j - 0.5) * w * 0.44 : 0; if (i > 0 || k === 2 || floors === 1) { this.window(x + u, fy, z + w / 2, 0.24, wh, 'z', this.r() < (o.lit ?? 0.5)); this.window(x + w / 2, fy, z - u, 0.24, wh, 'x', this.r() < (o.lit ?? 0.5)); } } }
    this.box(x, y + h, z, w + 0.26, 0.2, w + 0.26, PAL.porcelain, 0.04); this.at(0, 0, 0, () => this.roof(roof, x, y + h + 0.2, z, w * 0.55, roofColor));
  }
  /** Arcade bridge running along x or z between two points at one height. */
  bridge(x0: number, x1: number, z: number, y: number, w: number, color: string, axis: 'x' | 'z' = 'x', legs = 2.6) { const L = x1 - x0; const n = Math.max(1, Math.round(L / 1.5)); const s = L / n; const go = () => { for (let i = 0; i < n; i++) this.arch(x0 + s * (i + 0.5), y - legs, 0, s, legs, w, color, s * 0.68, legs * 0.86); this.box((x0 + x1) / 2, y, 0, L + 0.1, 0.16, w + 0.18, PAL.porcelain, 0.03); }; axis === 'x' ? this.at(0, 0, z, go) : this.at(z, 0, 0, go, -Math.PI / 2); }

  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('fx', new THREE.Float32BufferAttribute(this.fx, 2)); return g; }
}
function facet(g: THREE.BufferGeometry) { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; }
function chamfer(w: number, h: number, d: number, c: number) {
  const X = w / 2, Y = h / 2, Z = d / 2, x = X - c, y = Y - c, z = Z - c; const p: number[] = [];
  const quad = (a: V3, b: V3, e: V3, f: V3, n: V3) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2]; const flip = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0; const [q, r, s, t] = flip ? [a, f, e, b] : [a, b, e, f]; p.push(...q, ...r, ...s, ...q, ...s, ...t); };
  for (const s of [1, -1]) { quad([s * X, -y, -z], [s * X, y, -z], [s * X, y, z], [s * X, -y, z], [s, 0, 0]); quad([-x, s * Y, -z], [x, s * Y, -z], [x, s * Y, z], [-x, s * Y, z], [0, s, 0]); quad([-x, -y, s * Z], [x, -y, s * Z], [x, y, s * Z], [-x, y, s * Z], [0, 0, s]);
    for (const t of [1, -1]) { quad([s * X, t * y, -z], [s * X, t * y, z], [s * x, t * Y, z], [s * x, t * Y, -z], [s, t, 0]); quad([s * X, -y, t * z], [s * X, y, t * z], [s * x, y, t * Z], [s * x, -y, t * Z], [s, 0, t]); quad([-x, s * Y, t * z], [x, s * Y, t * z], [x, s * y, t * Z], [-x, s * y, t * Z], [0, s, t]);
      for (const u of [1, -1]) { const a: V3 = [s * X, t * y, u * z], b: V3 = [s * x, t * Y, u * z], e: V3 = [s * x, t * y, u * Z]; quad(a, b, e, e, [s, t, u]); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

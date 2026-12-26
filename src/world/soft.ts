import * as THREE from 'three';
import type { Theme } from './theme';
import { LIGHT, RIGHT, TOWARD, UP, type Station } from './station';

export const hex = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const MID = 0.54;
/** Sky color at height v, where 0 is the top of the frame. Shared by CSS, shader and this renderer. */
export function skyAt(t: Theme, v: number): [number, number, number] { const [a, b, c] = t.sky.map(hex); const m = v < MID ? v / MID : (v - MID) / (1 - MID); const [p, q] = v < MID ? [a, b] : [b, c]; return [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * m) as [number, number, number]; }
export const skyCss = (s: string[]) => `linear-gradient(180deg, ${s[0]} 0%, ${s[1]} ${MID * 100}%, ${s[2]} 100%)`;

const LX = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), LIGHT).normalize(), LY = new THREE.Vector3().crossVectors(LIGHT, LX).normalize();
export interface SoftOptions { width: number; height: number; /** rectangle to fit the station into */ rect: { x: number; y: number; w: number; h: number }; theme: Theme; frame?: { y: number; h: number }; ss?: number }

/**
 * Small z-buffer renderer with one shadow map. It draws the same geometry and palette as the WebGL world,
 * so browsers without WebGL and exported cards show the same place.
 */
export function renderSoft(st: Station, o: SoftOptions): { canvas: HTMLCanvasElement; project: (p: THREE.Vector3) => { x: number; y: number } } {
  const ss = o.ss ?? 2, W = Math.round(o.width * ss), Hh = Math.round(o.height * ss); const b = st.bounds; const z = Math.min(o.rect.w / (b.u1 - b.u0), o.rect.h / (b.v1 - b.v0)) * ss; const cu = (b.u0 + b.u1) / 2, cv = (b.v0 + b.v1) / 2, ox = (o.rect.x + o.rect.w / 2) * ss, oy = (o.rect.y + o.rect.h / 2) * ss;
  for (const t of st.ticks) t(0, 1); st.root.updateMatrixWorld(true); const saved = st.root.matrixWorld.clone(); const inv = saved.clone().invert();
  let tris = 0; for (const p of st.parts) tris += p.geometry.getAttribute('position').count / 3; const P = new Float32Array(tris * 9), N = new Float32Array(tris * 9), C = new Float32Array(tris * 3), G = new Float32Array(tris); let k = 0; const v = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (const { geometry, group } of st.parts) { m.multiplyMatrices(inv, group.matrixWorld); nm.getNormalMatrix(m); const a = geometry.getAttribute('position'), an = geometry.getAttribute('normal'), ac = geometry.getAttribute('color'), af = geometry.getAttribute('fx'); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); n.fromBufferAttribute(an, i).applyMatrix3(nm).normalize(); const j = k * 9 + (i % 3) * 3; P[j] = v.x; P[j + 1] = v.y; P[j + 2] = v.z; N[j] = n.x; N[j + 1] = n.y; N[j + 2] = n.z; if (i % 3 === 2) { C[k * 3] = ac.getX(i); C[k * 3 + 1] = ac.getY(i); C[k * 3 + 2] = ac.getZ(i); G[k] = af.getY(i); k++; } } }
  // Shadow map
  const SM = 1024; const sm = new Float32Array(SM * SM).fill(-1e9); let l0 = 1e9, l1 = -1e9, m0 = 1e9, m1 = -1e9; const lp = new Float32Array(tris * 9); for (let i = 0; i < tris * 3; i++) { const x = P[i * 3], y = P[i * 3 + 1], zz = P[i * 3 + 2]; const a = x * LX.x + y * LX.y + zz * LX.z, q = x * LY.x + y * LY.y + zz * LY.z; lp[i * 3] = a; lp[i * 3 + 1] = q; lp[i * 3 + 2] = x * LIGHT.x + y * LIGHT.y + zz * LIGHT.z; l0 = Math.min(l0, a); l1 = Math.max(l1, a); m0 = Math.min(m0, q); m1 = Math.max(m1, q); } const lk = (SM - 4) / Math.max(l1 - l0, m1 - m0); for (let i = 0; i < tris * 3; i++) { lp[i * 3] = (lp[i * 3] - l0) * lk + 2; lp[i * 3 + 1] = (lp[i * 3 + 1] - m0) * lk + 2; }
  raster(lp, tris, SM, SM, (idx, d) => { if (d > sm[idx]) sm[idx] = d; });
  const shadowAt = (x: number, y: number, zz: number) => { const a = (x * LX.x + y * LX.y + zz * LX.z - l0) * lk + 2, q = (x * LY.x + y * LY.y + zz * LY.z - m0) * lk + 2, d = x * LIGHT.x + y * LIGHT.y + zz * LIGHT.z; let s = 0; for (const [i, j] of [[0, 0], [1.4, 0.4], [-0.4, 1.4], [-1.4, -0.4], [0.4, -1.4]]) { const xi = (a + i) | 0, yi = (q + j) | 0; if (xi < 0 || yi < 0 || xi >= SM || yi >= SM || sm[yi * SM + xi] <= d + 0.09) s++; } return s / 5; };
  const depth = new Float32Array(W * Hh).fill(-1e9); const id = new Int32Array(W * Hh).fill(-1); const B0 = new Float32Array(W * Hh), B1 = new Float32Array(W * Hh); const sp = new Float32Array(tris * 9);
  for (let i = 0; i < tris * 3; i++) { const x = P[i * 3], y = P[i * 3 + 1], zz = P[i * 3 + 2]; sp[i * 3] = ox + (x * RIGHT.x + zz * RIGHT.z - cu) * z; sp[i * 3 + 1] = oy - (x * UP.x + y * UP.y + zz * UP.z - cv) * z; sp[i * 3 + 2] = x * TOWARD.x + y * TOWARD.y + zz * TOWARD.z; }
  raster(sp, tris, W, Hh, (idx, d, t, a, q) => { if (d > depth[idx]) { depth[idx] = d; id[idx] = t; B0[idx] = a; B1[idx] = q; } });
  const T = hex(o.theme.top), L = hex(o.theme.left), R = hex(o.theme.right), S = hex(o.theme.shade); const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = Hh; const cx = canvas.getContext('2d')!; const img = cx.createImageData(W, Hh); const f0 = o.frame?.y ?? 0, fh = o.frame?.h ?? o.height;
  for (let y = 0; y < Hh; y++) { const sky = skyAt(o.theme, Math.max(0, Math.min(1, (y / ss + f0) / fh))); for (let x = 0; x < W; x++) { const i = y * W + x, t = id[i]; if (t < 0) continue; const a = B0[i], q = B1[i], r = 1 - a - q, j = t * 9; const ip = (A: Float32Array, u: number) => A[j + u] * a + A[j + 3 + u] * q + A[j + 6 + u] * r; const px = ip(P, 0), py = ip(P, 1), pz = ip(P, 2); let nx = ip(N, 0), ny = ip(N, 1), nz = ip(N, 2); const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; const wy = ny > 0 ? ny * ny : 0, wx = nx * nx, wz = nz * nz, wn = ny < 0 ? ny * ny : 0; const sh = nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z > 0.02 ? shadowAt(px, py, pz) : 0.55; const g = G[t]; const low = Math.max(0, Math.min(1, (py + 3) / 11)); const mist = smooth(-0.7, -4.6, py); const o4 = i * 4;
      for (let c = 0; c < 3; c++) { const base = C[t * 3 + c]; const tint = T[c] * wy + (nz >= 0 ? L[c] : S[c]) * wz + (nx >= 0 ? R[c] : S[c]) * wx + S[c] * wn; let val = base * tint; val = val * ((S[c] * 0.76 + 0.24) * (1 - sh) + sh) * (0.9 + 0.12 * low); val += (Math.min(1, base * 1.04 + 0.05) - val) * g * 0.85; val += (sky[c] - val) * mist; img.data[o4 + c] = Math.max(0, Math.min(255, val * 255)); } img.data[o4 + 3] = 255; } }
  cx.putImageData(img, 0, 0); let out = canvas; if (ss !== 1) { out = document.createElement('canvas'); out.width = o.width; out.height = o.height; const c2 = out.getContext('2d')!; c2.imageSmoothingQuality = 'high'; c2.drawImage(canvas, 0, 0, o.width, o.height); }
  return { canvas: out, project: (p) => ({ x: (ox + (p.dot(RIGHT) - cu) * z) / ss, y: (oy - (p.dot(UP) - cv) * z) / ss }) };
}
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function raster(v: Float32Array, tris: number, W: number, H: number, put: (idx: number, d: number, t: number, a: number, b: number) => void) {
  for (let t = 0; t < tris; t++) { const j = t * 9; const x0 = v[j], y0 = v[j + 1], x1 = v[j + 3], y1 = v[j + 4], x2 = v[j + 6], y2 = v[j + 7]; const det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2); if (Math.abs(det) < 1e-6) continue; const a = Math.max(0, Math.floor(Math.min(x0, x1, x2))), b = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2))), c = Math.max(0, Math.floor(Math.min(y0, y1, y2))), d = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2))); const e = -0.001;
    for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) { const px = x + 0.5, py = y + 0.5; const p = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / det; if (p < e) continue; const q = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / det; const r = 1 - p - q; if (q < e || r < e) continue; put(y * W + x, v[j + 2] * p + v[j + 5] * q + v[j + 8] * r, t, p, q); } }
}

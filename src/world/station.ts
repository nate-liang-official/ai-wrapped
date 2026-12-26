import * as THREE from 'three';
import { Kit } from './kit';

export interface Anchor { pos: THREE.Vector3; label: string; sub?: string; color?: string; parent?: THREE.Object3D }
export interface Part { geometry: THREE.BufferGeometry; group: THREE.Group }
export type Tick = (t: number, reveal: number) => void;
/** One diorama: a merged static mesh plus a few moving parts. Built without touching the GPU, so the 2D renderer can use it too. */
export class Station {
  k: Kit; root = new THREE.Group(); parts: Part[] = []; ticks: Tick[] = []; anchors: Anchor[] = []; bounds!: { u0: number; u1: number; v0: number; v1: number }; zoom = 1;
  constructor(seed: number) { this.k = new Kit(seed); }
  /** Adds a moving part. Its geometry is modelled around its own pivot. */
  part(x: number, y: number, z: number, build: (k: Kit) => void, tick?: (g: THREE.Group, t: number, r: number) => void, parent: THREE.Object3D = this.root) { const k = new Kit(7); k.delay = this.k.delay; build(k); const group = new THREE.Group(); group.position.set(x, y, z); parent.add(group); this.parts.push({ geometry: k.geometry(), group }); if (tick) { this.ticks.push((t, r) => tick(group, t, r)); tick(group, 0, 1); } return group; }
  label(x: number, y: number, z: number, label: string, sub?: string, color?: string, parent?: THREE.Object3D) { this.anchors.push({ pos: new THREE.Vector3(x, y, z), label, sub, color, parent }); }
  finish() {
    const g = new THREE.Group(); this.root.add(g); this.parts.unshift({ geometry: this.k.geometry(), group: g }); this.root.updateMatrixWorld(true);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; const p = new THREE.Vector3();
    for (const { geometry, group } of this.parts) { const a = geometry.getAttribute('position'); for (let i = 0; i < a.count; i += 3) { p.fromBufferAttribute(a, i).applyMatrix4(group.matrixWorld); if (p.y < -1.3) continue; const u = p.dot(RIGHT), v = p.dot(UP); if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; } }
    for (const a of this.anchors) { const u = a.pos.dot(RIGHT), v = a.pos.dot(UP); u0 = Math.min(u0, u - 0.9); u1 = Math.max(u1, u + 0.9); v1 = Math.max(v1, v + (a.sub ? 0.7 : 0.4)); }
    if (u0 > u1) { u0 = v0 = -1; u1 = v1 = 1; } this.bounds = { u0, u1, v0, v1 }; return this;
  }
}
/** True isometric view. RIGHT, UP and TOWARD are the camera axes in world space. */
export const TOWARD = new THREE.Vector3(1, Math.SQRT2 * Math.tan(Math.asin(1 / Math.sqrt(3))), 1).normalize();
export const RIGHT = new THREE.Vector3(1, 0, -1).normalize();
export const UP = new THREE.Vector3().crossVectors(TOWARD, RIGHT).normalize();
export const LIGHT = new THREE.Vector3(0.42, 1, 0.78).normalize();

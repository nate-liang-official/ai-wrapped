import type { ImportedSource } from './contracts';
import { METHOD_VERSION, SCHEMA_VERSION } from './contracts';
const DB = 'ai-wrapped', STORE = 'recap', KEY = 'current', VERSION = `${SCHEMA_VERSION}/${METHOD_VERSION}`;
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => { const db = await open(); try { return await new Promise<T>((ok, no) => { const t = db.transaction(STORE, mode); const r = f(t.objectStore(STORE)); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); } finally { db.close(); } };
type Saved = { version: string; sources: ImportedSource[]; manual: any[] };
export const saveAll = (d: Omit<Saved, 'version'>) => tx('readwrite', (s) => s.put({ version: VERSION, ...d }, KEY));
/** Records written by another schema or method version are discarded. */
export async function loadAll(): Promise<Saved | null> { if (typeof indexedDB === 'undefined') return null; try { const d = (await tx('readonly', (s) => s.get(KEY))) as Saved | undefined; if (d && d.version !== VERSION) { await clearAll(); return null; } return d ?? null; } catch { return null; } }
export const clearAll = () => typeof indexedDB === 'undefined' ? Promise.resolve() : new Promise<void>((ok) => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = () => ok(); });

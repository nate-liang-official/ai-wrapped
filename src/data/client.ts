import type { Prefs } from './contracts';
import type { Story } from '../scenes/types';
import type { ManualEntry, ManualKind, SourceSummary } from './engine';
import type { Issue, Progress } from './ingest';
import IngestWorker from './ingest.worker?worker&inline';

let worker: Worker | null = null; let seq = 0; const waiting = new Map<number, { ok: (v: any) => void; no: (e: Error) => void; onProgress?: (p: Progress) => void }>();
function get() {
  if (worker) return worker; worker = new IngestWorker();
  worker.onmessage = (e) => { const { id, progress, result, error } = e.data; const w = waiting.get(id); if (!w) return; if (progress) return w.onProgress?.(progress); waiting.delete(id); if (error) w.no(new Error(error)); else w.ok(result); };
  worker.onerror = (e) => { e.preventDefault(); for (const w of waiting.values()) w.no(new Error('The data engine stopped. Try fewer or smaller files.')); waiting.clear(); worker?.terminate(); worker = null; };
  return worker;
}
const call = <T,>(fn: string, args: any[] = [], onProgress?: (p: Progress) => void) => new Promise<T>((ok, no) => { const id = ++seq; waiting.set(id, { ok, no, onProgress }); get().postMessage({ id, fn, args }); });
export const client = {
  import: (files: File[], p: (p: Progress) => void) => call<{ sources: SourceSummary[]; issues: Issue[]; added: number }>('import', [files], p), cancel: () => call<void>('cancel'), remove: (id: string) => call<SourceSummary[]>('remove', [id]), years: () => call<number[]>('years'),
  story: (prefs: Prefs, demo: boolean) => call<Story>('story', [prefs, demo]), addManual: (k: ManualKind, f: Record<string, string>) => call<{ error?: string; entries: ManualEntry[] }>('addManual', [k, f]), removeManual: (id: string) => call<ManualEntry[]>('removeManual', [id]),
  remember: (on: boolean) => call<Issue[]>('remember', [on]), restore: () => call<{ sources: SourceSummary[]; entries: ManualEntry[]; restored: boolean }>('restore'),
  clear: async () => { await call('clear'); worker?.terminate(); worker = null; waiting.clear(); },
};

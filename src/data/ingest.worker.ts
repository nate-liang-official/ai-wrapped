import { Engine } from './engine';
const engine = new Engine();
const api: Record<string, (...a: any[]) => any> = {
  import: (id: number, files: File[]) => engine.import(files, (p) => self.postMessage({ id, progress: p })), cancel: () => engine.cancelImport(), remove: (_: number, id: string) => engine.remove(id), years: () => engine.years(),
  story: (_: number, prefs: any, demo: boolean) => engine.story(prefs, demo), addManual: (_: number, k: any, f: any) => engine.addManual(k, f), removeManual: (_: number, id: string) => engine.removeManual(id), remember: (_: number, on: boolean) => engine.setRemember(on), restore: () => engine.restore(), clear: () => engine.clear(),
};
self.onmessage = async (e: MessageEvent) => { const { id, fn, args } = e.data; try { self.postMessage({ id, result: await api[fn](id, ...args) }); } catch (x: any) { self.postMessage({ id, error: x?.message ?? 'Something went wrong' }); } };

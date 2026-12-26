import { BlobWriter, TextReader, ZipWriter, configure } from '@zip.js/zip.js';
import { Engine } from '../data/engine';
import { defaultPrefs, type Prefs } from '../data/contracts';
configure({ useWebWorkers: false });
/** Every fixture is synthetic. */
export const T = (s: string) => Date.parse(s) / 1000;
type N = { id: string; role: string; text?: string; at?: string; parent?: string | null; meta?: any; type?: string; parts?: any[] };
export function gpt(id: string, nodes: N[], x: any = {}) {
  const mapping: any = {}; for (const n of nodes) mapping[n.id] = { id: n.id, parent: n.parent ?? null, children: nodes.filter((m) => m.parent === n.id).map((m) => m.id), message: n.role === 'none' ? null : { id: n.id, author: { role: n.role }, create_time: n.at ? T(n.at) : null, content: { content_type: n.type ?? 'text', parts: n.parts ?? [n.text ?? ''] }, metadata: n.meta ?? {} } };
  return { id, conversation_id: id, title: x.title ?? 'Untitled', create_time: nodes[0]?.at ? T(nodes[0].at) : null, update_time: null, current_node: 'current' in x ? x.current : nodes.at(-1)!.id, mapping };
}
/** Alternating prompts and replies from a list of texts. */
export const chat = (id: string, texts: string[], at = '2026-03-02T15:00:00Z', x: any = {}) => { let p: string | null = null; const t0 = Date.parse(at); const out: N[] = []; texts.forEach((t, i) => { const u = `${id}-u${i}`, a = `${id}-a${i}`; out.push({ id: u, role: 'user', text: t, at: new Date(t0 + i * 120e3).toISOString(), parent: p }, { id: a, role: 'assistant', text: `reply ${id} ${i}`, at: new Date(t0 + i * 120e3 + 9e3).toISOString(), parent: u, meta: { model_slug: x.model } }); p = a; }); return gpt(id, out, x); };
export const claude = (uuid: string, messages: any[], name = 'Chat') => ({ uuid, name, created_at: '2026-02-01T10:00:00Z', updated_at: '2026-02-01T11:00:00Z', account: { uuid: 'acct-secret' }, chat_messages: messages.map((m, i) => ({ uuid: `${uuid}-${i}`, text: '', content: [], created_at: `2026-02-01T10:${String(i).padStart(2, '0')}:00Z`, attachments: [], files: [], ...m })) });
export const file = (name: string, v: unknown) => new File([typeof v === 'string' ? v : JSON.stringify(v)], name);
export async function zip(name: string, entries: Record<string, unknown>, opt: any = {}) { const w = new ZipWriter(new BlobWriter()); for (const [k, v] of Object.entries(entries)) await w.add(k, new TextReader(typeof v === 'string' ? v : JSON.stringify(v)), opt[k]); return new File([await w.close()], name); }
export const prefs = (x: Partial<Prefs> = {}): Prefs => ({ ...defaultPrefs(2026, 'America/New_York'), ...x });
export async function run(files: File[], p = prefs()) { const e = new Engine(); const r = await e.import(files); return { e, ...r, story: e.story(p, false), M: e.story(p, false).metrics }; }

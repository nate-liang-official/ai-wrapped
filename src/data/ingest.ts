import { BlobReader, ZipReader, configure, type Entry } from '@zip.js/zip.js';
import type { ImportedSource, Provider, SourceRecord, Surface } from './contracts';
import { READABLE, SKIP } from './files';
import { SCHEMA_VERSION } from './contracts';
import { SourceBuilder, hashBytes, isObj } from './adapters/shared';
import { isOpenAIConversation, parseOpenAIConversations } from './adapters/openaiChat';
import { isClaudeConversation, isClaudePayments, isDesignChat, parseClaudeCloud, parseClaudeConversations, parseClaudePayments, parseDesignChat } from './adapters/claudeChat';
import { isClaudeCodeLine, isCodexLine, parseClaudeCode, parseCodex, parseJsonLines } from './adapters/agentLogs';
import { billingRow, isBillingRow, isGenericBundle, isMessageRow, isRunRow, isUsageRow, messageRows, parseCsv, runRow, toolRow, usageRow } from './adapters/tabular';

configure({ useWebWorkers: false });

export const LIMITS = {
  /** Expanded bytes we are willing to read across one import. Only chat, log and table files count. */
  expandedTotal: 1024 ** 3, perEntry: 512 * 1024 ** 2, entries: 50_000, warnCompressed: 250 * 1024 ** 2, ratio: 250,
};
export type Limits = typeof LIMITS;
export interface Progress { stage: 'reading' | 'parsing' | 'merging'; file: string; done: number; total: number; records: number }
export interface Issue { file: string; level: 'error' | 'warning' | 'info'; text: string }
export class Cancelled extends Error {}


export function unsafePath(name: string) {
  return /^([a-zA-Z]:|[\\/])/.test(name) || name.split(/[\\/]/).includes('..') || name.includes('\0');
}
export const isSymlink = (e: { externalFileAttributes?: number; externalFileAttribute?: number }) => ((((e.externalFileAttributes ?? e.externalFileAttribute ?? 0) >>> 16) & 0xf000) === 0xa000);

/** Fingerprint of file content. Very large files are sampled at both ends plus their size. */
export async function fingerprint(f: Blob): Promise<string> {
  const CH = 4 * 1024 ** 2;
  if (f.size <= CH * 8) return `full-${f.size.toString(36)}-${hashBytes(new Uint8Array(await f.arrayBuffer()))}`;
  const a = new Uint8Array(await f.slice(0, CH).arrayBuffer()), z = new Uint8Array(await f.slice(-CH).arrayBuffer());
  return `ends-${f.size.toString(36)}-${hashBytes(a)}-${hashBytes(z, 11)}`;
}

async function readEntry(e: Entry, budget: { left: number }, lim: Limits, check: () => void): Promise<string> {
  const cap = Math.min(budget.left, lim.perEntry); let size = 0; const chunks: Uint8Array[] = [];
  const sink = new WritableStream<Uint8Array>({ write(c) { check(); size += c.length; if (size > cap) throw new Error('LIMIT'); chunks.push(c); } });
  await (e as any).getData(sink, { checkSignature: false });
  budget.left -= size;
  const all = new Uint8Array(size); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
  return new TextDecoder().decode(all);
}

type Get = (kind: SourceRecord['kind'], provider: Provider, surface: Surface, sub?: string) => SourceBuilder;

/** Recognises content by its structure. Returns what it found, or null. */
export function parseDocument(name: string, text: string, get: Get, issue: (t: string) => void): string | null {
  const isCsv = /\.csv$/i.test(name);
  if (isCsv) return parseRows(parseCsv(text), get);
  let v: any; let lines: any[] | null = null;
  const tryLines = () => {
    const bad: number[] = []; const out = parseJsonLines(text, (n) => bad.push(n));
    if (out.length && bad.length) issue(`${bad.length} unreadable lines were skipped (line ${bad.slice(0, 5).join(', ')}${bad.length > 5 ? '…' : ''})`);
    return out;
  };
  if (/\.(jsonl|ndjson)$/i.test(name)) lines = tryLines();
  else { try { v = JSON.parse(text); } catch { lines = tryLines(); if (!lines.length) throw new Error('This file is not valid JSON'); } }
  if (lines) {
    if (lines.some(isClaudeCodeLine)) { parseClaudeCode(lines, get('agent_log', 'anthropic', 'claude-code')); return 'Claude Code log'; }
    if (lines.some(isCodexLine)) { const b = get('agent_log', 'openai', 'codex', name); parseCodex(lines, b); return 'Codex log'; }
    return parseRows(lines, get);
  }
  const list: any[] | null = Array.isArray(v) ? v : Array.isArray(v?.conversations) ? v.conversations : null;
  if (isOpenAIConversation(v) || list?.some(isOpenAIConversation)) { parseOpenAIConversations(list ?? [v], get('account_export', 'openai', 'chatgpt')); return 'ChatGPT conversations'; }
  if (isClaudeConversation(v) || list?.some(isClaudeConversation)) { parseClaudeConversations(list ?? [v], get('account_export', 'anthropic', 'claude')); return 'Claude conversations'; }
  if (isClaudePayments(v)) { parseClaudePayments(v, get('invoice', 'anthropic', 'claude', 'payments')); return 'Claude invoices'; }
  if (isDesignChat(v)) { parseDesignChat(v, get('account_export', 'anthropic', 'claude')); return 'Claude Design chat'; }
  if (isObj(v) && Array.isArray(v.claude_code_cloud)) {
    const rows = v.claude_code_cloud as any[];
    if (rows.some((r) => r?.session_id && Array.isArray(r.content))) { parseClaudeCloud('transcripts', rows, get('agent_log', 'anthropic', 'claude-code')); return 'Claude Code cloud sessions'; }
    if (rows.some((r) => r?.message_id)) { parseClaudeCloud('messages', rows, get('agent_log', 'anthropic', 'claude-code')); return 'Claude Code cloud messages'; }
    return null;
  }
  if (isObj(v) && Array.isArray(v.chats) && /group_chats/.test(name)) { issue('Group chats were left out because the export does not say which messages are yours'); return 'skipped'; }
  if (isGenericBundle(v)) {
    const b = get('generic', 'other', 'other');
    if (Array.isArray(v.messages)) messageRows(v.messages, b);
    for (const r of v.runs ?? []) runRow(r, b);
    for (const r of v.tools ?? []) toolRow(r, b);
    for (const r of v.usage ?? []) usageRow(r, b);
    for (const r of v.billing ?? []) billingRow(r, b);
    return 'Normalized records';
  }
  if (Array.isArray(v)) return parseRows(v, get);
  return null;
}

function parseRows(rows: any[], get: Get): string | null {
  const s = rows[0]; if (!s) return null;
  if (isBillingRow(s)) { const b = get('invoice', 'other', 'other', 'billing'); rows.forEach((r) => billingRow(r, b)); return 'Billing table'; }
  if (isUsageRow(s)) { const b = get('usage_export', 'other', 'other', 'usage'); rows.forEach((r) => usageRow(r, b)); return 'Usage table'; }
  if (isRunRow(s)) { const b = get('generic', 'other', 'other', 'runs'); rows.forEach((r) => runRow(r, b)); return 'Agent run table'; }
  if (isMessageRow(s)) { messageRows(rows, get('generic', 'other', 'other')); return 'Message table'; }
  return null;
}

export interface ImportOptions { known: Set<string>; onProgress?: (p: Progress) => void; cancelled?: () => boolean; limits?: Limits }

export async function importFiles(files: File[], opt: ImportOptions): Promise<{ sources: ImportedSource[]; issues: Issue[] }> {
  const lim = opt.limits ?? LIMITS; const sources: ImportedSource[] = []; const issues: Issue[] = []; const budget = { left: lim.expandedTotal };
  const check = () => { if (opt.cancelled?.()) throw new Cancelled('Import cancelled'); };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const known = new Set(opt.known); let records = 0;

  for (const file of files) {
    check();
    const fail = (text: string, level: Issue['level'] = 'error') => issues.push({ file: file.name, level, text });
    try {
      const fp = await fingerprint(file);
      if (known.has(fp)) { fail('Already imported. Nothing was counted twice.', 'info'); continue; }
      const builders = new Map<string, SourceBuilder>();
      const get: Get = (kind, provider, surface, sub = '') => {
        const key = `${kind}:${provider}:${surface}:${sub}`; let b = builders.get(key);
        if (!b) { b = new SourceBuilder({ id: `src-${hashBytes(new TextEncoder().encode(fp + key))}`, provider, surface, accountKey: 'local', kind, filename: file.name, schemaVersion: SCHEMA_VERSION, contentHash: fp }); builders.set(key, b); }
        return b;
      };
      const count = () => [...builders.values()].reduce((n, b) => n + b.rec.messages.length + b.rec.tools.length + b.rec.usage.length + b.rec.billing.length, 0);
      const found: string[] = []; let onlyUnused = false;
      const head = new Uint8Array(await file.slice(0, 4).arrayBuffer()); const isZip = head[0] === 0x50 && head[1] === 0x4b;
      if (isZip) {
        if (file.size > lim.warnCompressed) fail('This is a large export. Only chat, log and billing files are read; photos and attachments are skipped.', 'info');
        const zip = new ZipReader(new BlobReader(file));
        try {
          const entries = await zip.getEntries();
          if (entries.length > lim.entries) throw new Error('This ZIP has too many files');
          for (const e of entries) {
            if (unsafePath(e.filename)) throw new Error('This ZIP contains an unsafe file path and was rejected');
            if (isSymlink(e as any)) throw new Error('This ZIP contains a link to another location and was rejected');
          }
          const todo = entries.filter((e) => !e.directory && READABLE.test(e.filename) && !SKIP.test(e.filename));
          if (entries.some((e) => /\.(zip|tar|gz|7z)$/i.test(e.filename))) fail('An archive inside this ZIP was skipped. Extract it and add it separately.', 'warning');
          onlyUnused = !todo.length && entries.some((e) => SKIP.test(e.filename)); let done = 0;
          for (const e of todo) {
            check(); opt.onProgress?.({ stage: 'reading', file: file.name, done, total: todo.length, records: records + count() });
            const label = e.filename.split('/').pop()!;
            if (e.encrypted) { fail(`${label} is password protected and was skipped`, 'warning'); done++; continue; }
            if (e.uncompressedSize > lim.perEntry || e.uncompressedSize > budget.left || (e.uncompressedSize > 50e6 && e.uncompressedSize / Math.max(1, e.compressedSize) > lim.ratio)) throw new Error(`${label} expands past the safe size limit. Try a smaller export or split it into parts.`);
            let text: string;
            try { text = await readEntry(e, budget, lim, check); } catch (x: any) { if (x instanceof Cancelled) throw x; if (String(x?.message).includes('LIMIT')) throw new Error(`${label} expands past the safe size limit`); fail(`${label} could not be read and was skipped`, 'warning'); done++; continue; }
            check(); opt.onProgress?.({ stage: 'parsing', file: file.name, done, total: todo.length, records: records + count() }); await tick();
            try { const k = parseDocument(e.filename, text, get, (t) => fail(t, 'warning')); if (k && k !== 'skipped') found.push(k); } catch (x: any) { fail(`${label}: ${x?.message ?? 'could not be read'}`, 'warning'); }
            done++;
          }
        } finally { await zip.close(); }
      } else {
        if (!READABLE.test(file.name)) throw new Error('Unsupported file. Add a ZIP, JSON, JSONL or CSV file.');
        if (file.size > lim.perEntry || file.size > budget.left) throw new Error('This file is too large. Export a shorter date range or split it.');
        opt.onProgress?.({ stage: 'reading', file: file.name, done: 0, total: 1, records });
        const text = await file.text(); budget.left -= file.size; check(); await tick();
        const k = parseDocument(file.name, text, get, (t) => fail(t, 'warning')); if (k && k !== 'skipped') found.push(k);
      }
      const built = [...builders.values()].filter((b) => !b.empty).map((b) => b.build());
      if (!built.length && onlyUnused) { fail('This part of the export holds settings, memories or project files. The recap does not use them, so nothing was read.', 'info'); known.add(fp); continue; }
      if (!built.length) { fail(found.length ? 'This file was recognised but holds no usable records.' : 'No AI history was recognised in this file. Check that it is a ChatGPT, Claude, Claude Code, Codex, usage or billing export.', found.length ? 'warning' : 'error'); continue; }
      known.add(fp); records += count(); sources.push(...built);
    } catch (x: any) {
      if (x instanceof Cancelled) throw x;
      fail(/unsafe filename/i.test(x?.message ?? '') ? 'This ZIP contains an unsafe file path and was rejected' : /central directory|File format|End of/i.test(x?.message ?? '') ? 'This ZIP is damaged or incomplete. Download it again.' : x?.message ?? 'This file could not be read');
    }
  }
  return { sources, issues };
}

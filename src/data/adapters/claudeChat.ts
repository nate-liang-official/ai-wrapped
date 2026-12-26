import type { AgentRun, Interval } from '../contracts';
import type { SourceBuilder } from './shared';
import { categorize, hash, isObj, isWriteTool, str, textFields, toIso } from './shared';

export const isClaudeConversation = (c: unknown) => isObj(c) && Array.isArray(c.chat_messages);
export const isDesignChat = (c: unknown) => isObj(c) && Array.isArray(c.messages) && isObj(c.project) && str(c.uuid) !== undefined;

const MAX_BLOCK_MS = 30 * 60_000;

export function parseClaudeConversations(list: unknown[], b: SourceBuilder) {
  const { id: sourceId, accountKey } = b.meta;
  for (const conv of list as any[]) {
    if (!isClaudeConversation(conv) || !str(conv.uuid)) { b.rejected++; continue; }
    const cid = `anthropic:${accountKey}:claude:${conv.uuid}`;
    let kept = 0;
    for (const m of conv.chat_messages) {
      if (!isObj(m) || !str(m.uuid)) { b.rejected++; continue; }
      const id = `${cid}:${m.uuid}`;
      const ts = toIso(m.created_at);
      const blocks: any[] = Array.isArray(m.content) ? m.content.filter(isObj) : [];
      const blockText = blocks.filter((x) => x.type === 'text').map((x) => x.text ?? '').join('\n');
      const text = blockText.trim() ? blockText : typeof m.text === 'string' && !blocks.length ? m.text : typeof m.text === 'string' && !blocks.some((x) => /tool|injected/.test(x.type)) ? m.text : '';
      const sender = str(m.sender) ?? str(m.role);
      if (sender === 'human' || sender === 'user') {
        const files = (Array.isArray(m.attachments) ? m.attachments.length : 0) + (Array.isArray(m.files) ? m.files.length : 0)
          + blocks.filter((x) => x.type === 'image' || x.type === 'document').length;
        const toolResult = blocks.length > 0 && blocks.every((x) => x.type === 'tool_result');
        if (toolResult || (!text.trim() && !files)) continue;
        if (b.message({
          id, conversationId: cid, sourceId, role: 'user', timestamp: ts, ...textFields(text), modelId: null, userAuthored: true,
          visibleResponse: false, isToolResult: false, attachmentCount: files, parentId: str(m.parent_message_uuid),
          contentKinds: [...(text.trim() ? ['text'] : []), ...(files ? ['attachment'] : [])],
        })) kept++;
      } else if (sender === 'assistant') {
        const calls = blocks.filter((x) => x.type === 'tool_use');
        if (text.trim() && b.message({
          id, conversationId: cid, sourceId, role: 'assistant', timestamp: ts, text: null, modelId: str(m.model) ?? null, userAuthored: false,
          visibleResponse: true, isToolResult: false, contentKinds: ['text'], textHash: textFields(text).textHash, parentId: str(m.parent_message_uuid),
        })) kept++;
        if (calls.length) addToolTurn(b, { id, cid, ts, blocks, calls, surface: 'claude' });
      }
    }
    if (kept) b.conversation({
      id: cid, provider: 'anthropic', surface: 'claude', sourceIds: [sourceId], title: str(conv.name)?.slice(0, 200),
      startedAt: toIso(conv.created_at) ?? undefined, updatedAt: toIso(conv.updated_at) ?? undefined,
      projectLabel: str(conv.project?.name), branchPolicy: 'all-visible-sends',
    });
  }
}

function addToolTurn(b: SourceBuilder, a: { id: string; cid: string; ts: string | null; blocks: any[]; calls: any[]; surface: 'claude' }) {
  const runId = `${a.id}:run`; const { id: sourceId } = b.meta;
  const results = new Map<string, any>();
  for (const r of a.blocks) if (r.type === 'tool_result' && r.tool_use_id) results.set(r.tool_use_id, r);
  const intervals: Interval[] = [];
  let bad = 0;
  for (const x of a.blocks) {
    const s = toIso(x.start_timestamp), e = toIso(x.stop_timestamp);
    if (!s || !e) continue;
    const d = Date.parse(e) - Date.parse(s);
    if (d < 0 || d > MAX_BLOCK_MS) { bad++; continue; }
    if (d > 0) intervals.push({ start: s, end: e });
  }
  if (bad) b.warn('Tool blocks with impossible timing were left out of agent minutes', bad);
  a.calls.forEach((c, i) => {
    const callId = str(c.id) ?? `${a.id}:${i}`;
    const { category, isTest } = categorize(String(c.name ?? 'tool'), c.input);
    const res = results.get(callId);
    const path = isObj(c.input) ? str(c.input.path) ?? str(c.input.file_path) : undefined;
    const ok = res ? !res.is_error : undefined;
    b.tool({
      id: `anthropic:call:${callId}`, sourceId, runId, conversationId: a.cid, timestamp: toIso(c.start_timestamp) ?? a.ts,
      name: String(c.name ?? 'tool').slice(0, 80), category, isTest, status: ok === undefined ? 'unknown' : ok ? 'success' : 'failure', isCall: true,
      fileKey: ok && path && isWriteTool(String(c.name)) ? hash(a.cid + path) : undefined,
    });
  });
  const starts = intervals.map((i) => i.start).sort(), ends = intervals.map((i) => i.end).sort();
  const run: AgentRun = {
    id: runId, sourceId, conversationId: a.cid, provider: 'anthropic', surface: a.surface,
    startedAt: starts[0] ?? a.ts, endedAt: ends.at(-1) ?? null, status: 'unknown', kind: 'inferred_turn',
    activeIntervals: intervals.length ? intervals : undefined, durationQuality: intervals.length ? 'explicit_active' : 'unavailable',
  };
  b.run(run);
}

/** Claude Design chats: one JSON file per project chat. */
export function parseDesignChat(conv: any, b: SourceBuilder) {
  const { id: sourceId, accountKey } = b.meta;
  const cid = `anthropic:${accountKey}:claude:design:${conv.uuid}`;
  let kept = 0;
  for (const m of conv.messages) {
    if (!isObj(m) || !isObj(m.content)) { b.rejected++; continue; }
    const id = `${cid}:${m.uuid}`; const ts = toIso(m.created_at) ?? toIso(m.content.timestamp);
    const body = typeof m.content.content === 'string' ? m.content.content : '';
    if (m.role === 'user') {
      if (m.content.pill === true) continue; // interface chips, not typed prompts
      const files = Array.isArray(m.content.attachments) ? m.content.attachments.filter((x: any) => !x?.hidden).length : 0;
      if (!body.trim() && !files) continue;
      if (b.message({ id, conversationId: cid, sourceId, role: 'user', timestamp: ts, ...textFields(body), modelId: null, userAuthored: true, visibleResponse: false, isToolResult: false, attachmentCount: files, contentKinds: [...(body.trim() ? ['text'] : []), ...(files ? ['attachment'] : [])] })) kept++;
    } else if (m.role === 'assistant') {
      const blocks: any[] = Array.isArray(m.content.contentBlocks) ? m.content.contentBlocks : [];
      if (body.trim() || blocks.some((x) => x?.type === 'text' && x.text)) {
        if (b.message({ id, conversationId: cid, sourceId, role: 'assistant', timestamp: ts, text: null, modelId: null, userAuthored: false, visibleResponse: true, isToolResult: false, contentKinds: ['text'], textHash: textFields(body).textHash })) kept++;
      }
      const calls = blocks.filter((x) => isObj(x?.toolCall));
      const runId = `${id}:run`;
      calls.forEach((x, i) => {
        const { category, isTest } = categorize(String(x.toolCall.name), x.toolCall.input);
        const path = isObj(x.toolCall.input) ? str(x.toolCall.input.path) : undefined;
        b.tool({ id: `anthropic:call:${x.toolCall.id ?? `${id}:${i}`}`, sourceId, runId, conversationId: cid, timestamp: ts, name: String(x.toolCall.name).slice(0, 80), category, isTest, status: 'unknown', isCall: true, fileKey: path && isWriteTool(String(x.toolCall.name)) ? hash(cid + path) : undefined });
      });
      if (calls.length) b.run({ id: runId, sourceId, conversationId: cid, provider: 'anthropic', surface: 'claude', startedAt: ts, endedAt: null, status: 'unknown', kind: 'inferred_turn', durationQuality: 'unavailable' });
    }
  }
  if (kept) b.conversation({ id: cid, provider: 'anthropic', surface: 'claude', sourceIds: [sourceId], title: str(conv.title)?.slice(0, 200), projectLabel: str(conv.project?.name)?.slice(0, 120), startedAt: toIso(conv.created_at) ?? undefined, updatedAt: toIso(conv.updated_at) ?? undefined });
}

/** Claude Code cloud channels: human channel posts plus session tool traces. */
export function parseClaudeCloud(kind: 'transcripts' | 'messages', rows: any[], b: SourceBuilder) {
  const { id: sourceId, accountKey } = b.meta;
  const convs = new Map<string, { first?: string; last?: string }>();
  const touch = (cid: string, ts: string | null) => {
    const c = convs.get(cid) ?? {}; if (ts) { if (!c.first || ts < c.first) c.first = ts; if (!c.last || ts > c.last) c.last = ts; } convs.set(cid, c);
  };
  if (kind === 'messages') {
    for (const m of rows) {
      if (!isObj(m) || !str(m.message_id)) { b.rejected++; continue; }
      if (!str(m.text)) continue; // notices
      const cid = `anthropic:${accountKey}:claude-code:channel:${m.thread_root_message_id ?? m.channel_id}`;
      const human = !!m.author_account_uuid && !m.author_routine_id && !m.relayed_from_routine_id;
      const ts = toIso(m.created_at); touch(cid, ts);
      const f = textFields(m.text);
      b.message({ id: `${cid}:${m.message_id}`, conversationId: cid, sourceId, role: human ? 'user' : 'assistant', timestamp: ts, ...f, text: human ? f.text : null, modelId: null, userAuthored: human, visibleResponse: !human && !!m.author_agent_id, isToolResult: false, attachmentCount: Array.isArray(m.attachments) ? m.attachments.length : 0, contentKinds: ['text'] });
    }
  } else {
    const ok = new Map<string, boolean>();
    for (const r of rows) for (const c of r?.content ?? []) if (c?.type === 'tool_result' && c.tool_use_id) ok.set(c.tool_use_id, !c.is_error);
    for (const r of rows) {
      if (!isObj(r) || !Array.isArray(r.content)) { b.rejected++; continue; }
      const ts = toIso(r.created_at);
      for (const c of r.content) {
        if (c?.type !== 'tool_use' || c.continues_previous_block) continue;
        let input: any = c.input; try { if (typeof input === 'string') input = JSON.parse(input); } catch { /* split block */ }
        const { category, isTest } = categorize(String(c.name), input);
        const good = ok.get(c.tool_use_id); const path = isObj(input) ? str(input.file_path) : undefined;
        b.tool({ id: `anthropic:call:${c.tool_use_id}`, sourceId, conversationId: `anthropic:${accountKey}:claude-code:session:${r.session_id}`, timestamp: ts, name: String(c.name).slice(0, 80), category, isTest, status: good === undefined ? 'unknown' : good ? 'success' : 'failure', isCall: true, fileKey: good && path && isWriteTool(String(c.name)) ? hash(path) : undefined });
      }
    }
  }
  for (const [cid, c] of convs) b.conversation({ id: cid, provider: 'anthropic', surface: 'claude-code', sourceIds: [sourceId], startedAt: c.first, updatedAt: c.last });
}

/** Invoice list from a Claude account export. */
export const isClaudePayments = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every((p) => isObj(p) && 'invoice_number' in p && 'amount_paid' in p);
export function parseClaudePayments(rows: any[], b: SourceBuilder) {
  for (const p of rows) {
    const at = toIso(p.created);
    if (p.status !== 'paid' || !at || !Number.isInteger(p.amount_paid)) { b.warn('Invoices that are unpaid or undated were left out'); continue; }
    const days = (Date.parse(p.period_end) - Date.parse(p.period_start)) / 864e5;
    b.billing({
      id: `anthropic:inv:${p.invoice_number}`, sourceId: b.meta.id, provider: 'anthropic', transactionId: String(p.invoice_number), chargedAt: at,
      amountMinor: p.amount_paid, currency: String(p.currency).toUpperCase(), kind: days >= 25 ? 'subscription' : 'other', origin: 'invoice',
    });
    if (!(days >= 25)) b.warn('Invoices do not state what they were for, so they appear as "Other charges"');
  }
}

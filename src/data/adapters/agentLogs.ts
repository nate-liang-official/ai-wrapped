import type { SourceBuilder } from './shared';
import { categorize, hash, isObj, isWriteTool, str, textFields, toIso } from './shared';

export const isClaudeCodeLine = (l: any) => isObj(l) && typeof l.sessionId === 'string' && typeof l.type === 'string';
export const isCodexLine = (l: any) => isObj(l) && typeof l.type === 'string' && isObj(l.payload) && ['session_meta', 'response_item', 'event_msg', 'turn_context', 'compacted'].includes(l.type);

const INJECTED = /^\s*(<(command-|local-command|system-reminder|user-prompt|environment_context|user_instructions|INSTRUCTIONS|permissions|bash-)|Caveat: The messages below|\[Request interrupted|# AGENTS\.md|This session is being continued)/i;

export function parseJsonLines(text: string, onBad: (line: number) => void): any[] {
  const out: any[] = [];
  let i = 0, line = 0;
  while (i < text.length) {
    let j = text.indexOf('\n', i); if (j < 0) j = text.length;
    line++;
    const s = text.slice(i, j).trim(); i = j + 1;
    if (!s) continue;
    try { out.push(JSON.parse(s)); } catch { onBad(line); }
  }
  return out;
}

export function parseClaudeCode(lines: any[], b: SourceBuilder) {
  const { id: sourceId, accountKey } = b.meta;
  const replies = new Set<string>(); const usageSeen = new Set<string>();
  const results = new Map<string, boolean>();
  for (const l of lines) for (const c of Array.isArray(l?.message?.content) ? l.message.content : []) if (c?.type === 'tool_result') results.set(c.tool_use_id, !c.is_error);
  type Turn = { id: string; start: string | null; end: string | null; sub: boolean; agent?: string; cid: string; model?: string; tools: number; active?: number; last?: any };
  const open = new Map<string, Turn>(); const done: Turn[] = [];
  const convs = new Map<string, { title?: string; first?: string; last?: string }>();

  for (const l of lines) {
    if (!isClaudeCodeLine(l)) { if (l?.type === 'summary') continue; b.rejected++; continue; }
    const cid = `anthropic:${accountKey}:claude-code:${l.sessionId}`;
    const ts = toIso(l.timestamp); const side = l.isSidechain === true; const lane = `${cid}:${side ? l.agentId ?? 'side' : 'main'}`;
    const c = convs.get(cid) ?? {}; if (ts) { if (!c.first || ts < c.first) c.first = ts; if (!c.last || ts > c.last) c.last = ts; } convs.set(cid, c);
    const uuid = str(l.uuid) ?? hash(JSON.stringify([l.type, l.timestamp, l.sessionId]));
    const content = l.message?.content;
    const blocks: any[] = Array.isArray(content) ? content.filter(isObj) : typeof content === 'string' ? [{ type: 'text', text: content }] : [];
    const text = blocks.filter((x) => x.type === 'text').map((x) => x.text ?? '').join('\n');

    if (l.type === 'user') {
      const toolResult = blocks.some((x) => x.type === 'tool_result');
      const images = blocks.filter((x) => x.type === 'image').length;
      const human = !toolResult && !l.isMeta && !side && !l.isCompactSummary && (text.trim() || images) && !INJECTED.test(text);
      if (human || (side && !toolResult && !open.has(lane))) {
        const prev = open.get(lane); if (prev) done.push(prev);
        open.set(lane, { id: `${cid}:${uuid}:run`, start: ts, end: null, sub: side, agent: str(l.agentId), cid, tools: 0 });
      }
      if (human) {
        const msg = { id: `${cid}:${uuid}`, conversationId: cid, sourceId, role: 'user' as const, timestamp: ts, ...textFields(text), modelId: null as string | null, userAuthored: true, visibleResponse: false, isToolResult: false, attachmentCount: images, contentKinds: [...(text.trim() ? ['text'] : []), ...(images ? ['attachment'] : [])] };
        open.get(lane)!.last = msg; b.message(msg);
      }
    } else if (l.type === 'assistant') {
      const t = open.get(lane); if (t && ts) t.end = ts;
      const model = str(l.message?.model); const mid = str(l.message?.id) ?? uuid;
      const real = model && model !== '<synthetic>' ? model : undefined;
      if (t && real && !t.model) { t.model = real; const lm = t.last && b.rec.messages.find((m) => m.id === t.last.id); if (lm) lm.modelId = real; }
      if (!side && text.trim() && !replies.has(mid)) {
        // One visible reply per human turn, however many blocks it streamed.
        const first = t ? !replies.has(t.id) : true; if (t) replies.add(t.id); replies.add(mid);
        b.message({ id: `${cid}:${mid}`, conversationId: cid, sourceId, role: 'assistant', timestamp: ts, text: null, modelId: real ?? null, userAuthored: false, visibleResponse: first, isToolResult: false, contentKinds: first ? ['text'] : ['continuation'] });
      }
      for (const x of blocks) if (x.type === 'tool_use') {
        const { category, isTest } = categorize(String(x.name), x.input);
        const ok = results.get(x.id); const path = isObj(x.input) ? str(x.input.file_path) : undefined;
        if (t) t.tools++;
        b.tool({ id: `anthropic:call:${x.id ?? uuid}`, sourceId, runId: t?.id, conversationId: cid, timestamp: ts, name: String(x.name).slice(0, 80), category, isTest, status: ok === undefined ? 'unknown' : ok ? 'success' : 'failure', isCall: true, fileKey: ok && path && isWriteTool(String(x.name)) ? hash(path) : undefined });
      }
      const u = l.message?.usage;
      if (isObj(u) && ts && !usageSeen.has(mid)) {
        usageSeen.add(mid);
        const end = new Date(Date.parse(ts) + 1).toISOString();
        const add = (metric: any, amount: unknown) => typeof amount === 'number' && amount > 0 && b.usage({ id: `${cid}:${mid}:${metric}`, sourceId, provider: 'anthropic', surface: 'claude-code', periodStart: ts, periodEnd: end, metric, amount, unit: 'tokens', modelId: real, granularity: 'event', origin: 'provider' });
        add('input_tokens', (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0)); add('output_tokens', u.output_tokens); add('cached_input_tokens', u.cache_read_input_tokens);
      }
    } else if (l.type === 'system' && l.subtype === 'turn_duration' && typeof l.durationMs === 'number') {
      const t = open.get(lane); if (t) { t.active = l.durationMs; t.end = ts ?? t.end; }
    }
    if (l.type === 'ai-title' || l.type === 'custom-title') c.title = str(l.aiTitle) ?? str(l.customTitle) ?? c.title;
  }
  done.push(...open.values());
  for (const t of done) {
    const valid = t.start && t.end && t.end > t.start;
    const active = t.active && t.end ? [{ start: new Date(Date.parse(t.end) - t.active).toISOString(), end: t.end }] : undefined;
    b.run({
      id: t.id, sourceId, conversationId: t.cid, agentId: t.agent, provider: 'anthropic', surface: 'claude-code', modelId: t.model,
      startedAt: t.start, endedAt: t.end, status: 'unknown', kind: t.sub ? 'subagent' : 'inferred_turn', activeIntervals: active,
      durationQuality: active ? 'explicit_active' : valid ? 'inferred_elapsed' : 'unavailable',
    });
  }
  for (const [id, c] of convs) if (b.rec.messages.some((m) => m.conversationId === id)) b.conversation({ id, provider: 'anthropic', surface: 'claude-code', sourceIds: [sourceId], title: c.title?.slice(0, 200), startedAt: c.first, updatedAt: c.last });
}

export function parseCodex(lines: any[], b: SourceBuilder) {
  const { id: sourceId, accountKey } = b.meta;
  let sid = hash(b.meta.filename), model: string | undefined; let cur: any = null; let n = 0; let replied = false; let lastUser: any = null;
  let first: string | undefined, last: string | undefined;
  const meta = lines.find((l) => l?.type === 'session_meta'); if (str(meta?.payload?.id)) sid = meta.payload.id;
  const isSub = !!meta?.payload?.source?.subagent;
  const cid = `openai:${accountKey}:codex:${sid}`;
  const hasEvents = lines.some((l) => l?.type === 'event_msg' && l.payload?.type === 'user_message');
  const outputs = new Set(lines.filter((l) => /_output$/.test(l?.payload?.type ?? '')).map((l) => l.payload.call_id));
  const human = (text: string, ts: string | null, images = 0) => {
    if ((!text.trim() && !images) || INJECTED.test(text) || isSub) return;
    lastUser = { id: `${cid}:u${n++}`, conversationId: cid, sourceId, role: 'user', timestamp: ts, ...textFields(text), modelId: model ?? null, userAuthored: true, visibleResponse: false, isToolResult: false, attachmentCount: images, contentKinds: ['text'] };
    b.message(lastUser); replied = false;
  };
  const reply = (ts: string | null) => {
    b.message({ id: `${cid}:a${n++}`, conversationId: cid, sourceId, role: 'assistant', timestamp: ts, text: null, modelId: model ?? null, userAuthored: false, visibleResponse: !replied, isToolResult: false, contentKinds: replied ? ['continuation'] : ['text'] }); replied = true;
  };
  const finish = (ts: string | null, status: any, evidence?: string) => {
    if (!cur) return;
    b.run({ ...cur, endedAt: ts, status, completionEvidence: evidence, modelId: model, durationQuality: ts && cur.startedAt && ts > cur.startedAt ? 'explicit_elapsed' : 'unavailable' }); cur = null;
  };
  for (const l of lines) {
    if (!isCodexLine(l)) { b.rejected++; continue; }
    const ts = toIso(l.timestamp); const p = l.payload;
    if (ts) { if (!first || ts < first) first = ts; if (!last || ts > last) last = ts; }
    if (l.type === 'turn_context') model = str(p.model) ?? model;
    else if (l.type === 'event_msg') {
      if (p.type === 'user_message') human(String(p.message ?? ''), ts, Array.isArray(p.images) ? p.images.length : 0);
      else if (p.type === 'agent_message' && p.phase !== 'commentary') { if (!isSub) reply(ts); }
      else if (p.type === 'task_started' || p.type === 'turn_started') { finish(null, 'unknown'); cur = { id: `${cid}:task:${str(p.turn_id) ?? n++}`, sourceId, conversationId: cid, agentId: isSub ? sid : undefined, provider: 'openai', surface: 'codex', startedAt: ts, kind: isSub ? 'subagent' : 'explicit_task' }; }
      else if (p.type === 'task_complete' || p.type === 'turn_complete') finish(ts, 'completed', 'task_complete event');
      else if (p.type === 'turn_aborted') finish(ts, 'cancelled', 'turn_aborted event');
      else if (p.type === 'token_count' && isObj(p.info?.last_token_usage) && ts) {
        const u = p.info.last_token_usage, end = new Date(Date.parse(ts) + 1).toISOString();
        const add = (metric: any, amount: unknown) => typeof amount === 'number' && amount > 0 && b.usage({ id: `${cid}:${ts}:${metric}`, sourceId, provider: 'openai', surface: 'codex', periodStart: ts, periodEnd: end, metric, amount, unit: 'tokens', modelId: model, granularity: 'event', origin: 'provider' });
        add('input_tokens', (u.input_tokens ?? 0) - (u.cached_input_tokens ?? 0)); add('cached_input_tokens', u.cached_input_tokens); add('output_tokens', u.output_tokens);
      }
    } else if (l.type === 'response_item') {
      if (/(function|custom_tool|local_shell)_call$/.test(p.type) || p.type === 'web_search_call') {
        let input: any = p.arguments ?? p.input ?? p.action; try { if (typeof input === 'string' && input[0] === '{') input = JSON.parse(input); } catch { /* keep text */ }
        if (isObj(input) && Array.isArray(input.command)) input = { command: input.command.join(' ') };
        const name = String(p.name ?? (p.type === 'web_search_call' ? 'web_search' : 'shell'));
        const { category, isTest } = categorize(name, input);
        b.tool({ id: `openai:call:${str(p.call_id) ?? str(p.id) ?? `${cid}:${n++}`}`, sourceId, runId: cur?.id, conversationId: cid, timestamp: ts, name: name.slice(0, 80), category, isTest, status: outputs.has(p.call_id) ? 'success' : 'unknown', isCall: true });
      } else if (!hasEvents && p.type === 'message' && Array.isArray(p.content)) {
        const text = p.content.map((c: any) => c.text ?? '').join('\n');
        if (p.role === 'user') human(text, ts); else if (p.role === 'assistant' && text.trim()) reply(ts);
      }
    }
  }
  finish(null, 'unknown');
  if (n) b.conversation({ id: cid, provider: 'openai', surface: 'codex', sourceIds: [sourceId], startedAt: first, updatedAt: last, modelHints: model ? [model] : [] });
}

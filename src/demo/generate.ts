import type { ImportedSource, Provider, SourceRecord, Surface, ToolEvent } from '../data/contracts';
import { SourceBuilder, textFields } from '../data/adapters/shared';
import { rng } from '../world/seed';

/** Everything below is fictional. It flows through the same schema and metric engine as a real import. */
const CHATS: Record<string, { w: number; titles: string[]; asks: string[] }> = {
  education: { w: 25, titles: ['Practice a finance concept', 'Probability exam review', 'Biology flashcards', 'Linear algebra problem set', 'Microeconomics midterm prep'], asks: ['Explain how conditional probability works and walk me through it', 'Quiz me on this lecture about enzyme kinetics', 'Can you check my proof for this theorem?', 'Give me three practice problems on eigenvalues', 'Help me understand elasticity for the midterm', 'Walk me through this integral step by step', 'What is the difference between variance and standard deviation?'] },
  technology: { w: 24, titles: ['Build a study timer', 'Debug a chart component', 'Portfolio website layout', 'Clean a CSV with pandas', 'Habit tracker app'], asks: ['Build a React component for a countdown timer', 'Why am I getting this TypeScript error in the terminal?', 'Write a Python function that groups this dataset by week', 'Add a dark mode button to the website', 'Refactor this JavaScript so the API endpoint is only called once', 'The deploy is broken, can you debug the traceback?', 'Walk me through this Git merge'] },
  content: { w: 17, titles: ['Refine a script', 'Museum essay draft', 'Podcast intro ideas', 'Poster for the garden club', 'Short story about a lighthouse'], asks: ['Write a script for a 30 second video about sourdough', 'Rewrite this paragraph so the tone is warmer', 'Give me 10 hook ideas for a reel on bird watching', 'Draft an essay introduction about city parks', 'Suggest a color palette for the poster', 'Edit this caption, keep it under 20 words'] },
  finance: { w: 14, titles: ['Mock interview practice', 'Resume bullet polish', 'Bakery business model', 'Valuation walkthrough'], asks: ['Ask me a behavioral interview question and give feedback', 'How does a DCF valuation work? Walk me through it', 'Tighten this resume bullet about volunteer work', 'Compare the pricing strategy of two fictional bakeries', 'Help me plan for a coffee chat about an internship'] },
  research: { w: 9, titles: ['Urban trees literature review', 'Sources on sleep research methods', 'Compare tide models'], asks: ['Find peer reviewed sources on urban tree cover', 'Summarize this abstract and list the evidence', 'Compare the methodology of these two research papers', 'Cite three studies on tide pools'] },
  productivity: { w: 7, titles: ['Weekly plan', 'Garden club emails', 'Reading list spreadsheet'], asks: ['Plan my weekly schedule around two deadlines', 'Draft an email to the garden club about Saturday', 'Turn this list into a spreadsheet', 'Send me a reminder format for the meeting agenda'] },
  life: { w: 4, titles: ['Weekend trip by train', 'Soup recipe with leftovers'], asks: ['Give me a soup recipe for leftovers', 'Plan a weekend trip by train with a small budget', 'What gift should I buy for a friend who likes maps?'] },
};
const FOLLOW = ['Ok, keep going', 'And the second part?', 'That makes sense, thanks', 'Can you show an example?', 'What about edge cases?', 'Good. Next one', 'Hmm, say more about that', 'Can we go deeper there?'];
const REVISE = ['Make it shorter', 'Try again but more casual', 'Make this simpler, please walk me through it', 'Too formal, rewrite it', 'Change the ending', 'One more version, less wordy', 'Tweak the opening line', 'Make it more specific and make sure it stays under 100 words'];
const CONTEXT = ['I pasted my notes below and they cover the first half.', 'For example, last week I tried a plain list and it felt flat.', 'Here is where I got stuck: the second step never lines up.', 'The audience is a group of beginners who have twenty minutes.', 'I only have the evening, so avoid anything fancy.', 'This is for a small club and the tone should stay friendly.'];
const CLARITY = ['Make sure each part has a goal.', 'Do not use jargon, and give an example for every claim.', 'Keep it to at most three sections with one example each.', 'The format should be a short table, then two sentences.', 'It must fit on a single page.'];
const MONTH_W = [0.45, 0.62, 0.8, 1.05, 0.95, 0.5, 0.42, 0.6, 1.0, 1.5, 1.18, 0.92];
const HOUR_W = [5, 3, 1.4, 0.4, 0.1, 0.1, 0.3, 1, 2.2, 3.4, 4.2, 4, 3.6, 4, 4.8, 5.2, 5, 4.2, 3.6, 4.4, 6, 7.8, 8.6, 7];

export function demoSources(year = 2026): ImportedSource[] {
  const r = rng(20261224); const pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
  const weighted = (w: number[]) => { let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((x -= w[i]) <= 0) return i; return w.length - 1; };
  const mk = (id: string, provider: Provider, surface: Surface, kind: SourceRecord['kind'], filename: string) => new SourceBuilder({ id, provider, surface, accountKey: 'demo', kind, filename, contentHash: `demo-${id}` });
  const S = { chatgpt: mk('demo-chatgpt', 'openai', 'chatgpt', 'account_export', 'Demo ChatGPT export'), claude: mk('demo-claude', 'anthropic', 'claude', 'account_export', 'Demo Claude export'), codex: mk('demo-codex', 'openai', 'codex', 'agent_log', 'Demo Codex sessions'), cc: mk('demo-cc', 'anthropic', 'claude-code', 'agent_log', 'Demo Claude Code sessions'), usage: mk('demo-usage', 'openai', 'codex', 'usage_export', 'Demo usage table'), bill: mk('demo-bill', 'openai', 'other', 'invoice', 'Demo invoices') };
  S.codex.warn('This source starts in April, so earlier months are missing.');
  const MODELS: Record<string, string[]> = { chatgpt: ['gpt-5', 'gpt-5-thinking', 'gpt-5-mini'], claude: ['claude-sonnet-4-5', 'claude-opus-4-5'], codex: ['gpt-5-codex'], cc: ['claude-sonnet-4-5'] };
  const keys = Object.keys(CHATS); let seq = 0; const iso = (t: number) => new Date(t).toISOString();

  for (let day = 0; day < 354; day++) {
    const base = Date.UTC(year, 0, 1 + day, 5); const d = new Date(base); const mo = d.getUTCMonth(), dow = d.getUTCDay();
    if (r() > 0.6 + MONTH_W[mo] * 0.3) continue;
    const convs = Math.max(1, Math.round(MONTH_W[mo] * (1.2 + r() * 3.4) * (dow === 0 || dow === 6 ? 0.7 : 1)));
    for (let c = 0; c < convs; c++) {
      const early = 1 - mo / 11; const which = (['chatgpt', 'claude', 'codex', 'cc'] as const)[weighted([1.1 + 3.2 * early, 1.2 + 1.8 * (1 - early), mo >= 3 ? 0.55 + mo * 0.05 : 0, mo >= 6 ? 0.5 : 0])];
      const agentic = which === 'codex' || which === 'cc'; const b = S[which]; const provider: Provider = which === 'chatgpt' || which === 'codex' ? 'openai' : 'anthropic'; const surface: Surface = which === 'cc' ? 'claude-code' : which;
      const season = keys.map((k) => { let w = CHATS[k].w; if (k === 'education') w *= mo < 5 || mo === 8 ? 1.9 : 0.6; if (k === 'finance') w *= mo >= 8 && mo <= 9 ? 3.4 : 0.8; if (k === 'content') w *= mo === 5 || mo === 6 || mo === 7 ? 3.6 : 0.8; if (k === 'technology') w *= mo >= 10 ? 2.6 : 0.9; if (which === 'claude' && (k === 'content' || k === 'research')) w *= 2; if (which === 'chatgpt' && k === 'education') w *= 1.6; return w; });
      const topic = agentic ? 'technology' : keys[weighted(season)]; const T = CHATS[topic]; const cid = `demo:${surface}:${seq++}`; let t = base + weighted(HOUR_W) * 3.6e6 + r() * 3.5e6; const turns = agentic ? 1 + Math.floor(r() * 4) : 1 + Math.floor(r() ** 2.2 * (r() < 0.03 ? 70 : 13));
      b.conversation({ id: cid, provider, surface, sourceIds: [b.meta.id], title: pick(T.titles), startedAt: iso(t), projectLabel: agentic ? pick(['Study timer', 'Habit tracker', 'Portfolio site']) : undefined });
      for (let k = 0; k < turns; k++) {
        const text = k === 0 ? pick(T.asks) : r() < 0.17 ? pick(REVISE) : r() < 0.5 ? pick(T.asks) : pick(FOLLOW); const long = r() < 0.1 + mo * 0.016 ? ' ' + pick(CONTEXT) + (mo > 6 ? ' ' + pick(CLARITY) : '') : ''; const tic = r() < 0.07 && !/walk me/i.test(text) ? '. Walk me through it' : '';
        const model = r() < 0.06 ? null : which === 'chatgpt' ? MODELS.chatgpt[weighted([mo < 5 ? 5 : 2, mo < 5 ? 1.5 : 4, 0.8])] : pick(MODELS[which]); const id = `${cid}:${k}`; const fl = r() < 0.08 ? 1 : 0;
        b.message({ id: id + 'u', conversationId: cid, sourceId: b.meta.id, role: 'user', timestamp: iso(t), ...textFields(text + tic + long), modelId: model, userAuthored: true, visibleResponse: false, isToolResult: false, attachmentCount: fl, contentKinds: fl ? ['text', 'attachment'] : ['text'] });
        const think = 4000 + r() * 40000; if (r() > 0.02) b.message({ id: id + 'a', conversationId: cid, sourceId: b.meta.id, role: 'assistant', timestamp: iso(t + think), text: null, modelId: model, userAuthored: false, visibleResponse: true, isToolResult: false, contentKinds: ['text'] });
        if (agentic) {
          const run = `${id}:run`; const mins = 1.5 + r() ** 2 * 34; const end = t + mins * 6e4; const cut = t + (end - t) * (0.55 + r() * 0.2); const st = r() < 0.88 ? 'completed' : r() < 0.6 ? 'failed' : 'cancelled';
          b.run({ id: run, sourceId: b.meta.id, conversationId: cid, provider, surface, modelId: model ?? undefined, startedAt: iso(t), endedAt: iso(end), status: st, kind: 'explicit_task', completionEvidence: st === 'completed' ? 'demo event' : undefined, durationQuality: 'explicit_active', activeIntervals: [{ start: iso(t), end: iso(cut) }, { start: iso(cut + 20000), end: iso(end) }] });
          const subs = r() < 0.16 ? 1 + Math.floor(r() * 4) : 0; for (let s = 0; s < subs; s++) b.run({ id: `${run}:s${s}`, agentId: `${run}:s${s}`, parentRunId: run, sourceId: b.meta.id, conversationId: cid, provider, surface, startedAt: iso(t + 15000 + s * 2000), endedAt: iso(cut), status: 'completed', kind: 'subagent', durationQuality: 'explicit_active', activeIntervals: [{ start: iso(t + 15000 + s * 2000), end: iso(cut) }] });
          const n = 3 + Math.floor(mins * 0.9); for (let q = 0; q < n; q++) { const cat = (['read', 'write', 'search', 'shell', 'test', 'browser'] as ToolEvent['category'][])[weighted([30, 24, 14, 20, 8, 4])]; b.tool({ id: `${run}:t${q}`, sourceId: b.meta.id, runId: run, conversationId: cid, timestamp: iso(t + ((end - t) * q) / n), name: cat, category: cat, isTest: cat === 'test', status: r() < 0.95 ? 'success' : 'failure', isCall: true, fileKey: cat === 'write' ? `f${Math.floor(r() * 420)}` : undefined }); }
          t = end + 60000 + r() * 4e5;
        } else t += think + 30000 + r() * 2.4e5;
      }
    }
  }
  for (let m = 3; m < 12; m++) {
    const a = iso(Date.UTC(year, m, 1, 5)), z = iso(Date.UTC(year, m + 1, 1, 5)); const u = (id: string, metric: any, amount: number, poolId: string, provider: Provider, surface: Surface) => S.usage.usage({ id: `demo-u${id}${m}`, sourceId: S.usage.meta.id, provider, surface, periodStart: a, periodEnd: z, metric, amount, unit: 'credits', poolId, granularity: 'month', origin: 'provider' });
    u('c', 'credits_consumed', Math.round(280 + r() * 700 * MONTH_W[m]), 'Codex credits', 'openai', 'codex'); if (m >= 6) u('l', 'credits_consumed', Math.round(120 + r() * 260), 'Claude extra usage', 'anthropic', 'claude-code'); if (m === 9) u('p', 'credits_purchased', 2500, 'Codex credits', 'openai', 'codex');
  }
  for (let m = 0; m < 12; m++) { S.bill.billing({ id: `demo-s${m}`, sourceId: S.bill.meta.id, provider: 'openai', transactionId: `D-${m}`, chargedAt: iso(Date.UTC(year, m, 4, 16)), amountMinor: 2000, currency: 'USD', kind: 'subscription', origin: 'invoice' }); if (m >= 6) S.bill.billing({ id: `demo-a${m}`, sourceId: S.bill.meta.id, provider: 'anthropic', transactionId: `A-${m}`, chargedAt: iso(Date.UTC(year, m, 11, 16)), amountMinor: 2000, currency: 'USD', kind: 'subscription', origin: 'invoice' }); }
  S.bill.billing({ id: 'demo-cr', sourceId: S.bill.meta.id, provider: 'openai', transactionId: 'C-1', chargedAt: iso(Date.UTC(year, 9, 8, 16)), amountMinor: 10000, currency: 'USD', kind: 'paid_credit_purchase', origin: 'invoice' }); S.bill.billing({ id: 'demo-api', sourceId: S.bill.meta.id, provider: 'openai', transactionId: 'P-1', chargedAt: iso(Date.UTC(year, 10, 2, 16)), amountMinor: 3140, currency: 'USD', kind: 'direct_api_usage', origin: 'invoice' });
  return Object.values(S).map((b) => b.build());
}

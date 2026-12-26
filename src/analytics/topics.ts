import type { Conversation, Message, Prefs } from '../data/contracts';

export interface TopicDef { id: string; label: string; private?: boolean; sub: Record<string, string> }
/** Explainable local dictionary. Each entry is a regular-expression alternation matched on whole words. */
export const TOPICS: TopicDef[] = [
  { id: 'education', label: 'Education', sub: {
    'Coursework': 'homework|assignment|syllabus|lecture|midterm|final exam|exam|quiz|class notes|professor|semester|coursework|textbook|problem set|pset|study guide|studying|flashcards?|gpa|college|university|admissions?',
    'Math & statistics': 'calculus|integral|derivative|eigenvalues?|matrix|matrices|linear algebra|probability|statistics|regression|p-value|theorem|proof|random variable|variance|standard deviation|bayes(ian)?|differential equations?|equation',
    'Sciences': 'biology|chemistry|physics|neurons?|neuroscience|protein|enzyme|cell membrane|molecule|genetics|quantum|thermodynamics|organic chemistry|photosynthesis',
    'Economics': 'microeconomics|macroeconomics|elasticity|supply and demand|econometrics|utility function|marginal cost|game theory|economics',
    'Languages': 'spanish|french|mandarin|chinese|german|japanese|conjugat\\w+|vocabulary|grammar|translate' } },
  { id: 'finance', label: 'Finance & career', sub: {
    'Investing & markets': 'stocks?|equity|equities|portfolio|hedge fund|ipo|bonds?|etf|short thesis|earnings|valuation|dcf|ebitda|p\\/e|market cap|venture capital|private equity|wacc|options trading|due diligence|cap table|term sheet',
    'Interviews': 'interviews?|interviewer|behavioral question|tell me about yourself|superday|technicals|case interview|coffee chat',
    'Resume & applications': 'resume|résumé|cv|cover letter|internships?|recruit(ing|er|ers|ment)|job application|linkedin|applying|application essay',
    'Business strategy': 'go-to-market|market siz(e|ing)|tam|business model|competitors?|pricing strategy|consulting|clients?|startup|pitch deck|founders?|revenue|unit economics',
    'Personal finance': 'budget(ing)?|credit card|savings account|taxes|tax return|loan|mortgage|roth ira' } },
  { id: 'technology', label: 'Technology & coding', sub: {
    'Web & app building': 'react|javascript|typescript|css|html|website|web app|frontend|backend|next\\.?js|tailwind|vite|node|api endpoint|webpage|landing page|swift|ios app|mobile app',
    'Python & data': 'python|pandas|numpy|jupyter|dataframe|matplotlib|scikit|csv|sql|database|r studio|rstudio|dataset',
    'AI & models': 'machine learning|neural network|llms?|gpt|claude|chatgpt|codex|prompt engineering|embeddings?|fine[- ]tun\\w+|transformer|openai|anthropic|agents?|mcp',
    'Debugging': 'bug|debug|error message|stack trace|traceback|exception|compile error|segfault|undefined|npm|git|github|terminal|deploy(ment)?|localhost|repo(sitory)?',
    'Hardware & systems': 'arduino|raspberry pi|linux|docker|kubernetes|server|gpu|circuit|algorithm|leetcode|data structure' } },
  { id: 'content', label: 'Writing & creative', sub: {
    'Scripts & video': 'script|voiceover|reel|tiktok|youtube|video|storyboard|b-roll|hook|caption|instagram|podcast',
    'Writing & editing': 'essay|paragraph|rewrite|rephrase|tone|proofread|draft|word count|thesis statement|introduction|conclusion|speech|poem|story|blog post|newsletter|copywriting|personal statement',
    'Design & images': 'logo|poster|figma|canva|color palette|typography|illustration|generate an image|image of|animation|motion graphics|slides?|slide deck|presentation|powerpoint|gamma',
    'Music': 'song|lyrics|melody|chord|guitar|piano|playlist' } },
  { id: 'research', label: 'Research', sub: {
    'Papers & sources': 'research paper|citations?|cite|literature review|sources?|peer[- ]reviewed|journal|abstract|hypothesis|methodology|bibliography|studies|scholarly',
    'Comparisons & facts': 'compare|comparison|pros and cons|what is the difference|statistics on|evidence|history of|deep research|find me|look up|summari[sz]e',
    'Biotech & health research': 'clinical trials?|drug discovery|bioinformatics|gene expression|rna|crispr|oncology|biotech' } },
  { id: 'productivity', label: 'Productivity', sub: {
    'Email & messages': 'emails?|reply to|respond to|follow[- ]up|outreach|cold email|text (him|her|them)|message to|dm|slack|gmail',
    'Planning & scheduling': 'schedule|calendar|agenda|to-?do|plan my|weekly plan|timeline|deadline|remind(er)?|itinerary|time block\\w*|meeting',
    'Documents & sheets': 'spreadsheet|excel|google (doc|docs|sheet|sheets|drive)|notion|template|formatting|pdf|word doc|table' } },
  { id: 'life', label: 'Practical life', sub: {
    'Travel': 'flights?|hotel|airbnb|trip|travel|visa|airport|train|bus|uber|restaurants?|things to do',
    'Food': 'recipe|cook(ing)?|meal|dinner|lunch|breakfast|groceries|ingredients?',
    'Shopping & home': 'buy|laptop|headphones|phone case|shoes|outfit|jacket|gift|apartment|dorm|furniture|laundry|clean(ing)?|car',
    'People': 'friend|girlfriend|boyfriend|roommate|parents?|mom|dad|birthday|party|relationship' } },
  { id: 'health', label: 'Health & wellness', private: true, sub: {
    'Fitness': 'workout|gym|running|bench press|protein intake|calories|stretch(ing)?|marathon|lifting',
    'Wellbeing': 'sleep|anxiety|stress(ed)?|headache|doctor|symptoms?|medication|skin ?care|therapy|vitamins?|sore throat|fever' } },
];
export const INTENTS: { id: string; label: string; re: RegExp }[] = [
  { id: 'troubleshoot', label: 'Troubleshooting', re: /\b(error|bug|broken|not working|doesn'?t work|isn'?t working|fix (this|the|my)|why (is|does|isn'?t|am i getting)|crash|fail(s|ed|ing)?|traceback|debug)\b/i },
  { id: 'learn', label: 'Learning', re: /\b(explain|teach me|help me understand|what (is|are|does)|how (does|do|is)|why|walk me through|step[- ]by[- ]step|quiz me|practice (problems?|questions?)|i don'?t (get|understand)|eli5|study|solve)\b/i },
  { id: 'edit', label: 'Creating & editing', re: /\b(rewrite|rephrase|edit|proofread|shorten|make (it|this)|write|draft|revise|reword|polish|script|caption|essay|email|title|tone)\b/i },
  { id: 'build', label: 'Building', re: /\b(build|code|implement|function|component|website|app|script that|create a (tool|page|program|site|dashboard)|refactor|deploy|add a (button|feature)|html|css|python)\b/i },
  { id: 'research', label: 'Researching', re: /\b(research|find|search|look up|sources?|cite|compare|evidence|latest|summari[sz]e|analy[sz]e|analysis)\b/i },
  { id: 'plan', label: 'Planning', re: /\b(plan|schedule|roadmap|timeline|strategy|prepare|prep|organi[sz]e|prioriti[sz]e|itinerary|next steps|should i)\b/i },
  { id: 'operate', label: 'Getting things done', re: /\b(send|book|fill (out|in)|submit|download|upload|open|click|convert|extract|schedule (a|the)|add (it|this|these) to|move|rename|run|automate)\b/i },
  { id: 'brainstorm', label: 'Brainstorming', re: /\b(ideas?|brainstorm|suggest(ions)?|options|names? for|what if|come up with|give me \d+)\b/i },
];

const esc = (s: string) => s.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export interface Assign { topic: string | null; sub: string | null; intent: string | null; confidence: 'high' | 'medium' | 'low' }

export function compile(prefs: Prefs) {
  return TOPICS.map((t) => ({
    id: t.id, subs: [...Object.entries(t.sub), ...(prefs.topicTerms[t.id]?.length ? [[prefs.topicLabels[t.id] ?? t.label, prefs.topicTerms[t.id].filter((x) => x.trim()).map(esc).join('|')] as [string, string]] : [])]
      .filter(([, re]) => re).map(([name, re]) => ({ name, re: new RegExp(`(?<![\\w-])(?:${re})(?![\\w-])`, 'gi') })),
  }));
}
/** Distinct term hits, so one word pasted fifty times still counts once. */
function score(text: string, c: ReturnType<typeof compile>) {
  const out: Record<string, { n: number; subs: Record<string, number> }> = {};
  for (const t of c) for (const s of t.subs) { const hit = text.match(s.re); if (!hit) continue; const n = Math.min(3, new Set(hit.map((h) => h.toLowerCase())).size); const o = (out[t.id] ??= { n: 0, subs: {} }); o.n += n; o.subs[s.name] = (o.subs[s.name] ?? 0) + n; }
  return out;
}
export const stripPasted = (t: string) => t.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/^>.*$/gm, ' ').replace(/https?:\/\/\S+/g, ' ');

export function classify(messages: Message[], conversations: Map<string, Conversation>, prefs: Prefs): Map<string, Assign> {
  const c = compile(prefs); const out = new Map<string, Assign>(); const byConv = new Map<string, Message[]>();
  for (const m of messages) { const l = byConv.get(m.conversationId); if (l) l.push(m); else byConv.set(m.conversationId, [m]); }
  for (const [cid, list] of byConv) {
    list.sort((a, b) => (a.timestamp ?? '').localeCompare(b.timestamp ?? ''));
    const title = score(conversations.get(cid)?.title ?? '', c); let ctx: Record<string, number> = {}; let lastSub: Record<string, string> = {};
    for (const m of list) {
      const body = stripPasted(m.text ?? '').slice(0, 3000); const own = score(body, c); const tot: Record<string, number> = {};
      for (const [k, v] of Object.entries(own)) tot[k] = (tot[k] ?? 0) + v.n; for (const [k, v] of Object.entries(title)) tot[k] = (tot[k] ?? 0) + 0.5 * v.n; for (const [k, v] of Object.entries(ctx)) tot[k] = (tot[k] ?? 0) + 0.35 * v;
      const rank = Object.entries(tot).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); const [t1, t2] = rank; let topic: string | null = null; let confidence: Assign['confidence'] = 'low';
      if (t1 && t1[1] >= 0.5 && (!t2 || t1[1] - t2[1] >= 0.15)) { topic = t1[0]; confidence = t1[1] >= 2.5 && (!t2 || t1[1] >= 1.6 * t2[1]) ? 'high' : t1[1] >= 1 ? 'medium' : 'low'; }
      const subs = topic ? { ...title[topic]?.subs, ...own[topic]?.subs } : {}; const best = Object.entries(subs).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? (topic ? lastSub[topic] : undefined);
      if (topic && best) lastSub = { ...lastSub, [topic]: best };
      const next: Record<string, number> = {}; for (const [k, v] of Object.entries(ctx)) if (v * 0.6 > 0.2) next[k] = v * 0.6; for (const [k, v] of Object.entries(own)) next[k] = Math.min(4, (next[k] ?? 0) + v.n); ctx = next;
      const intent = INTENTS.map((i) => ({ id: i.id, at: body.slice(0, 600).search(i.re) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0]?.id ?? null;
      const merged = topic ? prefs.topicMerge[topic] ?? topic : null; out.set(m.id, { topic: merged, sub: best ?? null, intent, confidence });
    }
  }
  return out;
}
export const topicLabel = (id: string, p: Prefs) => p.topicLabels[id]?.trim() || TOPICS.find((t) => t.id === id)?.label || id;
export const isPrivateTopic = (id: string) => !!TOPICS.find((t) => t.id === id)?.private;

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, openAsBlob, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { config } from '../src/config';
import { defaultPrefs } from '../src/data/contracts';
import { Engine } from '../src/data/engine';
import { usableFile } from '../src/data/files';
import { withoutPrivateText } from '../src/exports/personal';

const HELP = `
Build your own recap page from a folder of exports.

  npm run wrap                                  reads my-exports/, writes my-recap/index.html
  npm run wrap -- --folder "~/Downloads/exports"  reads any other folder
  npm run check-exports                         prints totals and builds nothing

Options
  --folder <path>   folder with your exports (default: my-exports)
  --out <file>      page to write (default: my-recap/index.html)
  --name <name>     name for the opening scene
  --year <year>     year to cover (default: ${config.year})
  --timezone <tz>   for example Europe/London (default: this computer's)
  --keep-words      also save titles, phrases and prompts that you can reveal in the story
  --no-open         do not open the page when it is ready
`;
const root = process.env.AI_WRAPPED_ROOT!; const argv = process.argv.slice(2); const opt: Record<string, string | true> = {};
const FLAGS = ['keep-words', 'no-open', 'check', 'help'], VALUES = ['folder', 'out', 'name', 'year', 'timezone'];
const stop = (m: string): never => { console.error(`\n${m}\n`); process.exit(1); };
for (let i = 0; i < argv.length; i++) {
  const [k, v] = argv[i].replace(/^--/, '').split(/=(.*)/s); if (!argv[i].startsWith('--') || ![...FLAGS, ...VALUES].includes(k)) stop(`"${argv[i]}" is not an option.\n${HELP}`);
  if (FLAGS.includes(k)) opt[k] = true; else { const x = v ?? argv[++i]; if (!x) stop(`--${k} needs a value.\n${HELP}`); opt[k] = x; }
}
if (opt.help) { console.log(HELP); process.exit(0); }
const path = (p: string) => resolve(process.env.INIT_CWD ?? process.cwd(), p.replace(/^~(?=$|[\\/])/, homedir()));

const folder = opt.folder ? path(String(opt.folder)) : join(root, 'my-exports'); if (!existsSync(folder)) stop(`There is no folder at ${folder}`);
const walk = (d: string, depth = 0): string[] => depth > 6 ? [] : readdirSync(d, { withFileTypes: true }).flatMap((e) => { const p = join(d, e.name); return e.isDirectory() ? (/^(\.|node_modules$)/.test(e.name) ? [] : walk(p, depth + 1)) : e.isFile() && usableFile(relative(folder, p)) ? [p] : []; });
const files = walk(folder).sort(); if (!files.length) stop(`No exports found in ${folder}\nAdd your ChatGPT or Claude export ZIP there, then run this again. docs/EXPORTS.md shows how to get one.`);
const year = Number(opt.year ?? config.year); if (!Number.isInteger(year) || year < 2015 || year > 2100) stop('--year needs a year such as 2026.');
const tz = String(opt.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone); try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); } catch { stop(`"${tz}" is not a timezone. Try one such as America/New_York.`); }

console.log(`\nReading ${files.length} ${files.length === 1 ? 'file' : 'files'} on this computer. Nothing is uploaded.`);
const engine = new Engine(); const res = await engine.import(await Promise.all(files.map(async (f) => new File([await openAsBlob(f)], basename(f)))));
for (const s of res.sources) console.log(`  ${s.surface} (${s.kind.replace('_', ' ')}): ${[[s.prompts, 'prompts'], [s.replies, 'replies'], [s.runs, 'agent runs'], [s.tools, 'actions'], [s.usage, 'usage rows'], [s.billing, 'charges']].filter(([n]) => n).map(([n, w]) => `${n.toLocaleString('en-US')} ${w}`).join(', ')}`);
for (const i of res.issues) console.log(`  ${i.level === 'info' ? 'Note' : i.level === 'warning' ? 'Warning' : 'Problem'}: ${i.file.length > 44 ? i.file.slice(0, 40) + '…' : i.file}: ${i.text}`);
const full = engine.story({ ...defaultPrefs(year, tz), name: String(opt.name ?? config.name) }, false); const years = engine.years();
if (full.empty) stop(`Nothing in these files falls in ${year}.${years.length ? ` They cover ${[...years].sort().join(', ')}. Add --year to choose one.` : ''}`);
if (opt.check) { console.log(`\n${full.scenes.length} scenes for ${full.range.label}, ${tz}`); for (const s of full.scenes) console.log(`  ${s.headline} ${s.hero?.text ?? ''} ${s.unit ?? ''}`.trimEnd()); console.log('\nTitles, phrases and prompts are left out of this list.\n'); process.exit(0); }

// The page is rebuilt every time, so changes to wrapped.config.ts always show up.
console.log('Building your page…'); const { build } = await import('vite'); await build({ root, mode: 'single', configFile: join(root, 'vite.config.ts'), logLevel: 'error' });
const html = readFileSync(join(root, 'dist-single', 'index.html'), 'utf8'); const slot = '<script type="application/json" id="recap"></script>'; if (html.split(slot).length !== 2) stop('The built page has no place for a recap. Restore index.html and try again.');
const story = opt['keep-words'] ? full : withoutPrivateText(full); const json = JSON.stringify(story).replace(/</g, '\\u003c'); const out = opt.out ? path(String(opt.out)) : join(root, 'my-recap', 'index.html');
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, html.split(slot).join(`<script type="application/json" id="recap">${json}</script>`));
console.log(`\nDone. ${story.scenes.length} scenes for ${story.range.label}.\n  ${out}`);
console.log(opt['keep-words'] ? 'This page holds some of your own words. Keep it private.\n' : 'This page holds totals only, including any spending. Your titles, phrases and prompts were left out.\n');
if (!opt['no-open']) { const url = pathToFileURL(out).href; const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] : ['xdg-open', [url]]; const c = spawn(cmd as string, args as string[], { stdio: 'ignore', detached: true }); c.on('error', () => console.log('Open that file in your browser to see it.')); c.unref(); }

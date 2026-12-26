// Fails when a file that looks like personal data is tracked or staged. Used by CI and the optional commit hook.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean); const bad = [];
for (const f of files) {
  if (/^my-exports\/(?!README\.md$)|^my-recap\/|^exports-private\//.test(f)) bad.push([f, 'lives in a private folder']);
  else if (/\.(zip|jsonl|ndjson|sqlite|db|dat)$/i.test(f)) bad.push([f, 'looks like an export or a log']);
  else if (/(^|\/)(conversations.*|payments|users|login_history)\.json$/i.test(f)) bad.push([f, 'is named like an account export']);
  else {
    let size = 0; try { size = statSync(f).size; } catch { continue; } if (size > 3_000_000) { bad.push([f, 'is larger than 3 MB']); continue; }
    if (/\.(html|json|csv|txt|md)$/i.test(f)) { const t = readFileSync(f, 'utf8'); if (/id="recap">\s*\{/.test(t)) bad.push([f, 'is a page with a personal recap inside']); if (/\.json$/i.test(f) && /"(chat_messages|current_node|account_uuid)"\s*:/.test(t)) bad.push([f, 'contains chat history']); }
  }
}
if (bad.length) { console.error('These files look private and must stay out of the repository:\n' + bad.map(([f, w]) => `  ${f} (${w})`).join('\n') + '\n\nRemove one from git, and keep it on your computer, with: git rm --cached "<file>"'); process.exit(1); }
console.log(`Checked ${files.length} files. No personal data found.`);

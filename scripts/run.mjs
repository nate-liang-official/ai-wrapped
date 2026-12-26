// Bundles scripts/wrap.ts and runs it, so there is no separate build to remember.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'); const out = join(root, 'node_modules', '.cache', 'ai-wrapped', 'wrap.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({ entryPoints: [join(root, 'scripts', 'wrap.ts')], bundle: true, platform: 'node', format: 'esm', external: ['vite'], outfile: out, logLevel: 'error' });
process.env.AI_WRAPPED_ROOT = root; await import(pathToFileURL(out).href);

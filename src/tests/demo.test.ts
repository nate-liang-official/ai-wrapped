import { expect, test } from 'vitest';
import { Engine } from '../data/engine';
import { defaultPrefs } from '../data/contracts';
test('demo runs through the real engine and reaches every scene', () => {
  const t = performance.now(); const s = new Engine().story(defaultPrefs(2026, 'America/New_York'), true); const ms = performance.now() - t;
  if (process.env.SHOW) { for (const x of s.scenes) console.log(x.id, '|', x.headline, '|', x.hero?.text, x.unit ?? '', '|', x.body ?? '', '|', x.facts.map((f) => f.value + ' ' + f.label).join(' ; '), '|', x.rows?.map((r) => r.label + '=' + r.value).join(', ') ?? '', x.secret?.text ?? ''); console.log('ms', ms); }
  expect(s.scenes.length).toBe(25); expect(s.demo).toBe(true); expect(s.scenes.map((x) => x.id)).toEqual(expect.arrayContaining(['minutes', 'budget', 'spend', 'finale']));
});

import type { Story } from '../scenes/types';
/** Drops every field that can hold the user's own words, so a saved page carries totals only. */
export function withoutPrivateText(s: Story): Story { return { ...s, moments: [], phrases: [], projects: [], scenes: s.scenes.map(({ secret: _secret, ...x }) => x) }; }
/** Recap built into this page by scripts/personalize, if there is one. */
export function embeddedStory(): Story | null { try { const t = document.getElementById('recap')?.textContent?.trim(); return t ? (JSON.parse(t) as Story) : null; } catch { return null; } }

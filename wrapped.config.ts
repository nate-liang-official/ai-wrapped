import type { WrappedConfig } from './src/config';

/**
 * Make it yours. Change a value, save, and the page updates.
 * docs/CUSTOMIZE.md explains every option with examples.
 */
const config: WrappedConfig = {
  /** Shown on the landing page and the share card. */
  title: 'AI Wrapped',
  /** The year your recap covers. You can still switch years in the app. */
  year: 2026,
  /** Your name for the opening scene. Leave it empty to keep it out. Forks are public, so think before you commit it. */
  name: '',
  /** Small credit on the landing page, and where it links. Leave either one empty to drop it. */
  credit: 'Created by @nate.liang.official',
  creditUrl: 'https://www.instagram.com/nate.liang.official/',
  /**
   * Recolor any chapter: landing, scale, lineup, work, habits, reflection.
   * Use six-digit hex colors. Example:
   *   habits: { sky: ['#0d2b2a', '#1d5a52', '#e0b872'] },
   */
  colors: {},
};
export default config;

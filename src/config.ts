import user from '../wrapped.config';
import type { Theme, ThemeName } from './world/theme';
export interface WrappedConfig { title: string; year: number; name: string; credit: string; creditUrl: string; colors: Partial<Record<ThemeName, Partial<Theme>>> }
export const config: WrappedConfig = user;
export const PAGE_TITLE = `${config.title} ${config.year}`;

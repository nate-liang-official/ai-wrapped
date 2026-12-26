// Account files that hold nothing the recap needs. They are never opened.
export const SKIP = /(^|\/)(users?|login_history|billing|library_files|ads|sectioned_conversations|conversation_summaries|conversation_asset_file_names|message_feedback|shared_conversations|shopping|sora|user_settings|model_comparisons|project_files|channel_memory_files|agents|channels|memberships|artifacts|time_spent)\.json$|(^|\/)(memories|projects|reflections|pages|sites|__MACOSX)\//i;
export const READABLE = /\.(json|jsonl|ndjson|csv)$/i;
/** Picks export files out of a folder. Hidden folders, build output and account files are passed over. */
export function usableFile(path: string) { const p = path.replace(/\\/g, '/'); return (/\.zip$/i.test(p) || READABLE.test(p)) && !SKIP.test(p) && !/(^|\/)(\.[^/]+|node_modules|dist|my-recap)\//.test(p) && !/(^|\/)(\.|package(-lock)?\.json$|tsconfig)/.test(p); }

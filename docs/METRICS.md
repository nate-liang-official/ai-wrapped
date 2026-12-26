# How numbers are counted

Every scene has a receipt that shows its definition, sources and limits. These are the main rules.

**Prompts exchanged** is your messages plus visible AI replies. A reply split into several blocks counts once. Tool traffic, hidden reasoning and injected text are excluded.

**Conversations** counts chats in which you wrote at least once during the period, including chats that began earlier.

**Active agent time** adds up recorded activity for each run. Overlaps inside one run count once, and parallel runs add together. For Claude chats it covers thinking, writing and issuing tool calls. The export gives no duration for tool results, so time spent waiting on a tool is missing.

**Elapsed time** runs from start to finish and can include waiting. It is always labelled and never mixed with active time.

**Actions** counts tool calls. A call and its result are one action.

**Credits** stay in their own pools, because units differ between providers.

**Spending** counts real charges minus refunds, one currency at a time. Credit use is never added on top. Claude invoices do not say what they paid for, so they appear as "Other charges".

**Subjects, revisions, eras and the archetype** are estimates from local keyword rules in English. The archetype describes how you used AI and is not a personality test.

**Missing values** read "Not available". They never show as zero.

## Known limits

- Exports leave out deleted chats, so real totals can be higher.
- Edited ChatGPT prompts outside the branch you kept are left out and reported. Claude exports mark no chosen branch, so every visible message counts.
- The Claude Code and Codex readers are tested with synthetic logs. Those formats change between versions.
- One file inside an export can be up to 512 MB, with 1 GB read in total. Skipped photos and attachments do not count.
- There is no direct Gemini import yet. Use the Messages table in [EXPORTS.md](EXPORTS.md).

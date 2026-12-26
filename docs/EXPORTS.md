# Getting your exports

Use whatever you have. One source is enough, and you can add more later. Menus change over time, so follow the official links if yours looks different.

## ChatGPT

1. Open **Settings**, then **Data Controls**.
2. Choose **Export Data** and confirm.
3. Wait for the email, which can take a while, and download the ZIP before the link expires.
4. Leave it zipped.

[Official instructions](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data). Some workspace plans handle exports differently.

Shows: prompts, replies, models.

## Claude

1. Open **Settings**, then **Privacy**.
2. Choose **Export data**.
3. Download every part while the link works. A large export arrives as several ZIPs.

[Official instructions](https://support.claude.com/en/articles/9450526-export-your-claude-data)

Shows: prompts, replies, tool work with timing, invoices, Design chats and cloud sessions.

## Claude Code

Local sessions are `.jsonl` files in `.claude/projects` inside your home folder. Copy the projects you want into `my-exports`. Hidden folders are skipped on purpose, so copy the files out of them first.

Shows: turns, actions, subagents, tokens.

## Codex

Local sessions are `.jsonl` files in `.codex/sessions` inside your home folder, if they are still there. Copy the ones you want into `my-exports`.

Shows: tasks, elapsed time, actions, tokens.

## Credits, spending and other chat logs

You can type totals in by hand on the **Create my recap** page. You can also add a CSV or JSON table with these columns:

| Table | Columns |
|---|---|
| Usage | `provider, surface, period_start, period_end, metric, amount, unit, pool, model` |
| Billing | `provider, charged_at, amount, currency, kind, transaction_id, refund_of` |
| Messages | `provider, surface, conversation_id, role, text, timestamp, model, title, project` |

- `period_end` is the day after the last day covered.
- `metric` is one of `credits_consumed`, `credits_purchased`, `included_allowance_used`, `input_tokens`, `output_tokens`, `cached_input_tokens`, `requests`, `agent_seconds`.
- `kind` is one of `subscription`, `paid_credit_purchase`, `direct_api_usage`, `other`, `refund`.

Example billing file:

```csv
provider,charged_at,amount,currency,kind,transaction_id
openai,2026-02-01,20.00,USD,subscription,INV-1
```

The Messages table works for any assistant, including Gemini, once its history is in that shape.

## What is skipped

Photos, attachments, account details, login history, saved memories and project files are never opened. ChatGPT group chats are left out because the export does not say which messages are yours.

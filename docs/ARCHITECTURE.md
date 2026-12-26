# How the code fits together

```
exports -> adapters -> dedupe -> metrics -> scene plan -> 3D story and share card
```

| Folder | Holds |
|---|---|
| `src/data` | File reading, one adapter per service, validation, dedupe, the background worker |
| `src/analytics` | Every metric, subject rules, archetypes and the scene plan |
| `src/scenes` | Types and colors shared by scenes |
| `src/world` | Geometry pieces, 25 dioramas, the shader, and a 2D renderer for share cards and browsers without WebGL |
| `src/app`, `src/components` | Landing, setup, story player, receipts, sharing |
| `src/exports` | The allowlisted public summary, PNG cards, personal page |
| `src/demo` | Fictional demo data that goes through the same engine |
| `scripts` | `npm run wrap` and the private file check |
| `e2e`, `src/tests` | Browser tests, and unit tests with synthetic fixtures |

**Where data goes.** In the browser, a Web Worker parses files and keeps the records in memory. The page receives finished numbers, plus the short titles, phrases and prompts that Review and the reveal buttons can show. The text of AI replies is dropped after a fingerprint is made.

**Demo and real imports share one path.** The demo creates records in the same schema and runs the same metrics, so nothing in the story is hard-coded.

**Public summaries are built from an allowlist.** `src/exports/public.ts` names each field it copies. New private fields cannot leak by accident.

**Adding a service.** Write an adapter in `src/data/adapters` that fills a `SourceBuilder`, detect its files in `parseDocument` in `src/data/ingest.ts`, and add a synthetic fixture test.

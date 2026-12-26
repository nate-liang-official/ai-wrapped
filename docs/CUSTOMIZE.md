# Making it yours

Run `npm run dev` while you work. The page updates when you save a file.

## Settings

Everything here lives in [`wrapped.config.ts`](../wrapped.config.ts).

| Setting | What it changes |
|---|---|
| `title` | Landing page and share card title |
| `year` | The year covered by default |
| `name` | Name on the opening scene |
| `credit` | Small line on the landing page. Empty text hides it. |
| `creditUrl` | Where that line links, starting with `https://`. Empty text removes the link. |
| `colors` | Colors for each chapter |

### Colors

There are six color sets: `landing`, `scale`, `lineup`, `work`, `habits` and `reflection`. Change only the parts you want:

```ts
colors: {
  habits: { sky: ['#0d2b2a', '#1d5a52', '#e0b872'], accent: '#ffd98a' },
  work: { sky: ['#c4d9e8', '#dfe8e4', '#f8e8c4'] },
},
```

| Part | Meaning |
|---|---|
| `sky` | Top, middle and bottom of the background |
| `top`, `left`, `right` | Light on each side of the buildings |
| `shade` | Shadow color |
| `ink`, `soft`, `accent` | Main text, smaller text, highlights |
| `scrim` | Tint behind the text, written as `'12,70,80'` |
| `dark` | `true` for a dark sky with light text |

Use six-digit hex colors. Keep strong contrast between `ink` and the sky so the text stays readable.

The colors of the buildings are in `PAL` in [`src/world/theme.ts`](../src/world/theme.ts). The colors for each product and subject are in [`src/scenes/colors.ts`](../src/scenes/colors.ts).

## Words

- **Story text:** [`src/analytics/scenePlan.ts`](../src/analytics/scenePlan.ts) holds every headline and caption.
- **Subjects:** [`src/analytics/topics.ts`](../src/analytics/topics.ts) holds the keyword lists. You can also rename, merge and teach subjects in the app under **Review and privacy**.
- **Archetypes:** [`src/analytics/archetypes.ts`](../src/analytics/archetypes.ts) holds the names, descriptions and scoring.
- **Fonts:** change the two imports in [`src/main.tsx`](../src/main.tsx) and the `--display` and `--text` lines in [`src/styles/app.css`](../src/styles/app.css). The share card names its fonts in [`src/exports/card.ts`](../src/exports/card.ts).

## Change a building

Each scene is one function in [`src/world/dioramas.ts`](../src/world/dioramas.ts). They are built from simple pieces:

```ts
k.island(6, 6);                                       // floating ground
k.box(0, 0, 0, 2, 3, 2, PAL.ivory);                   // x, y, z, width, height, depth
k.tower(1, -1, 1.5, 4, PAL.coral, 'dome', PAL.gold);  // x, z, width, height, color, roof
k.tree(2, 0, 2);
k.pearl(0, 0, 2.5);                                   // a visitor
```

`x` runs to the lower right of the screen, `z` to the lower left and `y` goes up. Roofs can be `dome`, `onion`, `spire`, `steps`, `lantern` or `crenel`. Use `s.part(...)` for anything that moves and `s.label(...)` for a floating label. The camera frames each scene by itself.

## Add a scene

1. Add a shape to the `Art` type in [`src/scenes/types.ts`](../src/scenes/types.ts), such as `{ kind: 'lighthouse'; height: number }`.
2. Write its builder in `dioramas.ts` and list it in `BUILD`.
3. In `scenePlan.ts`, call `add({ ... })` where the scene belongs. Put it behind a check, so it appears only when the data exists.
4. Run `npm test`. The demo test expects 25 scenes, so update that number in `src/tests/demo.test.ts` and `e2e/app.spec.ts`.

If the scene shows a new number, add it with `put(...)` in [`src/analytics/aggregate.ts`](../src/analytics/aggregate.ts) and name it in the scene's `receipts`. That keeps every number explained.

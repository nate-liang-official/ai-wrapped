# Contributing

Thanks for helping. Small fixes can go straight to a pull request. For larger changes, open an issue first so we can agree on the direction.

## Set up

```sh
npm install
npm run hooks                    # stops commits that contain exports or recaps
npx playwright install chromium  # only for the browser tests
```

## Before you open a pull request

```sh
npm test
npm run build
npm run test:e2e
npm run check:private
```

## Rules

- **Use synthetic data only.** Never commit or attach a real export, log, invoice or recap, even an old one. Describe a format by its field names, with made-up values.
- **Keep it local.** Changes that send data anywhere will not be merged.
- **Stay honest about numbers.** A new metric needs a definition, a status and a test. Unknown values stay unknown.
- **Draw original art.** No characters, logos or artwork from games, films or brands.

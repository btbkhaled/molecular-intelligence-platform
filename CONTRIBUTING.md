# Contributing

This is a local-first scientific portfolio project. The deployed runtime is
Next.js/React/TypeScript; the offline research pipeline is Python.

## Local checks

```bash
pnpm install
pnpm check
```

`pnpm check` runs TypeScript, ESLint, Vitest and a production build.

## Scientific rules

- Never tune on the test set.
- Fit preprocessing on training data only.
- Deduplicate by InChIKey before splitting.
- Keep scaffold splits as the primary generalization estimate.
- No metric is displayed without a reproducible artifact.
- ADMET and QSAR predictions are research hypotheses, not experimental results.

## Repository boundaries

- `src/` — application code only.
- `research/` — offline data science, training and export; never imported by the
  application.
- `public/models`, `public/data` — versioned deployment artifacts.
- `data/raw`, `research/artifacts`, `research/data` — local and gitignored.

## Pull requests

Include the commands run, the artifact version and any change to a model,
dataset or split. A model change requires an updated model card and benchmark
artifact.

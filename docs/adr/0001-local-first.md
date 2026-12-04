# ADR-001 — Local-first development

**Status:** accepted

## Context

The project needs fast iteration on scientific code, datasets and model
artifacts. Cloud deployments introduce latency, credential management and
platform-specific constraints before the science is stable.

## Decision

Develop and validate locally first. Use a local git repository, local Python
virtual environments and local model artifacts. Vercel compatibility is a
design constraint, not a dependency during the first scientific phases.

## Consequences

- Faster iteration and simpler debugging.
- Data and model artifacts stay local and are gitignored.
- Deployment requires a deliberate artifact upload/seed step.
- The architecture must not rely on a local Python server at runtime.

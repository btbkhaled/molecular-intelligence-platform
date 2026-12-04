# ADR-005 — No fabricated metrics

**Status:** accepted

## Context

Portfolio projects often display placeholder or copied benchmark numbers. In a
scientific platform, that destroys credibility and makes the interface
indistinguishable from a demo.

## Decision

The UI displays a metric only when a reproducible artifact exists. Before a
gate is passed, the table shows `—` and `Pending`, not an invented value. Every
displayed metric links to a dataset version, split, model version and run ID.

## Consequences

- The Benchmark Center may look empty during early phases.
- The release gate requires benchmark artifacts, not screenshots.
- Scientific credibility is prioritized over visual completeness.

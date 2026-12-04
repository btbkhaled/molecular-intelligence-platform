# ADR-004 — Scaffold split as the primary estimate

**Status:** accepted

## Context

Random splits allow close structural analogues to appear in both training and
test sets, producing optimistic performance estimates. QSAR models must
generalize to new chemical series to be useful in prospective screening.

## Decision

Use Murcko scaffold groups as the primary split. Report random and external
splits separately. Never tune hyperparameters on the test set.

## Consequences

- Performance will be lower and more honest than random-split results.
- Scaffold grouping must occur after standardization and deduplication.
- Repeated scaffold splits are needed to report variability.
- The benchmark will show all three views, not a single number.

# ADR-002 — TypeScript runtime on Vercel

**Status:** accepted

## Context

The user wants a React / Node.js / TypeScript application deployable on Vercel.
The scientific ecosystem is Python-heavy, and a Streamlit or FastAPI container
with RDKit and ML libraries is not a good fit for Vercel serverless functions.

## Decision

The deployed runtime is 100% React / Node.js / TypeScript:

- Next.js App Router for UI and light route handlers;
- RDKit.js (WASM) for cheminformatics;
- ONNX Runtime Web for inference;
- static artifacts served from `public/` or Vercel Blob.

Python is used only in the offline `research/` pipeline.

## Consequences

- No Python server on Vercel.
- Model artifacts must be exportable to ONNX.
- Feature parity between Python RDKit and RDKit.js is a release gate.
- Browser memory and artifact size bound the interactive workload.

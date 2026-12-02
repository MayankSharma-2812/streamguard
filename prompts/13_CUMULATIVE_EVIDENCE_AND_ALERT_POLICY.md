# Prompt 13 — Cumulative evidence and alert policy

## Goal
Implement versioned evidence aggregation and cautious alert state transitions.

## Scope
- Implement `observed`, `candidate`, `supported`, `validated` evidence states.
- Keep operational severity and acknowledgement separate.
- Aggregate evidence across batches idempotently.
- Record policy version/config hash, evidence references, missing evidence, contradictory evidence, and state transition history.
- Emit alert events through the event contract.
- Support acknowledgement without modifying scientific evidence state.

## Scientific rules
- A single low-quality read must not silently create a supported finding.
- Thresholds are configuration, not hidden constants. Start with screening-only candidate logic and do not imply the chosen thresholds are validated.
- No “outbreak confirmed” output.
- No host linkage absent read/contig/assembly-level linkage evidence.
- No phenotype claim from gene presence alone.

## Verification
Create synthetic unit tests for state transitions, contradictory evidence, idempotent aggregation, missing evidence, acknowledgement, and policy version changes. Clearly mark test evidence synthetic. Run tests.

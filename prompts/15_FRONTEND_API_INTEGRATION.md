# Prompt 15 — Replace fixtures with real API integration

## Goal
Connect the finished frontend to the real API without losing the design and UX quality already established.

## Scope
- Implement typed API client and runtime response validation.
- Connect projects, samples, runs, batch lists, QC summaries, taxonomy, AMR findings, alerts, experiments, and tool status.
- Connect SSE for run events; use query invalidation/refetch for authoritative state.
- Handle reconnects, duplicate event IDs, sequence gaps, stale data, backend restarts, and API errors.
- Keep fixture mode behind an explicit demo toggle or demo route; demo data must never mix with production responses.

## Constraints
Do not put API data in Zustand as a duplicate server cache. Do not silently fall back to fixtures when the backend fails. Display a connection/error state instead.

## Verification
Run browser tests with a live local backend and with backend unavailable. Verify event-driven updates, refresh persistence, reconnect recovery, filter state, and error messaging. Run frontend and backend checks.

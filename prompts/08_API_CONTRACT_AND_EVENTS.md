# Prompt 08 — REST API, event envelope, and SSE

## Goal
Implement the API contract and reliable run event delivery.

## Scope
Implement project/sample/run/artifact endpoints in `docs/10_API_CONTRACT.md`, with Pydantic request/response schemas. Add a persisted event/outbox pattern where appropriate and an SSE endpoint for run events.

## Event requirements
- Event envelope conforms to `schemas/event-envelope.schema.json`.
- Include event ID, event type, timestamp, run/sample/batch IDs, sequence, source mode, payload, and schema version.
- Use SSE event IDs and heartbeat behavior.
- Support reconnect/replay cursor where feasible.
- Do not stream raw read sequences or large reports.

## Constraints
Do not add heavy processing to request handlers. Do not claim SSE delivers exactly-once. Use durable state + idempotent consumers and frontend reconciliation.

## Verification
Add API contract tests, SSE tests for events/heartbeats/reconnect cursor, error envelope tests, and path traversal tests for artifact handling. Run test suite.

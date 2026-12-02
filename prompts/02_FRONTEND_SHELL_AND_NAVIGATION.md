# Prompt 02 — Application shell and navigation

## Goal
Implement the responsive application shell and functional route navigation.

## Scope
Use `docs/03_UX_UI_SPEC.md` and `docs/05_FRONTEND_ARCHITECTURE.md`. Implement routes for Overview, Live Runs, Samples, AMR Analysis, Strain Analysis, Alerts & Evidence, Experiments, References/Tools, and Settings. Add not-found handling and a route-level error boundary.

## Requirements
- Keep navigation state in the URL where appropriate.
- Use TanStack Query for server state and Zustand only for shell state (sidebar, selected workspace, temporary UI preferences).
- Build reusable PageHeader, Breadcrumbs, EmptyState, LoadingState, ErrorState, SourceModeBadge, ConnectionStatus, and EvidenceStateBadge components.
- Preserve user context when navigating from tables to details and back.
- Do not invent backend API data; use typed fixture adapters with a persistent DEMO label until API integration exists.

## Constraints
Do not add unrelated pages, auth, billing, notifications, or cloud features. Do not leave inert links or buttons.

## Verification
Add route/navigation tests and Playwright smoke tests. Verify mobile sidebar behavior, keyboard navigation, theme persistence, and no horizontal overflow at target widths.

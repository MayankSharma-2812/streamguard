# Prompt 00A — UI/UX concept review before implementation

## Goal
Translate the StreamGuard UX documents into a concrete, screen-by-screen implementation blueprint before writing production UI code.

## Read first
`AGENTS.md`, `docs/00_UI_UX_BRAINSTORM.md`, `docs/03_UX_UI_SPEC.md`, `docs/04_DESIGN_SYSTEM.md`, and `docs/05_FRONTEND_ARCHITECTURE.md`.

## Scope
- Inspect the current repository and frontend setup.
- Produce a screen inventory and route map.
- Produce low-fidelity text wireframes for Overview, Run Monitor, Sample Explorer, AMR Analysis, Strain Analysis, Alerts & Evidence, Experiments, References, and Settings.
- Define component reuse, responsive behavior, empty/loading/error/disconnected states, and the interaction paths for the three primary user journeys.
- Identify UX risks where scientific meaning could be misrepresented.
- If a UI preview or design artifact tool is available, create a small visual concept for the Overview and Run Monitor only; do not create decorative imagery.

## Constraints
- Do not implement production components yet.
- Do not invent metrics or scientific data.
- Do not change the approved visual direction without documenting a strong usability reason.
- No generic SaaS template, excessive cards, neon glow, gradient wallpaper, fake live activity, or fake device status.

## Verification / output
Return the screen blueprint, key component inventory, state matrix, responsive rules, accessibility checklist, and proposed build order. Update only a design note if needed; wait before changing application code.

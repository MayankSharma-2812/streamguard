# Prompt 01 — UI foundation and design system

## Goal
Create the visual foundation for StreamGuard as an instrument-grade genomic research console.

## Read first
`AGENTS.md`, `docs/02_PRD.md`, `docs/03_UX_UI_SPEC.md`, `docs/04_DESIGN_SYSTEM.md`, and `docs/05_FRONTEND_ARCHITECTURE.md`.

## Scope
- Set up or audit React + TypeScript + Vite using current compatible stable versions.
- Configure Tailwind CSS v4 and the current shadcn/ui Vite integration.
- Establish design tokens for light and dark themes from the design system.
- Configure typography, Lucide icons, shared primitives, app layout, responsive sidebar, topbar, breadcrumbs, status badges, page container, and global focus states.
- Build an Overview page shell and placeholder route shells for all required sections.
- Include explicit `DEMO DATA` and `SIMULATED REPLAY` badges as separate states.

## Visual constraints
Do not use a generic SaaS template. Avoid purple gradients, glassmorphism, neon glows, huge metric cards, decorative animation, and random imagery. The UI must prioritize scientific readability and dense data views.

## Interaction constraints
Every visible control must work or be visibly disabled with a reason. Add keyboard navigation and reduced-motion support. Do not use fake metrics that look like live output.

## Verification
Run type-check, lint, and tests. Verify layout at 1440, 1024, 768, and 390 px. Provide screenshots or browser evidence for light and dark themes. Report exact commands and failures.

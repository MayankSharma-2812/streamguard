# Prompt 00 — Start here: inspect, plan, do not code

You are working on StreamGuard. Read `AGENTS.md`, every relevant document in `docs/`, and all workspace rules in `.agents/rules/`. The product and research specifications are authoritative.

## Goal
Inspect the current repository and produce an implementation plan that follows the supplied product, UX, architecture, and scientific requirements.

## Scope
- Inspect existing files and tooling; if the repository is empty except for this pack, confirm that.
- Identify proposed frontend, API, worker, infrastructure, tests, and docs folders.
- Identify external tools that are installed, missing, or unavailable; do not install large bioinformatics databases.
- Produce a dependency plan and phased file-level plan.
- Identify unresolved decisions and risks, especially ONT long-read compatibility for taxonomy and AMR tools.

## Constraints
- Do not write application code yet.
- Do not download any sequencing dataset or large reference database.
- Do not invent scientific results or claim novelty.
- Do not add unnecessary infrastructure or dependencies.

## Verification / output
Return: repository audit, proposed architecture, initial file tree, dependency list, first vertical slice, risks, and commands that will verify each phase. Wait for review before implementation.

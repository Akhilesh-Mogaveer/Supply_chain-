# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary operators are supply chain risk analysts and network intelligence engineers monitoring recorded structural dependencies, identifying systemic chokepoints, and stress-testing single- and multi-supplier disruption cascades across connected industries.

## Product Purpose

Supply Chain Cascade Simulator (SCCS) transforms recorded supplier-to-customer relationships into an explainable structural risk intelligence platform. It combines:
1. A distinctive animated Supply Chain Landing experience explaining the project's network-science purpose, live graph scale, and analytical pipeline, flowing directly into the interactive intelligence workspace.
2. An eight-module Enterprise Analytics Console covering Executive Intelligence Dashboard, Supply Chain Network Explorer, Disruption Simulation Workbench, Risk Intelligence Center, Scenario Intelligence, Structural Resilience Analysis, Model Validation and Stability, and Company Intelligence Inspector.

## Positioning

Unlike opaque operational supply-chain tools that fabricate spend weights or failure probabilities, SCCS evaluates exact directed graph topology (`250` companies, `445` directed `supplier_id -> customer_id` edges) using isolated scenario graph removal, BFS cascade reachability, full affected-set structural redundancy evaluation, weighted criticality/vulnerability decomposition, and Phase 6 weight-sensitivity audits—preserving strict transparency around structural vs. operational boundaries.

## Operating Context

Analytical workstation usage across desktop, tablet, and mobile viewports connected live to a FastAPI `/api/v1` backend and NetworkX/Pandas/SciPy computational engine. Operators explore upstream/downstream adjacency, run live hypothetical single or compound supplier removals, audit model sensitivity, and inspect per-company structural resilience breakdowns.

## Capabilities and Constraints

- React, TypeScript, Vite, Tailwind CSS frontend consuming existing `/api/v1/*` FastAPI endpoints cleanly without changing backend logic, scientific algorithms, datasets (`data/`), or verified Phase 1–6 artifacts (`results/`).
- No fabricated business statistics, inventory volumes, production capacities, revenue losses, or failure probabilities.
- Mandatory preservation of scientific integrity disclaimers distinguishing topological exposure and recorded supplier redundancy from operational continuity guarantees.
- Interactive network visualization, single/multi disruption simulation, company search/inspection, scenario comparison, structural resilience, and validation stability views.

## Evidence on Hand

- Verified Sectivia dataset (`250` companies, `445` directed relationships) served via FastAPI `/api/v1/health`, `/network/*`, `/companies/*`, `/risks/*`, `/simulations/*`, `/scenarios/*`, `/resilience/*`, and `/validation/*`.
- Verified Phase 1–6 empirical deliverables (`results/`) and 33 Python scientific regression tests (`backend/tests/`).

## Product Principles

1. **Structural Honesty First**: Present exact recorded topology metrics and explicit scope boundaries alongside every visual indicator.
2. **Traceable Intelligence**: Every score, rank, and warning links directly to its component decomposition, upstream/downstream neighbors, and validation stability.
3. **Interactive Cascade Clarity**: Separate direct Tier 1 exposure, indirect Tier 2+ propagation, multi-source overlap, and unaffected recorded supplier redundancy without double counting.
4. **Operational Restraint & Precision**: Keyboard-accessible tables, responsive layouts, purposeful motion respecting `prefers-reduced-motion`, and zero decorative clutter.

## Accessibility & Inclusion

- Semantic HTML landmarks, keyboard navigation, visible focus rings, non-color-only state encoding, accessible tabular fallbacks for Canvas/SVG visualizations, and `prefers-reduced-motion` support across all scroll, text, and canvas animations.

---
name: Supply Chain Cascade Simulator (SCCS)
description: Deep obsidian clearinghouse topology and cascade intelligence design system for directed supply-chain risk analysis.
colors:
  abyss-ground: "#070B12"
  basalt-surface: "#0D131F"
  carbon-card: "#131B2B"
  graphite-hover: "#1B263B"
  hairline-seam: "rgba(241, 245, 249, 0.08)"
  seam-strong: "rgba(241, 245, 249, 0.16)"
  bone-ink: "#F1F5F9"
  slate-secondary: "#A8B5C8"
  muted-telemetry: "#7C8CA4"
  signal-teal: "#2DD4BF"
  copper-amber: "#E5A03D"
  fault-crimson: "#E5484D"
  resilient-emerald: "#3DD68C"
  overlap-iris: "#818CF8"
typography:
  display:
    fontFamily: "Archivo, Public Sans, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 500
    lineHeight: 1.06
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Archivo, Public Sans, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Archivo, Public Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
  body:
    fontFamily: "Public Sans, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
components:
  button-primary:
    backgroundColor: "{colors.signal-teal}"
    textColor: "{colors.abyss-ground}"
    rounded: "{rounded.md}"
    padding: "10px 20px"
  button-secondary:
    backgroundColor: "{colors.carbon-card}"
    textColor: "{colors.bone-ink}"
    rounded: "{rounded.md}"
    padding: "10px 20px"
  card-container:
    backgroundColor: "{colors.carbon-card}"
    textColor: "{colors.bone-ink}"
    rounded: "{rounded.lg}"
    padding: "20px"
---

# Design System: Supply Chain Cascade Simulator (SCCS)

## Overview

**Creative North Star: "The Systemic Contagion Atlas"**

SCCS treats directed industrial dependency analysis as a calm, high-precision bathymetric clearinghouse rather than an ornament-heavy SaaS dashboard. An obsidian abyss ground supports basalt navigation rails and graphite analytical panels separated strictly by `1px` hairline seams (`#1E293B`). Color carries domain semantics only: signal teal traces topological flow and primary workspace actions, copper amber marks Tier 1 direct exposure and high warnings, fault crimson isolates critical suppliers and missing alternative paths, emerald denotes unaffected recorded redundancy, and iris tracks multi-source overlap.

**Key Characteristics:**
- Hairline-seam container hierarchy (`1px` borders) over diffuse drop shadows.
- Strict separation of narrative landing entry (`Persuade`) from dense, single-scroll operational intelligence (`Operate`).
- Tabular `JetBrains Mono` numerals strictly reserved for counts, IDs, coordinates, and risk scores.
- Accessible table fallbacks alongside interactive Canvas graph and SVG data visualizations.

## Colors

Dark bathymetric neutrals ground high-density tables while five calibrated accents encode topological and structural states.

### Primary
- **Signal Teal** (`#2DD4BF`): Primary actions, selected workspace highlights, Tier 2+ indirect cascade edges, and interactive focus rings.

### Secondary
- **Copper Amber** (`#F59E0B`): Direct Tier 1 downstream exposure, high-risk criticality/vulnerability category (`40–60`), and direct outgoing edges.
- **Fault Crimson** (`#F43F5E`): Disrupted simulation targets, critical risk category (`>=60`), zero unaffected recorded suppliers, and isolated destructive removal controls.

### Tertiary
- **Resilient Emerald** (`#10B981`): Healthy API status, `Has Unaffected Recorded Supplier`, and `10/10` synthetic topology verification.
- **Overlap Iris** (`#818CF8`): Multi-source overlap multiplicity, unbuffered secondary bars, and criticality spillover indicators.

### Neutral
- **Abyss Ground** (`#070B12`): Primary viewport canvas.
- **Basalt Surface** (`#0D131F`): Sidebar rails, table headers, input wells, and metric readout wells.
- **Carbon Card** (`#131B2B`): Analytical panels, module cards, and drawers.
- **Hairline Seam** (`#1E293B`) & **Strong Seam** (`#334155`): Panel dividers and interactive control borders.
- **Bone Ink** (`#F1F5F9`), **Slate Secondary** (`#CBD5E1`), and **Muted Telemetry** (`#8B9BB4`): Primary headings/values, body prose, and metadata captions.

**The Semantic State Rule.** Chromatic accents never decorate inactive borders or empty cards; color appears only to encode active selection, primary CTAs, risk tiering, or BFS cascade wave state.

## Typography

**Display Font:** `Archivo` (weights `400`, `500`, `600`)
**Body Font:** `Public Sans` (weights `400`, `500`, `600`)
**Label/Mono Font:** `JetBrains Mono` (weights `400`, `500`)

**Character:** Compact architectural grotesk headlines (`Archivo`) anchored by USWDS-grade `Public Sans` UI copy and fixed-width `JetBrains Mono` tabular figures (`tabular-nums`).

### Hierarchy
- **Display** (`500`, `3.75rem` / `60px` on desktop, `1.06` line-height, `-0.03em` tracking): Landing hero headline only.
- **Headline** (`500`, `1.875rem` / `30px`, `1.2` line-height): Landing section titles.
- **Title** (`500`, `0.875rem` / `14px`, `1.4` line-height): Console card and chart headers.
- **Body** (`400`, `0.875rem` / `14px`, `1.5` line-height): Explanatory rationale, descriptions, and scientific disclaimers.
- **Label / Numeric** (`500`, `0.75rem` / `12px`, `tabular-nums`): KPI figures, company IDs, rank indicators, and table metrics.

**The Monospace Discipline Rule.** Monospace renders numeric metrics, graph IDs, API routes, and formula labels—never prose headings or marketing copy.

## Layout

Desktop uses a `256px` sticky left navigation rail paired with a constrained `1520px` scrollable analytical canvas (`px-8 py-6`). Grid sections use explicit responsive tracks (`sm:grid-cols-2 lg:grid-cols-4` for KPI bands; asymmetric splits such as `lg:grid-cols-[1.35fr_1fr]` and `lg:grid-cols-[1.45fr_1fr]` so primary charts/graphs lead over subordinate tables; `lg:grid-cols-[minmax(0,1fr)_360px]` when the Company Intelligence Inspector drawer opens). Below `768px`, the sidebar collapses into a horizontal scrollable module bar above the viewport. Spacing strictly follows `4px` increments (`gap-2`, `gap-3`, `gap-4`, `gap-5`).

## Elevation & Depth

SCCS uses **flat tonal layering and `1px` hairline seams** (`rgba(241, 245, 249, 0.08)`) rather than ambient drop shadows or radial glows. Depth steps from Abyss Ground (`#070B12`) to Basalt Surface (`#0D131F`) to Carbon Card (`#131B2B`) and Graphite Hover (`#1B263B`), with subtle `backdrop-blur-sm` reserved exclusively for sticky headers.

**The Hairline Seam Rule.** Adjacent analytical cards divide cleanly with `1px` hairline borders (or `gap-px bg-seam` seamless grids), never `box-shadow` stacks or one-sided accent stripes.

## Shapes

- **Cards & Sections:** `12px` radius (`rounded-xl`) with `1px` seam border.
- **Buttons, Selects & Inputs:** `8px` radius (`rounded-lg`) maintaining consistent `36px` control height.
- **Status Tags & Target Chips:** `6px` radius (`rounded-md`) pairing translucent tinted fill (`10%–12%` opacity) with `25%–30%` matching border and sentence-case text label.

## Components

### Buttons
- **Shape:** `8px` radius (`rounded-lg`) across primary actions and toolbar triggers.
- **Primary:** Solid Signal Teal (`#2DD4BF`) with Abyss text (`#070B12`), `font-medium`, `h-9` (`36px`) inside console or `h-11` (`44px`) in hero, brightening on hover (`#5EEAD4`).
- **Secondary:** Carbon (`#131B2B`) or Basalt (`#0D131F`) background with `1px` Strong Seam border, brightening border on hover.
- **Destructive / Simulation Execution:** Rose Crimson (`#E5484D`) reserved for simultaneous multi-supplier removal triggers, spatially isolated with `ml-auto`.

### Cards & Tables
- **Cards:** Carbon background (`#131B2B`), `12px` radius, `20px` internal padding (`p-5`), `1px` seam border.
- **Tables:** Enclosed in `8px`-radius seam frames with sentence-case `12px` Basalt column headers (`font-medium`), clickable underlined entity links, and horizontal scroll wrappers (`overflow-x-auto`).

### Interactive Network Graph Canvas
- **Signature Component:** HTML5 Canvas seeded force topology (`250` nodes, `445` edges) supporting drag-pan, wheel/button zoom, hover tooltip, click-to-inspect company handoff, and cascade tier color overlays paired with a mandatory keyboard-accessible directory table below.

## Do's and Don'ts

### Do:
- **Do** preserve `ScientificDisclaimer` scope notices alongside every metric, simulation, and risk table.
- **Do** provide keyboard focus (`outline: 2px solid #2DD4BF`), non-color text labels on every status badge, and tabular numerals on numeric columns.
- **Do** halt or simplify animations cleanly when `prefers-reduced-motion` is enabled.

### Don't:
- **Don't** invent procurement spend, production capacities, revenue losses, or failure probabilities in UI copy or mockups.
- **Don't** place decorative kickers above headings, gradient text treatments, or one-sided accent stripes (`border-l-4`) on rounded cards.
- **Don't** use raw ASCII/Unicode symbols or emojis in place of `lucide-react` vector SVG icons.

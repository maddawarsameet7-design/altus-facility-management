# Altsan Web App — Design Reference Analysis

> **Source Note:** Per project rules, no external reference platforms (Mobbin, Refero, SaaSFrame, navbar.gallery, Layers, Appmotion, Appshot, Apphots, Skiper UI) were scraped, logged into, or automated. This analysis synthesizes our internal `marketing-site` visual study alongside established B2B operational SaaS patterns for high-trust facility management. If local screenshots are placed in `design/references/`, append per-file observations below.

## 1. Internal Brand Study (`marketing-site`)
- **Layout Skeleton:** Architectural asymmetric split and calm horizontal breathing room; left-aligned editorial headings paired with crisp structured data blocks.
- **Information Density:** High clarity without clutter; generous padding around primary actions, tighter 1px-divided rows inside operational lists.
- **Type Scale:** Clean sans-serif UI (`Inter`) paired with a disciplined geometric/humanist display voice (`Sora` / `Work Sans`), tabular numerals for metrics, and `Noto Sans Devanagari` for Hindi parity.
- **Colour Discipline:** Warm parchment/stone neutrals (`#F7F5F1`, `#EFECE6`) grounded by deep charcoal ink (`#26231F`) and restrained coral-red (`#C94A2A`) + deep teal (`#1D5C63`) accents — avoiding cold generic blue/purple AI templates.
- **What Makes It Calm & Professional:** Flat fills only, zero neon glows or blurred glass blobs, clear 1px structural borders, and plain operational language.

## 2. User-Provided Reference Pack (`design/references/user_pack/`, 14 Screenshots)
- **Layout Skeleton & Bento Rhythm (`rondesignlab` Fishbowl, Soma, Bus 4120, Levante):** Asymmetric 2-column bento panels with generous internal padding, whisper-quiet uppercase micro-labels (`12px`), large `Sora 600` focal numerals, and subtle `↗` corner action affordances.
- **Tactile Micro-Visualizations:** Clean SVG semi-circle arc gauges with tick marks (`Soma`), tick-ruler range meters, and minimal connected node diagrams (`Fishbowl`) instead of plain text dumps or rainbow donut charts.
- **Apple-Inspired Translucent Controls:** Floating frosted-neutral top/bottom bars and segmented pills (`<= 12px` blur with solid fallbacks), pairing warm neutral stone surfaces with one deep Obsidian (`#18181B`) anchor panel.
- **Information Density & State Handling:** Calm whitespace around focal KPIs paired with crisp 1px-divided operational rows, circular worker initials avatars, and unmistakable icon + label + shape status indicators.

## 3. 10 Design Principles for Altsan
1. **Flat Tonal Surfaces Over Glass & Gradients:** Every surface, button, and chart uses flat fills. Depth comes from 1px borders (`--border-hairline`) and tonal stepping (`paper` → `surface` → `sunken`), with a single subtle elevation token reserved strictly for overlays (dialogs, drawers, toasts, tooltips).
2. **Task-Matched Layouts (Never Uniform Card Grids):** Use dense 36–40px tables for shift rosters, left-rail + main workspace for navigation, split panes/drawers for candidate replacement, and hairline-divided definition lists for summaries.
3. **One Icon System, One Stroke Weight:** Use `@phosphor-icons/react` (Regular weight) on a strict `16 / 20 / 24` px grid, optically aligned to text. Zero emoji icons anywhere.
4. **Status Is Never Colour Alone:** Every operational state (`Present`, `Late`, `Absent`, `Unfilled`, `Covered`, `Needs review`) pairs a semantic tint with an explicit icon, shape, and plain text label.
5. **Restrained, Disciplined Typography:** Limit scale to `12 / 13 / 14 / 16 / 20 / 28 / 40` px and weights `400 / 500 / 600`. Use `tabular-nums` for every rupee amount (`Rs 1,23,456.00`), count, distance, and IST timestamp.
6. **Warm Stone Light & Designed Night Themes:** Warm stone (`#F7F5F1`) and warm charcoal Night (`#1B1916`) are crafted independently with verified WCAG AA contrast (`>= 4.5:1` text, `>= 3.0:1` interactive borders/focus), never CSS-inverted.
7. **Strict Radius & 4px Grid:** `4px` for controls, inputs, and chips; `8px` for panels and surfaces; `12px` for dialogs. No large pill buttons (only compact status chips).
8. **Bilingual Operational Copy (EN + HI):** Plain operational language with zero marketing fluff. Every container must wrap long Hindi (Devanagari) strings cleanly without clipping.
9. **Functional Motion Only:** `120–180ms ease-out` transitions and skeleton loaders, respecting `prefers-reduced-motion`. No bounce, parallax, or decorative motion.
10. **Keyboard & Touch Ready:** Full keyboard operation (tab order, visible focus rings, focus traps in dialogs/drawers) for desktop ops, plus `44px` minimum touch targets on phones and tablets.


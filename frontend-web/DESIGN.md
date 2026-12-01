# Ocean and Coral Design System (`frontend-web`)

## Core Principles
- **Palette:** Ocean (`#0A2F3A`), Deep Teal (`#145A6B`), Sand (`#EFE6D5`), Coral (`#E8694A`), Seafoam (`#7FB7A8`).
- **Themes:** **Deep Ocean** (dark default/system) and **Sand** (light). Both follow `prefers-color-scheme` unless manually overridden in the top bar/user menu.
- **Typography:** Self-hosted `Fraunces` (500/600) for display titles and `40–56px` numerals; `Inter` (400/500) with `tabular-nums` for UI and data; `Noto Serif Devanagari` & `Noto Sans Devanagari` for Hindi.

## Component Usage Rules
1. **AppShell:** Left navigation rail + slim top bar (society switcher, portal view switcher, theme toggle, notifications, sign out).
2. **PageHeader:** Fraunces `28px` title, coral bottom hairline, and `TideLine` SVG divider.
3. **HeroPanel:** Used **only** on Login, Director Overview, and Chairman Overview. Max 3 elements with `backdrop-filter`; solid fallbacks under `@supports not (backdrop-filter)` and `prefers-reduced-transparency`.
4. **StatNumeral:** `40–56px` Fraunces numeral + small uppercase caption. Enable `showSunDisc` on key overview hero numerals.
5. **DataTable:** Solid surface only, sticky header, hairline rows, right-aligned `tabular-nums` numeric columns.
6. **StatusBadge:** Never colour alone. Always icon + text label (`Present`, `Late`, `Absent`, `Unfilled`, `Covered`, `Needs Review`, `Pending Sync`).
7. **Button:** `primary` (Coral fill + `ocean-900` text for main CTA), `secondary` (outline), `quiet` (text action), `destructive` (alert icon + danger border). Minimum `44px` height.
8. **FormField / Drawer / Modal:** Solid surfaces, `12–16px` radius, `2px` focus ring, focus-trapped dialogs (`Escape` closes).
9. **Tabs / Toast / Tooltip / ProgressRing / EmptyState:** `EmptyState` uses `HummingbirdWatermark`, `ContourTexture`, and `TideLine`.
10. **Print:** `@media print` hides navigation rails/topbars for Attendance & Quality Score pages.


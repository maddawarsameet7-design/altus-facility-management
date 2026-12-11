# Altsan Design System — Style Guide

## 1. Core Principles
- Flat fills only: **no gradients, no glassmorphism, no blur, no glow, no coloured shadows**.
- **1px structural borders** (`--border-hairline`) and tonal surface hierarchy (`--bg-page` → `--bg-surface` → `--bg-sunken`).
- **One elevation token** (`--shadow-overlay`) used exclusively on floating overlays (`Dialog`, `Drawer`, `Select` popper, `Toast`, `Tooltip`).
- **Left-aligned copy** throughout; no centred body paragraphs.

## 2. Token Architecture (`frontend-web/src/tokens/tokens.css` & `tokens.json`)
- **Spacing Scale (4px base):** `4, 8, 12, 16, 20, 24, 32, 40, 48` px (`--space-1` .. `--space-12`).
- **Radius Scale:**
  - `--radius-control`: `4px` (buttons, inputs, selects, chips)
  - `--radius-panel`: `8px` (surfaces, tables, sidebars, callouts)
  - `--radius-dialog`: `12px` (modals, drawers)
- **Type Scale & Weights (`400`, `500`, `600` only):**
  - `12px` (`--text-xs`): uppercase micro-labels (`letter-spacing: 0.06em`), table metadata
  - `13px` (`--text-sm`): dense table cells, secondary controls
  - `14px` (`--text-base`): body copy, form labels, nav items
  - `16px` (`--text-md`): section headings
  - `20px` (`--text-lg`): panel / dialog titles
  - `28px` (`--text-xl`): page titles (`PageHeader`)
  - `40px` (`--text-2xl`): primary KPI numerals (`tabular-nums`)
- **Motion:** `--duration-fast: 120ms`, `--duration-base: 160ms`, `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)`. Disabled under `prefers-reduced-motion: reduce`.

## 3. Component Usage Rules (Radix UI + Phosphor Regular)
- **AppShell:** Left navigation rail (`236px`) + slim top bar (`52px`) with workspace breadcrumb, client switcher, theme toggle, and sign-out. Collapses to bottom navigation (`44px+` touch targets) below `900px`.
- **PageHeader:** Eyebrow (`12px` uppercase), title (`28px`, weight `600`), optional subtitle (`14px`), right-aligned action buttons, 1px bottom hairline.
- **DataTable:** `36–40px` row height on desktop, `1px` hairline row dividers, sticky header, `tabular-nums` right-aligned numeric/time/currency columns, keyboard-focusable rows.
- **StatusBadge:** Always icon + label + distinct shape (`Present`, `Late`, `Absent`, `Unfilled`, `Covered`, `Needs review`). Never colour alone.
- **Button:** `primary` (accent fill), `secondary` (surface + `--border-control`), `quiet` (transparent), `destructive` (danger fill/outline + warning icon). `36px` desktop height, `44px` on touch breakpoints.
- **FormField & Select (`@radix-ui/react-select`):** Visible `<label>`, inline error text with icon, `4px` radius, `--border-control` (`>= 3:1` contrast).
- **Dialog & Drawer (`@radix-ui/react-dialog`):** Focus-trapped, `Esc` to close, backdrop scrim without heavy blur.
- **Tabs (`@radix-ui/react-tabs`), Toast (`@radix-ui/react-toast`), Tooltip (`@radix-ui/react-tooltip`), EmptyState:** Typographic empty state with single optional action; zero AI illustrations.

## 4. Do & Do Not
- **DO** format rupees with Indian grouping (`Rs 1,23,456.00`) and times in IST (`08:05 IST`).
- **DO** test every text/background pair (`>= 4.5:1`) and control border (`>= 3.0:1`) in both Light and Night themes.
- **DO NOT** use emojis, rainbow chart palettes, donut charts by default, or `window.alert()`.
- **DO NOT** bundle `/design-preview` into production builds (`import.meta.env.DEV` only).

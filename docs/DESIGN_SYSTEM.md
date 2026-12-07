# BriefReady Design System

BriefReady uses an editorial, paper-and-ink design system engineered for calm reading, crisp requirement contrast, and high-trust technical review.

---

## 1. Color Tokens

Defined in `frontend/src/app/globals.css` and `frontend/tailwind.config.ts`:

| Token | Hex | Role |
| --- | --- | --- |
| `--bg-canvas` / `paper` | `#F8F7F4` | Primary page canvas (warm alabaster) |
| `--bg-surface` / `surface` | `#FFFFFF` | Elevated editorial cards, modals, workspace panes |
| `--bg-subtle` / `subtle` | `#F1EFEA` | Recessed panels, segmented controls, code/offset chips |
| `--text-primary` / `ink` | `#14171A` | Primary headings and body copy (high contrast ≥ 15:1 on paper) |
| `--text-secondary` / `muted` | `#525B65` | Supporting descriptions and metadata (≥ 6.5:1 contrast) |
| `--border-hairline` / `hairline` | `#E4E1DA` | Structural 1px borders and table dividers |
| `--accent-primary` / `teal` | `#0F766E` | Primary actions, active navigation, focus rings |
| `--accent-hover` | `#115E59` | Hover state for primary buttons |
| **Confirmed (Emerald)** | `#047857` / `#ECFDF5` | Confirmed, grounded requirements |
| **Unclear (Amber)** | `#B45309` / `#FFFBEB` | Ambiguous phrasing needing clarification |
| **Disputed (Rose)** | `#BE123C` / `#FFF1F2` | Contradictory client statements |
| **Excluded (Slate)** | `#475569` / `#F1F5F9` | Explicitly out-of-scope requirements |
| **Missing (Indigo)** | `#4338CA` / `#EEF2FF` | Unmentioned project essentials |

---

## 2. Typography (2+1 System)

Loaded via `next/font/google` in `frontend/src/app/layout.tsx`:

- **Display (`font-display` — Fraunces):** Editorial headlines, section titles, and brief document headers (`text-wrap: balance`).
- **Body / UI (`font-sans` — Plus Jakarta Sans):** Navigation, buttons, forms, findings lists, and brief body copy (`15px–16px` readable editorial line height).
- **Data / Offsets (`font-mono` — JetBrains Mono):** Exact `[start–end]` character spans, Clarity Score readouts, character counters, and Markdown export preview (`tabular-nums`).

---

## 3. Core Component Primitives

All reusable primitives live in `frontend/src/components/ui/`:

| File | Exported Components | Purpose |
| --- | --- | --- |
| `primitives.tsx` | `Button`, `Input`, `Textarea`, `Select`, `StatusTag`, `ProgressBar`, `ErrorBanner`, `EmptyState`, `Tooltip` | Consistent form controls, semantic status tags, progress indicators, and empty/error states. |
| `Modal.tsx` | `Modal`, `ConfirmDialog` | Accessible ARIA modal dialogs with backdrop click, `Escape` close, and focus restoration. |
| `Toast.tsx` | `ToastRegion`, `ToastMessage` | Non-blocking `aria-live="polite"` notifications for copy, download, save, and reset feedback. |
| `Accordion.tsx` | `Accordion` | Flat hairline-separated collapsible sections for findings without nested card clutter. |
| `LoadingAnalysis.tsx` | `LoadingAnalysis` | Honest 6-stage deterministic analysis loading state. |

---

## 4. Layout, Spacing & Accessibility Standards

- **Top Bar Contract:** Strict 3-zone header (`BriefReady` single-line wordmark | 4 single-line links: `How It Works`, `Capabilities`, `Examples`, `Workspace` | 1 primary CTA) with `whitespace-nowrap` and mobile drawer/compact ergonomics.
- **Responsive Breakpoints:** Mobile-first single-column stacking (`<768px`), split evidence/workspace columns at `lg` (`1024px+`), max reading container `1200px` (`max-w-6xl`).
- **WCAG 2.2 AA Discipline:** Visible `:focus-visible` teal rings (`2px` solid + offset), semantic `<header>`, `<main>`, `<nav>`, `<section>`, `<button>` elements, keyboard-accessible evidence spans, and `@media (prefers-reduced-motion: reduce)` handling.

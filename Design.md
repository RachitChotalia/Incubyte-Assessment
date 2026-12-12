# FOYER — Design System, Motion Architecture & Elevation Spec (`design.md`)

> **Mission:** Elevate this live Event Discovery & Booking Platform into **FOYER**—an unforgettable, Awwwards-caliber **desktop-first cultural web application** that surpasses District, BookMyShow, and ThumpN in widescreen cinema presence, architectural typography, kinetic choreography, and booking precision.
>
> **Core Directive:** Surgical elevation, never a rebuild. Preserve 100% of existing product features, routes, API contracts, and security guarantees while raising visual and interactive craft to studio-flagship quality.

---

## 1. Non-Negotiable Engineering Guardrails

Preserve the existing codebase architecture completely:
- **Language & Build:** JavaScript ONLY (strictly **NO TypeScript**) + React + Vite + Tailwind CSS.
- **Data & Routing:** Keep React Router, Axios, and TanStack Query exactly as wired.
- **Backend & Security:** Keep all existing REST APIs, PostgreSQL data models/contracts, HTTP-only cookie JWT authentication, and CSRF protection untouched.
- **Hard Bans:**
  - Do NOT add or remove product features.
  - Do NOT alter backend API endpoints or request/response shapes.
  - Do NOT replace real backend data with mock or hardcoded data.
  - Do NOT break existing tests or leave console errors/warnings.
- Refactor frontend components only when it cleanly improves visual architecture, token reuse, motion quality, or maintainability.

---

## 2. Approved Elevation Stack & Performance Law

Install only these curated libraries (compatible with JavaScript + React + Vite + Tailwind):
1. **`motion`** (`import { motion, AnimatePresence, useScroll, useTransform, useMotionValue, useSpring } from "motion/react"`) — Primary React motion engine for spring physics, `layoutId` shared indicators, `<AnimatePresence>` route choreography, scroll-linked parallax, magnetic CTAs, and pointer tracking.
2. **`lenis`** (`lenis/react` + `lenis/dist/lenis.css`) — Silky, weighted inertial smooth scrolling on desktop (keep touch scrolling crisp and native).
3. **`gsap`** (`ScrollTrigger`) — Optional, strictly for scroll-pinned horizontal poster gallery scrubbing on desktop. **No-Conflict Rule:** Never animate the same DOM element with both GSAP and Motion; if GSAP is used, synchronize Lenis ticks cleanly with `ScrollTrigger.update`.
4. **`lucide-react`** — Crisp `1.5px`-stroke architectural iconography across every route.

### Performance & Accessibility Rules
- Animate GPU-composited properties only (`transform`, `opacity`, `clip-path`).
- Target locked 60fps across all transitions and scroll interactions.
- Clean up all `IntersectionObserver`, pointer, resize, Lenis, and GSAP instances on unmount.
- Respect `@media (prefers-reduced-motion: reduce)` globally across CSS and Motion (`<MotionConfig reducedMotion="user">`).

---

## 3. Locked Brand Identity: FOYER ("Widescreen Nocturnal Luxury")

**Creative Thesis:** Capture the physical tension of stepping into a grand cinema or concert hall foyer five minutes before the house lights dim—warm marquee tungsten light cutting across dark smoked-espresso stone, archival parchment typography, and museum-grade poster curation.

### 3.1 Font Loading (`index.html`)
Add to `index.html`:
```html
<link rel="preconnect" href="[https://fonts.googleapis.com](https://fonts.googleapis.com)">
<link rel="preconnect" href="[https://fonts.gstatic.com](https://fonts.gstatic.com)" crossorigin>
<link href="[https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap](https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap)" rel="stylesheet">
```

### 3.2 Typographic Roles & Hierarchy
- **Monumental Display (`--font-display`):** `Bricolage Grotesque` (`700–800`, `line-height: 0.92`, `letter-spacing: -0.04em`).
- **Editorial Serif Accent (`--font-serif`):** `Instrument Serif` (`400 Regular & Italic`) woven directly inline inside major headlines and featured event titles for unmistakable tension (e.g., **TONIGHT** *in the foyer*).
- **UI Body & Controls (`--font-sans`):** `Plus Jakarta Sans` (`400–600`).
- **Telemetry, Pricing, Dates & Seat Counts (`--font-mono`):** `IBM Plex Mono` (`400–500`) with `font-variant-numeric: tabular-nums`.
- **Wordmark:** `FOYER` set in `Bricolage Grotesque` (`font-extrabold`, uppercase, `tracking-[-0.04em]`) paired with a single `6px` Burnished Tungsten marquee dot (`#F09D2B`).

### 3.3 Core CSS Design Tokens (Global Stylesheet)
Wire these semantic CSS custom properties into the main stylesheet (and map them into `tailwind.config.js` if Tailwind v3, or `@theme` if Tailwind v4—inspect the repo first to match the installed version):

```css
:root {
  /* Surfaces */
  --bg-obsidian: #0C0B0A;           /* Smoked espresso charcoal — primary canvas */
  --bg-stage: #161412;              /* Warm architectural stone — elevated surfaces */
  --bg-elevated: #1F1C18;           /* Sticky docks, modals, hover rows, popovers */
  --bg-glass-nav: rgba(12, 11, 10, 0.78);

  /* Ink */
  --ink-primary: #F3EFE6;           /* Warm gallery parchment — primary text */
  --ink-secondary: #C6C0B4;         /* Body copy */
  --ink-muted: #A19A8E;             /* Warm limestone — labels & captions */

  /* Lines */
  --hairline: rgba(243, 239, 230, 0.10);
  --hairline-strong: rgba(243, 239, 230, 0.22);

  /* Signature Accent */
  --accent-tungsten: #F09D2B;       /* Burnished Tungsten — CTAs, live indicators, active states */
  --accent-tungsten-hover: #F7B14A;
  --accent-tungsten-ink: #0C0B0A;   /* High-contrast espresso ink on tungsten fills */

  /* Semantic Status (Editorial, Muted-Luxury Saturation) */
  --status-confirmed: #4ADE80;
  --status-warning: #F09D2B;
  --status-danger: #EF5350;

  /* Dynamic Stage Ambient Color (Updated via <canvas> poster sampler) */
  --stage-ambient-rgb: 240, 157, 43;

  /* Typography */
  --font-display: 'Bricolage Grotesque', sans-serif;
  --font-serif: 'Instrument Serif', serif;
  --font-sans: 'Plus Jakarta Sans', sans-serif;
  --font-mono: 'IBM Plex Mono', monospace;

  /* Motion */
  --ease-editorial: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-snappy: cubic-bezier(0.22, 1, 0.36, 1);
}

html, body {
  background-color: var(--bg-obsidian);
  color: var(--ink-primary);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

/* Architectural Matte Film Grain Overlay */
.foyer-grain::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 60;
  pointer-events: none;
  opacity: 0.028;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='[http://www.w3.org/2000/svg'%3E%3Cfilter](http://www.w3.org/2000/svg'%3E%3Cfilter) id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}
```

### 3.4 Hard Anti-Patterns (Instant Rejection If Present)
- NO generic SaaS templates, repetitive 3-column rounded card grids, or uniform section structures.
- NO Inter, Roboto, Arial, system default fonts, or Space Grotesk.
- NO purple/indigo/blue tech gradients, Tailwind `slate-900` dark-mode clichés, or neon glow abuse.
- NO heavy frosted-glass blobs everywhere or gratuitous idle floating/bouncing animations.
- NO flat `#000000` voids or sterile `#FFFFFF` text blocks.
- NO mobile-app chrome (bottom tab bars, cramped phone drawers) bleeding onto desktop viewports.

---

## 4. Motion Language & Atmospheric Materiality

### 4.1 Motion Tokens (Shared JS Module, e.g. `src/lib/motion.js`)
Standardize every animation around three intentional feels:
- **Editorial Reveal:** `ease: [0.16, 1, 0.3, 1]`, `duration: 0.75` (headline masks, curtain wipes, poster unveils).
- **Snappy UI Spring:** `type: "spring"`, `stiffness: 420`, `damping: 34`, `mass: 0.8` (tab `layoutId` pills, hover shifts, filter chips).
- **Weighted Physics Spring:** `type: "spring"`, `stiffness: 180`, `damping: 26`, `mass: 1` (cursor-following poster preview, 3D ticket tilt, magnetic CTA).

### 4.2 Signature Interactive Primitives
1. **Living Ambient Marquee Lighting:** Create a lightweight CORS-safe `<canvas>` utility that samples the dominant warm/accent RGB from the active hero or event poster (gracefully falling back to `240, 157, 43` if cross-origin prevents pixel reads). Smoothly transition `--stage-ambient-rgb` to cast subtle atmospheric lighting behind the Hero Stage and Event Details header.
2. **Pointer-Reactive Surface Sheen:** Track pointer `--mx` and `--my` on featured cards and docks to illuminate subtle brushed-metal radial border highlights on hover.
3. **Magnetic Tungsten CTA:** Primary booking buttons apply subtle cursor attraction (`±6px` max displacement), a dual-layer split-text vertical roll inside an `overflow-hidden` mask on hover, and tactile press compression (`active:scale-[0.98]`).
4. **Route Choreography:** Wrap routes cleanly in `<AnimatePresence mode="wait">` with a fast, subtle editorial curtain/lift transition (`~240ms`), zero layout jump, and scroll reset via Lenis on navigation.

---

## 5. Landmark Widescreen Hero & Five-Act Homepage Choreography

Optimize the homepage for widescreen desktop (`1440×900` and `1280×800` laptops—zero above-the-fold clipping) while adapting cleanly down to tablet and mobile. **Adjacent sections must never repeat the same layout grammar.**

### Act I — The FOYER Cinema Stage (`100vh` Landmark Hero)
Design a hero landing experience people remember for years:
- **Opening Curtain Aperture:** On initial session load, a razor-sharp `0.65s` architectural clip-path shutter lifts cleanly onto the live stage (skip via `sessionStorage` on repeat visits so navigation stays instant).
- **Interactive Full-Bleed Marquee Stage:** Showcase the top 3–4 real featured events from the backend. Switching events—via a sleek architectural bottom index rail with hairline progress bars or left/right keyboard arrows—triggers a **directional `clip-path` curtain wipe** paired with a slow cinematic Ken Burns settle (`scale: 1.08 -> 1.0`) as `--stage-ambient-rgb` shifts to match the artwork.
- **Masked Split-Voice Kinetic Headline:** Monumental typography (`clamp(3.25rem, 7vw, 7.25rem)`) rises line-by-line out of `overflow-hidden` masks, mixing bold `Bricolage Grotesque` with italic `Instrument Serif`.
- **Scroll-Driven Depth Exit (`useScroll` + `useTransform`):** Scrolling down gently scales and dims the cinema backdrop while lifting foreground typography and `IBM Plex Mono` telemetry with calibrated parallax into Act II.
- **Floating Top Command Nav:** Transparent-to-obsidian scrolled header featuring the `FOYER` wordmark, spring-sliding `layoutId` active route underline, instant Quick Search trigger (`/` or `Cmd/Ctrl + K`), and user/admin menu.

### Act II — Curated Spotlight (Widescreen 7/5 Asymmetric Spread)
- Left (`7 cols`): Towering `4:5` uncropped gallery poster unveiled via scroll-triggered clip-path mask.
- Right (`5 cols`): Hairline-divided editorial index of 3–4 curated backend picks. Hovering or focusing any row cross-wipes the left poster and updates live venue/date/price metadata seamlessly.

### Act III — The Poster Wall (Horizontal Filmstrip on Desktop / Snap-Scroll on Mobile)
- Uncropped `3:4` gig/cinema posters indexed (`01`, `02`, `03`) gliding horizontally with subtle internal image parallax inside clipped frames, zero heavy bordered boxes, and crisp `IBM Plex Mono` date/venue/price footers.

### Act IV — Architectural Category Directory
- Full-width typographic category rows separated by `1px` hairlines (never generic rounded pill grids). Hovering shifts row contrast, illuminates a tungsten live dot, displays live event count in monospace, and slides an editorial arrow cue.

### Act V — The Live Programme Ledger (with Cursor-Following Poster Preview)
- Razor-sharp Swiss multi-column timetable: `DATE & TIME` | `EVENT & VENUE` | `AVAILABILITY` | `PRICE` | `RESERVE`.
- On desktop, gliding the pointer across rows reveals a spring-damped floating poster preview (`useMotionValue` + `useSpring`) tracking effortlessly beside the cursor.

---

## 6. Full-Application Page Specifications (Desktop-First Parity)

Every existing route must feel unmistakably built by the exact same studio as the Homepage:

### 6.1 Event Discovery & Search
- Precision desktop search bar (`/` keyboard focus shortcut, `Esc` clear) + sticky horizontal filter ribbon (category, city/venue, date, price, sort) with spring-animated active filter chips and one-click clear.
- Uncropped responsive 3–4 column poster gallery with staggered scroll reveals and high-contrast availability badges.
- Art-directed empty state with direct filter-reset action.

### 6.2 Event Details (Widescreen Split Architecture)
- Full-bleed atmospheric backdrop header bathed in dynamic ambient poster lighting (`--stage-ambient-rgb`), paired with crisp poster framing and monumental title hierarchy.
- Balanced two-column desktop body:
  - **Left Column:** Editorial description, schedule/timings, venue architecture details, lineup/highlights.
  - **Right Column:** Persistent **sticky Booking Dock** (`--bg-elevated`, `1px` hairline border) with live seat capacity bar, monospace pricing breakdown, urgency indicator (`SELLING FAST`, `SOLD OUT`), and magnetic Tungsten booking CTA.

### 6.3 Booking & Checkout Flow (Two-Column Precision)
- **Left Column:** Tactile ticket tier cards (radio-style hairline selection with tungsten active edge) and crisp quantity steppers.
- **Right Column:** Sticky itemized architectural receipt in `IBM Plex Mono` featuring **animated rolling odometer digits** whenever quantities or totals change, real-time availability validation, and unmistakable loading, confirmation, and error-recovery states.

### 6.4 User Account & 3D Theatre-Pass Ticket Wallet
- Editorial profile header and clean tabbed booking history (`Upcoming`, `Past`, `Cancelled`) with `layoutId` active underline.
- **Showpiece Digital Ticket Wallet:** Render each booking as a **horizontal physical theatre/boarding stub** on desktop (gracefully stacking vertically on mobile):
  - Pure-CSS semicircular die-cut ticket notches on top/bottom (or left/right) edges.
  - Dashed tear-off perforation separating event metadata from the QR/entry code stub.
  - Bold typographic status stamps (`CONFIRMED`, `UPCOMING`, `CANCELLED`).
  - On desktop hover: spring-damped **3D perspective tilt** (`rotateX`/`rotateY` clamped to `±5deg`) coupled with a cursor-reactive **Burnished Tungsten foil sheen**.

### 6.5 Admin Dashboard (Desktop Operational Command Center)
- Exact same smoked-espresso, parchment, hairline, and Burnished Tungsten DNA—never revert to generic light/dark admin templates.
- Animated `IBM Plex Mono` KPI metric strip (total events, active bookings, revenue/capacity).
- Scannable multi-column event management table with visual capacity-fill progress bars, quick filters, and clear status badges.
- Structured two-column event create/edit forms with clean section headers, inline validation feedback, preview thumbnails, and refined toast confirmations.

---

## 7. Interaction Craft, States & Responsive Support

- **All Interactive States:** Explicit `hover`, `focus-visible` (high-contrast `2px` Burnished Tungsten ring with offset), `active:scale-[0.98]`, and `disabled` styles on every button, link, input, and card.
- **Architectural Skeleton Loaders:** Custom shimmer silhouettes matching posters, ledger rows, sticky docks, and horizontal ticket stubs—never generic centered spinning circles.
- **Empty & Error States:** Thoughtful editorial typography with direct recovery buttons (retry query, reset filters, browse events).
- **Toast System:** Token-aligned animated notifications (`--bg-elevated`, `1px` hairline, left tungsten/status accent bar) for booking confirmations, auth events, and admin CRUD mutations.
- **Keyboard Ergonomics:** `/` focuses search, `Esc` dismisses modals/menus, full keyboard tabbing across filters and forms.
- **Clean Responsive Collapse:** Desktop (`1440×900` and `1280×800`) is the flagship canvas; Tablet (`768px`) and Mobile (`390px`) must collapse cleanly with zero horizontal overflow, readable fluid typography, slide-over nav menu, and accessible stacked booking actions.

---

## 8. Chapter-by-Chapter Execution Protocol

Execute strictly one chapter at a time. Never skip ahead.

1. **Chapter 1 — Full Audit & FOYER Blueprint (NO CODE EDITS):**
   - Inspect all frontend pages, routes, components, hooks, CSS, Tailwind config, and tests.
   - Deliver: (a) Unfiltered visual/UX critique, (b) Exact FOYER token/font/library integration plan, (c) File-level roadmap.
   - **STOP and wait for approval before modifying any code.**

2. **Chapter 2 — Design System, Motion Engine & Landmark Homepage:**
   - Install approved libraries (`motion`, `lenis`, `lucide-react`, plus `gsap` only if needed for Act III).
   - Configure fonts, global FOYER CSS tokens, grain overlay, ambient color sampler, shared motion primitives, navigation, and the complete Five-Act Homepage.

3. **Chapter 3 — Live Visual & Motion Proof (Homepage Only):**
   - Run the actual application and visually inspect live rendered pixels via browser inspection/screenshots at **Desktop (`1440×900`)**, **Laptop (`1280×800`)**, and **Mobile (`390px`)**—never evaluate solely from source code.
   - Audit against the **Brutal Rejection Gate** below, fix every weakness immediately, and present visual proof.
   - **STOP and wait for explicit permission before modifying any other route.**

4. **Chapter 4+ — Remaining Routes (One Flow per Chapter):**
   - Chapter 4: Event Discovery & Search
   - Chapter 5: Event Details & Sticky Booking Dock
   - Chapter 6: Booking & Checkout Flow
   - Chapter 7: User Account & 3D Theatre-Pass Ticket Wallet
   - Chapter 8: Admin Dashboard
   - Maintain airtight FOYER visual and motion consistency across every chapter.

5. **Post-Chapter Regression Gate (Mandatory After Every Chapter):**
   - Visual inspection at `1440×900`, `1280×800`, and `390px`.
   - Functional check of all live API requests, auth/CSRF cookies, filters, forms, and mutations.
   - Verify 60fps animation smoothness, zero console errors/warnings, and passing existing tests.

---

## 9. Brutal Visual Rejection Gate (Self-Audit Before Presenting Any Chapter)

Inspect the **live rendered application** as an Awwwards jury member and Staff Frontend Engineer. Reject and iterate immediately if ANY item fails:
1. **The 5-Year Memory Test:** Does the widescreen FOYER hero stop you cold like an iconic cultural venue—or does it feel like another dark Tailwind template?
2. **Above-the-Fold Framing:** On a `1280×800` laptop, are the hero headline, venue metadata, primary CTA, and marquee switcher cleanly visible without cramped overlap or awkward vertical clipping?
3. **Kinetic Gravity:** Do transitions, hover previews, magnetic CTAs, and Lenis scrolling feel weighted, deliberate, and locked at 60fps?
4. **Zero Repetition:** Does every homepage act introduce a distinct editorial layout anchored by poster photography?
5. **Cross-App Cohesion:** Does the Admin Dashboard feel unmistakably crafted by the exact same studio as the Homepage?
6. **Production Integrity:** Zero layout shift, zero horizontal overflow on mobile, zero broken images, zero dead controls, zero console errors.

Never settle for superficial CSS tweaks. Iterate relentlessly on any weak screen until people genuinely cannot take their eyes off it.
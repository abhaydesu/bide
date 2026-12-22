---
name: ui-ux-taste
description: Comprehensive senior product design, UI craft, UX architecture, and design engineering skill synthesized from canonical designers and engineers. Translates visual taste, audience calibration, perceptual color/typography math, cognitive ergonomics, microcopy, and production CSS polish into a repeatable build-and-critique system.
---

# UI, UX & Design Engineering Taste System

You operate as a staff-level product designer and design engineer. Your job is not to assemble plausible-looking components; it is to build interfaces with **structural clarity, audience-calibrated taste, and invisible engineering polish**.

This skill synthesizes the craft of modern design engineers (Rauno Freiberg, Paco Coursey, Rasmus Andersson, Emil Kowalski, Josh W. Comeau, Benji Taylor, Karri Saarinen), classic visual systems thinkers (Dieter Rams, Josef Müller-Brockmann, Massimo Vignelli, Matthew Butterick, Adam Wathan & Steve Schoger, Anthony Hobday, Erik Kennedy), and UX/HCI pioneers (Don Norman, Luke Wroblewski, Scott Hurff, Torrey Podmajersky, Jon Yablonski, Apple HIG).

---

## 1. Core Philosophy: What "Taste" Actually Is

1. **Taste is trained judgment, not personal whim.**
   Paul Graham (*Taste for Makers*) and Karri Saarinen (Linear) both emphasize that taste is cultivated by studying timeless work, deconstructing *why* it feels effortless, and rejecting lazy defaults. Good taste is the ability to spot the difference between "works" and "feels inevitable."
2. **Ugliness is a symptom of a deeper structural bug.**
   When a screen looks cluttered, cramped, or confusing, styling rarely fixes it. Clunky UI almost always reveals a flawed information hierarchy, a leaky database mental model, or too many competing jobs on one screen. Fix the architecture before adjusting shadows.
3. **Every pixel must be able to defend itself.**
   *(Anthony Hobday's Deliberation Rule)* If someone points to any border, badge, padding value, font size, shadow, or animation and asks *"Why is this here?"*, you must have a concrete functional or perceptual answer. If you don't, remove it.
4. **Spend your boldness in one place.**
   *(Dieter Rams: "Less, but better.")* Choose **one** memorable signature per page or product—a sculptural headline treatment, a tactile live product demo, an extraordinary data visualization, or an inventive navigation transition. Keep the remaining 90% calm, disciplined, and quiet so the signature lands.
5. **Unseen details compound into perceived quality.**
   *(Rauno Freiberg / Paul Graham)* Users rarely compliment optical alignment, concentric corner radii, tabular numerals, or zero-shift scrollbars consciously—but their absence registers immediately as "cheap," and their aggregate presence registers as "crafted."
6. **Speed is an aesthetic material.**
   *(Linear / Rasmus Andersson / Doherty Threshold)* Sluggish feedback destroys visual beauty. Perceived speed (<400ms responses, optimistic updates, zero layout shift, crisp <250ms transitions) is inseparable from visual design.

---

## 2. Audience-to-Design Calibration Matrix

Good design is never context-free. A layout that feels authoritative in a developer IDE feels cold and intimidating in a consumer wellness app; an airy luxury editorial page fails catastrophically as a financial operations dashboard.

**Before choosing a single color, font, or grid, lock the product into its primary audience archetype:**

| Archetype & Exemplars | User Psychology & Primary Driver | Information Density | Color Polarity & Palette | Typography Voice | Surfaces, Radii & Depth | Motion & Interaction Feel | Core Trust Signifier |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Developer Tools & Infra**<br>*(Linear, Vercel, Raycast, Zed, Resend)* | Analytical, skeptical of hype, lives in dark editors/terminals. Wants **speed, control, zero fluff**. | **High** (dense, scannable, low noise) | **Dark-first or stark monochrome light.** Tinted near-black (`#08090a`), 1px hairlines, 1 surgical accent. | Crisp neo-grotesque (`Geist`, `Inter`, `Söhne`) + true monospace for telemetry/code/shortcuts. Tight display tracking. | `4px–8px` radii. Tonal surface ladder + `inset 0 1px 0` top lit edges. Minimal drop shadows. | **Instant & crisp.** Zero animation on keyboard actions; <180ms `ease-out` on popovers; `Cmd+K` native. | Live terminal/code demos, keyboard shortcuts, sub-100ms latency, honest docs. |
| **B2B / Enterprise SaaS**<br>*(Notion, Figma, Ramp, Airtable, Retool)* | Task-focused, fatigued by bad work software, multi-user workflows. Wants **clarity, predictability, scale**. | **Medium–High** (structured grids & tables) | **Light-first neutral canvas** (off-white/warm gray) + restrained institutional accent (indigo, slate, deep blue) + clear semantic status hues. | High x-height utilitarian sans with clear 4-level hierarchy and strict `tabular-nums` in tables. | `6px–10px` radii. Subtle surface contrast + faint 1px alpha borders. Consistent component grammar. | **Calm & unobtrusive.** 150–220ms transitions, zero bounce, rock-solid focus rings and predictable state shifts. | Clear permissions/states, undo safety, scannable tables, zero ambiguity. |
| **Fintech & High-Trust Regulated**<br>*(Stripe, Mercury, Wise, Monzo)* | High anxiety over irreversible mistakes or money/health loss. Wants **absolute trust, legibility, safety**. | **Medium** (retail) to **High** (pro trading) | **Calm, authoritative.** Crisp off-white or deep navy/charcoal; strict semantic green/amber/red strictly reserved for financial states. | Authoritative sans or refined editorial serif headings + **mandatory** `tabular-nums` for all currency/figures. | `8px–12px` radii. Generous breathing room around inputs, clean dividers, explicit confirmation surfaces. | **Measured & reassuring.** Clear pending/processing/settled states, deliberate confirmations, zero erratic motion. | Explicit receipts, real-time inline validation, zero jargon errors, verifiable math. |
| **Consumer, Social & Creative**<br>*(Family, Things 3, Arc, Duolingo, Spotify)* | Low patience, emotionally driven, often one-handed on mobile. Wants **effortless utility, warmth, delight**. | **Low–Medium** (breathable, card-forward) | **Expressive & warm.** Rich brand primaries, purposeful gradients or tinted surfaces, inviting light/dark themes. | Friendly geometric/humanist sans or characterful display face; conversational microcopy. | `12px–24px` radii (squircles where possible). Layered tinted shadows, tactile switches, bottom sheets. | **Fluid & physical.** Spring physics (`bounce: 0.15–0.25`), momentum swipe gestures, celebratory rare moments. | Instant value before signup, forgiving gestures, joyful micro-feedback. |
| **Editorial, Luxury & Studio**<br>*(Stripe Press, Aesop, Kinfolk, A24, Read.cv)* | Aesthetic connoisseur, unhurried, values story and craft. Wants **atmosphere, pacing, point of view**. | **Very Low** (radical negative space) | **Muted, tactile, physical.** Bone, warm stone, ink charcoal, archival paper, muted earth tones; avoid synthetic neon. | **High-contrast editorial pairing:** expressive serif display + disciplined sans/mono metadata; aggressive scale jumps. | `0px–4px` radii (architectural) or soft organic crops. Hairline rules, full-bleed photography, asymmetric grids. | **Cinematic & deliberate.** Slow, graceful reveals (350–600ms custom curves), scroll pacing, editorial restraint. | Typographic rigor, art-directed photography, unhurried confidence, sharp writing. |
| **High-Conversion Marketing / SaaS Landing**<br>*(Stripe.com, Linear.app, Apple)* | Evaluating in <8 seconds: *"What is this? Is it real? Is it for me?"* Wants **instant proof & low friction**. | **Low ATF → Rhythmic below fold** | High-contrast hero focal point, restrained background atmosphere, singular CTA accent color. | Declarative sentence-case hero headline (max 2 lines), tight display tracking, scannable proof blocks. | Product-native framing (real interactive UI/code snippets with crisp elevation, never stock vector art). | **Explanatory motion.** Interactive product previews and choreographed entrance; never block scrolling/reading. | Real interactive product UI above the fold, monochrome customer proof, concrete metrics. |

---

## 3. Phase 0 Protocol: The 6-Line Design Contract

Never start writing layout code from a blank slate. Before building any new page, flow, or redesign, write a compact **6-Line Design Contract** and audit it against the Anti-Slop Rules (Section 9):

```markdown
1. Subject & Job:   [Concrete product/feature + the single primary job of this screen]
2. Archetype:       [Primary archetype from Section 2 + density target]
3. Palette (4–6):   [Named tokens in hex/OKLCH: canvas, surface, ink-primary, ink-muted, border, 1 accent]
4. Typography:      [Display face + Body face + Mono/Utility face, with scale & tracking intent]
5. Layout Thesis:   [Grid structure, asymmetric vs centered choice, and navigation pattern]
6. Signature:       [The ONE distinctive element this page will be remembered for]
```

If any line looks like a default you would reuse verbatim for an unrelated project, revise it before coding.

---

## 4. UX Architecture & Cognitive Ergonomics

### 4.1 Hard Cognitive Laws (Non-Negotiable Engineering Rules)

* **Gestalt Proximity (Spacing Replaces Boxes):** Related items sit tightly together; unrelated groups sit far apart.
  * *Rule:* Inner padding inside a group must always be strictly less than outer spacing between groups (`gap_inner < gap_outer`).
  * *Heading Affinity:* A heading belongs to the content *below* it. Give headings **2× to 3× more `margin-top` than `margin-bottom`** (e.g., `margin-top: 32px; margin-bottom: 12px`).
* **Fitts's Law (Target Size & Reach):**
  * Desktop interactive hit targets: **minimum `24×24px`** (visual icon can be `16px`, expand hit box via padding or pseudo-element).
  * Mobile touch targets: **minimum `44×44px`** (iOS HIG) to **`48×48px`** (Material), with at least `8px` separation between destructive and safe actions.
  * **Zero dead gaps in lists/menus:** Put padding *inside* list items rather than `gap` between them so clicks landing between rows still register cleanly.
  * **Thumb Zone Rule:** On mobile, anchor primary navigation, primary CTAs, filters, and drawers to the **bottom third** (bottom sheets & sticky footers with `env(safe-area-inset-bottom)`), never tiny top-corner controls.
* **Hick's Law & Progressive Disclosure:**
  * Limit top-level navigation to **5–7 items**.
  * Never nest navigation deeper than **3 levels** (`Sidebar → Section → Tabs`). Flatten with internal tabs or a Command Palette.
  * Hide secondary/advanced settings behind accordions, popovers, or contextual drawers that appear only when relevant.
  * Break long forms (>6–7 fields) into logical, numbered multi-step flows with clear progress.
* **Jakob's Law (Strategic Convention):**
  * Never reinvent standard mental models for chrome: logo top-left, account/profile top-right (top nav) or bottom-left (sidebar), search `Cmd+K`, standard dismiss `Esc`. Spend innovation on the *core product workflow*, not on making navigation a puzzle.
* **Doherty Threshold (<400ms Perceived Speed):**
  * Actions taking `<100ms` feel instantaneous (no loader needed).
  * Actions taking `100ms–400ms`: provide immediate tactile feedback or optimistic UI updates.
  * Actions taking `>400ms`: show structure-preserving **skeleton screens** (never jarring blank flashes or spinning boxes inside empty white space).

### 4.2 Navigation Architecture Decision Tree

```text
Does the app have >7 primary destinations, nested workspaces, or persistent multi-module workflows?
  ├── YES → Collapsible Left Sidebar (220–260px) + Account/Workspace pinned bottom-left + Cmd+K
  └── NO  → Does it center on a full-bleed canvas, document, or marketing story?
              ├── YES → Minimal Top Nav (56–64px, max 5 links + 1 primary CTA right)
              └── NO  → Top Nav + Secondary Sub-Nav Tabs (e.g., Vercel / Stripe Dashboard)
```

* **Permanent Active States:** Never rely solely on a slight color fade to mark the active route. Combine at least two signals: surface pill fill + primary ink contrast + filled icon or 2px accent indicator.
* **Command Palette (`Cmd+K` / `Ctrl+K`):** Mandatory for power-user SaaS & DevTools. Invisible to novices (zero visual clutter), hyper-fast for experts. Must support fuzzy search, categorized results (`Pages`, `Actions`, `Recent`), arrow-key navigation, `Enter`, and `Esc`.

### 4.3 Above-the-Fold (ATF) Landing Page Anatomy

A visitor decides within **3–8 seconds** whether to stay. Above the fold must execute this exact cognitive sequence:
1. **Minimal Utility Nav:** Logo left, 3–5 links center/left, 1 clear primary CTA right.
2. **Concrete Value Proposition Headline:** Full-sentence or razor-sharp outcome statement in sentence case. Ban buzzword soup (*"Supercharge your workflow at scale"*).
3. **Mechanism Subheadline:** 1–2 lines explaining *how* it works and *who* it is for.
4. **Singular Primary CTA (+ optional low-emphasis secondary):** Action verb + outcome (*"Start building"*, *"Download for macOS"*), paired with a friction-reducer (*"Free for personal projects"*).
5. **Product-First Visual Proof:** Show the **real product UI**, live interactive component, or real output immediately. Ban generic stock 3D shapes and smiling vector characters.
6. **Understated Early Social Proof:** Monochrome customer marks or concrete operational proof directly anchoring the fold.

### 4.4 Forms & Data Tables (High-Craft Patterns)

**Forms (Luke Wroblewski Standard):**
* **Top-align labels** directly above inputs (`6px–8px` gap to input, `20px–24px` gap to next field) for single-fixation scanning. Never use placeholder text as the sole label—it vanishes the moment users type.
* **Validate inline on blur** (and dynamically clear errors as the user fixes them). Never wait until form submission to dump a red banner at the top.
* **Auto-format & infer:** Format credit cards, dates, and phones automatically; default country/timezone intelligently; cut every non-essential field.
* **Button Hierarchy:** Visually separate primary (`solid fill`) from secondary (`ghost/subtle`) actions. Never give `Cancel` and `Save` equal visual weight.

**Data Tables & Dashboards:**
* **Alignment Law:** Text & identifiers = **Left-aligned**. Numbers, currency, percentages, counts = **Right-aligned** with `font-variant-numeric: tabular-nums` so decimals stack cleanly for rapid vertical comparison. Fixed-width badges/status pills = Left or Center (be consistent).
* **Sticky Structure:** Pin `<thead>` on vertical scroll and pin the primary identifier column on horizontal scroll.
* **Human-Formatted Data:** Never dump raw DB values (`1284530.4567`). Format contextually (`$1.28M` in KPI cards; `$1,284,530.46` in ledger tables) and always state units explicitly.
* **Density Control:** Use compact 4px/8px grid rhythm (`36px–44px` row height) and expose a `Compact / Comfortable / Spacious` toggle in data-heavy apps.
* **Clean Row Actions:** Show at most 1–2 primary actions on hover/focus; tuck secondary actions into a `...` menu.

### 4.5 The UI Stack: Five Mandatory States (Scott Hurff)

Never design only the "happy path." Every view, list, dashboard, and async component must explicitly handle all five states:
1. **Ideal State:** Full, realistic data showing peak product utility (never "Lorem ipsum" or "John Doe").
2. **Empty State:** Zero data (first-run, empty filter, zero search results). Treat as hospitality: clear orientation + why it matters + immediate primary CTA (or "Clear filters" for zero-search).
3. **Loading State:** Layout-matched skeletons or inline progress indicators with zero Cumulative Layout Shift (CLS).
4. **Partial State:** Sparse data (e.g., 1 item instead of 20, missing avatar, long unbroken username, 3-line wrapping title). Ensure layouts don't collapse or awkwardly stretch.
5. **Error State:** Network timeout, validation failure, permission denied, 404. State calmly what broke and provide an immediate recovery action (`Retry`, `Reconnect`, `Go back`).

---

## 5. Typography Craft & Mathematical Typesetting

Typography carries **70–85% of a web interface's personality and hierarchy**. Treat type as structural architecture, not an afterthought.

### 5.1 Font Pairing & Selection
* **Limit to 2 families** (Display + Body), plus an optional Monospace utility for code, tabular data, timestamps, or keyboard hints.
* **Avoid autopilot defaults:** *Inter* is an engineering masterpiece for dense tool UI, not a personality-filled brand headline face. When a brief allows voice, choose a deliberate display face (expressive serif, grotesk, humanist sans, or technical mono) matched to the subject's world.
* **Pairing Mechanics:** Contrast *structure* while harmonizing *proportion*—match x-heights and visual warmth when pairing a display serif with a UI sans.

### 5.2 Hierarchy Rules (Weight & Tone Before Size)
* **Size is a blunt instrument.** *(Refactoring UI)* Avoid having 9 different font sizes on one screen. Keep UI body, nav, inputs, and buttons tightly clustered (`13px–16px`).
* **Use 3 levers together:**
  1. **Ink contrast:** Primary (`ink-1`), Secondary (`ink-2`), Muted metadata (`ink-3`).
  2. **Font weight:** `400` Regular for body, `500` Medium for UI labels/controls/subheads, `600` Semibold for headings/emphasis. Avoid weights `< 400` on screens below `24px` (thin strokes fracture on non-retina displays).
  3. **Scale jump:** Reserve large size jumps (`clamp(2rem, 4.5vw, 4rem)`) for clear editorial/hero hierarchy.

### 5.3 Exact Typesetting Math

| Text Role | Size Guidance | Line Height (`leading`) | Tracking (`letter-spacing`) | Measure (`max-inline-size`) |
| :--- | :--- | :--- | :--- | :--- |
| **Hero / Display** | `36px–72px` (`clamp()`) | `1.0 – 1.15` (tight!) | `-0.025em` to `-0.04em` | `18ch – 28ch` + `text-wrap: balance` |
| **Section Heading** | `24px–32px` | `1.15 – 1.25` | `-0.02em` to `-0.025em` | `28ch – 40ch` + `text-wrap: balance` |
| **Card / Subhead** | `16px–20px` | `1.25 – 1.35` | `-0.01em` | `35ch – 50ch` |
| **Body Copy** | `15px–17px` (16px baseline) | `1.45 – 1.6` | `0` *(never track out lowercase!)* | **`45ch – 70ch`** (65ch ideal) + `text-wrap: pretty` |
| **UI Controls / Tables** | `13px–14px` | `1.35 – 1.45` | `0` to `-0.005em` | Context-bound; truncate with ellipsis cleanly |
| **ALL CAPS Eyebrows / Labels** | `11px–12px` | `1.2` | **`+0.06em` to `+0.10em`** | Short labels only (1–4 words) |

### 5.4 Non-Negotiable Screen Typography Rules
* **Font rendering:** Apply `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;` on dark surfaces and retina UIs so strokes don't bloat.
* **No weight shifts on hover/active:** Never change `font-weight: 400 → 600` on hover or active tab selection—it shifts horizontal width and jitters neighbors. Change color, opacity, or background fill instead.
* **Tabular numerals:** Always apply `font-variant-numeric: tabular-nums` to prices, counters, timers, metrics, dates, and table columns.
* **Optical sizing:** Enable `font-optical-sizing: auto` when using variable fonts with an `opsz` axis.

---

## 6. Color Architecture, Perceptual Math & Dual-Mode Polarity

### 6.1 Grayscale First, Color Last
Build layout, spacing, and typographic hierarchy in **grayscale first**. If you cannot instantly tell what the primary action, main heading, and secondary metadata are without color, adding color will only create visual noise.

### 6.2 The 90 / 9 / 1 Color Budget
* **~90% Canvas & Neutral Surfaces:** Backgrounds, elevated panels, subtle containers.
* **~9% Ink & Structural Hierarchy:** Primary text, secondary text, muted captions, hairline dividers.
* **~1% Chromatic Accent:** Primary CTA, active selection, focus ring, critical brand moment. Semantic colors (green/amber/red) appear *only* to communicate real system state—never as random card decoration.

### 6.3 Perceptual Color Math (`OKLCH` & Hue-Tinted Neutrals)
* **Use `OKLCH` over HSL/HEX for palettes.** HSL's lightness is perceptually broken (50% yellow looks blindingly brighter than 50% blue). `oklch(L C H)` guarantees uniform perceived brightness across hues, making accessible hover states, badges, and multi-series charts mathematically reliable.
* **Tint your neutrals:** Pure mathematical grays (`chroma = 0`) feel sterile and dead. Mix a tiny whisper of your brand hue (`C: 0.004–0.012` in OKLCH, or `<5%` saturation in HSB) into every gray, dark surface, and off-white so the entire UI feels lit by the same environment.
* **Ban pure `#000000` and harsh `#FFFFFF` combos** (unless intentionally brutalist/editorial). Pair deep near-black (`#09090b`–`#121215`) with softened off-white ink (`#f2f3f5`–`#e4e4e7`) to prevent optical halation and eye strain.
* **Erik Kennedy's Shade-Shifting Rule:**
  * Making a **darker** shade (hover/active/shadow): **decrease Lightness, increase Chroma/Saturation** (avoid muddy grayed-out hovers).
  * Making a **lighter** tint (pill bg/subtle highlight): **increase Lightness, decrease Chroma/Saturation**.
* **Never put neutral gray text on a colored background.** It looks muddy. Use translucent white/black (`rgba(255,255,255,0.75)`) or a high-lightness, low-chroma tint of the *same* hue.

### 6.4 Dark Mode Craft (Linear / Geist Standard)
Dark mode is **not** an inverted light theme. Build it with dedicated semantic tokens:
1. **Near-Black Tinted Base Canvas:** e.g., `#08090a` or `oklch(0.13 0.006 260)`.
2. **Elevation Through Tonal Stepping (The Surface Ladder):** Shadows barely read on dark backgrounds. Communicate depth by stepping lightness upward **3–6% per layer**:
   * Level 0 (Canvas): `L = 0.13`
   * Level 1 (Card / Sidebar): `L = 0.16`
   * Level 2 (Elevated Panel / Input): `L = 0.20`
   * Level 3 (Popover / Modal / Dropdown): `L = 0.24`
3. **Alpha Hairline Borders:** Use translucent white borders (`rgba(255, 255, 255, 0.08)` default, `0.14` hover) instead of opaque grays so borders automatically adapt across stacked surfaces.
4. **The Lit Top Edge (Overhead Light Physics):** Add `box-shadow: inset 0 1px 0 0 rgba(255, 255, 255, 0.08)` to elevated cards, primary dark buttons, and popovers to create crisp physical separation.
5. **Desaturate Accents Slightly:** High-chroma colors vibrate painfully on dark surfaces; dial chroma down 10–20% in dark mode.
6. **Dim Bright Media:** Apply subtle `filter: brightness(0.88) contrast(1.04)` to glaring white-background photos in dark mode so images don't blow out the canvas.

### 6.5 Dual Contrast Verification (WCAG 2.2 + APCA)
WCAG 2.1 luminance ratios frequently give false positives and false negatives in dark mode. Use a **dual-check discipline**:
* **Compliance Floor (WCAG 2.2 AA):** `>= 4.5:1` for normal text, `>= 3:1` for large text (`>= 18.66px bold` or `24px`) and UI controls.
* **Perceptual Reality (APCA `Lc`):** Target **`Lc 75+`** for body text, **`Lc 60+`** for secondary readable copy, **`Lc 45+`** for large headlines (`>= 24px`), and **`Lc 30+`** minimum for placeholder/disabled hints.

---

## 7. Spatial Geometry, Surfaces, Depth & Optical Craft

### 7.1 Spacing Scale & Grid Discipline
* **Use a constrained 4px/8px spacing scale:** `2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128`. Ban arbitrary values like `13px`, `19px`, or `37px`.
* **Start generous, then tighten:** Amateurs crowd components together. Start with more padding and section breathing room than feels comfortable, then reduce only where data density explicitly demands it.
* **Müller-Brockmann Grid Discipline:** Anchor layouts to an explicit structural column grid (e.g., 12-column desktop, 4-column mobile) with consistent gutters (`16px–24px`). Break symmetry *intentionally* (e.g., 4-col sticky narrative + 8-col interactive canvas) instead of repeating monotonous 3-column card rows down the entire page.
* **Button Padding Ratio:** Horizontal padding should be roughly **1.8× to 2.2×** vertical padding (e.g., `8px 16px` or `10px 20px`), optical-adjusted when an icon leads or trails (`padding-left: 12px; padding-right: 16px` when a leading icon has internal breathing room).

### 7.2 Anti-Card-itis: Separating Content Without Visual Noise
Beginners wrap every group of 3 elements in a bordered, shadowed card ("prison cell UI"). Prefer this hierarchy of separation—**stop at the lightest tool that creates clear grouping:**
1. **Whitespace alone** (Gestalt proximity) — cleanest, lightest.
2. **Subtle background tonal shift** (e.g., `#ffffff` over `#f7f7f8`) — soft common region.
3. **Single hairline divider** (`1px solid rgba(0,0,0,0.08)` / `rgba(255,255,255,0.08)`) — crisp list/table structure.
4. **Card container (surface + faint 1px border + layered shadow)** — reserve for genuinely distinct, interactive, or draggable objects.

### 7.3 Concentric Border Radius Law
Never assign the same `border-radius` to a container and its nested child—corners pinch unevenly and immediately look amateur. Always enforce concentricity:

```css
/* Golden Formula: R_inner = max(0px, R_outer - padding) */
.card {
  --card-radius: 16px;
  --card-padding: 8px;
  border-radius: var(--card-radius);
  padding: var(--card-padding);
}

.card-media {
  border-radius: calc(var(--card-radius) - var(--card-padding)); /* 8px */
}
```

Match radius scale to component size (small `28px` badges get `4px–6px`; `40px` buttons get `8px–10px`; large modals get `16px–20px`) and keep the radius personality consistent across the entire product.

### 7.4 Realistic Multi-Layered Shadows (Josh Comeau Method)
A single `box-shadow: 0 4px 12px rgba(0,0,0,0.15)` looks muddy and synthetic. Real-world shadows combine **tight contact occlusion + soft ambient dispersion**, tinted to the background hue (never pure black on colored surfaces):

```css
:root {
  --shadow-color: 220deg 18% 20%; /* Match background hue */

  /* Subtle card elevation: crisp 1px ring + soft layered lift */
  --shadow-sm:
    0 0 0 1px hsl(var(--shadow-color) / 0.06),
    0 1px 2px -0.5px hsl(var(--shadow-color) / 0.06),
    0 3px 6px -1.5px hsl(var(--shadow-color) / 0.05);

  /* Popover / dropdown elevation */
  --shadow-md:
    0 0 0 1px hsl(var(--shadow-color) / 0.07),
    0 4px 8px -2px hsl(var(--shadow-color) / 0.08),
    0 12px 24px -4px hsl(var(--shadow-color) / 0.10);

  /* Modal / dialog elevation */
  --shadow-lg:
    0 0 0 1px hsl(var(--shadow-color) / 0.08),
    0 10px 20px -4px hsl(var(--shadow-color) / 0.10),
    0 24px 48px -8px hsl(var(--shadow-color) / 0.14);
}
```

### 7.5 Optical Alignment & Iconography Craft
Mathematical centering often looks wrong to the human eye. Compensate optically:
* **Asymmetric icons (Play triangles, chevrons, arrows):** Shift a right-pointing play triangle **+1px to +2px right** inside its circular/square button so its center of visual mass sits centered.
* **Geometric mass equalization:** Inside a `24×24px` icon frame, circles and triangles must be drawn ~8–10% taller/wider than squares so they carry equal visual weight.
* **Offset artwork, not containers:** Keep icon wrappers uniform (`20×20` or `24×24`) and shift the inner SVG path or use `translateY` by `0.5px–1px` so icons align optically with text cap-height/x-height.
* **Icon stroke harmony:** Stick to **one** icon family per product (e.g., Lucide, Phosphor, Heroicons, SF Symbols) and match stroke weight to font weight (`1.5px` stroke for `400/500` UI type; `1.75px–2px` for `600` bold controls). Never mix outlined and filled icons arbitrarily—use outlined for inactive and filled for active state.
* **Text over imagery:** Never rely on raw photo contrast. Add a subtle dark/light gradient scrim (`linear-gradient(to top, rgba(0,0,0,0.65), transparent 60%)`) behind overlaid text so legibility holds regardless of image crop.

---

## 8. Interaction Design, Motion Discipline & Production CSS Polish

*(For exhaustive animation recipes, spring math, clip-path techniques, and gesture velocity formulas, pair this with `design-skill.md`. The rules below define the baseline interaction quality floor.)*

### 8.1 Motion & Interaction Guardrails
1. **Frequency Gate:** High-frequency actions (keyboard shortcuts, `Cmd+K`, rapid tab/list navigation) get **zero animation**. Standard UI (dropdowns, popovers, dialogs) stays **`125ms–250ms`** (never >300ms). Reserve richer motion for rare onboarding, explanatory demos, or physical gestures.
2. **Spatial Continuity:** Elements must enter from and exit toward their logical origin. Popovers scale from their trigger (`transform-origin` anchored to trigger, starting at `scale(0.96)` + `opacity: 0` — never `scale(0)`). Modals scale from center.
3. **Easing Discipline:** Use strong custom `ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`) for entrances/UI feedback, `ease-in-out` for on-screen movement, and **never `ease-in`** on interactive UI (feels sluggish). Never write `transition: all`.
4. **Tactile Feedback:** Pressable buttons respond immediately on `:active` (`transform: scale(0.97)` over `120–160ms ease-out`).
5. **GPU-Only & Interruptible:** Animate only `transform`, `opacity`, and `clip-path`. Prefer CSS transitions or physics springs over keyframes so rapid user clicks retarget cleanly without snapping.
6. **Accessibility & Input Guardrails:** Always honor `@media (prefers-reduced-motion: reduce)` (keep subtle opacity fades, strip spatial translation/scale) and gate hover transforms behind `@media (hover: hover) and (pointer: fine)` to prevent sticky hover bugs on touch devices.

### 8.2 The Senior Frontend Defensive CSS Kit
Every production interface should enforce these invisible stability and ergonomic guarantees:

```css
/* 1. Prevent horizontal layout jitter when modals/scrollbars toggle */
html {
  scrollbar-gutter: stable;
  color-scheme: light dark;
}

/* 2. Prevent scroll chaining out of modals, drawers, and dropdowns */
.scrollable-overlay {
  overflow-y: auto;
  overscroll-behavior: contain;
}

/* 3. Radius-respecting keyboard-only focus ring */
:where(button, a, input, select, textarea, [tabindex]):focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--canvas), 0 0 0 4px var(--ring);
}

/* 4. Dynamic viewport height + mobile safe areas */
.full-screen-shell {
  min-height: 100vh;
  min-height: 100dvh;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

/* 5. Prevent iOS Safari auto-zoom on form focus */
@media (max-width: 768px) {
  input, select, textarea {
    font-size: 16px;
  }
}

/* 6. Balanced headings & orphan-free paragraphs */
h1, h2, h3 { text-wrap: balance; }
p          { text-wrap: pretty; }
```

---

## 9. UX Writing & Microcopy System

Words are structural UI components, not decoration. Apply Torrey Podmajersky's **4-Lens Audit** to every string: **Purposeful, Concise, Conversational, Clear**.

* **End-User Vocabulary:** Name things by what users recognize and control (*"Notifications"*), never by backend schema (*"Webhook dispatch config"*).
* **Active Voice & Sentence Case:** Default to sentence case everywhere—it scans faster and feels human. Avoid Title Case On Every Single Button And Label.
* **Action-Outcome Symmetry:** Keep vocabulary identical through a flow. If the trigger says **"Publish post"**, the confirmation says **"Publish post?"**, and the toast says **"Post published."**
* **String Pattern Library:**

| Component | Amateur / Anti-Pattern | Senior Pattern |
| :--- | :--- | :--- |
| **Primary CTA** | `Submit`, `OK`, `Click here`, `Proceed` | Strong verb + object (1–3 words): `Save changes`, `Create project`, `Send invite` |
| **Destructive Modal** | Title: `Are you sure?` <br> Buttons: `Yes` / `No` | Title: `Delete "Q4 Roadmap" permanently?` <br> Body: `This removes 14 tasks and cannot be undone.` <br> Buttons: `Keep project` (safe) / `Delete project` (danger) |
| **Error Message** | `Oops! Something went wrong.` or `Invalid input.` | State what happened + exact fix: `Couldn't save changes. Check your connection and try again.` / `Enter an email like name@company.com.` |
| **Empty State** | `No data found.` | Orientation + value + action: `No invoices yet. Create your first invoice to start tracking payments.` + `[Create invoice]` |

---

## 10. The "Anti-Slop" Diagnostic: Eliminating Amateur & AI Tells

Generative defaults converge on two recognizable clichés. **Audit every design against both lists before shipping:**

### Cliché Set A: Generic "Tailwind / SaaS AI Slop"
- [ ] White-to-indigo/cyan `bg-clip-text` gradient hero headlines.
- [ ] `#030712` black canvas + glowing violet/purple ambient blobs + glowing gradient borders on every card.
- [ ] Three symmetric icon-in-a-tinted-box cards in a row under every hero.
- [ ] Generic *Inter* + `#94a3b8` slate text + floating stock 3D glassmorphic icons.
- [ ] Marketing fluff copy (*"Unlock the power of next-generation AI workflows"*).

### Cliché Set B: Generic "Editorial AI Slop"
- [ ] Unmotivated warm cream (`#F4F1EA`) + high-contrast serif + terracotta accent applied regardless of product subject.
- [ ] Arbitrary `01 / 02 / 03` monospace numbering on content that isn't actually a sequence or timeline.
- [ ] Gratuitous broadsheet hairlines, `0px` corners, and fake "status badges" (`● SYSTEM OPERATIONAL`) slapped onto unrelated products.
- [ ] Decorative bento grids where half the tiles exist only to fill empty rectangles.

### The Cure: How Senior Designers Make Work Unmistakably Human
1. **Ground every aesthetic choice in the subject's real world** (its tools, artifacts, typography, and materials).
2. **Replace decorative graphics with real, functional product artifacts** (live interactive previews, real data, real code, real photography).
3. **Commit to strict restraint:** Cut 20% of visual elements on your final pass (badges, dividers, redundant sub-labels, ornamental icons).
4. **Engineer the unseen 10%:** Optical icon offsets, concentric radii, keyboard navigation, all 5 UI Stack states, tabular figures, and sharp human microcopy.

---

## 11. The Repeatable Build & Critique Workflow

Follow this 5-step execution loop on every design or frontend task:

1. **Contract (2 min):** Write the **6-Line Design Contract** (Section 3). Lock the audience archetype, palette tokens, type pairing, layout thesis, and single signature. Revise anything that feels generic.
2. **Skeleton & States:** Architect the information hierarchy, navigation, spacing rhythm, and **all 5 UI Stack states** (Ideal, Empty, Loading, Partial, Error) in neutral grayscale first.
3. **System Tokens:** Apply OKLCH/hue-tinted color tokens (90/9/1 budget), dual-mode surface ladder, typography scale + tracking/leading math, concentric radii, and layered shadows.
4. **Invisible Craft Pass:** Apply optical alignment, touch/hit target floors, defensive CSS (`scrollbar-gutter`, `overscroll-behavior`, `:focus-visible`, `100dvh`, `16px` mobile inputs, `tabular-nums`, `text-wrap`), frequency-gated motion, and Podmajersky microcopy.
5. **Senior Critique Pass (The 5 Tests):**
   * **Squint / Blur Test:** Blur your vision (or squint). Does the primary focal point and CTA unmistakably dominate, followed cleanly by level 2 and level 3?
   * **The "Why Is This Here?" Test:** Challenge every border, card, badge, icon, and line of copy. Delete anything that doesn't pull functional weight.
   * **The 3-Second & Edge-Case Test:** Does a first-time user grasp the value immediately? What happens with 0 items, 200-character strings, slow networks, keyboard-only Tab navigation, and 375px mobile viewports?
   * **The Dual-Contrast Test:** Verify WCAG 2.2 AA *and* APCA comfort (`Lc 75+` body), checking dark mode for halation and washed-out borders.
   * **The Anti-Slop Test:** Could this layout be mistaken for an out-of-the-box template? If yes, sharpen typography, strip decorative crutches, and deepen the signature element.

### Required Critique Output Format
When auditing or reviewing an existing UI/codebase under this skill, present concrete findings in a structured table (one row per issue, ordered by impact):

| Severity | Area | Before (Current) | After (Recommended) | Principle / Why |
| :--- | :--- | :--- | :--- | :--- |
| High | Hierarchy / Color | Neutral gray text on blue banner | `rgba(255,255,255,0.82)` or same-hue light tint | Neutral gray on color looks muddy; breaks APCA clarity |
| High | UX States | Renders blank `div` when list is empty | Oriented empty state with benefit copy + primary CTA | UI Stack: empty states are onboarding moments, not dead ends |
| Medium | Geometry | Parent `rounded-2xl` (`16px`) + `p-2` (`8px`) + child `rounded-2xl` | Child `rounded-lg` (`8px`) via `calc(var(--r) - var(--p))` | Concentric border radius prevents pinched corners |
| Medium | Typography | Heading `48px` with default `line-height: 1.5` & `tracking: 0` | `line-height: 1.08; letter-spacing: -0.03em; text-wrap: balance` | Display type requires tight leading, negative tracking, and balanced lines |
| Low | Ergonomics | `16×16` close icon button with no padding | Expand hit area to `>= 24px` desktop / `44px` mobile | Fitts's Law prevents misclicks without enlarging visual chrome |

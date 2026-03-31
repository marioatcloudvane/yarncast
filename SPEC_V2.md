# YarnCast v2 — Complete Implementation Specification
# Status: APPROVED
# Created: 2026-03-31

---

## Table of Contents

1. [Overview and Design Principles](#1-overview-and-design-principles)
2. [Deck-Level Preamble](#2-deck-level-preamble)
3. [Cross-Cutting Slide Metadata](#3-cross-cutting-slide-metadata)
4. [New Slide Types](#4-new-slide-types)
5. [Mosaic Overlay](#5-mosaic-overlay)
6. [Vanish Transition](#6-vanish-transition)
7. [Interaction Innovations](#7-interaction-innovations)
8. [Visual Language Changes](#8-visual-language-changes)
9. [Parser Changes Required](#9-parser-changes-required)
10. [Existing Slide Types — What Changes](#10-existing-slide-types--what-changes)

---

## 1. Overview and Design Principles

YarnCast v2 ("The Speaker's Instrument") extends the existing vanilla JS/CSS non-linear presentation engine with new slide types, interaction modes, a visual language refresh, and a signature transition. All additions run from `file://` with zero dependencies, zero build steps, and zero server requirements.

### Core Philosophy

A slide is a visual instrument the speaker plays in real time. Whitespace is the speaker's territory. The audience should spend 70% of their time looking at the speaker; the 30% they spend looking at the screen should be involuntary.

### Information Hierarchy (applies to every slide)

1. **Anchor** — the ONE element the audience sees first (largest, boldest, most saturated)
2. **Frame** — labels, categories, structural elements providing context (medium weight)
3. **Depth** — description text, detail cards, supporting information (small, muted)
4. **Navigation** — dot indicators, Map button, branch prompts (smallest, most transparent)

### Architecture Constraints

- Vanilla JS on `window.YC` namespace (no modules, no bundler)
- All CSS in three files: `theme.css`, `slides.css`, `tree.css`
- Script load order: `parser.js` -> `renderer.js` -> `animator.js` -> `tree.js` -> `engine.js`
- `window.open()` for Presenter View; `BroadcastChannel` for cross-window communication
- 16:9 aspect ratio letterbox; font scaling: 1rem = 1/80th of slide width
- Icons referenced from `./icons/` folder; images from `./images/` folder (new for v2)

### The Speaker Zone Principle

When content can be asymmetrically placed, bias it toward the right side of the slide, leaving the left third as breathing room. This accommodates stage-left speaker positioning.

---

## 2. Deck-Level Preamble

v2 introduces an optional preamble block that appears BEFORE the first `---` separator. The preamble contains deck-level configuration that applies to the entire presentation.

### 2.1 Preamble Format

```
duration: 45
title: My Presentation Title

[mosaic]
1. compass.svg | Strategy
2. lightning.svg | Execution
3. chart.svg | Measurement
4. branch.svg | Iteration

---
id: first-slide
type: title
...
```

### 2.2 Preamble Fields (complete list for v2)

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `duration` | integer | no | undefined | Talk length in minutes. Enables tempo tracking in Presenter View. If omitted, elapsed time still shows but pace word is disabled. |
| `title` | string | no | `"YarnCast Presenter"` | Used as the Presenter View popup window title. Not displayed on any slide. |
| `[mosaic]` | block | no | undefined | Defines content for the Mosaic overlay. If omitted, pressing `M` is a no-op. |

**Not included in v2:** `author`, `event` — no feature reads them.

### 2.3 Mosaic Block Format

The `[mosaic]` block appears in the preamble after any key-value fields. Each line defines one cell:

```
[mosaic]
1. icon-filename.svg | Label Text
2. icon-filename.svg | Label Text
3. icon-filename.svg | Label Text
```

- Minimum 2 cells, maximum 6 cells.
- Icon filename is resolved from `./icons/`.
- Label text is the display name for the cell.
- Numbering is 1-based and sequential.

### 2.4 Preamble Parsing Rules

- The preamble is everything before the first `---` separator.
- If the text before the first `---` contains an `id:` field, it is NOT a preamble — it is the first slide. The deck has no preamble.
- Preamble key-value fields use the same `key: value` syntax as slide metadata.
- The `[mosaic]` block starts at the `[mosaic]` line and continues until the end of the preamble chunk.
- If no preamble exists, all preamble features (tempo tracking title, mosaic overlay) use their defaults or are disabled.

---

## 3. Cross-Cutting Slide Metadata

These metadata fields can appear on any slide type (unless otherwise restricted).

### 3.1 `transition` Field

**Purpose:** Specifies the transition used when navigating TO this slide.

| Value | Behavior |
|-------|----------|
| `push` | Standard push-left/push-right (default) |
| `vanish` | The Vanish dissolve (see Section 6) |

**Default:** `push` (if field is omitted).

**Parsing:** Strict validation. Unknown values produce a console warning at parse time and fall back to `push`:

```
[YarnCast] Slide "slide-id": unknown transition "X" — using "push". Valid values: push, vanish.
```

This follows the same pattern as the existing unknown `next` reference warnings.

The `transition` field is stored on the parsed slide object as `data.transition` (string, either `"push"` or `"vanish"`).

### 3.2 `ambient` Field

**Purpose:** Controls ambient animation on slide types that support it.

| Value | Behavior |
|-------|----------|
| `on` | Ambient animation enabled (default for supporting types) |
| `off` | Ambient animation suppressed for this slide |

**Applicable slide types:** `metric`, `pulse`, `blackout`. All other types ignore this field.

**Default:** `on` for applicable types.

### 3.3 `mosaic-highlight` Field

**Purpose:** Sets the initial highlight state of the Mosaic overlay when it is opened from this slide.

| Value | Behavior |
|-------|----------|
| integer (1-based) | Highlights the specified cell when Mosaic is opened |
| omitted | No cell highlighted when Mosaic is opened |

**Example:**
```
id: execution-detail
type: numbered
mosaic-highlight: 2
```

When the Mosaic overlay is opened while this slide is active, cell 2 is initially highlighted. Arrow keys can then cycle the highlight while the overlay is visible. Dismissing the overlay resets the highlight state.

---

## 4. New Slide Types

### 4.1 `statement` — The Room Stopper

**Purpose:** A single sentence, phrase, or question that fills the screen with typographic authority. No titles, no subtitles, no decoration. The text IS the slide.

#### Content Format

```
id: the-thesis
type: statement
weight: heavy
mood: gravity
transition: vanish

This changes everything.
```

#### Metadata Fields

| Field | Values | Required | Default |
|-------|--------|----------|---------|
| `weight` | `heavy`, `light` | no | `heavy` |
| `mood` | `gravity` | no | omitted (no mood) |
| `transition` | `push`, `vanish` | no | `push` |
| `mosaic-highlight` | integer | no | omitted |

**`mood` restrictions:** Only `gravity` is valid for v2. Only `statement` slides accept a `mood` field. No other slide type parses or recognizes `mood`.

#### Body Parsing

The body is the entire text content after the metadata block. It is rendered as a single text element. Inline bold (`**text**`) is supported. No other markup.

#### Visual Specification

**Layout:**
- Text is vertically and horizontally centered.
- Padding: 15% of slide width on left and right; 20% of slide height on top and bottom.
- Text must never exceed 2 visual lines. If it would, reduce font-size proportionally until it fits, with a minimum of `2.5rem`.

**Default (no mood) — white background:**
- Background: `var(--color-bg)` (`#ffffff`)
- Text color: `var(--color-text-heading)` (`#1a1a2e`)

**`mood: gravity` — dark background:**
- Background: `#1a1a2e`
- Text color: `#ffffff`

**`weight: heavy`:**
- Font weight: `900`
- Letter spacing: `-0.02em`
- Text transform: `uppercase`
- Font size: `3.5rem` (Display scale), scaled to fill ~70% of horizontal space

**`weight: light`:**
- Font weight: `400`
- Letter spacing: `0.03em`
- Text transform: `none` (sentence case as authored)
- Font size: `3rem`, scaled to fill ~60% of horizontal space

**Optional accent rule:**
- A thin horizontal rule below the text.
- Width: `4rem`
- Height: `2px`
- Color: `var(--color-accent-1)` (`#c8a44a`)
- Margin top: `1.5rem` below text
- Centered horizontally
- Only rendered if the body text is non-empty

#### Animation Specification

- `stepCount`: `0` (no step reveals)
- Enter: standard transition (push or vanish per `transition` field)
- Ambient: none

#### Data Model (parsed)

```js
{
  id: "the-thesis",
  type: "statement",
  next: [...],
  stepCount: 0,
  data: {
    text: "This changes everything.",
    weight: "heavy",     // "heavy" | "light"
    mood: null,          // null | "gravity"
    transition: "vanish" // "push" | "vanish"
  }
}
```

---

### 4.2 `metric` — The Number That Speaks

**Purpose:** A single number presented at enormous scale. The speaker provides all context verbally.

#### Content Format

```
id: deployment-speed
type: metric
background: gold
ambient: on

47%
Reduction in deployment time
Down from 3 hours to 96 minutes
```

#### Metadata Fields

| Field | Values | Required | Default |
|-------|--------|----------|---------|
| `background` | `gold`, `blue`, `green`, `orange`, `purple`, `navy` | no | omitted (white bg) |
| `ambient` | `on`, `off` | no | `on` |
| `transition` | `push`, `vanish` | no | `push` |
| `mosaic-highlight` | integer | no | omitted |

**`background` color mapping:**

| Value | CSS Variable | Hex |
|-------|-------------|-----|
| `gold` | `--color-accent-1` | `#c8a44a` |
| `blue` | `--color-accent-2` | `#2d6a9f` |
| `green` | `--color-accent-3` | `#2ecc71` |
| `orange` | `--color-accent-4` | `#e67e22` |
| `purple` | `--color-accent-5` | `#9b59b6` |
| `navy` | `--color-primary` | `#1a2b4a` |
| omitted | (none — white background) | `#ffffff` |

#### Body Parsing

The body consists of up to three lines, in order:

1. **Line 1 (required): Value** — the number or numeric phrase (e.g., `47%`, `$2.4M`, `1,247`). This is the anchor.
2. **Line 2 (optional): Label** — a short descriptor (e.g., `Reduction in deployment time`). Uppercase in rendering.
3. **Line 3 (optional): Context** — a brief explanatory line (e.g., `Down from 3 hours to 96 minutes`).

Lines are separated by newlines within the body. Empty lines between them are skipped.

#### Visual Specification

**Layout (asymmetric — speaker zone on left):**
- The value is positioned center-right of the slide (horizontal center at ~60% from left edge).
- The left 33% of the slide is deliberately empty (speaker zone).
- Label appears above the value, aligned to value's left edge.
- Context appears below the value, aligned to value's left edge.

**When `background` is omitted (white):**
- Slide background: `#ffffff`
- Value color: `var(--color-text-heading)` (`#1a1a2e`)
- Label color: `var(--color-text-muted)` (`#777777`)
- Context color: `var(--color-text-muted)` (`#777777`)

**When `background` is set (colored full-bleed):**
- Slide background: the mapped color variable, full bleed
- Value color: `#ffffff`
- Label color: `rgba(255, 255, 255, 0.7)`
- Context color: `rgba(255, 255, 255, 0.6)`

**Typography:**
- Value: `6rem` (Display XL), weight `900`, line-height `1`
- Label: `0.6875rem` (Label scale), weight `700`, letter-spacing `0.12em`, text-transform `uppercase`
- Context: `0.8125rem` (Caption scale), weight `400`

**Spacing:**
- Label to value: `1.5rem`
- Value to context: `1.5rem`
- Padding: 15% of slide width on left and right

#### Animation Specification

- `stepCount`: `0`
- **Count-up animation (Tier 2 — semantic):**
  1. Label fades in: `opacity 0 -> 1` over `200ms`, `ease-out`
  2. After label fade completes, value counts from `0` to final value over `1200ms`, `ease-out`
  3. The count-up extracts the numeric portion, animates it, and preserves prefix/suffix (e.g., `$`, `%`, `M`)
  4. Context fades in `200ms` after count-up completes, `opacity 0 -> 1` over `200ms`, `ease-out`

- **Ambient animation (Tier 3):**
  - After count-up completes, a slow gradient shift moves through the background
  - Implementation: a subtle `hue-rotate` or opacity shimmer on a pseudo-element overlay
  - Cycle duration: `6000ms`
  - Easing: `sine` (CSS: `cubic-bezier(0.37, 0, 0.63, 1)`)
  - Opacity range: `0.0` to `0.03` (barely perceptible)
  - Pauses when Focus Mode is active; resumes from internal clock on dismiss
  - Suppressed when `ambient: off` or `prefers-reduced-motion` is active

#### Data Model (parsed)

```js
{
  id: "deployment-speed",
  type: "metric",
  next: [...],
  stepCount: 0,
  data: {
    value: "47%",
    label: "Reduction in deployment time",
    context: "Down from 3 hours to 96 minutes",
    background: "gold",  // null if omitted
    transition: "push"
  }
}
```

---

### 4.3 `tension` — The Before/After Reveal

**Purpose:** A two-act slide that creates narrative tension. First shows the "before" state; on advance, dramatically reveals the "after" state.

#### Content Format

```
id: deployment-shift
type: tension

[before]
# The Old Way
body: Three teams. Six weeks. One deployment.

[after]
# The New Way
body: One team. One day. Continuous deployment.
```

#### Metadata Fields

| Field | Values | Required | Default |
|-------|--------|----------|---------|
| `transition` | `push`, `vanish` | no | `push` |
| `mosaic-highlight` | integer | no | omitted |

**Background colors are NOT configurable.** They are built into the rendering:
- Before state: warm gray `#f7f5f2`
- After state (full slide after reveal): white `#ffffff`

#### Body Parsing

The body contains two blocks, each starting with a section marker:

```
[before]
# Heading Text
body: Description text

[after]
# Heading Text
body: Description text
```

Each section has:
- A heading line starting with `# `
- A `body:` field with the description text

Both `[before]` and `[after]` are required. Parsing follows the same `[section]` pattern as the existing `comparison` type.

#### Visual Specification

**Act 1 (step 1 — "before" state):**
- Full-bleed layout
- Background: warm gray `#f7f5f2`
- Heading centered, vertically and horizontally
- Heading: `2.25rem` (Title scale), weight `800`, color `var(--color-text-heading)` (`#1a1a2e`)
- Body text below heading: `1.125rem` (Body scale), weight `400`, color `var(--color-text)` (`#222222`), centered
- Muted, desaturated feeling — opacity of all text at `0.85`
- Padding: `var(--slide-padding)` (`48px`) all sides

**Act 2 (step 2 — reveal):**
- The before state compresses to the LEFT 33% of the slide
- Before section: heading shrinks to `1.125rem`, body shrinks to `0.8125rem`, opacity reduces to `0.5`
- Before section background stays `#f7f5f2`
- A thin vertical divider (1px, `var(--color-rule)`) separates the two sections
- The after section sweeps in from the right, occupying the RIGHT 67%
- After section background: `#ffffff`
- After heading: `2.25rem`, weight `800`, color `var(--color-text-heading)`, left-aligned within its region
- After body: `1.125rem`, weight `400`, color `var(--color-text)`, left-aligned
- After section padding: `var(--slide-padding)`

#### Animation Specification

- `stepCount`: `1` (one advance triggers the reveal)
  - Step 0: not used (slides start at step 1 for stepCount > 0)
  - Step 1: before state (full bleed)
  - Step 2: after state revealed (before compresses left, after sweeps in)

Wait — to align with existing conventions: slides with stepCount > 0 start at step 1 and advance to stepCount. So:

- `stepCount`: `2`
  - Step 1: before state displayed full-bleed
  - Step 2: reveal transition — before compresses, after appears

**Reveal transition (Tier 2 — semantic):**
- Duration: `500ms`
- Easing: `ease-out`
- Before section: `width 100% -> 33%` with proportional text scaling, simultaneous opacity `0.85 -> 0.5`
- After section: slides in from right (`translateX(100%) -> translateX(0)`) while before compresses
- Background transitions from `#f7f5f2` to split layout simultaneously

**Reverse (back from step 2 to step 1):**
- Duration: `400ms`
- Easing: `ease-out`
- After section slides out to right, before section expands back to full-bleed

#### Data Model (parsed)

```js
{
  id: "deployment-shift",
  type: "tension",
  next: [...],
  stepCount: 2,
  data: {
    before: {
      heading: "The Old Way",
      body: "Three teams. Six weeks. One deployment."
    },
    after: {
      heading: "The New Way",
      body: "One team. One day. Continuous deployment."
    },
    transition: "push"
  }
}
```

---

### 4.4 `pulse` — The Living Data Moment

**Purpose:** A single data visualization that builds itself segment by segment. Three visualization variants: ring, line, scale.

#### Content Format

```
id: budget-breakdown
type: pulse
viz: ring

# Where the Budget Goes

- Engineering | 45 | --color-accent-2
  The largest allocation, up 12% from last year.
- Marketing | 25 | --color-accent-3
  Focused on product-led growth channels.
- Operations | 20 | --color-accent-4
  Includes the new Dublin office.
- Reserve | 10 | --color-accent-1
  Strategic buffer for H2 acquisitions.
```

#### Metadata Fields

| Field | Values | Required | Default |
|-------|--------|----------|---------|
| `viz` | `ring`, `line`, `scale` | yes | (none — required field) |
| `ambient` | `on`, `off` | no | `on` |
| `transition` | `push`, `vanish` | no | `push` |
| `mosaic-highlight` | integer | no | omitted |

#### Body Parsing

Follows the same pattern as `bar-chart`:

1. Optional title line starting with `# `
2. Data segments starting with `- ` in format: `- Name | value | --color-var`
   - Color is optional; defaults cycle through `--color-accent-2`, `--color-accent-1`, `--color-accent-3`, `--color-accent-4`, `--color-accent-5`
3. Indented description lines after each segment

#### Visual Specification

**Layout (symmetric — visualization centered):**
- The visualization occupies the center of the slide
- Title at top: `calc(var(--font-size-title) * 0.75)`, weight `800`, color `var(--color-text-heading)`, centered
- Visualization area: centered, occupying roughly 50% of slide width and 60% of slide height
- Detail callout: lower-right area of the slide

**Ring variant (`viz: ring`):**
- A radial progress ring (donut chart)
- Outer radius: `35%` of the lesser of slide width/height
- Inner radius (hole): `55%` of outer radius (creating a donut, not a pie)
- Each segment is a colored arc
- Segments stack clockwise from 12 o'clock position
- Stroke width: outer radius minus inner radius
- Active segment (most recently revealed) has a subtle `2px` white gap separating it from adjacent segments

**Line variant (`viz: line`):**
- A line that draws itself left-to-right
- SVG-based, viewBox spans the visualization area
- Each data point is a dot (radius `6px`) connected by line segments (stroke width `3px`)
- X-axis distributes points evenly across the width
- Y-axis scales from 0 to `max(values) * 1.15` (15% headroom)
- Active point: filled with segment color at full opacity
- Previous points: filled at `0.5` opacity
- Grid lines: none (clean, not analytical)

**Scale variant (`viz: scale`):**
- Two proportional rectangles (or circles) that resize relative to each other
- Elements are positioned side by side, centered in the visualization area
- Width of each element: proportional to its value relative to the sum of all revealed values
- Height: fixed at `40%` of visualization area height
- Border radius: `var(--border-radius)` (`8px`)
- Labels below each element showing the segment name

**Detail callout (all variants):**
- Appears in the lower-right on each step
- Shows: colored badge (step number), segment name, segment value, segment description
- Styled identically to the existing `bar-chart` detail card:
  - `detail-card` with colored left border (`4px`)
  - Badge: `1.8em` circle, `var(--color-primary)` background, white text
  - Name: `var(--font-size-body)`, weight `700`
  - Value: `calc(var(--font-size-title) * 0.9)`, weight `800`, colored per segment
  - Description: `var(--font-size-small)`, `var(--color-text-muted)`

#### Animation Specification

- `stepCount`: number of data segments

**Per-step reveal (Tier 2 — semantic):**
- Ring: new arc draws from 0 to its angular span over `400ms`, `ease-out`
- Line: new segment draws from previous point to new point over `350ms`, `ease-out`; dot scales in from `0` to `1` over `200ms`
- Scale: elements resize proportionally over `400ms`, `ease-out`
- Detail callout: crossfade text content with `150ms` opacity transition (same as existing bar-chart)

**Ambient animation (Tier 3):**
- After all segments are revealed, a subtle pulse runs on the visualization
- Opacity oscillation: `1.0` to `0.99` over `4000ms` cycle, `sine` easing
- Ring: each segment pulses with a slight `1px` outward offset, staggered
- Line: dots pulse with `scale(1.0)` to `scale(1.02)`, staggered by `500ms` per point
- Scale: elements pulse with `opacity 1.0` to `0.98`
- Pauses when Focus Mode is active; resumes from internal clock on dismiss
- Suppressed when `ambient: off` or `prefers-reduced-motion`

**Reverse (back):**
- Ring: last arc shrinks from its span to 0 over `300ms`, `ease-in`
- Line: last segment and dot fade/scale out over `250ms`
- Scale: elements resize back over `350ms`, `ease-out`

#### Data Model (parsed)

```js
{
  id: "budget-breakdown",
  type: "pulse",
  next: [...],
  stepCount: 4,
  data: {
    title: "Where the Budget Goes",
    viz: "ring",    // "ring" | "line" | "scale"
    segments: [
      { name: "Engineering", value: 45, rawValue: "45", color: "--color-accent-2", description: "The largest allocation, up 12% from last year." },
      { name: "Marketing",   value: 25, rawValue: "25", color: "--color-accent-3", description: "Focused on product-led growth channels." },
      // ...
    ],
    transition: "push"
  }
}
```

---

### 4.5 `sequence` — The Unfolding Process

**Purpose:** Reveals a process, timeline, or flow one step at a time as a connected chain of nodes. Visualizes causality — each step leads to the next.

#### Content Format

```
id: dev-process
type: sequence
direction: horizontal

1. Discovery
   User research across 40 enterprise accounts revealed the core pain point.
2. Prototype
   Three-week spike to validate the interaction model with real data.
3. Beta
   Twelve companies in closed beta. NPS jumped from 32 to 67.
4. Launch
   General availability with self-serve onboarding.
```

#### Metadata Fields

| Field | Values | Required | Default |
|-------|--------|----------|---------|
| `direction` | `horizontal` | no | `horizontal` |
| `transition` | `push`, `vanish` | no | `push` |
| `mosaic-highlight` | integer | no | omitted |

**Note:** Only `horizontal` is supported in v2. The field exists for future extensibility.

#### Body Parsing

Same numbered-item format as the existing `numbered` type:

1. Optional title line starting with `# ` (if present, displayed above the chain)
2. Numbered items: `1. Label Text` followed by indented description lines

#### Visual Specification

**Layout:**
- Optional title at top: `calc(var(--font-size-title) * 0.85)`, weight `800`, color `var(--color-text-heading)`, centered
- Horizontal rule below title (same style as `numbered`)
- Chain area: centered horizontally, vertically centered in remaining space
- Description area below the chain (same position as `numbered` desc-area)
- Dot indicator at bottom-right (same as `numbered`)

**Node rendering:**
- Each node is a circle: `4em` diameter
- Active node (most recently revealed):
  - Background: `var(--color-accent-1)` (`#c8a44a`)
  - Text color: `#ffffff`
  - Opacity: `1.0`
  - A subtle `box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-accent-1) 25%, transparent)`
- Previous nodes (already revealed):
  - Background: `color-mix(in srgb, var(--color-accent-1) 15%, white)`
  - Text color: `var(--color-text-heading)`
  - Opacity: `0.4`
- Node label: the step number, displayed inside the circle, weight `700`, size `1.4em`
- Below each node: the item label, `var(--font-size-small)`, weight `600`, color `var(--color-text-heading)`, max-width `8em`, centered

**Connecting lines:**
- A line connects each node to the next
- Line: `2px` solid, color `var(--color-accent-1)` at `0.3` opacity
- Line connects from the right edge of the previous node to the left edge of the next node
- Line is horizontally centered between nodes
- Line draws itself when the next node is revealed (see animation)

**Spacing:**
- Horizontal gap between nodes: `var(--gap-items)` (`32px`) plus connector line
- Maximum 5-6 nodes visible at once. If more than 6 items, the chain scrolls or compresses:
  - Nodes smaller than step `currentStep - 4` collapse to `2em` diameter at `0.2` opacity
  - This keeps the visible window focused on the active region

**Description area:**
- Same as `numbered`: centered text below a horizontal rule
- Shows the description for the active (most recently revealed) node
- Font: `var(--font-size-body)`, color `var(--color-text)`, centered

#### Animation Specification

- `stepCount`: number of items

**Per-step reveal (Tier 2 — semantic):**
1. Connecting line draws from previous node to new node position: `300ms`, `ease-out` (line extends from left to right using `stroke-dashoffset` or CSS `width` animation)
2. New node scales in: `scale(0) -> scale(1)` over `300ms`, `ease-out`, with simultaneous `opacity 0 -> 1`
3. Previous node transitions to dimmed state: `opacity 1.0 -> 0.4` over `250ms`, `ease-out`; background color transitions from active to inactive over same duration
4. Description crossfade: same `150ms` opacity pattern as existing slides
5. All existing nodes FLIP-shift left to accommodate the new node (reusing the existing FLIP animation pattern from `numbered`)

**Reverse (back):**
- Last node scales out: `scale(1) -> scale(0)` over `250ms`, `ease-in`
- Connecting line retracts over `250ms`
- Previous-to-last node transitions back to active state
- Remaining nodes FLIP-shift right

#### Data Model (parsed)

```js
{
  id: "dev-process",
  type: "sequence",
  next: [...],
  stepCount: 4,
  data: {
    title: "",  // or parsed title
    direction: "horizontal",
    items: [
      { label: "Discovery", description: "User research across 40 enterprise accounts..." },
      { label: "Prototype", description: "Three-week spike to validate..." },
      // ...
    ],
    transition: "push"
  }
}
```

---

### 4.6 `blackout` — The Planned Silence

**Purpose:** A deliberately empty slide where the screen goes dark and the speaker has the audience's complete attention.

#### Content Format

```
id: pause-moment
type: blackout
```

Or with a hint:

```
id: pause-moment
type: blackout

A thin line at the bottom, barely visible
```

#### Metadata Fields

| Field | Values | Required | Default |
|-------|--------|----------|---------|
| `ambient` | `on`, `off` | no | `on` |
| `transition` | `push`, `vanish` | no | `push` |
| `mosaic-highlight` | integer | no | omitted |

**Background color:** Always `#0a0a0f`. Not configurable by the author.

#### Body Parsing

The body text, if present, is stored as `hint` text. It is NOT rendered as visible text — it is used to generate a subtle visual hint element.

#### Visual Specification

- Background: `#0a0a0f` (near-black, matches the `#111` letterbox closely)
- No visible content except the hint element
- **Hint element:** A thin horizontal line at the bottom of the slide
  - Position: `bottom: 3em`, centered horizontally
  - Width: `8em`
  - Height: `1px`
  - Color: `rgba(255, 255, 255, 0.04)`
  - Purpose: confirms the projector is alive; reads as "this is intentional"

**Focus Mode is a no-op on blackout slides.** There is nothing to focus on.

#### Animation Specification

- `stepCount`: `0`

**Ambient animation (Tier 3):**
- The hint line breathes: opacity oscillates between `0.03` and `0.06`
- Cycle: `8000ms`
- Easing: `sine` (`cubic-bezier(0.37, 0, 0.63, 1)`)
- Suppressed when `ambient: off` or `prefers-reduced-motion`

#### Data Model (parsed)

```js
{
  id: "pause-moment",
  type: "blackout",
  next: [...],
  stepCount: 0,
  data: {
    hint: "A thin line at the bottom, barely visible",  // or "" if no body
    transition: "push"
  }
}
```

---

### 4.7 `spotlight` — Focused Image with Voice Space

**Purpose:** Presents an image at maximum impact while reserving space for the speaker's voice.

#### Content Format

```
id: architecture-overview
type: spotlight
image: architecture-v2.svg
caption: Platform architecture, Q1 2026
category: TECHNICAL OVERVIEW
```

#### Metadata Fields

| Field | Values | Required | Default |
|-------|--------|----------|---------|
| `image` | filename | yes | (none — required) |
| `caption` | string | no | omitted |
| `category` | string | no | omitted |
| `transition` | `push`, `vanish` | no | `push` |
| `mosaic-highlight` | integer | no | omitted |

**Image resolution:** Images are loaded from `./images/` folder. SVGs render natively. Raster images (PNG, JPG) via standard `<img>` tags.

#### Body Parsing

No body content. All data comes from metadata fields.

#### Visual Specification

**Layout (asymmetric — speaker zone on left):**
- Image positioned right-of-center, occupying roughly 60% of slide area
- Image horizontal center: at ~62% from left edge
- Image: `max-height: 70%` of slide height, `max-width: 55%` of slide width, `object-fit: contain`
- No border, no shadow, no frame — image floats in clean space
- Left zone is empty except for optional category and accent rule

**Category (if present):**
- Position: top-left corner of slide
- Padding: `var(--slide-padding)` from top and left
- Font: `0.6875rem` (Label scale), weight `700`, letter-spacing `0.12em`, text-transform `uppercase`
- Color: `var(--color-text-muted)` (`#777777`)
- Below category: a thin horizontal rule
  - Width: `3rem`
  - Height: `2px`
  - Color: `var(--color-accent-1)`
  - Margin top: `0.5rem`

**Caption (if present):**
- Position: bottom of slide, centered horizontally
- Padding bottom: `var(--slide-padding)`
- Font: `0.8125rem` (Caption scale), weight `400`
- Color: `var(--color-text-muted)`

**Image error handling:**
- On load error, display a placeholder: centered `?` character at `3rem`, weight `700`, color `var(--color-text-muted)`, with a `1px dashed` border of `var(--color-rule)` forming a `16:9` rectangle

#### Animation Specification

- `stepCount`: `0`
- Enter: standard transition (push or vanish)
- No ambient animation
- Image fades in with the slide's enter transition

#### Data Model (parsed)

```js
{
  id: "architecture-overview",
  type: "spotlight",
  next: [...],
  stepCount: 0,
  data: {
    image: "architecture-v2.svg",
    caption: "Platform architecture, Q1 2026",
    category: "TECHNICAL OVERVIEW",
    transition: "push"
  }
}
```

---

### 4.8 `mosaic` (slide type) — The Big Picture

**Important clarification:** The design decision states that the Mosaic is an **overlay**, not a slide type. It is defined in the deck preamble and triggered by the `M` hotkey. See Section 5 for the full Mosaic Overlay specification.

There is NO `type: mosaic` slide type. A slide authored as `type: mosaic` should be treated as an unknown type and produce the standard error:

```
Slide "id" has unknown type "mosaic".
```

---

## 5. Mosaic Overlay

The Mosaic is a full-screen overlay (not a slide type) that displays a spatial arrangement of 2-6 key points or themes, giving the audience a structural overview.

### 5.1 Trigger

- **Hotkey:** `M`
- **Toggle:** Press `M` to open. Press `M` again, `Escape`, or any navigation key (`ArrowRight`, `ArrowLeft`, `Space`) to dismiss.
- **No-op condition:** If no `[mosaic]` block is defined in the preamble, pressing `M` does nothing.
- **Mutual exclusion with Focus Mode:** Activating Mosaic instantly dismisses Focus Mode. Activating Focus Mode instantly dismisses Mosaic. They cannot coexist.

### 5.2 Content Source

Defined in the deck preamble `[mosaic]` block (see Section 2.3).

### 5.3 Visual Specification

**Overlay container:**
- Position: fixed, `inset: 0`, `z-index: 250` (above tree overlay at `z-index: 200`)
- Background: `rgba(255, 255, 255, 0.97)` (near-opaque white)
- Display: `flex`, centered both axes
- Transition in: `opacity 0 -> 1` over `200ms`, `ease-out`
- Transition out: `opacity 1 -> 0` over `150ms`, `ease-in`

**Grid layout:**
- 2-3 columns depending on cell count:
  - 2-3 cells: single row
  - 4 cells: 2x2 grid
  - 5-6 cells: 2 rows, 3 columns (last row may have fewer)
- Gap between cells: `2rem`
- Each cell is a card:
  - Width: `12rem`
  - Height: `10rem`
  - Background: `#f8f8fa`
  - Border: `1px solid var(--color-rule)`
  - Border radius: `var(--border-radius)` (`8px`)
  - Display: `flex`, `flex-direction: column`, centered

**Cell content:**
- Icon: `3em` width/height, `object-fit: contain`, centered
  - Default color: inherits (dark on light background)
  - Highlighted cell: `filter: brightness(0) invert(1)` (white on colored background)
- Label: below icon, `0.8125rem` (Caption scale), weight `600`, centered
  - Default color: `var(--color-text-heading)` (`#1a1a2e`)
  - Highlighted cell: `#ffffff`
- Cell number: small badge at top-left of cell, `0.6875rem`, weight `700`, color `var(--color-text-muted)`

**Highlighted cell:**
- Background: `var(--color-accent-1)` (`#c8a44a`)
- Border: `2px solid var(--color-accent-1)`
- Box-shadow: `0 0 0 4px color-mix(in srgb, var(--color-accent-1) 25%, transparent)`
- Text and icon: white

**Non-highlighted cells (when a highlight is active):**
- Opacity: `0.45`

**No highlight (default state):**
- All cells at full opacity, no cell has accent background

### 5.4 Interaction Behavior

**Initial highlight state:**
- Determined by the `mosaic-highlight` metadata field of the CURRENT slide when the overlay is opened
- If no `mosaic-highlight` field on the current slide: no cell highlighted
- If `mosaic-highlight: N`: cell N is highlighted (1-based index)

**Arrow key cycling while overlay is visible:**
- `ArrowRight`: moves highlight to the next cell (wraps from last to first)
- `ArrowLeft`: moves highlight to the previous cell (wraps from first to last)
- If no cell was initially highlighted, the first arrow key press highlights cell 1
- Highlight transitions: `150ms` for background/opacity changes

**Dismiss behavior:**
- Press `M` again: dismisses overlay
- Press `Escape`: dismisses overlay
- Press any navigation key (`Space`, `ArrowRight`, `ArrowLeft`) while the overlay is visible: first press cycles highlight (as above), does NOT dismiss. To navigate while mosaic is open, the user must first dismiss with `M` or `Escape`.

Wait — the design decision states: "Dismiss: press `M` again, `Escape`, or any navigation key." This means navigation keys DO dismiss the overlay.

**Corrected dismiss behavior:**
- Press `M` again: dismisses overlay
- Press `Escape`: dismisses overlay
- Press `ArrowRight`, `ArrowLeft`: cycles the highlight while overlay is visible (does NOT dismiss)
- Press `Space` or any other navigation key (not arrow keys): dismisses overlay

Actually, re-reading the design decision more carefully: "Dismiss: press `M` again, `Escape`, or any navigation key." AND "Arrow keys cycle highlight while overlay is visible."

So the behavior is:
- `M`: toggles overlay open/closed
- `Escape`: dismisses
- `ArrowRight` / `ArrowLeft`: cycles highlight (overlay stays open)
- `Space`, `Enter`, or other advance/back keys: dismisses overlay (navigation key)
- After dismiss: highlight state resets

**Corrected and final dismiss behavior:**
- `M`: dismisses overlay
- `Escape`: dismisses overlay
- `ArrowLeft` / `ArrowRight`: cycles highlight (overlay stays open)
- Any key that would normally trigger navigation (`Space` for advance): dismisses overlay and does NOT advance the slide (the key is consumed by the dismiss action)

**On dismiss:**
- The highlight state resets (not persisted)
- The per-slide `mosaic-highlight` value will apply fresh on next open

### 5.5 Interaction with Ambient Progression

Mosaic overlay **pauses Ambient Progression** (same behavior as Focus Mode). When dismissed, ambient motion resumes from the internal clock position (not from the beginning).

### 5.6 Interaction with Focus Mode

Mutually exclusive. Activating Mosaic instantly dismisses Focus Mode (zero transition). Activating Focus Mode instantly dismisses Mosaic (zero transition).

---

## 6. Vanish Transition

The Vanish is YarnCast's signature moment — a dissolve-to-white transition that creates a breath in the presentation.

### 6.1 Trigger

The `transition: vanish` metadata field on the INCOMING slide triggers The Vanish on the OUTGOING slide. The Vanish replaces the standard push transition.

```
id: the-reveal
type: statement
transition: vanish
weight: heavy

Trust.
```

When the engine navigates TO this slide, the outgoing slide undergoes The Vanish instead of the push animation.

### 6.2 Animation Sequence

The Vanish consists of three phases executed in sequence:

**Phase 1: Dissolve (600ms)**
- Every element on the outgoing slide simultaneously:
  - Scales toward the center of the slide: `scale(1) -> scale(0.85)`
  - Fades: `opacity 1 -> 0`
  - The feeling is of content being pulled backward into infinite depth
- Easing: `ease-in` (starts slow, accelerates — creates a gravity feeling)
- The slide container clips overflow, so scaling content does not leak outside

**Phase 2: White Hold (400ms)**
- The slide area is pure white (`var(--color-bg)`) for exactly 400ms
- No content is visible
- This is "one breath" — the audience has nothing to look at except the speaker

**Phase 3: Incoming Fade (350ms)**
- The incoming slide fades in from white
- `opacity 0 -> 1` over `350ms`, `ease-out`
- This is the standard `first-appear` animation, updated to 350ms/ease-out per the v2 motion tier changes

**Total duration:** 600 + 400 + 350 = **1350ms**

### 6.3 Edge Cases

**Vanish on the first slide of the deck:**
- The parser accepts `transition: vanish` on any slide, including the first.
- No error is produced, no console warning.
- The engine silently falls back to the standard `first-appear` fade-in because there is no outgoing slide to dissolve.
- The `transition: vanish` metadata is preserved on the slide object. If the user later navigates BACK to this slide and then FORWARD to it again, The Vanish applies to whatever outgoing slide exists at that point.

**Vanish when navigating backward:**
- When the user presses back and the CURRENT slide (being left) has `transition: vanish`, the standard `push` back-transition is used instead. The Vanish only applies to forward navigation.
- When navigating backward TO a slide that has `transition: vanish`, the standard back-push transition is used. The Vanish only triggers on forward entry.

**Vanish + Focus Mode:**
- Focus Mode dismisses instantly (zero transition time, no fade-out) before the Vanish begins.
- The full slide is visible for one frame (to establish the content that will dissolve).
- Then the Vanish begins its 600ms dissolve.
- The Focus Mode overlay (the dim layer with cutout) does NOT participate in the dissolve. It is chrome, not content. It is simply removed before the Vanish starts.

**Vanish + Mosaic Overlay:**
- If the Mosaic overlay is open when a navigation triggers a Vanish, the Mosaic is dismissed instantly (zero transition) before the Vanish begins.

**Vanish on step-reveal slides:**
- The Vanish only applies to slide-to-slide transitions, not within-slide step reveals. If a slide has `stepCount > 0` and `transition: vanish`, the step reveals use their normal animations. The Vanish applies only when transitioning FROM a previous slide TO this slide.

**Vanish on branch screens:**
- If the slide after a branch selection has `transition: vanish`, the Vanish applies to the branch selection screen (outgoing) as normal.

### 6.4 Implementation Notes

- The dissolve animation should be applied to the `.slide-pane` wrapper, not individual elements. Apply `transform: scale(0.85)` and `opacity: 0` to the entire pane.
- Use a CSS animation or JS-driven animation with the three phases sequenced via timeouts or animation events.
- The white hold phase is simply the absence of any visible pane — the slide container's white background shows through.

---

## 7. Interaction Innovations

### 7.1 Presenter View

#### Purpose

A secondary window showing the speaker a private cockpit: current slide, next destinations, and time tracking.

#### Activation

- **Hotkey:** `P` (opens Presenter View popup)
- **Mechanism:** `window.open()` targeting the same `index.html` with a URL parameter: `?presenter=true`
- **Works from `file://`** — no server required

#### Presenter View Layout

The popup window renders a completely different layout when `?presenter=true` is detected:

**Window title:** Value of `title` from preamble, or `"YarnCast Presenter"` if omitted.

**Three-panel layout:**

1. **Current Slide (left, ~50% width):**
   - Live-rendered (not a screenshot) — reflects step-reveal state in real time
   - Scaled down to fit the panel
   - Maintains 16:9 aspect ratio

2. **Graph Neighborhood (right-top, ~50% width, ~60% height):**
   - Shows the immediate next destinations (1-3 cards)
   - For single-next slides: shows the one next slide as a thumbnail with label
   - For branch-point slides: shows all branch targets as simplified cards (title text + type badge, no thumbnails — the presenter already knows the content)
   - For terminal slides (no next): shows "End of path" message

3. **Time Tracking (right-bottom, ~50% width, ~40% height):**
   - **Elapsed time:** A large number showing minutes elapsed since presentation started (counted from the first advance or 30 seconds after init, whichever comes first). Format: `"12 min"` or `"1h 05 min"` if > 60 min.
   - **Elapsed time color** (based on ratio of elapsed to `duration`):
     - Green (`#2ecc71`): 0-60% consumed
     - Amber (`#e67e22`): 60-90% consumed
     - Red (`#c0392b`): beyond 90% consumed
     - If no `duration` configured: always neutral white
   - **Pace word** (only shown if `duration` is configured):
     - Calculation: `(slides_completed / total_slides) / (elapsed_time / duration)`
     - Ratio > 0.9: `"On pace"` (green `#2ecc71`)
     - Ratio > 1.1: `"Ahead"` (green `#2ecc71`)
     - Ratio < 0.9: `"Behind"` (amber `#e67e22`)
     - Never red — the guidance stays calm
   - `slides_completed` = number of unique slide IDs visited (not steps)
   - `total_slides` = total number of slides in the graph

#### Cross-Window Communication

**Protocol:** `BroadcastChannel` API with channel name `"yarncast"`.

**Message types:**

| Message | Direction | Payload |
|---------|-----------|---------|
| `navigate` | Presenter -> Audience | `{ type: "navigate", slideId, step }` |
| `state` | Audience -> Presenter | `{ type: "state", slideId, step, history }` |
| `heartbeat` | Presenter -> Audience | `{ type: "heartbeat", timestamp }` |
| `focus` | Presenter -> Audience | `{ type: "focus", active, x, y }` |

**Fallback:** If `BroadcastChannel` is not available, fall back to `localStorage` events. Write to a key `yarncast_msg` with JSON payload; listen for `storage` events.

#### Audience Window Input Suppression

While the presenter `BroadcastChannel` is active:
- The audience window ignores ALL direct navigation input (click-to-advance, keyboard navigation)
- It becomes a pure display surface
- **Mechanism:** Presenter sends a heartbeat message every `2000ms`. While heartbeats are received, audience input handlers are suppressed. When heartbeats stop arriving, input handlers reactivate after a `5000ms` grace period.
- No visible indicator of controlled mode appears on the audience window.

#### Window Lifecycle

- When Presenter View is closed (window closed, tab closed), the audience window continues normally with full navigation controls.
- No state change is triggered on the audience window.
- The heartbeats simply stop, and after the 5-second grace period, the audience window reactivates its own input handlers.

#### Navigation in Presenter View

All navigation happens in the Presenter View window. The presenter uses:
- `Space` / `ArrowRight`: advance
- `ArrowLeft`: back
- Click on a neighborhood card: navigate to that slide
- `T`: open tree overlay (in the presenter window)
- `F`: toggle Focus Mode (transmitted to audience window)
- `M`: toggle Mosaic overlay (on both windows simultaneously)

Each navigation action sends a `navigate` message to the audience window, which updates its display accordingly.

---

### 7.2 Live Focus

#### Purpose

Allows the speaker to dim everything except a specific region of the slide, directing audience attention without annotation.

#### Activation

- **Hotkey:** `F` to enter Focus Mode. Then click on the slide to place the focus region.
- **Dismiss:** Press `F` again, `Escape`, or any navigation key. Navigation dismisses instantly (no fade-out).

#### Visual Treatment

- A dark semi-transparent overlay covers the entire slide
- Overlay color: `rgba(0, 0, 0, 0.5)` (black at 50% opacity)
- A circular region around the click point is cut out, revealing the slide at full brightness
- **Implementation:** CSS `radial-gradient` mask or SVG mask on an overlay div positioned over the slide pane
- The overlay is chrome (UI), not content — it does not participate in Vanish transitions

#### Focus Region

- **Radius:** 18% of slide width (fixed, not configurable)
- At 1280px slide width: ~230px diameter circle
- **Edge treatment:** Soft feathered gradient from 0% to 50% overlay opacity over 3-4% of slide width
- Implementation: `radial-gradient(circle at {x}% {y}%, transparent 14%, rgba(0,0,0,0.5) 18%)`

#### Coordinate Mapping

```
focusX = (clickX - slideElement.getBoundingClientRect().left) / slideElement.clientWidth * 100
focusY = (clickY - slideElement.getBoundingClientRect().top) / slideElement.clientHeight * 100
```

These percentage coordinates are resolution-independent and transmitted to the audience window via BroadcastChannel.

#### Repositioning

While Focus Mode is active, clicking a new point glides the focus region to the new location over `200ms`, `ease-out`. No need to dismiss and re-enter.

#### Transition Timing

- **Enter Focus Mode:** Overlay appears over `200ms`, `ease-out` (from `opacity 0` to `opacity 1`)
- **Reposition:** Focus region glides over `200ms`, `ease-out`
- **Dismiss (F or Escape):** Overlay fades over `200ms`, `ease-out` (from `opacity 1` to `opacity 0`)
- **Dismiss (navigation):** Instant removal, no fade (the slide transition provides visual continuity)

#### Slide Type Restrictions

| Slide Type | Focus Mode Behavior |
|-----------|---------------------|
| All content slides | Works normally |
| `blackout` | No-op (nothing to focus on) |
| Branch screens (`__branch__*`) | No-op (interactive selection, not content) |

#### Interaction with Ambient Progression

Ambient animation pauses immediately when Focus Mode is active. No fade-out of the animation. When Focus Mode is dismissed, ambient motion resumes from the current position of its internal clock.

#### Interaction with Mosaic Overlay

Mutually exclusive. Activating Focus Mode instantly dismisses Mosaic. Activating Mosaic instantly dismisses Focus Mode.

#### `prefers-reduced-motion`

Focus Mode transitions still apply (they are functional, not decorative). The `200ms` overlay fade is retained. Only the `200ms` reposition glide is reduced to instant snap.

---

### 7.3 Ambient Progression

#### Purpose

Certain slide types support optional ambient motion — subtle, continuous visual change that keeps the slide feeling alive without competing for attention.

#### Applicable Slide Types and Behaviors

| Slide Type | Ambient Behavior | Cycle Duration | Easing |
|-----------|-----------------|----------------|--------|
| `metric` | Faint, slow gradient/hue shift on background pseudo-element. Opacity oscillation `0.0 -> 0.03`. | `6000ms` | `sine` |
| `pulse` | Subtle pulse on visualization elements. Ring: `1px` outward offset per segment, staggered. Line: dot `scale(1.0 -> 1.02)`, staggered `500ms`. Scale: `opacity 1.0 -> 0.98`. | `4000ms` | `sine` |
| `blackout` | Hint line opacity oscillation `0.03 -> 0.06`. | `8000ms` | `sine` |

**Sine easing CSS:** `cubic-bezier(0.37, 0, 0.63, 1)`

#### Default State

Ambient motion is ON by default for applicable slide types. No opt-in required.

#### Per-Slide Override

```
ambient: off
```

Disables ambient motion on that specific slide.

#### `prefers-reduced-motion`

When active, ALL Tier 3 (ambient) motion is suppressed entirely. No oscillation, no gradient shift, nothing.

#### Focus Mode Interaction

Ambient animation pauses immediately when Focus Mode is active. Resumes from internal clock position on Focus Mode dismiss.

#### Mosaic Overlay Interaction

Ambient animation pauses when Mosaic overlay is open (same behavior as Focus Mode). Resumes from internal clock position on dismiss.

#### Implementation

- Each ambient animation runs on a `requestAnimationFrame` loop or CSS `@keyframes` animation
- An internal clock (monotonic timestamp) tracks position within the cycle
- On pause: record current clock position
- On resume: continue from recorded position
- The animation never restarts from the beginning on resume

---

### 7.4 Branch Momentum

#### Purpose

Extends the existing visited-branch tracking into a richer narrative signal with adaptive prompts and visual hierarchy.

#### Visited Card Visual Treatment

When a branch has been visited, its card on the branch selection screen is rendered differently:

| Property | Unvisited | Visited |
|----------|-----------|---------|
| Scale | `1.0` | `0.92` |
| Opacity | `1.0` | `0.55` |
| Checkmark badge | absent | present (existing badge) |

The three signals (scale + opacity + checkmark) reinforce each other. The `transform: scale(0.92)` and `opacity: 0.55` are applied to the `.branch-card` element.

**Visited cards remain selectable.** They are NOT locked out. The speaker can re-enter any branch.

#### Adaptive Branch Prompts

The branch prompt text (currently always "Choose a topic:") evolves based on state:

| Condition | Prompt Text |
|-----------|-------------|
| First visit (0 of N visited) | `"Where should we go first?"` |
| Subsequent visits (1 to N-1 visited) | `"We have covered {visited} of {total}. What is next?"` |
| Final unvisited branch (N-1 of N visited) | `"One path remains:"` |
| All branches visited | `"All paths explored. Moving forward."` (with auto-advance) OR `"All paths explored."` (without auto-advance — see below) |

**`{visited}`** = number of branches from this branch point in `visitedBranches` set.
**`{total}`** = `parentSlide.next.length`.

#### "All Paths Explored" Auto-Advance

When all branches from a branch point have been visited:

- **If a convergence slide exists** (found via existing `_findConvergenceSlide()` logic):
  - Prompt: `"All paths explored. Moving forward."`
  - Auto-advances to the convergence slide after `1500ms`
  - During the 1500ms, no user input is needed (but advance/back still work if pressed)

- **If no convergence slide exists** (all branch paths are terminal):
  - Prompt: `"All paths explored."`
  - Does NOT auto-advance. The branch screen holds.
  - Speaker can use Tree overlay (`T`) or press back to navigate manually.

#### Keyboard Default Focus on Revisited Branch Screens

When returning to a branch screen:
- Focus defaults to the **first unvisited branch** (not the first card in the list)
- If all branches are visited, focus defaults to the first card
- Keyboard wrap-around (`_branchMoveFocus` modulo) continues to cycle through ALL cards including visited ones

#### Covered Count Timing

Updates immediately when the speaker returns to the branch screen. The `visitedBranches` set is updated at the moment of branch selection (existing behavior). The branch screen re-renders with current state.

---

### 7.5 Presenter View Tempo Awareness

Tempo tracking is integrated into Presenter View (Section 7.1). This subsection provides the precise calculation rules.

#### Elapsed Time

- Timer starts on the first advance action OR 30 seconds after `DOMContentLoaded`, whichever comes first
- Displayed as: `"12 min"` (under 60 min) or `"1h 05 min"` (60+ min)
- Updates every second

#### Pace Calculation

Only active when `duration` is set in the preamble.

```
pace_ratio = (unique_slides_visited / total_slides) / (elapsed_minutes / duration_minutes)
```

| Ratio | Word | Color |
|-------|------|-------|
| > 1.1 | `"Ahead"` | Green `#2ecc71` |
| 0.9 - 1.1 | `"On pace"` | Green `#2ecc71` |
| < 0.9 | `"Behind"` | Amber `#e67e22` |

The pace word is never red. "Behind" is guidance, not judgment.

#### Elapsed Time Color

Independent from pace word. Based on time consumed:

| Time Ratio | Color |
|-----------|-------|
| 0-60% of duration | Green `#2ecc71` |
| 60-90% of duration | Amber `#e67e22` |
| > 90% of duration | Red `#c0392b` |

If no `duration` configured: elapsed time is displayed in neutral white (`rgba(255, 255, 255, 0.8)`).

---

## 8. Visual Language Changes

### 8.1 New CSS Custom Properties

Add to `theme.css` `:root`:

```css
/* New in v2 */
--color-text-heading: #1a1a2e;  /* Charcoal — for headings, titles, labels */

/* New typographic scale */
--font-size-display-xl: 6rem;     /* metric numbers */
--font-size-display:    3.5rem;   /* statement text, major headings */
--font-size-title:      2.25rem;  /* section labels (was 2.5rem) */
--font-size-body:       1.125rem; /* unchanged */
--font-size-caption:    0.8125rem;/* new — replaces some uses of --font-size-small */
--font-size-label:      0.6875rem;/* new — smallest text */
```

**Retained unchanged:**
```css
--font-size-small: 0.875rem;  /* kept for backward compat in existing types */
```

### 8.2 Color Token Migration

**`--color-text-heading` (`#1a1a2e`) replaces `--color-primary` (`#1a2b4a`) for text-color usages:**

Migrate these CSS selectors to use `var(--color-text-heading)` instead of `var(--color-primary)`:

| Selector | Current | New |
|----------|---------|-----|
| `.slide-title .t-title` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |
| `.slide-numbered .slide-heading` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |
| `.slide-icon-bullets .slide-heading` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |
| `.slide-barchart .slide-heading` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |
| `.item-label` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |
| `.num-circle.inactive` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |
| `.icon-badge` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |
| `.branch-prompt` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |
| `.branch-card-label` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |
| `.detail-badge` | `background: var(--color-primary)` | stays `--color-primary` (background use) |
| `.detail-name` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |
| `.detail-total-value` | `color: var(--color-primary)` | `color: var(--color-text-heading)` |

**Usages that STAY with `--color-primary`** (structural/background):

| Selector | Usage | Stays |
|----------|-------|-------|
| `.hero-panel` | `background` | `--color-primary` |
| `.comparison-panel.right` | `background` | `--color-primary` |
| `.comparison-panel.left .c-label` | `color` | `--color-primary` |
| `.comparison-panel.left .c-heading` | `color` | `--color-primary` |
| `.detail-badge` | `background` | `--color-primary` |
| `.detail-card-total` | `background: color-mix(... --color-primary ...)` | `--color-primary` |

### 8.3 Typography Scale Changes

The `--font-size-title` changes from `2.5rem` to `2.25rem`. This affects:
- `.slide-title .t-title` uses `var(--font-size-title)` — will become `2.25rem`
- Existing `calc(var(--font-size-title) * 0.85)` references will compute to slightly smaller values
- Existing `calc(var(--font-size-title) * 0.75)` references similarly

New types use the new scale tokens directly.

### 8.4 Motion Tier 1 Changes (Global)

**All Tier 1 (structural) transitions move to 350ms ease-out.**

Update these CSS animations:

```css
/* BEFORE (v1) */
.slide-pane.transitioning-out-left  { animation: slide-out-left  0.4s ease-in-out forwards; }
.slide-pane.transitioning-in-right  { animation: slide-in-right  0.4s ease-in-out forwards; }
.slide-pane.transitioning-out-right { animation: slide-out-right 0.4s ease-in-out forwards; }
.slide-pane.transitioning-in-left   { animation: slide-in-left   0.4s ease-in-out forwards; }
.slide-pane.first-appear            { animation: fade-in         0.4s ease-out forwards; }

/* AFTER (v2) */
.slide-pane.transitioning-out-left  { animation: slide-out-left  0.35s ease-out forwards; }
.slide-pane.transitioning-in-right  { animation: slide-in-right  0.35s ease-out forwards; }
.slide-pane.transitioning-out-right { animation: slide-out-right 0.35s ease-out forwards; }
.slide-pane.transitioning-in-left   { animation: slide-in-left   0.35s ease-out forwards; }
.slide-pane.first-appear            { animation: fade-in         0.35s ease-out forwards; }
```

**Update JS animation references:**

In `animator.js`:
- Push transition safety timeout: change from `600` to `500` (350ms animation + 150ms buffer)
- `first-appear` safety timeout: change from `500` to `500` (unchanged, already adequate)

**Branch card transitions:**

In `slides.css`:
```css
/* BEFORE */
.branch-card { transition: transform 0.2s ease, box-shadow 0.2s ease; }

/* AFTER */
.branch-card { transition: transform 0.35s ease-out, box-shadow 0.35s ease-out; }
```

**FLIP morph transitions in `animator.js`:**

Update these JS-set transition values:

```js
// BEFORE
cell.style.transition = 'transform 0.4s ease-out';
// AFTER
cell.style.transition = 'transform 0.35s ease-out';

// BEFORE
newCell.style.transition = 'transform 0.3s ease-out, opacity 0.3s ease-out';
// AFTER
newCell.style.transition = 'transform 0.35s ease-out, opacity 0.35s ease-out';
```

All morph/FLIP animations: standardize to `0.35s ease-out`.

**Bar chart segment transitions:**

```css
/* BEFORE */
.bar-track { transition: height 0.3s ease-out; }
.bar-segment { transition: height 0.3s ease-out; }

/* AFTER */
.bar-track { transition: height 0.35s ease-out; }
.bar-segment { transition: height 0.35s ease-out; }
```

JS-driven bar grow/shrink: update `0.3s` to `0.35s` and timeouts accordingly.

**Morph-back animations:**

```js
// BEFORE
leavingCell.style.transition = 'transform 0.25s ease-in, opacity 0.25s ease-in';
// AFTER
leavingCell.style.transition = 'transform 0.35s ease-in, opacity 0.35s ease-in';

// BEFORE
cell.style.transition = 'transform 0.35s ease-out';
// AFTER  (already 0.35s — no change needed)
cell.style.transition = 'transform 0.35s ease-out';
```

**Tree zoom transition:**

```js
// BEFORE
overlay.style.transition = 'transform 0.5s ease-in-out, opacity 0.5s ease-in-out';
// This is a Tier 1 structural transition — update to:
overlay.style.transition = 'transform 0.35s ease-out, opacity 0.35s ease-out';
// Update timeout from 520 to 400
```

### 8.5 `prefers-reduced-motion` Behavior

When `prefers-reduced-motion: reduce` is active:

| Tier | Normal Behavior | Reduced Behavior |
|------|----------------|-----------------|
| Tier 3 (ambient) | Oscillation animations | Suppressed entirely |
| Tier 2 (semantic) | FLIP morphs, count-ups, line draws | Instant state changes (no duration, end state appears immediately) |
| Tier 1 (structural) | Push transitions at 350ms | Simple crossfades at `150ms` |

Implementation: Check `window.matchMedia('(prefers-reduced-motion: reduce)').matches` at init and on `change` event. Store result in `YC.engine.reducedMotion` (boolean). All animation functions check this flag.

### 8.6 Weight-as-Meaning Convention

Establish this convention across all slide types:

| Weight | Meaning | Usage |
|--------|---------|-------|
| `800-900` | "This is the point of the slide" | Anchors: metric values, statement text, slide headings |
| `600-700` | "This is a supporting label" | Category labels, item labels, frame elements |
| `400` | "This is context" | Body text, descriptions, captions |

Do NOT use bold (`<strong>`) for emphasis within body text. If something is important enough to bold, it should be its own element at a higher hierarchy level. The existing `parseInlineBold()` function is retained for backward compatibility with existing `hero` body content but is not extended to new types.

---

## 9. Parser Changes Required

### 9.1 Preamble Parsing

The parser must be extended to recognize an optional preamble block before the first `---` separator.

**Algorithm:**
1. Split the deck text on `\n---\n` as before.
2. Examine the first chunk. If it contains an `id:` field, it is a slide (no preamble). Process all chunks as slides.
3. If the first chunk does NOT contain an `id:` field, it is the preamble. Remove it from the chunks array and parse it separately.

**Preamble parsing:**
1. Parse key-value fields (`duration`, `title`) using the same `key: value` regex as slide metadata.
2. Look for a `[mosaic]` line. Everything after it (until end of chunk) is the mosaic block.
3. Parse mosaic lines with regex: `/^(\d+)\.\s+([^\|]+\.svg)\s*\|\s*(.+)$/i`
4. Store preamble data on the graph result object:

```js
{
  slides: Map,
  entryId: string,
  errors: [],
  preamble: {
    duration: 45,         // number or null
    title: "My Talk",     // string or null
    mosaic: [             // array or null
      { icon: "compass.svg", label: "Strategy" },
      { icon: "lightning.svg", label: "Execution" },
      // ...
    ]
  }
}
```

### 9.2 New Slide Type Parsers

Add to the `switch` statement in `YC._parseSlide`:

```js
case 'statement':  return YC._parseStatement(base, meta, body);
case 'metric':     return YC._parseMetric(base, meta, body);
case 'tension':    return YC._parseTension(base, body);
case 'pulse':      return YC._parsePulse(base, meta, body);
case 'sequence':   return YC._parseSequence(base, meta, body);
case 'blackout':   return YC._parseBlackout(base, meta, body);
case 'spotlight':  return YC._parseSpotlight(base, meta, body);
```

Each parser function extracts the relevant metadata fields and body content as specified in Section 4.

### 9.3 Cross-Cutting Metadata Extraction

For ALL slide types, after type-specific parsing, extract these fields from `meta`:

```js
// In _parseSlide, after the switch:
if (slide) {
  slide.data.transition = YC._parseTransition(meta, slide.id);
  slide.data.mosaicHighlight = meta['mosaic-highlight'] ? parseInt(meta['mosaic-highlight'], 10) : null;
  if (['metric', 'pulse', 'blackout'].includes(slide.type)) {
    slide.data.ambient = meta['ambient'] === 'off' ? false : true;
  }
}
```

### 9.4 Transition Field Validation

```js
YC._parseTransition = function(meta, slideId) {
  const raw = meta['transition'];
  if (!raw) return 'push';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'push' || normalized === 'vanish') return normalized;
  console.warn(`[YarnCast] Slide "${slideId}": unknown transition "${raw}" — using "push". Valid values: push, vanish.`);
  return 'push';
};
```

### 9.5 Statement Parser

```js
YC._parseStatement = function(base, meta, body) {
  const weight = (meta['weight'] || 'heavy').toLowerCase();
  const mood = meta['mood'] === 'gravity' ? 'gravity' : null;
  base.data = {
    text: body.trim(),
    weight: weight === 'light' ? 'light' : 'heavy',
    mood: mood
  };
  base.stepCount = 0;
  return base;
};
```

### 9.6 Metric Parser

```js
YC._parseMetric = function(base, meta, body) {
  const lines = body.split('\n').map(l => l.trim()).filter(Boolean);
  const validBgs = ['gold', 'blue', 'green', 'orange', 'purple', 'navy'];
  const bg = meta['background'];
  base.data = {
    value: lines[0] || '',
    label: lines[1] || '',
    context: lines[2] || '',
    background: (bg && validBgs.includes(bg.toLowerCase())) ? bg.toLowerCase() : null
  };
  base.stepCount = 0;
  return base;
};
```

### 9.7 Tension Parser

```js
YC._parseTension = function(base, body) {
  const parseSection = (sectionText) => {
    const lines = sectionText.split('\n');
    let heading = '', bodyText = '';
    for (const line of lines) {
      const tl = line.trim();
      if (tl.startsWith('# ')) { heading = tl.slice(2).trim(); continue; }
      const kv = tl.match(/^body:\s*(.+)$/i);
      if (kv) { bodyText = kv[1].trim(); }
    }
    return { heading, body: bodyText };
  };
  const beforeMatch = body.match(/\[before\]([\s\S]*?)(?=\[after\]|$)/i);
  const afterMatch  = body.match(/\[after\]([\s\S]*?)$/i);
  base.data = {
    before: beforeMatch ? parseSection(beforeMatch[1]) : { heading: '', body: '' },
    after:  afterMatch  ? parseSection(afterMatch[1])  : { heading: '', body: '' }
  };
  base.stepCount = 2;
  return base;
};
```

### 9.8 Pulse Parser

Follows the same segment parsing pattern as `_parseBarChart` but with `viz` field and no `[chart:]` blocks.

```js
YC._parsePulse = function(base, meta, body) {
  const lines = body.split('\n');
  let title = '';
  const segments = [];
  let currentSeg = null;
  let descLines = [];
  const validViz = ['ring', 'line', 'scale'];
  const viz = (meta['viz'] || '').toLowerCase();

  if (!validViz.includes(viz)) {
    console.warn(`[YarnCast] Pulse slide "${base.id}" has invalid viz "${meta['viz']}". Valid: ring, line, scale.`);
  }

  const flushSeg = () => {
    if (currentSeg) { currentSeg.description = descLines.join(' ').trim(); descLines = []; }
  };

  for (const line of lines) {
    const tl = line.trim();
    if (tl.startsWith('# ')) { title = tl.slice(2).trim(); continue; }
    const sm = tl.match(/^-\s+([^|]+)\|\s*([\d,.$%\s\w]+?)(?:\s*\|\s*(--[\w-]+))?\s*$/);
    if (sm) {
      flushSeg();
      const rawValue = sm[2].trim().replace(/[,$%\s]/g, '');
      currentSeg = {
        name: sm[1].trim(),
        value: parseFloat(rawValue) || 0,
        rawValue: sm[2].trim(),
        color: sm[3] ? sm[3].trim() : null,
        description: ''
      };
      segments.push(currentSeg);
      descLines = [];
      continue;
    }
    if (currentSeg && tl.length > 0) { descLines.push(tl); }
  }
  flushSeg();

  base.data = { title, viz: validViz.includes(viz) ? viz : 'ring', segments };
  base.stepCount = segments.length;
  return base;
};
```

### 9.9 Sequence Parser

```js
YC._parseSequence = function(base, meta, body) {
  // Reuses the same numbered-item parsing as _parseNumbered
  const lines = body.split('\n');
  let title = '';
  const items = [];
  let currentItem = null;
  let descLines = [];

  for (const line of lines) {
    const tl = line.trim();
    if (tl.startsWith('# ')) { title = tl.slice(2).trim(); continue; }
    const im = tl.match(/^(\d+)\.\s+(.+)$/);
    if (im) {
      if (currentItem) { currentItem.description = descLines.join(' ').trim(); }
      currentItem = { label: im[2].trim(), description: '' };
      descLines = [];
      items.push(currentItem);
      continue;
    }
    if (currentItem && tl.length > 0) { descLines.push(tl); }
  }
  if (currentItem) currentItem.description = descLines.join(' ').trim();

  base.data = {
    title,
    direction: (meta['direction'] || 'horizontal').toLowerCase(),
    items
  };
  base.stepCount = items.length;
  return base;
};
```

### 9.10 Blackout Parser

```js
YC._parseBlackout = function(base, meta, body) {
  base.data = { hint: body.trim() };
  base.stepCount = 0;
  return base;
};
```

### 9.11 Spotlight Parser

```js
YC._parseSpotlight = function(base, meta, body) {
  base.data = {
    image: meta['image'] || '',
    caption: meta['caption'] || '',
    category: meta['category'] || ''
  };
  if (!base.data.image) {
    console.warn(`[YarnCast] Spotlight slide "${base.id}" has no image field.`);
  }
  base.stepCount = 0;
  return base;
};
```

---

## 10. Existing Slide Types — What Changes

### 10.1 All Existing Types — Common Changes

These changes apply to ALL existing slide types (`title`, `numbered`, `icon-bullets`, `hero`, `comparison`, `bar-chart`):

1. **Color token migration:** Replace `var(--color-primary)` with `var(--color-text-heading)` for text-color usages as detailed in Section 8.2. Structural/background usages of `--color-primary` remain unchanged.

2. **Motion Tier 1 update:** All push transition durations change from `0.4s ease-in-out` to `0.35s ease-out`. All `first-appear` durations change to `0.35s ease-out`. See Section 8.4 for complete list.

3. **Cross-cutting metadata:** All slides now accept `transition` and `mosaic-highlight` fields. The parser extracts these for all types.

4. **Typographic scale:** `--font-size-title` changes from `2.5rem` to `2.25rem`. All existing references to this variable will reflect the new size.

### 10.2 `title` — No Functional Changes

- Color migration only (`.t-title` color)
- Transition timing update
- No layout or behavioral changes

### 10.3 `numbered` — No Functional Changes

- Color migration (`.slide-heading`, `.item-label`, `.num-circle.inactive`)
- FLIP morph timing: update to `0.35s ease-out`
- Morph-back timing: leaving cell updated to `0.35s ease-in`
- No layout or behavioral changes

### 10.4 `icon-bullets` — No Functional Changes

- Same changes as `numbered` (color migration, timing updates)
- No layout or behavioral changes

### 10.5 `hero` — No Functional Changes

- Hero panel background stays `--color-primary` (structural use)
- `parseInlineBold` accent color references: no change (hero-specific inline styling)
- Transition timing update
- No layout or behavioral changes

### 10.6 `comparison` — No Functional Changes

- Right panel background stays `--color-primary` (structural use)
- Left panel text colors migrated where appropriate
- Transition timing update
- No layout or behavioral changes

### 10.7 `bar-chart` — No Functional Changes

- Color migration (`.slide-heading`, `.detail-name`, `.detail-total-value`)
- `.detail-badge` background stays `--color-primary`
- Bar segment grow/shrink timing: update to `0.35s ease-out` / `0.35s ease-in`
- No layout or behavioral changes

### 10.8 Branch Selection Screen (`__branch__`) — Functional Changes

The branch selection screen receives the Branch Momentum enhancements:

1. **Adaptive prompt text** (Section 7.4)
2. **Visited card visual hierarchy:** scale `0.92`, opacity `0.55` on visited cards
3. **Default focus:** first unvisited branch on revisit
4. **Auto-advance:** when all paths explored and convergence exists
5. **Branch card transition timing:** `0.35s ease-out` (Section 8.4)

These are the only functional changes to existing code.

---

## Appendix A: Complete Hotkey Map (v2)

| Key | Context | Action |
|-----|---------|--------|
| `Space` | Normal slide | Advance |
| `Space` | Branch screen | Select focused card |
| `Space` | Mosaic overlay | Dismiss overlay |
| `ArrowRight` | Normal slide | Advance |
| `ArrowRight` | Branch screen | Move focus right |
| `ArrowRight` | Mosaic overlay | Cycle highlight right |
| `ArrowLeft` | Normal slide | Back |
| `ArrowLeft` | Branch screen | Move focus left |
| `ArrowLeft` | Mosaic overlay | Cycle highlight left |
| `Enter` | Branch screen | Select focused card |
| `Escape` | Any | Close overlay (Tree, Mosaic, Focus Mode) |
| `T` | Any | Toggle Tree overlay |
| `P` | Audience window | Open Presenter View popup |
| `F` | Normal slide | Toggle Focus Mode |
| `F` | Blackout / Branch | No-op |
| `M` | Any | Toggle Mosaic overlay (no-op if no mosaic defined) |

**Priority when multiple overlays could be active:**
- Mosaic and Focus Mode are mutually exclusive (activating one dismisses the other)
- Tree overlay dismisses on `Escape`; Mosaic dismisses on `Escape`; Focus dismisses on `Escape`. If multiple were somehow open, `Escape` dismisses the topmost (highest z-index).
- Opening Tree overlay does NOT dismiss Mosaic or Focus Mode (they occupy different z-layers)

---

## Appendix B: z-index Stack

| Layer | z-index | Element |
|-------|---------|---------|
| Slide content | 0 | `.slide` |
| Dot indicator | 10 | `.dot-indicator` |
| Toolbar | 50 | `#toolbar` |
| Focus Mode overlay | 100 | `#focus-overlay` (new) |
| Tree overlay | 200 | `#tree-overlay` |
| Mosaic overlay | 250 | `#mosaic-overlay` (new) |

---

## Appendix C: New DOM Elements Required in index.html

```html
<!-- Focus Mode overlay (inside #slide-container, after slides) -->
<div id="focus-overlay"></div>

<!-- Mosaic overlay (sibling of #tree-overlay) -->
<div id="mosaic-overlay">
  <div id="mosaic-grid"></div>
</div>
```

---

## Appendix D: New File/Folder Requirements

| Path | Purpose |
|------|---------|
| `images/` | Directory for spotlight slide images (SVG, PNG, JPG) |

No new JS or CSS files. All code is added to the existing files:
- Parser additions: `src/parser.js`
- Renderer additions: `src/renderer.js`
- Animation additions: `src/animator.js`
- Engine additions (hotkeys, focus, mosaic, presenter): `src/engine.js`
- Style additions: `styles/slides.css` (slide types), `styles/theme.css` (tokens)

---

## Appendix E: CSS Animation Definitions Required

```css
/* Vanish dissolve (applied to outgoing .slide-pane) */
@keyframes vanish-dissolve {
  from { transform: scale(1); opacity: 1; }
  to   { transform: scale(0.85); opacity: 0; }
}

/* Vanish incoming (applied to incoming .slide-pane after white hold) */
@keyframes vanish-appear {
  from { opacity: 0; }
  to   { opacity: 1; }
}

.slide-pane.vanish-out {
  animation: vanish-dissolve 0.6s ease-in forwards;
}

.slide-pane.vanish-in {
  animation: vanish-appear 0.35s ease-out forwards;
}

/* Mosaic overlay */
#mosaic-overlay {
  position: fixed;
  inset: 0;
  z-index: 250;
  background: rgba(255, 255, 255, 0.97);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease-out;
}
#mosaic-overlay.visible {
  opacity: 1;
  pointer-events: all;
}

/* Focus overlay */
#focus-overlay {
  position: absolute;
  inset: 0;
  z-index: 100;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s ease-out;
}
#focus-overlay.active {
  opacity: 1;
}

/* Blackout ambient */
@keyframes blackout-breathe {
  0%, 100% { opacity: 0.03; }
  50%      { opacity: 0.06; }
}

/* Metric ambient */
@keyframes metric-ambient {
  0%, 100% { opacity: 0; }
  50%      { opacity: 0.03; }
}
```

---

*End of specification. This document contains all information needed to implement YarnCast v2. No design questions remain open.*

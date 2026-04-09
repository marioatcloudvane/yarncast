# FEATURE_SPEC_IMAGE_SVG_REVEAL.md

YarnCast — Feature Specification: `image` and `svg-reveal` Slide Types
Version: 1.0 | Status: Ready for Implementation | Date: 2026-04-07

---

## 1. Overview

This document specifies two new slide types for YarnCast:

**`image`** — A full-bleed, cinematic image slide. No padding, no heading, no category label. An optional one-line caption with a dark gradient overlay. `stepCount: 0` (static). The image is always `object-fit: cover`. The only authoring lever beyond the image path is an optional `focus` field mapping to `object-position`.

**`svg-reveal`** — A padded diagram-reveal slide. Displays an external SVG file as inline SVG. SVG elements carrying `data-step="N"` are hidden until step N is reached. Elements without `data-step` are always visible. An optional heading renders above the SVG. `stepCount` equals the count of unique `data-step` integer values found in the SVG.

Both types share the same dark-background error treatment. `svg-reveal` introduces the only async infrastructure in the system: SVG preloading via `fetch()` during engine init, with the loaded SVG text stored on `slide.data.svgContent` so all rendering is synchronous from that point forward.

**Files to change:**
- `src/parser.js`
- `src/renderer.js`
- `src/animator.js`
- `src/engine.js`
- `styles/slides.css`
- `index.html`
- `images/data-flow.svg` (new demo file, described in Section 10)

---

## 2. Content Format (Authoring Syntax)

### 2.1 `image`

```
id: team-photo
type: image
image: team-retreat-2025.jpg
caption: Lake Como, October 2025
focus: top
next: next-slide
```

**Fields:**

| Field | Required | Type | Description |
|-------|----------|------|-------------|
| `id` | Yes | string | Slide identifier. |
| `type` | Yes | `image` | Literal. |
| `image` | Yes | string | Filename relative to `images/` folder (e.g., `team-photo.jpg`). Same path convention as `spotlight` and `annotate`. |
| `caption` | No | string | One line of overlay caption text. If absent, no caption and no gradient is rendered. |
| `focus` | No | string | CSS `object-position` value. Default: `center center`. Examples: `top`, `30% 70%`, `right center`. |
| `next` | No | string | Next slide ID. |
| `transition` | No | `push` \| `vanish` | Slide transition. Default: `push`. |

**Body:** Ignored. No body content is parsed for the `image` type.

### 2.2 `svg-reveal`

```
id: system-architecture
type: svg-reveal
svg: architecture.svg
next: next-slide

# System Architecture
```

**Fields:**

| Field | Required | Type | Description |
|-------|----------|------|-------------|
| `id` | Yes | string | Slide identifier. |
| `type` | Yes | `svg-reveal` | Literal. |
| `svg` | Yes | string | Filename relative to `images/` folder (e.g., `architecture.svg`). |
| `next` | No | string | Next slide ID. |
| `transition` | No | `push` \| `vanish` | Slide transition. Default: `push`. |

**Body:** Optional. A single line beginning with `# ` sets the heading. All other body lines are ignored. If no `# ` line is present, `heading` is an empty string and the heading element is hidden.

**SVG authoring contract:**

Any SVG element or `<g>` group carrying `data-step="N"` (where N is a positive integer) is a reveal target. Elements without `data-step` are always visible. Multiple elements may share the same `data-step` value; they appear simultaneously. Step numbers need not be contiguous — `1, 3, 7` is a valid three-step reveal.

```xml
<!-- Always visible (the stage) -->
<rect x="0" y="0" width="800" height="600" fill="#f8f8fa"/>
<text x="400" y="30" text-anchor="middle" font-weight="700">System Overview</text>

<!-- Step 1: API Gateway -->
<g data-step="1">
  <rect x="50" y="80" width="200" height="70" rx="6" fill="#e8f0f6"/>
  <text x="150" y="120" text-anchor="middle">API Gateway</text>
</g>

<!-- Step 2: Auth Service + connector -->
<g data-step="2">
  <rect x="50" y="200" width="200" height="70" rx="6" fill="#e8f0f6"/>
  <text x="150" y="240" text-anchor="middle">Auth Service</text>
  <line x1="150" y1="150" x2="150" y2="200" stroke="#999" stroke-width="2"/>
</g>
```

---

## 3. Data Model (Parser Output Shapes)

### 3.1 `YC._parseImage(base, meta, body)` → SlideData

The function signature follows the existing pattern for meta-bearing types (same as `_parseSpotlight`, `_parseAnnotate`).

**Returned object shape:**

```
{
  id:        string,          // from base.id
  type:      'image',         // from base.type
  next:      string[],        // from base.next
  stepCount: 0,               // always 0 — image is a static slide
  data: {
    image:   string,          // meta['image'] || '' — filename, e.g. 'team.jpg'
    caption: string,          // meta['caption'] || ''
    focus:   string,          // meta['focus'] || 'center center'
  }
}
```

**Validation:** If `meta['image']` is absent or empty string, emit:
```js
console.warn(`[YarnCast] Image slide "${base.id}" has no image field.`);
```
The slide is still returned (not null) — the renderer handles the missing-image error state.

**Body:** Not parsed. The `body` parameter is accepted but ignored.

### 3.2 `YC._parseSvgReveal(base, meta, body)` → SlideData

**Returned object shape (immediately after `_parseSvgReveal` returns):**

```
{
  id:        string,
  type:      'svg-reveal',
  next:      string[],
  stepCount: 0,               // set to 0 initially; updated to N during SVG preload
  data: {
    svg:        string,       // meta['svg'] || '' — filename, e.g. 'architecture.svg'
    heading:    string,       // parsed from body '# Heading text', else ''
    svgContent: null,         // null initially; populated during preload
    stepValues: [],           // [] initially; populated during preload with sorted unique data-step integers
  }
}
```

**After preload completes** (see Section 4), the slide object is mutated:
- `slide.data.svgContent` → raw SVG string (full text content of the fetched file)
- `slide.data.stepValues` → sorted array of unique `data-step` integers, e.g. `[1, 2, 3]` or `[1, 3, 7]`
- `slide.stepCount` → `slide.data.stepValues.length`

**Body parsing for heading:**
```js
const lines = body.split('\n');
for (const line of lines) {
  const tl = line.trim();
  if (tl.startsWith('# ')) { heading = tl.slice(2).trim(); break; }
}
```

**Validation:** If `meta['svg']` is absent or empty string, emit:
```js
console.warn(`[YarnCast] Svg-reveal slide "${base.id}" has no svg field.`);
```
Slide is returned (not null).

---

## 4. SVG Preload Infrastructure

### 4.1 Purpose

The `svg-reveal` renderer needs the raw SVG text available synchronously at render time to inject it as inline SVG and manipulate element opacity. The preload step fetches all referenced SVG files during engine init, parses `data-step` values, stores the text and metadata on the slide data object, and updates `stepCount`. This keeps the render path fully synchronous, consistent with all other slide types.

### 4.2 Where It Runs

The preload is an async step added to `YC.engine.init()`, after `YC.parse(text)` succeeds and before `YC.engine._displayCurrent()` is called. The existing init sequence becomes:

```
1. YC.parse(text)                              — synchronous (unchanged)
2. await YC.svgReveal.preload(result)          — NEW async step
3. YC.engine.thumbnailCache = ...              — unchanged
4. YC.engine.history.push(...)                 — unchanged
5. YC.engine._displayCurrent(...)              — unchanged
6. YC.engine._wireInputs()                     — unchanged
```

`init()` becomes `async init()`. The `document.addEventListener('DOMContentLoaded', () => { YC.engine.init(); })` call does not need to change — async functions called without await in an event listener are fine.

### 4.3 `YC.svgReveal.preload(graph)` — Full Specification

**Location:** Defined as `YC.svgReveal = { ... }` at the bottom of `engine.js`, following the pattern of `YC.ambient`, `YC.focus`, `YC.mosaic`.

**Signature:** `async preload(graph)` → `Promise<void>`

**Algorithm:**

```
1. Collect all slides where slide.type === 'svg-reveal' and slide.data.svg is non-empty.

2. For each such slide, launch fetch('./images/' + slide.data.svg).
   Use Promise.allSettled() so a single failure does not block the others.

3. For each settled result:
   a. If fulfilled:
      - Store response text as slide.data.svgContent.
      - Parse data-step values:
          const parser = new DOMParser();
          const doc = parser.parseFromString(svgText, 'image/svg+xml');
          const steppedEls = doc.querySelectorAll('[data-step]');
          const uniqueSteps = new Set();
          steppedEls.forEach(el => {
            const v = parseInt(el.getAttribute('data-step'), 10);
            if (!isNaN(v) && v > 0) uniqueSteps.add(v);
          });
          const sorted = [...uniqueSteps].sort((a, b) => a - b);
          slide.data.stepValues = sorted;
          slide.stepCount = sorted.length;

   b. If rejected:
      - slide.data.svgContent = null  (leave as null)
      - slide.data.stepValues = []
      - slide.stepCount = 0
      - console.warn(`[YarnCast] Svg-reveal "${slide.id}": failed to load "${slide.data.svg}". ${err.message || err}`)
```

**Edge cases:**
- `svg: ''` (empty field): preload skips the slide. `svgContent` stays null, `stepCount` stays 0. Renderer shows error state.
- SVG loads but has zero `data-step` elements: `stepValues = []`, `stepCount = 0`. Slide renders as static diagram. No error.

### 4.4 Init wiring in `engine.js`

Change `init()` to `async init()` and add one line:

```js
async init() {
  // ... existing parse/validate code ...
  YC.engine.graph = result;
  // ... any existing setup between parse and displayCurrent ...
  await YC.svgReveal.preload(result);   // ← NEW
  YC.engine.thumbnailCache = YC.tree.buildThumbnailCache(result);
  // ... rest of init unchanged ...
}
```

---

## 5. DOM Structure (Renderer Output)

### 5.1 `YC.renderers.image(slide)` → HTMLElement

**Case 1: Image field is missing (`!slide.data.image`)**

```html
<div class="slide slide-image slide-image-error">
  <div class="image-error-msg">No image specified. Add an image field to use the image slide type.</div>
</div>
```

**Case 2: Normal render**

```html
<div class="slide slide-image">
  <img class="image-img"
       src="./images/[slide.data.image]"
       alt="[slide.data.caption || '']"
       style="object-position: [slide.data.focus || 'center center']" />
  <!-- Only when slide.data.caption is non-empty: -->
  <div class="image-caption-gradient"></div>
  <div class="image-caption">[slide.data.caption]</div>
</div>
```

The `img.onerror` handler (set in JS after element creation) replaces the `<img>` with an error state:

```js
img.onerror = function() {
  slideEl.querySelector('.image-caption-gradient')?.remove();
  slideEl.querySelector('.image-caption')?.remove();
  this.replaceWith(el('div', 'image-error-msg', {
    text: `Image not found: ${slide.data.image}. Check the images/ folder.`
  }));
  slideEl.classList.add('slide-image-error');
};
```

**Notes:**
- `.image-caption-gradient` and `.image-caption` are only appended when `slide.data.caption` is truthy.
- `object-position` is set via inline style; CSS only provides `object-fit: cover`.
- The `slide.data.focus` value is passed through as-is — CSS ignores invalid values silently.

### 5.2 `YC.renderers.svgReveal(slide, step)` → HTMLElement

**Case 1: SVG field missing (`!slide.data.svg`)**

```html
<div class="slide slide-svg-reveal slide-svg-reveal-error">
  <div class="svg-reveal-error-msg">No SVG specified. Add an svg field to use the svg-reveal slide type.</div>
</div>
```

**Case 2: SVG failed to load (`slide.data.svgContent === null && slide.data.svg non-empty`)**

```html
<div class="slide slide-svg-reveal slide-svg-reveal-error">
  <div class="svg-reveal-error-msg">SVG not found: [slide.data.svg]. Check the images/ folder and ensure the file is accessible.</div>
</div>
```

**Case 3: Normal render**

```html
<div class="slide slide-svg-reveal">
  <div class="svg-reveal-heading" data-has-heading="[true|false]">[slide.data.heading]</div>
  <div class="svg-reveal-canvas">
    [slide.data.svgContent injected via innerHTML]
  </div>
  [dot indicator if stepCount > 1]
</div>
```

**SVG injection and initial step state:**

After `canvasEl.innerHTML = slide.data.svgContent`, apply initial opacity states to all `[data-step]` elements:

```js
const stepValues = slide.data.stepValues; // e.g. [1, 2, 3]
svgEl.querySelectorAll('[data-step]').forEach(el => {
  const stepVal = parseInt(el.getAttribute('data-step'), 10);
  if (isNaN(stepVal) || stepVal <= 0) return;
  const stepIndex = stepValues.indexOf(stepVal);
  if (stepIndex < 0) return;
  const isFinalState = (step >= stepValues.length);
  if (stepIndex < step - 1) {
    // Prior step: dim, unless final state
    el.style.opacity = isFinalState ? '1' : '0.7';
    el.style.transform = 'translateY(0)';
  } else if (stepIndex === step - 1) {
    // Current step: full opacity
    el.style.opacity = '1';
    el.style.transform = 'translateY(0)';
  } else {
    // Future step: hidden
    el.style.opacity = '0';
    el.style.transform = 'translateY(0)';
  }
});
```

**`step` parameter semantics:** 0 = no steps revealed (all hidden). 1 = first step revealed. `slide.stepCount` = all steps revealed (final state, all at 100%).

**`data-has-heading`:** `"true"` if `slide.data.heading` is non-empty, `"false"` otherwise. CSS hides the heading element when `data-has-heading="false"`.

### 5.3 Render dispatch additions

```js
case 'image':      return YC.renderers.image(slide);
case 'svg-reveal': return YC.renderers.svgReveal(slide, s || 0);
```

---

## 6. CSS Specification

Add after the existing `/* ── Annotate ── */` section in `styles/slides.css`.

### 6.1 `image` CSS

```css
/* ── Image ──────────────────────────────────────────────────────── */
.slide-image {
  position: relative;
  overflow: hidden;
  background: #1a1a1a;
  padding: 0;
}

.slide-image .image-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.slide-image .image-caption-gradient {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 6rem;
  background: linear-gradient(to top, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 100%);
  pointer-events: none;
  z-index: 2;
}

.slide-image .image-caption {
  position: absolute;
  bottom: 1.5rem;
  left: 0;
  right: 0;
  text-align: center;
  font-size: var(--font-size-caption);
  font-weight: 400;
  color: #ffffff;
  z-index: 3;
  pointer-events: none;
  padding: 0 var(--slide-padding);
}

.slide-image.slide-image-error {
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: var(--slide-padding);
}

.slide-image .image-error-msg {
  color: rgba(255,255,255,0.4);
  font-size: var(--font-size-body);
  max-width: 32em;
  line-height: 1.5;
}
```

### 6.2 `svg-reveal` CSS

```css
/* ── SVG Reveal ─────────────────────────────────────────────────── */
.slide-svg-reveal {
  padding: var(--slide-padding);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  background: var(--color-bg);
  gap: 0.75em;
}

.svg-reveal-heading {
  font-size: calc(var(--font-size-title) * 0.85);
  font-weight: 800;
  color: var(--color-text-heading);
  text-align: center;
  flex-shrink: 0;
}

.svg-reveal-heading[data-has-heading="false"] {
  display: none;
}

.svg-reveal-canvas {
  flex: 1;
  width: 100%;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.svg-reveal-canvas svg {
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
  display: block;
}

.svg-reveal-canvas [data-step] {
  transition: opacity 350ms cubic-bezier(0.4, 0, 0.2, 1),
              transform 350ms cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-svg-reveal.slide-svg-reveal-error {
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
}

.slide-svg-reveal .svg-reveal-error-msg {
  color: rgba(255,255,255,0.4);
  font-size: var(--font-size-body);
  max-width: 32em;
  line-height: 1.5;
  text-align: center;
}

@media (prefers-reduced-motion: reduce) {
  .svg-reveal-canvas [data-step] {
    transition: none;
  }
}
```

---

## 7. Animation Specification (svg-reveal only)

`image` has no internal animations. All `svg-reveal` animation is in `animator.js`.

### 7.1 `YC.animate.svgRevealStep(slideEl, slide, step)` — Forward

**Called from:** `engine.js` `advance()`, when `slide.type === 'svg-reveal'` and advancing a step.

`step` is the **new** step (1-based) after advancing. Previous step was `step - 1`.

**Returns:** `Promise<void>` resolving at 380ms.

**Algorithm:**

```
1. const svgEl = slideEl.querySelector('.svg-reveal-canvas svg');
   if (!svgEl) { resolve(); return; }

2. const stepValues = slide.data.stepValues;
   const newStepVal  = stepValues[step - 1];
   const isFinalState = (step >= stepValues.length);

3. Reduced motion path (YC.engine.reducedMotion):
   - Snap all elements to their target state (no transitions).
   - stepIndex < step-1: opacity = isFinalState ? '1' : '0.7', transition = 'none'
   - stepIndex === step-1: opacity = '1', transition = 'none'
   - YC.svgReveal._updateDots(slideEl, slide, step)
   - requestAnimationFrame(resolve); return;

4. Full animation path:

   a. Dim prior-step elements:
      stepValues.slice(0, step - 1).forEach(sv => {
        svgEl.querySelectorAll(`[data-step="${sv}"]`).forEach(el => {
          el.style.transition = 'opacity 200ms ease-out';
          el.style.opacity = isFinalState ? '1' : '0.7';
        });
      });

   b. Animate new step elements with fade-and-rise:
      // Set starting state without transition
      svgEl.querySelectorAll(`[data-step="${newStepVal}"]`).forEach(el => {
        el.style.transition = 'none';
        el.style.opacity = '0';
        el.style.transform = 'translateY(0.5rem)';
      });
      // Double rAF to force reflow then start transition
      svgEl.getBoundingClientRect();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        svgEl.querySelectorAll(`[data-step="${newStepVal}"]`).forEach(el => {
          el.style.transition =
            'opacity 350ms cubic-bezier(0.4,0,0.2,1), ' +
            'transform 350ms cubic-bezier(0.4,0,0.2,1)';
          el.style.opacity = '1';
          el.style.transform = 'translateY(0)';
        });
      }));

5. YC.svgReveal._updateDots(slideEl, slide, step);
6. setTimeout(resolve, 380);
```

**Timing summary:** New elements: 350ms fade-and-rise. Prior dims: 200ms ease-out. Both start simultaneously. Promise at 380ms.

### 7.2 `YC.animate.svgRevealStepBack(slideEl, slide, step)` — Back

**Called from:** `engine.js` `back()`, same slide, going back one step.

`step` is the **new** step (1-based) after going back. Departing step was `step + 1`.

**Returns:** `Promise<void>` resolving at 220ms.

**Algorithm:**

```
1. const svgEl = slideEl.querySelector('.svg-reveal-canvas svg');
   if (!svgEl) { resolve(); return; }

2. const stepValues = slide.data.stepValues;
   const departingStepVal = stepValues[step];      // 0-based index = step
   const restoredStepVal  = step > 0 ? stepValues[step - 1] : null;

3. Reduced motion: instant snap departing → opacity 0, restored → opacity 1
   YC.svgReveal._updateDots(slideEl, slide, step);
   requestAnimationFrame(resolve); return;

4. Full animation path:

   a. Fade out departing step (no rise on exit):
      svgEl.querySelectorAll(`[data-step="${departingStepVal}"]`).forEach(el => {
        el.style.transition = 'opacity 200ms ease-out';
        el.style.opacity = '0';
      });

   b. Re-brighten last-visible step from 70% → 100%:
      if (restoredStepVal !== null) {
        svgEl.querySelectorAll(`[data-step="${restoredStepVal}"]`).forEach(el => {
          el.style.transition = 'opacity 200ms ease-out';
          el.style.opacity = '1';
        });
      }

   c. Edge case — step === 0 after back: hide everything
      if (step === 0) {
        svgEl.querySelectorAll('[data-step]').forEach(el => {
          el.style.transition = 'opacity 200ms ease-out';
          el.style.opacity = '0';
        });
      }

5. YC.svgReveal._updateDots(slideEl, slide, step);
6. setTimeout(resolve, 220);
```

### 7.3 `YC.svgReveal._updateDots(slideEl, slide, step)`

```js
const dots    = slideEl.querySelector('.dot-indicator');
const newDots = YC.renderers.dotIndicator(slide.stepCount, step);
if (dots && newDots)  dots.replaceWith(newDots);
else if (dots)        dots.remove();
else if (newDots)     slideEl.appendChild(newDots);
```

---

## 8. Engine Wiring

### 8.1 `advance()` — add after the `annotate` case

```js
} else if (slide.type === 'svg-reveal') {
  await YC.animate.svgRevealStep(slideEl, slide, newStep);
}
```

### 8.2 `back()` — add after the `annotate` block

```js
if (slide && slide.type === 'svg-reveal') {
  const pane    = document.getElementById('slide-container').querySelector('.slide-pane.active');
  const slideEl = pane?.querySelector('.slide');
  if (slideEl) {
    await YC.animate.svgRevealStepBack(slideEl, slide, newState.step);
    return;
  }
}
```

### 8.3 Parser `switch` additions (in `YC._parseSlide`)

```js
case 'image':      slide = YC._parseImage(base, meta, body); break;
case 'svg-reveal': slide = YC._parseSvgReveal(base, meta, body); break;
```

### 8.4 Renderer `switch` additions (in `YC.renderers.render`)

```js
case 'image':      return YC.renderers.image(slide);
case 'svg-reveal': return YC.renderers.svgReveal(slide, s || 0);
```

---

## 9. Error States

### 9.1 `image` — missing `image` field

Dark background (`#1a1a1a`). Centered muted text (rgba 40% white):
> "No image specified. Add an image field to use the image slide type."

### 9.2 `image` — image file not found

Triggered by `img.onerror`. Caption/gradient elements removed. Slide gets `.slide-image-error` class. Text:
> "Image not found: [filename]. Check the images/ folder."

### 9.3 `svg-reveal` — missing `svg` field

Dark background (`#1a1a1a`). Text:
> "No SVG specified. Add an svg field to use the svg-reveal slide type."

### 9.4 `svg-reveal` — SVG failed to load

`slide.data.svgContent === null` at render time (preload attempted, failed). Text:
> "SVG not found: [filename]. Check the images/ folder and ensure the file is accessible."

---

## 10. Demo Slides

### 10.1 Demo SVG: `images/data-flow.svg`

Create with `viewBox="0 0 800 480"`, no explicit width/height, `preserveAspectRatio="xMidYMid meet"`.

**Always-visible stage (no `data-step`):**
- Light gray background rect (`fill="#f0f4f8"`).
- Title text "Data Product Flow" at top center.
- Three faint dashed container boxes labeled "Ingestion", "Processing", "Delivery" left-to-right.

**Step 1 (`data-step="1"`):** `<g>` with blue-tinted rect + "Raw Sources" label inside the Ingestion zone.

**Step 2 (`data-step="2"`):** `<g>` with arrow from Ingestion → Processing + rect "Transform & Validate" inside Processing zone.

**Step 3 (`data-step="3"`):** `<g>` with arrow from Processing → Delivery + rect "Data Product" with bolder stroke inside Delivery zone.

**Step 4 (`data-step="4"`):** `<g>` with two consumer icons (circles + "C1" / "C2" text) beneath the Delivery zone + "Consumers" text annotation.

Result: 4-step reveal: sources → transformation → product → consumers.

### 10.2 Demo `image` slide

```
---
id: demo-image
type: image
image: team-retreat-2025.jpg
caption: Lake Como, October 2025 — The team that ships together stays together.
focus: top
next: demo-svg-reveal
```

Note: If `team-retreat-2025.jpg` does not exist, the error state renders gracefully. Substitute any available JPEG/PNG from `images/`.

### 10.3 Demo `svg-reveal` slide

```
---
id: demo-svg-reveal
type: svg-reveal
svg: data-flow.svg

# Data Product Flow
```

No `next:` field — this becomes a new terminal.

**Chain:** Modify the last existing slide in the deck to add `next: demo-image`. Then `demo-image → demo-svg-reveal` (terminal).

---

## 11. Implementation Checklist

### `src/parser.js`
1. Add `YC._parseImage(base, meta, body)` after `_parseSpotlight`.
2. Add `YC._parseSvgReveal(base, meta, body)` after `_parseImage`.
3. In `YC._parseSlide` switch: add `case 'image'` and `case 'svg-reveal'` before `default`.

### `src/renderer.js`
4. Add `YC.renderers.image(slide)` after `YC.renderers.spotlight`.
5. Add `YC.renderers.svgReveal(slide, step)` after `YC.renderers.image`.
6. In `YC.renderers.render` switch: add `case 'image'` and `case 'svg-reveal'` before `default`.

### `src/animator.js`
7. Add `YC.animate.svgRevealStep(slideEl, slide, step)` after `YC.animate.annotateRevealBack`.
8. Add `YC.animate.svgRevealStepBack(slideEl, slide, step)` after `YC.animate.svgRevealStep`.

### `src/engine.js`
9. Change `init()` to `async init()`.
10. Add `await YC.svgReveal.preload(result)` in init, after `YC.engine.graph = result` and before thumbnail cache.
11. In `advance()`: add `svg-reveal` step-reveal case.
12. In `back()`: add `svg-reveal` step-back case.
13. At bottom of file, add `YC.svgReveal = { async preload(graph){...}, _updateDots(slideEl,slide,step){...} }`.

### `styles/slides.css`
14. After `/* ── Annotate ── */`, add `/* ── Image ── */` section with all `.slide-image` rules.
15. Add `/* ── SVG Reveal ── */` section with all `.slide-svg-reveal` rules.

### `index.html`
16. Modify last existing terminal slide: add `next: demo-image`.
17. Add `demo-image` slide block.
18. Add `demo-svg-reveal` slide block (no `next:`).

### `images/data-flow.svg`
19. Create `data-flow.svg` with always-visible stage and 4 `data-step` groups per Section 10.1.

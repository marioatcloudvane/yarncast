# SPEC_V3_NEW_SLIDES.md — Implementation Specification
# Status: APPROVED
# Created: 2026-03-31
# Covers: mosaic-reveal, layers, timeline, annotate

---

## 0. Architecture Summary (Existing Patterns)

This section documents the patterns already established in the codebase that the four new slide types MUST follow.

**Parser pattern** (`src/parser.js`):
- Each type has a `YC._parse[TypeName](base, meta, body)` function
- `base` provides `{ id, type, next, data: {}, stepCount: 0 }`
- The function populates `base.data` and sets `base.stepCount`, then returns `base`
- The type is registered in the `switch` inside `YC._parseSlide`

**Renderer pattern** (`src/renderer.js`):
- Each type has a `YC.renderers.typeName = function(slide, step)` function
- Returns a `.slide` DOM element built with the `el(tag, cls, attrs)` helper
- Registered in `YC.renderers.render` switch
- Step-reveal types render only items `0..step` and mark the last as active

**Animator pattern** (`src/animator.js`):
- Forward: `YC.animate.typeReveal(slideEl, slide, newStep)` returns a Promise
- Back: `YC.animate.typeRevealBack(slideEl, slide, newStep)` returns a Promise
- Animations use inline `style.transition` or `style.animation`, resolved via `requestAnimationFrame` double-pump, with `setTimeout(resolve, duration)` for completion

**Engine integration** (`src/engine.js`):
- `advance()`: after the step-count check, a type-specific branch calls the forward animator
- `back()`: inside the same-slide-going-back block, a type-specific branch calls the back animator
- Both use `const pane = document.getElementById('slide-container').querySelector('.slide-pane.active'); const slideEl = pane?.querySelector('.slide');`

**CSS pattern** (`styles/slides.css`):
- Each type has a `.slide-typename` top-level class
- Child elements use type-prefixed class names (e.g., `.tension-split`, `.pulse-viz-area`)
- Spacing uses `var(--slide-padding)`, colors use `var(--color-*)` custom properties
- Font sizes use `var(--font-size-*)` custom properties

**Dot indicator**: All step-reveal types call `YC.renderers.dotIndicator(totalSteps, currentStep)` and append the result. Position: absolute bottom-right via CSS `.dot-indicator`.

**Cross-cutting metadata**: After type-specific parsing, `YC._parseSlide` extracts `transition`, `mosaic-highlight`, and `ambient`. The new types do NOT use ambient (per design direction).

---

## 1. MOSAIC REVEAL (`mosaic-reveal`)

### 1.1 Parser — `YC._parseMosaicReveal(base, meta, body)`

**Content format:**
```
id: my-mosaic
type: mosaic-reveal
next: next-slide

# Optional Heading

1. compass.svg | Navigation
2. lightning.svg | Speed
3. chart.svg | Analytics
4. branch.svg | Branching
```

**Parsing rules:**
- Lines starting with `# ` extract the heading into `data.heading` (string, may be empty)
- Numbered items match regex: `/^(\d+)\.\s+(?:([^\|]+\.svg)\s*\|\s*)?(.+)$/i`
  - Group 2 (icon) is optional. If missing, item has `icon: null`
  - Group 3 is the title (trimmed)
- Each item becomes `{ icon: string|null, title: string }`
- Items are stored in `data.items` array in content order
- `data.heading` = heading string or `''`

**stepCount calculation:**
- If `items.length >= 2 && items.length <= 8`: `stepCount = items.length`
- If `items.length === 0 || items.length === 1`: `stepCount = 0` (empty state, console warning)
- If `items.length >= 9`: `stepCount = items.length` (console warning about >8 items)

**Console warnings:**
- `items.length <= 1`: `[YarnCast] Mosaic-reveal slide "${base.id}" has fewer than 2 items. Rendering empty state.`
- `items.length >= 9`: `[YarnCast] Mosaic-reveal slide "${base.id}" has ${items.length} items (recommended: 2-8). All items will be rendered.`
- Icon file missing at render time: `[YarnCast] Icon not found: ./icons/${item.icon}` (handled in renderer via img.onerror)

**`slide.data` shape:**
```js
{
  heading: '',              // string
  items: [
    { icon: 'compass.svg', title: 'Navigation' },
    { icon: null, title: 'Speed' },       // icon-less item
  ]
}
```

### 1.2 Renderer — `YC.renderers.mosaicReveal(slide, step)`

**Grid sizing logic:**
```
count = items.length
if count <= 1: render empty state (see 1.6)
if count === 2: cols = 1, rows = 2   (1x2 vertical)
if count === 3 || count === 4: cols = 2, rows = 2
if count === 5 || count === 6: cols = 2, rows = 3
if count === 7 || count === 8: cols = 2, rows = 4
if count >= 9: cols = 2, rows = Math.ceil(count / 2)
```

Wait -- the design says 2=1x2 means 1 column x 2 rows. Let me re-read: "2=1x2, 3-4=2x2, 5-6=2x3, 7-8=2x4". These are columns x rows. So:

```
count === 2: cols = 1, rows = 2
count === 3 or 4: cols = 2, rows = 2
count === 5 or 6: cols = 2, rows = 3
count === 7 or 8: cols = 2, rows = 4
count >= 9: cols = 2, rows = Math.ceil(count / 2)
```

**Odd count handling:** Last card occupies its natural reading-order cell position. Remaining cells in the grid are empty (no DOM element, no spanning). Reading order = left to right, top to bottom.

Example: 5 items in a 2x3 grid. Cell positions:
```
[0] [1]
[2] [3]
[4] [empty]
```

**DOM structure:**
```html
<div class="slide slide-mosaic-reveal">
  <!-- heading zone: present even if heading is empty (for layout consistency) -->
  <div class="mosaic-heading" data-has-heading="true|false">Optional Heading</div>
  
  <div class="mosaic-grid" style="grid-template-columns: repeat({cols}, 10rem); grid-template-rows: repeat({rows}, 8rem);">
    <!-- For each item (0..items.length-1): -->
    <div class="mosaic-card" data-idx="0" data-state="revealed|hidden">
      <!-- Face-down (visible when data-state="hidden") -->
      <div class="mosaic-card-back">
        <svg class="mosaic-diamond" viewBox="0 0 40 40" width="40" height="40">
          <rect x="10" y="10" width="20" height="20" transform="rotate(45 20 20)"
                fill="none" stroke="var(--color-accent-1)" stroke-width="1.5" opacity="0.15"/>
        </svg>
      </div>
      <!-- Face-up (visible when data-state="revealed") -->
      <div class="mosaic-card-face">
        <img src="./icons/compass.svg" alt="Navigation" class="mosaic-card-icon">
        <!-- OR if no icon: no <img> element -->
        <div class="mosaic-card-title">Navigation</div>
      </div>
    </div>
    <!-- ... more cards ... -->
  </div>

  <!-- dot indicator -->
  <div class="dot-indicator">...</div>
</div>
```

**Initial render (step 1):**
- All cards rendered in DOM
- Cards at index `0` through `step - 1` get `data-state="revealed"`
- Cards at index `step` through `items.length - 1` get `data-state="hidden"`
- At step 1: card 0 is revealed, all others hidden

**Heading behavior:**
- `data-has-heading="false"` (empty heading): `.mosaic-heading` has `display: none`. The `.mosaic-grid` is vertically centered in the full slide via flexbox.
- `data-has-heading="true"`: `.mosaic-heading` is visible. The `.mosaic-grid` is centered in the remaining space below the heading.

**Missing icon graceful degradation:**
- If `item.icon` is `null`, no `<img>` element is emitted. The `.mosaic-card-face` contains only `.mosaic-card-title`, centered both axes.
- If `item.icon` is not null but the file fails to load, `img.onerror` hides the image (`this.style.display = 'none'`) and logs `[YarnCast] Icon not found: ./icons/${item.icon}`.

### 1.3 Animator

#### Forward: `YC.animate.mosaicReveal(slideEl, slide, newStep)`

**What happens:** The card at index `newStep - 1` performs the Lift-and-Turn animation.

```js
YC.animate.mosaicReveal = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const card = slideEl.querySelector(`.mosaic-card[data-idx="${newStep - 1}"]`);
    if (!card) { resolve(); return; }

    const back = card.querySelector('.mosaic-card-back');
    const face = card.querySelector('.mosaic-card-face');

    // Phase 1 (0-150ms): Lift — scale 1.0 -> 1.06, rotateY 0 -> 12deg
    card.style.transition = 'transform 150ms ease-out';
    card.style.transform = 'scale(1.06) perspective(600px) rotateY(12deg)';
    card.style.boxShadow = '0 8px 24px rgba(0,0,0,0.15)';

    // Phase 2 (150-400ms): crossfade + rotation settle
    setTimeout(() => {
      // Crossfade: back fades out, face fades in
      back.style.transition = 'opacity 250ms ease-out';
      back.style.opacity = '0';
      face.style.transition = 'opacity 250ms ease-out';
      face.style.opacity = '1';

      // Card settles: rotation 12 -> 8 -> 0, scale 1.06 -> 1.0
      card.style.transition = 'transform 250ms ease-out, box-shadow 250ms ease-out';
      card.style.transform = 'scale(1) perspective(600px) rotateY(0deg)';
      card.style.boxShadow = 'none';
    }, 150);

    // Mark as revealed
    setTimeout(() => {
      card.dataset.state = 'revealed';
      // Clean up inline styles
      card.style.transition = '';
      card.style.transform = '';
      card.style.boxShadow = '';
      back.style.transition = '';
      face.style.transition = '';
      resolve();
    }, 420);

    // Update dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
  });
};
```

**Exact timing:**
| Phase | Duration | Property | From | To | Easing |
|-------|----------|----------|------|----|--------|
| Lift | 0-150ms | transform | `scale(1) perspective(600px) rotateY(0deg)` | `scale(1.06) perspective(600px) rotateY(12deg)` | ease-out |
| Lift | 0-150ms | box-shadow | `none` | `0 8px 24px rgba(0,0,0,0.15)` | ease-out |
| Crossfade | 150-400ms | back opacity | `1` | `0` | ease-out |
| Crossfade | 150-400ms | face opacity | `0` | `1` | ease-out |
| Settle | 150-400ms | transform | `scale(1.06) ... rotateY(12deg)` | `scale(1) ... rotateY(0deg)` | ease-out |
| Settle | 150-400ms | box-shadow | `0 8px 24px ...` | `none` | ease-out |

Total promise resolution: 420ms (400ms animation + 20ms safety margin).

#### Back: `YC.animate.mosaicRevealBack(slideEl, slide, newStep)`

**What happens:** The most recently revealed card (at index `newStep`, since we just went from `newStep+1` back to `newStep`) fades from face-up back to face-down. Simpler than forward -- no lift.

```js
YC.animate.mosaicRevealBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    // The card that was at the old step (newStep is the target, so the card to un-reveal is newStep)
    const card = slideEl.querySelector(`.mosaic-card[data-idx="${newStep}"]`);
    if (!card) { resolve(); return; }

    const back = card.querySelector('.mosaic-card-back');
    const face = card.querySelector('.mosaic-card-face');

    // Simple crossfade back, 250ms, no lift
    face.style.transition = 'opacity 250ms ease-out';
    face.style.opacity = '0';
    back.style.transition = 'opacity 250ms ease-out';
    back.style.opacity = '1';

    setTimeout(() => {
      card.dataset.state = 'hidden';
      face.style.transition = '';
      back.style.transition = '';
      resolve();
    }, 270);

    // Update dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
  });
};
```

**Timing:** 250ms crossfade, promise resolves at 270ms.

### 1.4 CSS

```css
/* ── Mosaic Reveal ──────────────────────────────────────────────── */
.slide-mosaic-reveal {
  padding: var(--slide-padding);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.5em;
}
.mosaic-heading {
  font-size: calc(var(--font-size-title) * 0.85);
  font-weight: 800;
  color: var(--color-text-heading);
  text-align: center;
}
.mosaic-heading[data-has-heading="false"] {
  display: none;
}
.mosaic-grid {
  display: grid;
  gap: 2rem;
  justify-content: center;
  align-content: center;
}
.mosaic-card {
  width: 10rem;
  height: 8rem;
  border-radius: 0.75rem;
  position: relative;
  cursor: default;
  transform-style: preserve-3d;
}
.mosaic-card-back {
  position: absolute;
  inset: 0;
  border-radius: 0.75rem;
  background: color-mix(in srgb, var(--color-primary) 8%, white);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 1;
  transition: opacity 250ms ease-out;
}
.mosaic-card[data-state="revealed"] .mosaic-card-back {
  opacity: 0;
}
.mosaic-diamond {
  opacity: 1; /* The SVG stroke itself is at 15% opacity */
}
.mosaic-card-face {
  position: absolute;
  inset: 0;
  border-radius: 0.75rem;
  background: var(--color-bg);
  border: 1px solid var(--color-rule);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5em;
  opacity: 0;
  transition: opacity 250ms ease-out;
}
.mosaic-card[data-state="revealed"] .mosaic-card-face {
  opacity: 1;
}
.mosaic-card-face::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 10%;
  right: 10%;
  height: 2px;
  background: var(--color-accent-1);
  opacity: 0.15;
  border-radius: 1px;
}
.mosaic-card-icon {
  width: 2.5rem;
  height: 2.5rem;
  object-fit: contain;
}
.mosaic-card-title {
  font-size: var(--font-size-caption);
  font-weight: 600;
  color: var(--color-text-heading);
  text-align: center;
  max-width: 8rem;
}
/* Empty state */
.mosaic-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--slide-padding);
  color: var(--color-text-muted);
  font-size: var(--font-size-body);
  text-align: center;
}
```

### 1.5 Engine Integration

**In `YC._parseSlide` switch:**
```js
case 'mosaic-reveal': slide = YC._parseMosaicReveal(base, body); break;
```

**In `YC.renderers.render` switch:**
```js
case 'mosaic-reveal': return YC.renderers.mosaicReveal(slide, s || 1);
```

**In `YC.engine.advance()` step-reveal block** (after the `sequence` branch):
```js
} else if (slide.type === 'mosaic-reveal') {
  await YC.animate.mosaicReveal(slideEl, slide, newStep);
}
```

**In `YC.engine.back()` same-slide block** (after the `sequence` branch):
```js
if (slide && slide.type === 'mosaic-reveal') {
  const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
  const slideEl = pane?.querySelector('.slide');
  if (slideEl) {
    await YC.animate.mosaicRevealBack(slideEl, slide, newState.step);
    return;
  }
}
```

### 1.6 Edge Cases

| Case | Behavior |
|------|----------|
| 0 items | `stepCount = 0`. Render `.mosaic-empty` with text: "No cards defined. Add items to the mosaic-reveal slide." Console warn. |
| 1 item | Same as 0 items. |
| 9+ items | `stepCount = items.length`. Render all in 2-column grid (`rows = Math.ceil(count/2)`). Console warn. |
| Odd count (3, 5, 7) | Last grid cell is empty (no DOM element). The grid's implicit behavior leaves it blank. |
| Missing icon file | `img.onerror`: hide image, console warn. Card shows title only. |
| No icon specified (`title` only line) | No `<img>` in DOM. `.mosaic-card-face` centers the title vertically and horizontally. |
| Empty heading | `.mosaic-heading` hidden. Grid vertically centered in full slide. |
| `prefers-reduced-motion: reduce` | Skip all animation. Set `data-state="revealed"` immediately, set face opacity to 1, back to 0. No transform. Resolve promise immediately. |

---

## 2. LAYERS (`layers`)

### 2.1 Parser — `YC._parseLayers(base, meta, body)`

**Content format:**
```
id: my-layers
type: layers
shape: pyramid
next: next-slide

# Optional Heading

1. Infrastructure | Kubernetes, bare-metal, multi-region
2. Data Layer | Postgres, Redis, event streaming
3. Platform Services | Auth, billing, feature flags
4. Application | The product teams build here
5. Experience | What 2 million users actually see
```

**Parsing rules:**
- `meta.shape`: `'pyramid'` or `'stack'` (default). Normalize to lowercase. If unrecognized, default to `'stack'` with console warning.
- Lines starting with `# ` extract heading into `data.heading`
- Numbered items match regex: `/^(\d+)\.\s+([^\|]+?)(?:\s*\|\s*(.+))?$/`
  - Group 2 = label (required, trimmed)
  - Group 3 = description (optional, trimmed, may be undefined)
- Each item becomes `{ label: string, description: string }`
- Items stored in `data.items` array in content order (item 1 = bottom layer)

**stepCount:** `items.length`

**`slide.data` shape:**
```js
{
  heading: 'Our Platform Architecture',
  shape: 'pyramid',  // 'stack' | 'pyramid'
  items: [
    { label: 'Infrastructure', description: 'Kubernetes, bare-metal, multi-region' },
    { label: 'Data Layer', description: 'Postgres, Redis, event streaming' },
    // ...
  ]
}
```

### 2.2 Renderer — `YC.renderers.layers(slide, step)`

**Build direction:** Items are rendered bottom-to-top. `items[0]` is the bottom band, `items[items.length-1]` is the top.

**Band coloring** (applied bottom to top via inline style):
- Band 0 (bottom): `color-mix(in srgb, var(--color-primary) 90%, black)`
- Band 1: `var(--color-primary)`
- Band 2: `color-mix(in srgb, var(--color-primary) 80%, white)`
- Band 3: `color-mix(in srgb, var(--color-primary) 60%, white)`
- Band 4: `color-mix(in srgb, var(--color-primary) 40%, white)`
- General formula for band `i`:
  - `i === 0`: `color-mix(in srgb, var(--color-primary) 90%, black)`
  - `i === 1`: `var(--color-primary)`
  - `i >= 2`: `color-mix(in srgb, var(--color-primary) ${100 - i * 20}%, white)`

**Text color per band:**
- Bands 0 and 1 (dark backgrounds): `color: #ffffff` for label, `color: rgba(255,255,255,0.7)` for description
- Bands 2+ (lighter backgrounds): `color: var(--color-text-heading)` for label, `color: var(--color-text-muted)` for description

**Pyramid narrowing (shape === 'pyramid'):**
- Band 0 (bottom): `width: 100%`
- Band `i`: `width: ${100 - i * 16}%` (narrows by 8% per side = 16% total per step)
- All bands centered horizontally via `margin: 0 auto`

**Stack shape (shape === 'stack'):**
- All bands: `width: 100%`

**DOM structure:**
```html
<div class="slide slide-layers">
  <div class="layers-heading" data-has-heading="true|false">Optional Heading</div>

  <div class="layers-stack">
    <!-- Bands rendered in REVERSE order in DOM (last item = top of DOM = top of visual stack) -->
    <!-- Only bands 0..step-1 are rendered -->

    <!-- Band index 2 (third from bottom, top of current reveal) -->
    <div class="layers-band" data-idx="2" data-active="true"
         style="background: color-mix(in srgb, var(--color-primary) 60%, white); width: 68%;">
      <div class="layers-band-label">Platform Services</div>
      <div class="layers-band-desc">Auth, billing, feature flags</div>
    </div>

    <!-- Band index 1 -->
    <div class="layers-band" data-idx="1" data-active="false"
         style="background: var(--color-primary); width: 84%;">
      <div class="layers-band-label">Data Layer</div>
      <div class="layers-band-desc">Postgres, Redis, event streaming</div>
    </div>

    <!-- Band index 0 (bottom) -->
    <div class="layers-band" data-idx="0" data-active="false"
         style="background: color-mix(in srgb, var(--color-primary) 90%, black); width: 100%;">
      <div class="layers-band-label">Infrastructure</div>
      <div class="layers-band-desc">Kubernetes, bare-metal, multi-region</div>
    </div>
  </div>

  <div class="dot-indicator">...</div>
</div>
```

**Important:** The `.layers-stack` uses `display: flex; flex-direction: column-reverse; justify-content: flex-start;` so that items are ordered bottom-to-top visually, matching the build direction. Bands are appended to the DOM in index order (0 first), but `column-reverse` places band 0 at the visual bottom.

**Label layout:**
- Label only (no description): text centered both axes in the band via `text-align: center; justify-content: center;`
- Label + description: band uses `display: flex; justify-content: space-between; align-items: center;` with label left-aligned and description right-aligned and muted

**Heading behavior:** Same pattern as mosaic-reveal. `data-has-heading="false"` hides heading; stack centered in full slide.

### 2.3 Animator

#### Forward: `YC.animate.layersReveal(slideEl, slide, newStep)`

**What happens:** A new band (at index `newStep - 1`) slides in from 2rem below its final position.

```js
YC.animate.layersReveal = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const stack = slideEl.querySelector('.layers-stack');
    if (!stack) { resolve(); return; }

    const items = slide.data.items;
    const bandIdx = newStep - 1;
    const item = items[bandIdx];
    if (!item) { resolve(); return; }

    // Mark previously active band as inactive
    const prevActive = stack.querySelector('.layers-band[data-active="true"]');
    if (prevActive) prevActive.dataset.active = 'false';

    // Create the new band element
    const band = /* build band DOM same as renderer, with data-active="true" */;

    // Start position: 2rem below, opacity 0
    band.style.transform = 'translateY(2rem)';
    band.style.opacity = '0';

    // Insert into stack (prepend, because column-reverse means first child is visual top)
    stack.insertBefore(band, stack.firstChild);

    // Trigger reflow
    stack.getBoundingClientRect();

    // Animate to final position
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        band.style.transition = 'transform 300ms ease-out, opacity 300ms ease-out';
        band.style.transform = 'translateY(0)';
        band.style.opacity = '1';
      });
    });

    setTimeout(() => {
      band.style.transition = '';
      band.style.transform = '';
      resolve();
    }, 320);

    // Update dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
  });
};
```

**Timing:**
| Property | Duration | From | To | Easing |
|----------|----------|------|----|--------|
| transform | 300ms | `translateY(2rem)` | `translateY(0)` | ease-out |
| opacity | 300ms | `0` | `1` | ease-out |

Promise resolves at 320ms.

#### Back: `YC.animate.layersRevealBack(slideEl, slide, newStep)`

**What happens:** The top band (most recently added) slides down and fades out, then is removed from DOM.

```js
YC.animate.layersRevealBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const stack = slideEl.querySelector('.layers-stack');
    if (!stack) { resolve(); return; }

    // Top band is the first child (due to column-reverse)
    const topBand = stack.querySelector('.layers-band:first-child');
    if (!topBand) { resolve(); return; }

    // Animate out: slide down + fade
    topBand.style.transition = 'transform 250ms ease-in, opacity 250ms ease-in';
    topBand.style.transform = 'translateY(2rem)';
    topBand.style.opacity = '0';

    // Re-activate the new top band
    const newTopBand = stack.querySelector('.layers-band:nth-child(2)');
    if (newTopBand) newTopBand.dataset.active = 'true';

    setTimeout(() => {
      topBand.remove();
      resolve();
    }, 270);

    // Update dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
  });
};
```

**Timing:** 250ms slide-down + fade-out. Promise resolves at 270ms.

### 2.4 CSS

```css
/* ── Layers ─────────────────────────────────────────────────────── */
.slide-layers {
  padding: var(--slide-padding);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1em;
}
.layers-heading {
  font-size: calc(var(--font-size-title) * 0.85);
  font-weight: 800;
  color: var(--color-text-heading);
  text-align: center;
}
.layers-heading[data-has-heading="false"] {
  display: none;
}
.layers-stack {
  display: flex;
  flex-direction: column-reverse;
  justify-content: flex-start;
  align-items: center;
  width: 100%;
  gap: 0;
  flex: 1;
  min-height: 0;
}
.layers-band {
  display: flex;
  align-items: center;
  padding: 1em 2em;
  min-height: 3.5em;
  border-radius: 0.25rem;
  margin: 0 auto;
  transition: opacity 0.2s ease-out;
}
.layers-band[data-active="true"] {
  /* no special styling beyond being present -- it's the newest */
}
/* Label-only layout: centered */
.layers-band-label {
  font-size: var(--font-size-body);
  font-weight: 700;
}
.layers-band-desc {
  font-size: var(--font-size-caption);
  font-weight: 400;
  margin-left: auto;
  padding-left: 2em;
}
/* Text color set inline by renderer based on band index */
/* Empty state */
.layers-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--slide-padding);
  color: var(--color-text-muted);
  font-size: var(--font-size-body);
  text-align: center;
}
```

### 2.5 Engine Integration

**In `YC._parseSlide` switch:**
```js
case 'layers': slide = YC._parseLayers(base, meta, body); break;
```

**In `YC.renderers.render` switch:**
```js
case 'layers': return YC.renderers.layers(slide, s || 1);
```

**In `YC.engine.advance()` step-reveal block:**
```js
} else if (slide.type === 'layers') {
  await YC.animate.layersReveal(slideEl, slide, newStep);
}
```

**In `YC.engine.back()` same-slide block:**
```js
if (slide && slide.type === 'layers') {
  const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
  const slideEl = pane?.querySelector('.slide');
  if (slideEl) {
    await YC.animate.layersRevealBack(slideEl, slide, newState.step);
    return;
  }
}
```

### 2.6 Edge Cases

| Case | Behavior |
|------|----------|
| 0 items | `stepCount = 0`. Render `.layers-empty` with text: "No layers defined. Add items to the layers slide." |
| 1 item | Valid. `stepCount = 1`. Single band renders. |
| Pyramid with 6+ bands | Width formula: `100 - i * 16`. At band 6: `100 - 96 = 4%`. Band still renders but will be very narrow. No hard limit enforced. |
| Description missing | Band renders label-only, centered both axes. No `.layers-band-desc` element. |
| Shape unrecognized | Default to `'stack'`. Console warn: `[YarnCast] Layers slide "${base.id}" has unknown shape "${meta.shape}". Using "stack".` |
| `prefers-reduced-motion` | No translate animation. Band appears immediately at final position with `opacity: 1`. |

---

## 3. TIMELINE (`timeline`)

### 3.1 Parser — `YC._parseTimeline(base, meta, body)`

**Content format:**
```
id: my-timeline
type: timeline
next: next-slide

# Optional Heading

1. 2019-03 | Founded | Three engineers, one apartment, one terrible idea.
2. 2020-01 | First Customer | A Fortune 500 company took a bet on us.
3. 2021-06 | Series A | $12M to build the team.
4. 2023-11 | 1M Users | Organic growth, no marketing spend.
5. 2025-09 | IPO | Nasdaq opening bell.
```

**Parsing rules:**
- Lines starting with `# ` extract heading into `data.heading`
- Numbered items match regex: `/^(\d+)\.\s+([^\|]+?)\s*\|\s*([^\|]+?)(?:\s*\|\s*(.+))?$/`
  - Group 2 = date string (trimmed)
  - Group 3 = label (trimmed)
  - Group 4 = description (optional, trimmed)
- Each item becomes `{ date: string, label: string, description: string }`
- Items stored in `data.items` in content order
- `data.hasValidDates` = boolean, set by date validation (see below)

**Date parsing and validation:**
The parser attempts to parse each item's date string:
- `YYYY-MM` format: `/^(\d{4})-(\d{2})$/` — parsed to a numeric value `year * 12 + (month - 1)` for proportional spacing
- `YYYY` format: `/^(\d{4})$/` — parsed to `year * 12`
- `YYYY-Qn` format: `/^(\d{4})-Q([1-4])$/i` — Q1=Jan(1), Q2=Apr(4), Q3=Jul(7), Q4=Oct(10). Parsed to `year * 12 + (quarterStartMonth - 1)`
- Anything else = freeform text

**Date consistency:**
- If ALL items have a parseable date → `data.hasValidDates = true`. Items get a `dateValue` numeric field for proportional spacing.
- If ANY item has a non-parseable date → `data.hasValidDates = false`. Console warn: `[YarnCast] Timeline "${base.id}" has non-date values. Events will be evenly spaced.` All items get even spacing.

**Proportional t-value calculation** (stored in `data.items[i].t`):
- If `hasValidDates === true`:
  - `minDate = Math.min(...dateValues)`, `maxDate = Math.max(...dateValues)`
  - If `minDate === maxDate`: all items get evenly spaced t values
  - Otherwise: `t = (dateValue - minDate) / (maxDate - minDate)`
- If `hasValidDates === false`:
  - `t = i / Math.max(items.length - 1, 1)` (evenly spaced from 0 to 1)

**stepCount:** `items.length`

**`slide.data` shape:**
```js
{
  heading: 'From Idea to IPO',
  hasValidDates: true,
  items: [
    { date: '2019-03', label: 'Founded', description: 'Three engineers...', dateValue: 24231, t: 0 },
    { date: '2020-01', label: 'First Customer', description: 'A Fortune 500...', dateValue: 24241, t: 0.127 },
    // ...
  ]
}
```

### 3.2 Renderer — `YC.renderers.timeline(slide, step)`

**SVG path generation:**

The ascending S-curve Bezier is defined in the coordinate space of the content area. The SVG `viewBox` uses percentage-based coordinates mapped to `0 0 1000 1000` for precision.

Fixed control points (in viewBox 0-1000):
- Start (P0): `(80, 880)` — 8% x, 88% y
- Control 1 (C1): `(250, 650)` — 25% x, 65% y
- Control 2 (C2): `(750, 350)` — 75% x, 35% y
- End (P3): `(920, 120)` — 92% x, 12% y

Path definition: `M 80 880 C 250 650 750 350 920 120`

**Bezier sampling function** (needed to place nodes at t values):

```js
function bezierPoint(t, p0, p1, p2, p3) {
  const u = 1 - t;
  return {
    x: u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x,
    y: u*u*u*p0.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p3.y
  };
}

function bezierTangent(t, p0, p1, p2, p3) {
  const u = 1 - t;
  return {
    x: 3*u*u*(p1.x-p0.x) + 6*u*t*(p2.x-p1.x) + 3*t*t*(p3.x-p2.x),
    y: 3*u*u*(p1.y-p0.y) + 6*u*t*(p2.y-p1.y) + 3*t*t*(p3.y-p2.y)
  };
}
```

These are utility functions in the renderer (or a shared helper), NOT standalone files.

**Label arm direction:**
- Strict left-right alternation: event index 0 = left, index 1 = right, index 2 = left, etc.
- The arm is perpendicular to the local tangent at the event's t value
- "Left" arm: perpendicular vector pointing to the left of the path direction
- "Right" arm: perpendicular vector pointing to the right
- Arm length: 80 units (in viewBox 0-1000 space)

**Perpendicular calculation:**
```js
const tang = bezierTangent(t, P0, C1, C2, P3);
const len = Math.sqrt(tang.x * tang.x + tang.y * tang.y);
const nx = -tang.y / len;  // perpendicular x (left-pointing)
const ny =  tang.x / len;  // perpendicular y (left-pointing)
// For left: arm end = (point.x + nx * armLen, point.y + ny * armLen)
// For right: arm end = (point.x - nx * armLen, point.y - ny * armLen)
```

**DOM structure:**
```html
<div class="slide slide-timeline">
  <div class="timeline-heading" data-has-heading="true|false">From Idea to IPO</div>

  <div class="timeline-canvas">
    <svg class="timeline-svg" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid meet">
      <!-- The full path (invisible, used for reference) -->
      <path class="timeline-path-bg" d="M 80 880 C 250 650 750 350 920 120"
            fill="none" stroke="var(--color-accent-1)" stroke-width="3"
            opacity="0.15" stroke-dasharray="{totalLength}" stroke-dashoffset="{totalLength}"/>

      <!-- Drawn path (visible portion up to current event) -->
      <path class="timeline-path-drawn" d="M 80 880 C 250 650 750 350 920 120"
            fill="none" stroke="var(--color-accent-1)" stroke-width="3"
            opacity="0.3" stroke-dasharray="{totalLength}" stroke-dashoffset="{remainingOffset}"/>

      <!-- For each revealed event (0..step-1): -->
      <g class="timeline-event" data-idx="0">
        <!-- Node circle -->
        <circle class="timeline-node" cx="{x}" cy="{y}" r="{radius}" fill="var(--color-accent-1)"
                opacity="{0.7 for previous, 1.0 for active}"/>
        <!-- Label arm line -->
        <line class="timeline-arm" x1="{nodeX}" y1="{nodeY}" x2="{armEndX}" y2="{armEndY}"
              stroke="var(--color-accent-1)" stroke-width="1.5" opacity="0.4"/>
        <!-- Label group positioned at arm end -->
        <g class="timeline-label-group" transform="translate({armEndX},{armEndY})">
          <text class="timeline-date" text-anchor="{start|end}" dy="-12"
                font-size="28" font-weight="700" fill="var(--color-text-heading)">2019-03</text>
          <text class="timeline-label-text" text-anchor="{start|end}" dy="14"
                font-size="24" font-weight="600" fill="var(--color-text-heading)">Founded</text>
          <text class="timeline-desc" text-anchor="{start|end}" dy="40"
                font-size="20" font-weight="400" fill="var(--color-text-muted)">Three engineers...</text>
        </g>
      </g>
    </svg>
  </div>

  <div class="dot-indicator">...</div>
</div>
```

**text-anchor:** Left-side labels use `text-anchor="end"` (text flows left from arm end). Right-side labels use `text-anchor="start"` (text flows right from arm end).

**Node radii:** Active node: `r="16"` (1rem equivalent in viewBox 1000). Previous nodes: `r="12"` (0.75rem equivalent). Previous nodes also get `opacity="0.7"`.

**Path drawing via stroke-dashoffset:**

The renderer computes the total path length and the length from the start to each event's t-position. The drawn path's `stroke-dashoffset` = `totalLength - lengthToCurrentEvent`.

To approximate arc length to a given t, subdivide the Bezier into small segments (50 segments is sufficient):

```js
function bezierArcLength(t, p0, p1, p2, p3, segments = 50) {
  let length = 0;
  let prev = bezierPoint(0, p0, p1, p2, p3);
  for (let i = 1; i <= segments * t; i++) {
    const ti = i / segments;
    const curr = bezierPoint(ti, p0, p1, p2, p3);
    length += Math.sqrt((curr.x - prev.x)**2 + (curr.y - prev.y)**2);
    prev = curr;
  }
  return length;
}
```

For the renderer at a given step, the total path length and the length up to the current event's t are needed. Store the total path length once (computed at `t=1`).

**Initial render (step 1):** Path drawn from start to first event. First node visible. First label visible.

**Heading behavior:** Same pattern as other types.

### 3.3 Animator

#### Forward: `YC.animate.timelineReveal(slideEl, slide, newStep)`

**Sequence per advance (total ~550ms):**

1. **Path draws** from previous event to new event (250ms): Animate `stroke-dashoffset` on `.timeline-path-drawn` from previous value to new value.
2. **Node appears** at new position (150ms, delayed 200ms from start): Scale circle from 0 to target radius.
3. **Label arm + text fade in** (200ms, delayed 350ms from start): Arm line and label group fade from opacity 0 to target opacity.
4. **Previous node dims**: The previously active node's radius shrinks from 16 to 12 and opacity goes to 0.7.

```js
YC.animate.timelineReveal = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const svg = slideEl.querySelector('.timeline-svg');
    if (!svg) { resolve(); return; }

    const items = slide.data.items;
    const item = items[newStep - 1];
    if (!item) { resolve(); return; }

    const P0 = {x:80,y:880}, C1 = {x:250,y:650}, C2 = {x:750,y:350}, P3 = {x:920,y:120};

    // 1. Update path dashoffset (250ms)
    const drawnPath = svg.querySelector('.timeline-path-drawn');
    if (drawnPath) {
      const totalLen = drawnPath.getTotalLength();
      // Approximate length to this event's t
      const targetOffset = totalLen * (1 - item.t);
      drawnPath.style.transition = 'stroke-dashoffset 250ms ease-in-out';
      drawnPath.setAttribute('stroke-dashoffset', targetOffset);
    }

    // 2. Dim previous active node (if exists)
    const prevNode = svg.querySelector('.timeline-node.active');
    if (prevNode) {
      prevNode.classList.remove('active');
      prevNode.classList.add('previous');
      prevNode.style.transition = 'r 150ms ease-out, opacity 150ms ease-out';
      prevNode.setAttribute('r', '12');
      prevNode.setAttribute('opacity', '0.7');
    }

    // 3. Create and insert new event group (delayed 200ms)
    setTimeout(() => {
      const eventGroup = /* build SVG group for this event */;
      const node = eventGroup.querySelector('.timeline-node');
      const arm = eventGroup.querySelector('.timeline-arm');
      const labelGroup = eventGroup.querySelector('.timeline-label-group');

      // Start invisible
      node.setAttribute('r', '0');
      arm.setAttribute('opacity', '0');
      labelGroup.setAttribute('opacity', '0');

      svg.appendChild(eventGroup);

      // Scale node in (150ms)
      requestAnimationFrame(() => {
        node.style.transition = 'r 150ms ease-out';
        node.setAttribute('r', '16');
        node.classList.add('active');
      });

      // 4. Fade in arm + label (200ms, delayed 150ms from node = 350ms from advance)
      setTimeout(() => {
        arm.style.transition = 'opacity 200ms ease-out';
        arm.setAttribute('opacity', '0.4');
        labelGroup.style.transition = 'opacity 200ms ease-out';
        labelGroup.setAttribute('opacity', '1');
      }, 150);
    }, 200);

    setTimeout(() => {
      resolve();
    }, 570);

    // Update dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
  });
};
```

**Exact timing summary:**
| Event | Start (ms) | Duration (ms) | End (ms) |
|-------|-----------|---------------|---------|
| Path draws (dashoffset) | 0 | 250 | 250 |
| Previous node dims | 0 | 150 | 150 |
| New node scales in | 200 | 150 | 350 |
| Arm + label fade in | 350 | 200 | 550 |

Promise resolves at 570ms.

#### Back: `YC.animate.timelineRevealBack(slideEl, slide, newStep)`

**What happens:**
1. Last label arm and text fade out (200ms)
2. Path retracts via reverse dashoffset (200ms, concurrent with fade)
3. Last node removed. Previous node re-activated (radius 12 -> 16, opacity 0.7 -> 1.0).

```js
YC.animate.timelineRevealBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const svg = slideEl.querySelector('.timeline-svg');
    if (!svg) { resolve(); return; }

    const items = slide.data.items;
    // The event being removed is at index newStep (since we went from newStep+1 to newStep)
    const removedIdx = newStep;
    const eventGroup = svg.querySelector(`.timeline-event[data-idx="${removedIdx}"]`);

    if (eventGroup) {
      const arm = eventGroup.querySelector('.timeline-arm');
      const labelGroup = eventGroup.querySelector('.timeline-label-group');
      const node = eventGroup.querySelector('.timeline-node');

      // Fade out arm + label (200ms)
      if (arm) { arm.style.transition = 'opacity 200ms ease-out'; arm.setAttribute('opacity', '0'); }
      if (labelGroup) { labelGroup.style.transition = 'opacity 200ms ease-out'; labelGroup.setAttribute('opacity', '0'); }
      if (node) { node.style.transition = 'r 200ms ease-out, opacity 200ms ease-out'; node.setAttribute('r', '0'); node.setAttribute('opacity', '0'); }
    }

    // Retract path (200ms)
    const drawnPath = svg.querySelector('.timeline-path-drawn');
    if (drawnPath && newStep > 0) {
      const totalLen = drawnPath.getTotalLength();
      const prevItem = items[newStep - 1];
      const targetOffset = totalLen * (1 - prevItem.t);
      drawnPath.style.transition = 'stroke-dashoffset 200ms ease-in-out';
      drawnPath.setAttribute('stroke-dashoffset', targetOffset);
    } else if (drawnPath && newStep === 0) {
      const totalLen = drawnPath.getTotalLength();
      drawnPath.style.transition = 'stroke-dashoffset 200ms ease-in-out';
      drawnPath.setAttribute('stroke-dashoffset', totalLen);
    }

    // Re-activate the now-current node
    const newActiveGroup = svg.querySelector(`.timeline-event[data-idx="${newStep - 1}"]`);
    if (newActiveGroup) {
      const node = newActiveGroup.querySelector('.timeline-node');
      if (node) {
        node.classList.remove('previous');
        node.classList.add('active');
        node.style.transition = 'r 150ms ease-out, opacity 150ms ease-out';
        node.setAttribute('r', '16');
        node.setAttribute('opacity', '1');
      }
    }

    setTimeout(() => {
      if (eventGroup) eventGroup.remove();
      resolve();
    }, 220);

    // Update dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
  });
};
```

**Timing:** 200ms concurrent fade + retract. Promise resolves at 220ms.

### 3.4 CSS

```css
/* ── Timeline ───────────────────────────────────────────────────── */
.slide-timeline {
  padding: var(--slide-padding);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1em;
}
.timeline-heading {
  font-size: calc(var(--font-size-title) * 0.85);
  font-weight: 800;
  color: var(--color-text-heading);
  text-align: center;
}
.timeline-heading[data-has-heading="false"] {
  display: none;
}
.timeline-canvas {
  flex: 1;
  width: 100%;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.timeline-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}
.timeline-node {
  transition: r 150ms ease-out, opacity 150ms ease-out;
}
.timeline-node.active {
  /* r and fill set via attributes */
}
.timeline-node.previous {
  /* r and opacity set via attributes */
}
.timeline-arm {
  transition: opacity 200ms ease-out;
}
.timeline-label-group {
  transition: opacity 200ms ease-out;
}
.timeline-date {
  font-family: var(--font-family);
}
.timeline-label-text {
  font-family: var(--font-family);
}
.timeline-desc {
  font-family: var(--font-family);
}
/* Empty state */
.timeline-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--slide-padding);
  color: var(--color-text-muted);
  font-size: var(--font-size-body);
  text-align: center;
}
```

### 3.5 Engine Integration

**In `YC._parseSlide` switch:**
```js
case 'timeline': slide = YC._parseTimeline(base, meta, body); break;
```

**In `YC.renderers.render` switch:**
```js
case 'timeline': return YC.renderers.timeline(slide, s || 1);
```

**In `YC.engine.advance()` step-reveal block:**
```js
} else if (slide.type === 'timeline') {
  await YC.animate.timelineReveal(slideEl, slide, newStep);
}
```

**In `YC.engine.back()` same-slide block:**
```js
if (slide && slide.type === 'timeline') {
  const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
  const slideEl = pane?.querySelector('.slide');
  if (slideEl) {
    await YC.animate.timelineRevealBack(slideEl, slide, newState.step);
    return;
  }
}
```

### 3.6 Edge Cases

| Case | Behavior |
|------|----------|
| 0 items | `stepCount = 0`. Render `.timeline-empty` with text: "No events defined. Add items to the timeline slide." |
| 1 item | Valid. `stepCount = 1`. Single node at t=0.5 (centered on path). |
| All same date | All items get evenly spaced t values (fallback when minDate === maxDate). |
| Mixed valid/invalid dates | `hasValidDates = false`. Even spacing. Console warn. |
| Freeform text dates | Same as invalid — even spacing, console warn. |
| No description | Description `<text>` element omitted. Label arm still present. |
| `YYYY-Qn` format | Q1 maps to month 1 (Jan), Q2 to month 4 (Apr), Q3 to month 7 (Jul), Q4 to month 10 (Oct). |
| Very close t values (events clustered) | Labels may visually overlap. No collision detection — strict alternation only. This is by design. |
| `prefers-reduced-motion` | Skip path draw animation and node scale. All elements appear immediately. |

---

## 4. ANNOTATE (`annotate`)

### 4.1 Parser — `YC._parseAnnotate(base, meta, body)`

**Content format:**
```
id: my-annotate
type: annotate
image: architecture.svg
next: next-slide

1. 32,45 | API Gateway | All traffic enters here
2. 55,30 | Auth Service | Validates tokens in <2ms
3. 68,60 | Event Bus | Async communication backbone
4. 45,80 | Data Lake | 14PB of behavioral analytics
```

**Parsing rules:**
- `meta.image`: required string. Resolved at render time from `./images/`. No extension validation at parse time.
- No heading. (The image IS the heading.)
- Numbered items match regex: `/^(\d+)\.\s+(\d+)\s*,\s*(\d+)\s*\|\s*([^\|]+?)(?:\s*\|\s*(.+))?$/`
  - Group 2 = x coordinate (integer, 0-100)
  - Group 3 = y coordinate (integer, 0-100)
  - Group 4 = label (trimmed)
  - Group 5 = description (optional, trimmed)
- Each item becomes `{ x: number, y: number, label: string, description: string }`
- Coordinates are clamped to 0-100 range: `Math.max(0, Math.min(100, parseInt(val, 10)))`

**stepCount:** `items.length`

**`slide.data` shape:**
```js
{
  image: 'architecture.svg',
  items: [
    { x: 32, y: 45, label: 'API Gateway', description: 'All traffic enters here' },
    { x: 55, y: 30, label: 'Auth Service', description: 'Validates tokens in <2ms' },
    // ...
  ]
}
```

**Console warnings:**
- Missing `image` meta: `[YarnCast] Annotate slide "${base.id}" has no image field.`
- Non-integer coordinates: `[YarnCast] Annotate slide "${base.id}" item ${n}: coordinates must be integers 0-100.`

### 4.2 Renderer — `YC.renderers.annotate(slide, step)`

**Image rendering:**
- Image rendered at reduced brightness: `filter: brightness(0.85)`
- Image fills the slide with 5% padding on each side
- Image uses `object-fit: contain` to maintain aspect ratio

**Quadrant-based label positioning:**
Each annotation marker is at position `(x%, y%)`. The label pill is positioned via a connector arm that extends away from the nearest corner:
- Marker in top-left quadrant (x < 50, y < 50): arm extends down-right
- Marker in top-right quadrant (x >= 50, y < 50): arm extends down-left
- Marker in bottom-left quadrant (x < 50, y >= 50): arm extends up-right
- Marker in bottom-right quadrant (x >= 50, y >= 50): arm extends up-left

Arm length: 6% of slide width (approximately 4.8rem at standard sizing).

**DOM structure:**
```html
<div class="slide slide-annotate">
  <div class="annotate-image-wrap">
    <img src="./images/architecture.svg" alt="" class="annotate-image"
         style="filter: brightness(0.85);">
    <!-- OR if image fails to load: -->
    <div class="annotate-image-error">
      Image not found: architecture.svg. Check the images/ folder.
    </div>
  </div>

  <!-- Annotation layer (absolute, covers the image area) -->
  <div class="annotate-layer">
    <!-- For each revealed annotation (0..step-1): -->
    <div class="annotate-marker-group" data-idx="0"
         style="--marker-x: 32%; --marker-y: 45%; --arm-dx: 6%; --arm-dy: 6%;"
         data-dimmed="false|true">

      <!-- Marker circle -->
      <div class="annotate-marker" style="left: var(--marker-x); top: var(--marker-y);">
        <span class="annotate-marker-num">1</span>
      </div>

      <!-- Connector line (SVG within the group for precise positioning) -->
      <svg class="annotate-connector" style="position:absolute; inset:0; pointer-events:none; overflow:visible;">
        <line x1="{markerX}%" y1="{markerY}%"
              x2="{pillX}%" y2="{pillY}%"
              stroke="var(--color-accent-1)" stroke-width="1.5" opacity="0.6"/>
      </svg>

      <!-- Label pill -->
      <div class="annotate-pill" style="left: {pillX}%; top: {pillY}%;">
        <div class="annotate-pill-label">API Gateway</div>
        <div class="annotate-pill-desc">All traffic enters here</div>
      </div>
    </div>
  </div>

  <div class="dot-indicator">...</div>
</div>
```

**Dimming behavior:**
- When a new annotation is revealed, all previous annotations get `data-dimmed="true"` (opacity: 0.6)
- The current (newest) annotation has `data-dimmed="false"` (opacity: 1.0)

**Pill positioning calculation:**
```js
const armLen = 6; // percentage of slide width
let pillX, pillY;
if (x < 50 && y < 50) {       // top-left → down-right
  pillX = x + armLen;
  pillY = y + armLen;
} else if (x >= 50 && y < 50) { // top-right → down-left
  pillX = x - armLen;
  pillY = y + armLen;
} else if (x < 50 && y >= 50) { // bottom-left → up-right
  pillX = x + armLen;
  pillY = y - armLen;
} else {                         // bottom-right → up-left
  pillX = x - armLen;
  pillY = y - armLen;
}
```

### 4.3 Animator

#### Forward: `YC.animate.annotateReveal(slideEl, slide, newStep)`

**Sequence per advance (total ~400ms):**

1. Dim all existing markers to 60% opacity (immediate, CSS transition handles the fade)
2. Marker scales from 0 to 1 (200ms ease-out, starting at 0ms)
3. Connector line draws from marker to label pill (150ms, delayed 100ms)
4. Label pill fades in (200ms, delayed 200ms)

```js
YC.animate.annotateReveal = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const layer = slideEl.querySelector('.annotate-layer');
    if (!layer) { resolve(); return; }

    const items = slide.data.items;
    const item = items[newStep - 1];
    if (!item) { resolve(); return; }

    // 1. Dim all existing markers
    layer.querySelectorAll('.annotate-marker-group').forEach(g => {
      g.dataset.dimmed = 'true';
    });

    // 2. Build new marker group
    const group = /* build marker group DOM for this item */;
    group.dataset.dimmed = 'false';

    const marker = group.querySelector('.annotate-marker');
    const connector = group.querySelector('.annotate-connector line');
    const pill = group.querySelector('.annotate-pill');

    // Start invisible
    marker.style.transform = 'translate(-50%, -50%) scale(0)';
    if (connector) {
      const totalLen = connector.getTotalLength();
      connector.setAttribute('stroke-dasharray', totalLen);
      connector.setAttribute('stroke-dashoffset', totalLen);
    }
    pill.style.opacity = '0';

    layer.appendChild(group);

    // Marker scales in (200ms)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        marker.style.transition = 'transform 200ms ease-out';
        marker.style.transform = 'translate(-50%, -50%) scale(1)';
      });
    });

    // Connector draws (150ms, delayed 100ms)
    setTimeout(() => {
      if (connector) {
        connector.style.transition = 'stroke-dashoffset 150ms ease-out';
        connector.setAttribute('stroke-dashoffset', '0');
      }
    }, 100);

    // Pill fades in (200ms, delayed 200ms)
    setTimeout(() => {
      pill.style.transition = 'opacity 200ms ease-out';
      pill.style.opacity = '1';
    }, 200);

    setTimeout(() => {
      marker.style.transition = '';
      if (connector) connector.style.transition = '';
      pill.style.transition = '';
      resolve();
    }, 420);

    // Update dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
  });
};
```

**Exact timing:**
| Event | Start (ms) | Duration (ms) | End (ms) |
|-------|-----------|---------------|---------|
| Dim previous markers | 0 | CSS transition (200ms) | 200 |
| Marker scale 0 to 1 | 0 | 200 | 200 |
| Connector line draws | 100 | 150 | 250 |
| Pill fades in | 200 | 200 | 400 |

Promise resolves at 420ms.

#### Back: `YC.animate.annotateRevealBack(slideEl, slide, newStep)`

**What happens:** The last marker, arm, and label fade out together (200ms), then the group is removed. The now-last marker is un-dimmed.

```js
YC.animate.annotateRevealBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const layer = slideEl.querySelector('.annotate-layer');
    if (!layer) { resolve(); return; }

    // Find the marker group to remove (index = newStep, since we went from newStep+1 to newStep)
    const removedGroup = layer.querySelector(`.annotate-marker-group[data-idx="${newStep}"]`);

    if (removedGroup) {
      removedGroup.style.transition = 'opacity 200ms ease-out';
      removedGroup.style.opacity = '0';
    }

    // Un-dim the now-active marker
    const newActive = layer.querySelector(`.annotate-marker-group[data-idx="${newStep - 1}"]`);
    if (newActive) newActive.dataset.dimmed = 'false';

    setTimeout(() => {
      if (removedGroup) removedGroup.remove();
      resolve();
    }, 220);

    // Update dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
  });
};
```

**Timing:** 200ms fade-out. Promise resolves at 220ms.

### 4.4 CSS

```css
/* ── Annotate ───────────────────────────────────────────────────── */
.slide-annotate {
  position: relative;
  overflow: hidden;
  background: var(--color-bg);
}
.annotate-image-wrap {
  position: absolute;
  inset: 5%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.annotate-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  display: block;
  filter: brightness(0.85);
}
.annotate-image-error {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  border: 2px dashed var(--color-rule);
  border-radius: var(--border-radius);
  color: var(--color-text-muted);
  font-size: var(--font-size-body);
  text-align: center;
  padding: 2em;
}
.annotate-layer {
  position: absolute;
  inset: 5%;
  pointer-events: none;
}
.annotate-marker-group {
  transition: opacity 200ms ease-out;
}
.annotate-marker-group[data-dimmed="true"] {
  opacity: 0.6;
}
.annotate-marker-group[data-dimmed="false"] {
  opacity: 1;
}
.annotate-marker {
  position: absolute;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  background: var(--color-accent-1);
  display: flex;
  align-items: center;
  justify-content: center;
  transform: translate(-50%, -50%);
  z-index: 5;
  pointer-events: none;
}
.annotate-marker-num {
  color: #ffffff;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1;
}
.annotate-connector {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: visible;
}
.annotate-pill {
  position: absolute;
  transform: translate(-50%, -50%);
  background: rgba(0, 0, 0, 0.7);
  border-radius: var(--border-radius);
  padding: 0.5em 0.8em;
  pointer-events: none;
  z-index: 5;
  max-width: 16rem;
}
.annotate-pill-label {
  font-size: var(--font-size-caption);
  font-weight: 700;
  color: #ffffff;
  white-space: nowrap;
}
.annotate-pill-desc {
  font-size: var(--font-size-label);
  font-weight: 400;
  color: rgba(255, 255, 255, 0.75);
  margin-top: 0.15em;
}
/* Empty / error state for missing image */
.annotate-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--slide-padding);
  color: var(--color-text-muted);
  font-size: var(--font-size-body);
  text-align: center;
}
```

### 4.5 Engine Integration

**In `YC._parseSlide` switch:**
```js
case 'annotate': slide = YC._parseAnnotate(base, meta, body); break;
```

**In `YC.renderers.render` switch:**
```js
case 'annotate': return YC.renderers.annotate(slide, s || 1);
```

**In `YC.engine.advance()` step-reveal block:**
```js
} else if (slide.type === 'annotate') {
  await YC.animate.annotateReveal(slideEl, slide, newStep);
}
```

**In `YC.engine.back()` same-slide block:**
```js
if (slide && slide.type === 'annotate') {
  const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
  const slideEl = pane?.querySelector('.slide');
  if (slideEl) {
    await YC.animate.annotateRevealBack(slideEl, slide, newState.step);
    return;
  }
}
```

### 4.6 Edge Cases

| Case | Behavior |
|------|----------|
| Missing `image` field | Console warn. Render `.annotate-image-error` with text: "Image not found: [filename]. Check the images/ folder." Dashed-border placeholder. Annotations still render on top of placeholder. |
| Image file fails to load | `img.onerror`: replace `<img>` with `.annotate-image-error` div showing filename. Annotations still function. |
| 0 annotations | `stepCount = 0`. Image displays with no markers. No dot indicator. |
| Coordinates outside 0-100 | Clamped to 0-100 at parse time. |
| Non-integer coordinates | `parseInt` truncates to integer. Console warn. |
| Pill extends beyond slide bounds | Pill is positioned but may clip at edges. The `overflow: hidden` on `.slide` clips it. This is acceptable -- the speaker should avoid placing markers at extreme edges. |
| Focus mode (F key) | Focus overlay renders at `z-index: 100`, above annotation markers (z-index 5). Focus takes precedence. No special handling needed. |
| Description missing | `.annotate-pill-desc` element omitted. Pill shows label only. |
| `prefers-reduced-motion` | All elements appear immediately. No scale/draw/fade animation. |

---

## 5. Demo Deck Entries

Add these slide entries to the `<script id="deck">` content in `index.html` for testing. They should be inserted as a new branch path from the existing `branch-explore` slide.

### 5.1 Mosaic Reveal Demo

```
---
id: demo-mosaic-reveal
type: mosaic-reveal
next: demo-layers

# Our Platform Pillars

1. compass.svg | Navigation
2. lightning.svg | Performance
3. chart.svg | Analytics
4. branch.svg | Branching
5. check.svg | Reliability
6. x.svg | Error Handling
```

### 5.2 Layers Demo

```
---
id: demo-layers
type: layers
shape: pyramid
next: demo-timeline

# Our Platform Architecture

1. Infrastructure | Kubernetes, bare-metal, multi-region
2. Data Layer | Postgres, Redis, event streaming
3. Platform Services | Auth, billing, feature flags
4. Application | The product teams build here
5. Experience | What 2 million users actually see
```

### 5.3 Timeline Demo

```
---
id: demo-timeline
type: timeline
next: demo-annotate

# From Idea to Launch

1. 2023-Q1 | Research | Interviewed 200 speakers about their pain points.
2. 2023-Q3 | Prototype | Built the first engine in a weekend hackathon.
3. 2024-01 | Alpha | 12 early adopters, 47 presentations delivered.
4. 2024-06 | Beta | Branching engine and presenter view ship.
5. 2025-09 | Launch | Open source release on GitHub.
```

### 5.4 Annotate Demo

Note: This requires an image file at `./images/architecture.svg`. For initial testing, any SVG or PNG in that directory will work. If no image exists, the error placeholder will display.

```
---
id: demo-annotate
type: annotate
image: architecture.svg
next: convergence

1. 15,25 | Slide Parser | Converts markdown to a slide graph
2. 50,20 | Render Engine | Builds DOM for each slide type
3. 80,40 | Animator | Handles all transitions and reveals
4. 50,75 | Presenter View | Speaker's private cockpit
```

### 5.5 Integration with Existing Deck

To wire these demos into the existing branching structure, add `demo-mosaic-reveal` as a fourth branch target from `branch-explore`:

Change the `branch-explore` slide's `next` field:
```
next: path-sequence, path-pulse, path-classic, demo-mosaic-reveal
```

And change the last demo slide (`demo-annotate`) to converge at the existing convergence point:
```
next: convergence
```

---

## 6. Cross-Cutting Implementation Notes

### 6.1 File Changes Required

| File | Changes |
|------|---------|
| `src/parser.js` | Add `YC._parseMosaicReveal`, `YC._parseLayers`, `YC._parseTimeline`, `YC._parseAnnotate`. Add four cases to `YC._parseSlide` switch. |
| `src/renderer.js` | Add `YC.renderers.mosaicReveal`, `YC.renderers.layers`, `YC.renderers.timeline`, `YC.renderers.annotate`. Add four cases to `YC.renderers.render` switch. Add Bezier utility functions (can be module-scoped like existing `el()` helper). |
| `src/animator.js` | Add `YC.animate.mosaicReveal`, `YC.animate.mosaicRevealBack`, `YC.animate.layersReveal`, `YC.animate.layersRevealBack`, `YC.animate.timelineReveal`, `YC.animate.timelineRevealBack`, `YC.animate.annotateReveal`, `YC.animate.annotateRevealBack`. |
| `src/engine.js` | Add four `else if` branches in `advance()` step-reveal block. Add four `if` blocks in `back()` same-slide block. |
| `styles/slides.css` | Add CSS for `.slide-mosaic-reveal`, `.slide-layers`, `.slide-timeline`, `.slide-annotate` and all child classes. |
| `index.html` | Add demo deck entries for testing (see section 5). |

### 6.2 No New Files

All code goes into existing files. No new JavaScript files, no new CSS files, no new HTML files. This maintains the zero-dependency, single-HTML-file architecture.

### 6.3 `prefers-reduced-motion` Handling

All four animators MUST check `YC.engine.reducedMotion` at the top of their function. If true:
- Skip all animation
- Apply the final visual state immediately
- Resolve the promise on the next frame via `requestAnimationFrame(resolve)`

Pattern:
```js
if (YC.engine.reducedMotion) {
  // Apply final state directly
  card.dataset.state = 'revealed';
  // ... set final opacity/transform values
  requestAnimationFrame(resolve);
  return;
}
```

### 6.4 Thumbnail Support

All four types must work with `YC.renderers.renderForThumb(slide)`, which calls `YC.renderers.render(slide, step)` at step 1 (or 0 for stepCount 0). This means:

- `mosaic-reveal` at step 1: shows grid with one card revealed, rest face-down
- `layers` at step 1: shows one bottom band
- `timeline` at step 1: shows path drawn to first event with one node
- `annotate` at step 1: shows image with one annotation marker

These are all valid thumbnail representations. No special thumbnail rendering is needed.

### 6.5 Presenter View Compatibility

The presenter view renders slides via `YC.renderers.render(slide, step)`. No special handling is needed for the new types. The existing presenter view code already handles arbitrary step counts correctly via `slide.stepCount`.

### 6.6 No Ambient Animation

Per the design direction: none of the four new types introduce ambient animation. The `ambient` metadata field is not parsed for these types. The `YC.ambient.start()` function already skips types not in its allowlist (`['metric', 'pulse', 'blackout']`), so no changes are needed there.

---

## 7. Acceptance Criteria

- [ ] Parser correctly extracts all fields for each of the four types
- [ ] Parser sets correct `stepCount` for each type
- [ ] Parser handles all edge cases (empty items, missing fields, invalid data) with console warnings
- [ ] Renderer produces correct DOM structure at every valid step for each type
- [ ] Renderer handles empty states with appropriate messages
- [ ] Renderer handles missing icons/images with graceful degradation
- [ ] Forward animation plays correctly for each type with specified timings
- [ ] Back animation plays correctly for each type with specified timings
- [ ] Dot indicator updates correctly on advance and back for all types
- [ ] Engine `advance()` dispatches to correct animator for each type
- [ ] Engine `back()` dispatches to correct animator for each type
- [ ] All four demo slides render and animate in the live deck
- [ ] Thumbnail rendering works (tree view shows valid thumbnails)
- [ ] Presenter view renders new types correctly
- [ ] `prefers-reduced-motion` skips all animation for all four types
- [ ] No new files created -- all code in existing files
- [ ] No console errors during normal operation (warnings only for documented edge cases)
- [ ] All existing slide types continue to work unchanged (no regressions)

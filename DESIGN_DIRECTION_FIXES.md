# Design Direction: Transition Fixes -- Vanish and Tension Reveal
# Companion to: DESIGN_DIRECTION.md (v2 system)
# Created: 2026-03-31

---

## Design Intent

These are two surgical fixes to animations that betray the premium intent of the system. The user correctly identified both as feeling "oldschool" and "bumpy." The root causes are different -- one is a wrong metaphor, the other is a wrong technique -- but both share the same underlying failure: the animation draws attention to itself as an effect rather than disappearing into the narrative flow. Premium motion is motion you feel but never notice. Both of these currently say "look, an animation is happening." They need to say nothing at all.

---

## Fix 1: Title-to-Statement Transition (the "oldschool" vanish)

### Diagnosis

The current vanish transition has three problems, each independently bad, catastrophic in combination:

1. **The white flash is a PowerPoint flashback.** A visible white hold between slides is the single strongest "amateur presentation software" signal that exists. It reads as a failed fade-to-white, which was the default transition in every version of PowerPoint from 2003 to 2013. The user's "oldschool" reaction is visceral pattern recognition: they have seen this exact artifact in a thousand bad decks.

2. **The three-phase timing creates dead air.** 600ms dissolve + 400ms white hold + 350ms fade-in = 1,350ms total. That is an eternity. The audience sees the slide leave, then sees nothing for nearly half a second, then sees the new slide arrive. Their brains register three discrete events. Premium transitions register as one continuous gesture.

3. **Scale-down on exit is wrong for authority.** The outgoing title slide shrinks to 0.85 scale as it fades. Shrinking communicates retreat, uncertainty, something getting smaller and less important. But the title slide is not retreating -- the statement slide is arriving with force. The exit animation should communicate "the previous thought is complete" not "the previous thought is shrinking away."

### The Right Metaphor

The title-to-statement moment is the opening act of the entire presentation. The title slide establishes presence. The statement slide delivers the first real idea. This transition needs to feel like a deep breath between the introduction and the thesis. Not a flash. Not a retreat. A gathering of focus.

The correct metaphor is **focus pull** -- the cinematic technique where the foreground goes soft and the background sharpens, or vice versa. One plane of reality dissolves into another without any gap, without any flash, without any spatial movement.

### Specific Implementation

**Replace the three-phase vanish with a two-layer crossfade with blur.**

The outgoing and incoming slides exist simultaneously in the DOM for the duration of the transition. There is never a moment where nothing is visible.

**Structure:**
- The incoming slide pane is appended to the container and positioned behind the outgoing pane (or stacked at the same position with `z-index`)
- The incoming slide starts at `opacity: 0` and `filter: blur(6px)`
- Both animations run concurrently over a single duration

**Outgoing slide animation (the title leaving):**
- `opacity`: 1 to 0
- `filter`: `blur(0px)` to `blur(12px)`
- `transform`: `scale(1)` to `scale(1.04)` -- a very subtle scale UP, not down. The title does not shrink away; it expands gently past the viewer, like moving through it. This is the opposite of the current 0.85 scale-down and it matters enormously. Scaling up while fading out reads as "moving past this" while scaling down reads as "this is getting less important."
- Duration: **700ms**
- Easing: `cubic-bezier(0.4, 0, 0.2, 1)` -- Material Design's standard ease, which has a gentle start and decisive finish

**Incoming slide animation (the statement arriving):**
- `opacity`: 0 to 1
- `filter`: `blur(6px)` to `blur(0px)`
- `transform`: `scale(0.98)` to `scale(1)` -- starts at 98% and settles to 100%. This is barely perceptible but it creates the sensation of the new content crystallizing into focus rather than just appearing.
- Duration: **700ms**
- Easing: `cubic-bezier(0.4, 0, 0.2, 1)` -- same curve, synchronized
- Delay: **100ms** -- the incoming slide begins its animation 100ms after the outgoing starts. This means the crossfade is not perfectly symmetric; the old slide begins leaving before the new one begins arriving. This 100ms offset creates the "breath" sensation without a dead gap. The audience perceives a single continuous gesture lasting ~800ms total.

**CSS keyframes to define:**

```
@keyframes vanish-focus-out {
  0%   { opacity: 1; filter: blur(0px); transform: scale(1); }
  100% { opacity: 0; filter: blur(12px); transform: scale(1.04); }
}

@keyframes vanish-focus-in {
  0%   { opacity: 0; filter: blur(6px); transform: scale(0.98); }
  100% { opacity: 1; filter: blur(0px); transform: scale(1); }
}
```

**Outgoing pane class:** `vanish-out` -- applies `vanish-focus-out 700ms cubic-bezier(0.4, 0, 0.2, 1) forwards`

**Incoming pane class:** `vanish-in` -- applies `vanish-focus-in 700ms cubic-bezier(0.4, 0, 0.2, 1) forwards` with a 100ms delay

**JS changes to `YC.animate.vanish`:**

Eliminate the three-phase setTimeout chain entirely. Replace with:

1. Append the incoming pane to the container at `opacity: 0`
2. On the very next frame (`requestAnimationFrame`):
   - Add `vanish-out` class to outgoing pane
   - Add `vanish-in` class to incoming pane
3. Listen for `animationend` on the incoming pane (it finishes last due to the 100ms delay)
4. On animationend: remove the outgoing pane from DOM, remove animation classes, add `active` class to incoming pane
5. Safety timeout at 900ms (700ms animation + 100ms delay + 100ms margin)

There is no white hold. There is no gap. The container background never shows through because the two layers overlap during the entire crossfade. The blur creates the depth-of-field sensation. The subtle counter-scaling (outgoing grows 4%, incoming shrinks 2%) creates spatial continuity without spatial movement.

**What about the backward direction?** When navigating backward through a vanish transition, do not reverse this animation. Use the standard push transition in the back direction. The vanish/focus-pull is a forward-only narrative device. Going backward is a mechanical action (the speaker is correcting course) and should use the mechanical push transition.

### What We Are NOT Doing

- **No flash of any color.** Not white, not black, not a color wash. Any visible gap between slides breaks the illusion.
- **No scale-down on exit.** Scale-down is PowerPoint DNA. We scale up (gently) to create the through-and-past sensation.
- **No separate "first slide" treatment for the vanish.** The vanish behavior should be the same regardless of whether it follows a title slide, a metric slide, or anything else. The transition is a property of the destination slide, and it should work identically in all contexts.

---

## Fix 2: Tension Slide Before/After Reveal (the "bumpy" compression)

### Diagnosis

The current approach has a fundamental structural flaw: it tries to animate layout changes on text elements. Specifically:

1. **Width animation on text containers causes reflow jank.** Animating `width` from 100% to 33% forces the browser to recalculate text wrapping, element heights, and flex layout on every frame. This is not a GPU-composited property. Every frame triggers a layout pass, producing the visible stutter the user correctly identified as "bumpy."

2. **Font-size transition compounds the reflow.** The CSS transitions `font-size` from 2.25rem to 1.125rem on the before heading. Animating font-size is one of the most expensive layout operations possible -- the browser must reshape every glyph, recalculate line breaks, and reflow all subsequent elements on every single frame.

3. **DOM surgery mid-animation creates a discontinuity.** The JS clears all children from the slide element, rebuilds both before and after sections from scratch, appends them, forces a reflow, then applies classes. This produces a visible flash where the old content disappears and new content pops in before the transition classes take effect.

4. **The before content at 33% width with 50% opacity looks broken, not intentional.** Compressed text with truncated wrapping at half opacity reads as "something went wrong with the layout" rather than "this is the diminished past."

### The Right Metaphor

The tension slide tells a story of reframing. The audience first sees reality one way (the "before"), then the speaker reshapes their understanding (the "after"). The visual transition should feel like the camera pulling back to reveal a wider frame -- the before content was the whole picture, and now we see it was only part of the picture.

The correct approach: **both states exist in the DOM from the start, but only one is visible.** The animation never restructures layout. It only changes composited properties: `opacity`, `transform`, and `clip-path`.

### Specific Implementation

**Fundamental change: pre-render both states at step 1.**

When the tension slide first renders (step 1), the DOM contains both the before and the after sections, laid out side by side in their final split-screen positions. However, the before section is visually expanded (via transform) to cover the full slide, and the after section is invisible. This means when the reveal triggers, no layout changes occur. We only animate transforms and opacity -- properties the GPU composites without triggering reflow.

**DOM structure (rendered at step 1 and never changed):**

```
.slide.slide-tension
  .tension-before    (always in the left 40% of the layout)
  .tension-divider   (always at its final position, initially invisible)
  .tension-after     (always in the right 60% of the layout, initially invisible)
```

**Step 1 (before only) -- visual state:**
- `.tension-before` has its natural layout in the left 40% of the slide. A CSS transform scales and repositions it to visually fill the entire slide: `transform: translateX(75%) scale(2.2)`. The exact values depend on the 40/60 split -- the point is that the before content appears centered and large, as if it owns the whole slide. Its `transform-origin` is set to `center center`.
- `.tension-divider` has `opacity: 0`.
- `.tension-after` has `opacity: 0` and `pointer-events: none`.

Wait -- this approach requires knowing the exact layout ratios to calculate the right transform values, and it means the before text will render at its small (40%-width) size and be scaled up, making it blurry on high-density screens. That is not acceptable.

Let me reconsider.

**Revised approach: overlay architecture.**

The before section renders at full-bleed size as a positioned overlay. The after section sits underneath in its final split-screen position. On reveal, the before overlay cross-fades and translates to its compressed position while the after section fades in underneath.

**DOM structure (rendered at step 1):**

```
.slide.slide-tension
  .tension-split              (flex row, always present, the final layout)
    .tension-before-final     (left 38%, the compressed "before" in its final state)
    .tension-divider          (1px rule)
    .tension-after            (right ~62%, the "after" content)
  .tension-before-overlay     (position: absolute, inset: 0, the full-bleed "before")
```

At step 1:
- `.tension-split` exists in the DOM but is invisible (`opacity: 0`).
- `.tension-before-overlay` is visible, filling the entire slide. This is the before content rendered at full size, vertically and horizontally centered, with the warm background.

On reveal (step 2), a single coordinated animation:

**Phase: all concurrent, 600ms total**

`.tension-before-overlay` (the full-bleed before):
- `opacity`: 1 to 0
- `transform`: `scale(1)` to `scale(0.92)`
- `filter`: `blur(0px)` to `blur(4px)`
- Duration: 600ms
- Easing: `cubic-bezier(0.4, 0, 0.2, 1)`

`.tension-split` (the final split layout):
- `opacity`: 0 to 1
- Duration: 600ms
- Easing: `cubic-bezier(0.4, 0, 0.2, 1)`

`.tension-after` within the split:
- `transform`: `translateX(40px)` to `translateX(0)`
- `opacity`: 0 to 1
- Duration: 600ms
- Easing: `cubic-bezier(0.4, 0, 0.2, 1)`
- Delay: 120ms (the after content slides into place slightly after the split becomes visible, creating a sense of the new content arriving)

`.tension-before-final` within the split:
- `opacity`: 0 to 0.55
- Duration: 500ms
- Easing: `ease-out`
- This fades in at reduced opacity, establishing it as the diminished past

`.tension-divider`:
- `opacity`: 0 to 1
- Duration: 400ms
- Delay: 200ms
- Easing: `ease-out`

After the animation completes (at ~720ms with delays), remove the `.tension-before-overlay` from the DOM entirely. It is no longer needed.

**CSS keyframes:**

```
@keyframes tension-overlay-out {
  0%   { opacity: 1; transform: scale(1); filter: blur(0px); }
  100% { opacity: 0; transform: scale(0.92); filter: blur(4px); }
}

@keyframes tension-split-in {
  0%   { opacity: 0; }
  100% { opacity: 1; }
}

@keyframes tension-after-arrive {
  0%   { opacity: 0; transform: translateX(40px); }
  100% { opacity: 1; transform: translateX(0); }
}

@keyframes tension-before-dim {
  0%   { opacity: 0; }
  100% { opacity: 0.55; }
}

@keyframes tension-divider-in {
  0%   { opacity: 0; }
  100% { opacity: 1; }
}
```

**Layout of the final split state (.tension-split):**

- Flex row
- `.tension-before-final`: width 38%, `flex-shrink: 0`, content vertically centered, left-aligned text, muted styling (the heading is the same font-size as the after heading but in `--color-text-muted`, body text in a lighter muted color). Do NOT shrink the font size. The before heading and the after heading should be the same typographic scale. The difference is communicated through color and opacity, not through making the old way literally smaller. Making text smaller to indicate "less important" is a crude tool. Desaturation and reduced opacity are more sophisticated and create a quieter visual rather than a broken-looking one.
- `.tension-divider`: 1px wide, `align-self: stretch`, `background: var(--color-rule)`
- `.tension-after`: `flex: 1`, content vertically centered, left-aligned text, full heading color and opacity. Optionally, a thin accent-colored left border (3px, `--color-accent-1`) on the after section to give it visual emphasis, replacing the role that color contrast alone plays.

**The before-final styling (muted past):**
- Heading: same `font-size: 2.25rem`, `font-weight: 800`, but color `var(--color-text-muted)` instead of `var(--color-text-heading)`
- Body: same `font-size: 1.125rem`, color `#999999`
- Background: `var(--color-bg-warm)` (unchanged)
- The section sits at `opacity: 0.55` via the animation, further reducing visual weight

**The after styling (vivid present):**
- Heading: `font-size: 2.25rem`, `font-weight: 800`, color `var(--color-text-heading)`
- Body: `font-size: 1.125rem`, color `var(--color-text)`
- Background: `var(--color-bg)` (clean white)
- Full opacity

**What makes this feel premium:**
The audience sees the before state filling the screen. When they advance, the before state softens and blurs slightly while the full picture fades in underneath -- revealing that the before was only part of the story. The after content arrives with a gentle 40px horizontal slide, creating the sense of new information entering the frame. The divider rule appears last, drawing the visual separation after both sides are established. No text reflows. No width changes. No font-size changes. Only composited properties animate.

### Reverse Animation (step 2 back to step 1)

When navigating backward:

1. Re-create the `.tension-before-overlay` in the DOM (position absolute, full-bleed, opacity 0)
2. Animate it to `opacity: 1` over 400ms
3. Simultaneously animate `.tension-split` to `opacity: 0` over 400ms
4. On completion, remove `.tension-split` from the DOM and leave only the overlay
5. Or more simply: just re-render the slide at step 1 with a fast crossfade (since backward navigation is a mechanical correction, not a narrative moment, a simple 300ms crossfade is acceptable)

The simpler approach is better. Do not invest animation complexity in backward navigation. Re-render at step 1 and crossfade.

### What We Are NOT Doing

- **No width animation on text containers.** This is the single biggest source of jank and the core fix. Width is not a composited property. Never animate it on content-bearing elements.
- **No font-size animation.** Same reason. Font-size triggers full layout recalculation.
- **No DOM surgery during the reveal.** Both states exist in the DOM from initial render. The reveal only toggles visual properties.
- **No spatial compression of the before text.** The before content at 33% width with text wrapping differently is what made it look "stupid." Instead, the before content renders at its final width from the start and is simply revealed at reduced visual weight (muted color + reduced opacity). The type remains readable and well-set.

---

## Summary of Changes

| What | Current | New |
|------|---------|-----|
| Vanish exit | Scale down to 0.85, fade out, white gap | Scale up to 1.04, blur to 12px, fade out -- no gap |
| Vanish timing | 1,350ms (three phases) | ~800ms (overlapping crossfade) |
| Vanish gap | 400ms white flash | Zero gap -- layers overlap |
| Tension structure | Single DOM, rebuilt on reveal | Overlay + split layout, both present from step 1 |
| Tension reveal | Width 100% to 33%, font-size shrink | Overlay fades out with blur, split fades in underneath |
| Tension before styling | Compressed text, 50% opacity | Full-size text, muted color, 55% opacity |
| Animated properties | Width, font-size, opacity | Only transform, opacity, filter (all GPU-composited) |

Both fixes follow the same principle: **animate only composited properties (transform, opacity, filter), never layout properties (width, height, font-size, padding).** This is the difference between 60fps and visible jank. And both fixes eliminate visible gaps or discontinuities -- there is always something on screen, always a smooth interpolation between states, never a moment where the audience sees the animation machinery.

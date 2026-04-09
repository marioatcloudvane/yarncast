# Design Direction: `image` and `svg-reveal` Slide Types
# Companion to: SPEC_V3_NEW_SLIDES.md, DESIGN_DIRECTION.md
# Created: 2026-04-02

---

## Part 1: `image` -- The Cinematic Pause

### Design Intent

The `image` slide exists for the moment when the speaker wants a visual to fill the room completely -- no chrome, no labels, no structure. It is the presentation equivalent of a full-bleed photograph in a magazine spread. The image is the argument. The speaker's silence while it lands is the punctuation.

`spotlight` has a point of view: it curates the image with a category label on the left rail and a caption below. It says "here is something worth examining, and here is how to frame it." `image` has no point of view. It says "look." The difference is the difference between a museum placard and a billboard. Both use images. They serve completely different rhetorical moments.

---

### Visual Grammar

**Full-bleed by default.** The image occupies the entire 16:9 slide area, edge to edge, no padding. The image is set as a CSS background image (or an absolutely positioned `<img>` at `inset: 0` with `object-fit: cover`) so it fills the frame regardless of source aspect ratio. This is the cinematic principle: the frame crops the image, not the other way around. A landscape photo fills naturally. A portrait photo crops to its most compelling horizontal band. A square image fills with equal crop top and bottom.

**No scaling mode toggle.** There is no `fit` vs. `cover` option. The slide is always `cover`. If the speaker wants the full image visible with padding, that is what `spotlight` is for. The entire justification for `image` as a separate type is the full-bleed treatment. Adding a `fit` mode would collapse the distinction between the two types and create a confusing decision for the speaker.

**Object position control.** The one authoring lever the speaker gets: an optional `focus` field that sets `object-position`. Default is `center center`. The speaker can write `focus: top` or `focus: 30% 70%` to control which part of the image is anchored when cropping occurs. This is essential because the most important part of a photograph is not always the center. A portrait where the subject's face is in the upper third needs `focus: top`. A landscape where the action is on the right needs `focus: right`. This single property gives the speaker compositional control without exposing a complex cropping UI.

---

### Text: Almost Nothing

**No title.** No heading zone. No category label. These belong to `spotlight`.

**Optional overlay caption.** A single line of text, pinned to the bottom of the slide, rendered as white text on a semi-transparent dark gradient that fades from `rgba(0,0,0,0.55)` at the bottom edge to transparent roughly 6rem up. This gradient treatment (not a solid bar) ensures the text is legible over any image without creating a hard edge. The caption uses `--font-size-caption` weight 400 and sits `1.5rem` from the bottom edge, centered horizontally.

The gradient and caption only appear if the speaker provides a `caption` field. No caption, no gradient, no overlay of any kind. Pure image.

**No overlay title, no overlay label.** If the speaker needs a title on their image, they should use `spotlight` (which has the category rail) or a `hero` with the image inlined. The `image` type is deliberately stripped of structure. Adding optional overlaid titles would gradually morph it into a weaker version of `spotlight`.

---

### Step Reveal: None

This is a static, single-state slide. `stepCount: 0`. The speaker advances and the image appears. The speaker advances again and they move to the next slide.

There is no "start dark and reveal" gimmick. The image arrives at full fidelity. The room goes quiet because a powerful image just appeared wall-to-wall. The speaker lets it land, then speaks. If the speaker wanted a progressive reveal of an image, they would use `annotate` (to call out regions) or `tension` (for a before/after). `image` is the simplest possible visual moment in the system.

---

### Entrance Animation

**Standard push transition by default.** The same 350ms ease-out horizontal push used by all slides. The image slides in from the right (or left if navigating back), fully composed from frame one.

**Optional `transition: vanish` support.** When the speaker marks `transition: vanish`, the incoming image uses the existing vanish-focus-in animation (blur-to-sharp, slight scale). This is particularly effective for images because the blur-to-sharp mimics a camera pulling focus, which is cinematically natural. The speaker should be aware this is available but the default push is correct for most uses.

No unique entrance animation for the `image` type. The system already has two good transitions. Adding a third (a Ken Burns drift, a slow fade from black, etc.) would introduce motion that serves the audience's entertainment rather than the speaker's narrative. The image does not need to perform. It needs to arrive.

---

### When to Choose `image` vs. `spotlight`

The decision boundary is simple and absolute:

**Choose `image` when:** The image IS the message. A photograph of the team. A screenshot of the product at full size. A diagram that needs maximum screen real estate. The speaker will provide all context verbally. No text is needed on screen.

**Choose `spotlight` when:** The image needs framing. The speaker wants a category label ("BEFORE" / "ARCHITECTURE" / "Q3 RESULTS") to tell the audience how to read the image. The speaker wants a caption below for attribution or clarification. The image is evidence supporting a verbal argument, not the argument itself.

**The test:** Cover the category label and caption on a `spotlight` slide. If the slide still works, it should have been an `image` slide. If it becomes confusing without the framing text, it should stay as `spotlight`.

---

### Content Format

```
id: team-photo
type: image
image: team-retreat-2025.jpg
caption: Lake Como, October 2025
focus: top
next: next-slide
```

Minimal fields. `image` is required (path relative to `images/` folder, same convention as `spotlight` and `annotate`). `caption` is optional. `focus` is optional, defaults to `center center`.

---

### Error States

**Missing image file:** Render a full-bleed dark gray (`#1a1a1a`) slide with centered muted text: "Image not found: [filename]. Check the images/ folder." The dark background ensures the error state does not look like a broken white slide -- it looks like a projector displaying darkness, which is less jarring in a live presentation.

**Missing image field in metadata:** "No image specified. Add an image field to use the image slide type." Same dark background treatment.

---

### Reduced Motion

No special handling needed. The `image` type has no internal animations. The slide transition (push or vanish) is already handled by the transition system's reduced-motion fallback (instant cut).

---

### What We Are NOT Doing

**NOT adding a `darken` or `overlay-color` option.** If the speaker wants a darkened image with text over it, that is a `blackout` with a background image, or a `hero` with a full-bleed image panel. `image` does not layer text over images (beyond the minimal caption). Adding color overlays is the first step toward recreating PowerPoint's "background image with gradient overlay and centered title" pattern, which is the single most abused slide design in existence. We do not enable it.

**NOT adding a `zoom` or `pan` animation.** The Ken Burns effect (slow zoom/pan on a static image) is television language, not presentation language. It implies the camera is exploring the image. In a presentation, the speaker is exploring the image verbally. The image should be still. Motion should come from the speaker's voice and gestures, not from the slide.

**NOT adding multi-image support.** One image per `image` slide. If the speaker has three images, they need three slides. The advance between them is the breathing room. A gallery or carousel within a single slide fights the engine's advance model and creates sub-navigation confusion. This was already established in the existing design direction and applies equally here.

---
---

## Part 2: `svg-reveal` -- The Diagram That Builds Itself

### Design Intent

This is the most powerful new slide type in the system. It gives speakers the ability to take any SVG diagram -- an architecture schematic, an org chart, a process flow, a concept map -- and reveal it progressively, piece by piece, synchronized to their narration. The diagram builds itself as the speaker explains it.

The key insight: the speaker does not author the diagram inside YarnCast's markup language. They bring an SVG file they already have -- from Figma, Illustrator, draw.io, Excalidraw, or a text editor. They annotate it with step numbers in a text editor (a 30-second task), drop it in the project folder, and the presentation engine handles the progressive reveal. The authoring friction must be close to zero because the SVG itself was likely the hard part, and adding sequence data should feel like adding a few Post-it notes to a whiteboard, not rewriting the diagram.

The emotional experience for the audience: a complex system materializes piece by piece, each piece arriving exactly when the speaker explains it. At no point does the audience see the whole diagram before they are ready for it. At every point, the diagram matches the speaker's current sentence. The diagram is not ahead of the speaker. The diagram is the speaker's visual echo.

---

### The Authoring Contract

**Attribute name: `data-step`**

Any SVG element (or `<g>` group) that carries a `data-step` attribute is a reveal target. The value is a positive integer representing the step at which that element appears.

```xml
<g data-step="1">
  <rect x="10" y="20" width="200" height="80" rx="8" fill="#e8f0f6"/>
  <text x="110" y="65" text-anchor="middle">API Gateway</text>
</g>
<g data-step="2">
  <rect x="10" y="140" width="200" height="80" rx="8" fill="#e8f0f6"/>
  <text x="110" y="185" text-anchor="middle">Auth Service</text>
</g>
<g data-step="2">
  <path d="M110,100 L110,140" stroke="#999" stroke-width="2"/>
</g>
```

In this example: step 1 reveals the API Gateway box. Step 2 reveals both the Auth Service box and the connecting arrow simultaneously (they share `data-step="2"`).

**Why `data-step` and not a class name or custom attribute with a different prefix.** `data-*` attributes are the W3C-standard mechanism for embedding custom data in HTML and SVG elements. Every SVG editor preserves `data-*` attributes on export. A class-based approach (`class="step-2"`) would collide with styling classes the author may already have on their SVG elements. A non-standard attribute (`step="2"`) would be stripped by some SVG optimizers. `data-step` is the most resilient choice.

**Grouping with `<g>`.** The speaker should wrap multi-element diagram pieces in SVG `<g>` groups and put `data-step` on the group, not on individual elements. This is standard SVG authoring practice. Placing `data-step` on a `<g>` means its entire subtree (all child rects, paths, text, etc.) is treated as a single reveal unit. The engine does NOT need to walk child elements -- it only looks at elements that directly carry `data-step`.

**No `data-step` = always visible (the stage).** Elements without a `data-step` attribute are visible from step 0, before the first advance. These are the diagram's scaffolding: background shapes, container borders, section labels, grid lines, watermarks. They set the stage on which the stepped elements appear. This is a critical design decision. The alternative -- hiding everything and requiring `data-step="0"` for always-visible elements -- would force the speaker to annotate every single element in their SVG, which violates the zero-friction authoring principle. The correct default is "visible unless sequenced."

**Step numbering.** Steps are 1-indexed positive integers. The parser collects all unique `data-step` values from the SVG, sorts them numerically, and creates an ordered step sequence. Non-contiguous step numbers are fine: `data-step="1"`, `data-step="3"`, `data-step="7"` produces a three-step reveal. The engine does not care about gaps. It advances through the sorted unique values in order. This means the speaker can use step numbers that are meaningful to them (step 1 = layer 1, step 5 = layer 5 in their mental model) without being forced into a contiguous sequence.

**Duplicate step numbers.** Multiple elements with the same `data-step` value all appear simultaneously on that step. This is the primary mechanism for coordinated reveals -- a component box and its connecting arrow appearing together.

**The stepCount** for the slide equals the number of unique `data-step` values found in the SVG.

---

### SVG Loading and Embedding

The SVG file is referenced by path in the slide metadata (e.g., `svg: architecture.svg`, relative to an `images/` folder, consistent with how `image` and `spotlight` reference files). The engine loads the SVG via `fetch()` (which works from `file://` in most browsers for same-origin files), parses the SVG text, and embeds it as inline SVG within the slide DOM. Inline embedding is mandatory because the engine needs to manipulate individual elements (setting their opacity, applying transitions). An `<img>` tag or CSS `background-image` would render the SVG as a flat bitmap with no element access.

**Why inline SVG and not `<object>` or `<iframe>`.** Both `<object>` and `<iframe>` create separate document contexts, which means the engine would need to reach across document boundaries to manipulate elements -- possible but fragile, especially from `file://`. Inline SVG lives in the same DOM as the slide, uses the same CSS, and is trivially manipulable. It is the only correct approach.

**Fallback if fetch fails.** If the SVG cannot be loaded (file missing, path wrong, `file://` CORS issue), render a full-slide error state: dark background (`#1a1a1a`), centered muted text: "SVG not found: [filename]. Check the images/ folder and ensure the file is accessible." Same treatment as the `image` error state. Do not render an empty slide -- an empty slide looks like a bug. An explicit error message looks like a fixable configuration issue.

---

### Appearance Animation: Fade-and-Rise

When elements at step N appear, they perform a **fade-and-rise** animation:

**From state:** `opacity: 0`, `transform: translateY(0.5rem)` (shifted slightly downward from final position).

**To state:** `opacity: 1`, `transform: translateY(0)`.

**Duration:** 350ms. **Easing:** `cubic-bezier(0.4, 0, 0.2, 1)` (the standard Material deceleration curve -- fast start, gentle stop).

**Why fade-and-rise and not other options:**

- **Fade alone** is too flat. Elements appearing without spatial motion feel like they were always there and just became visible, rather than being placed. In a diagram context, "being placed" is the correct metaphor -- the speaker is building the system piece by piece, and each piece should feel like it was set down on the canvas.

- **Scale-in** (from 0 to 1) is too dramatic for diagram elements. Small boxes and text scaling from nothing creates a "popping" feeling that is distracting when it happens 8-12 times in a single slide. Scale-in works for `annotate` markers (which are small accent-colored circles designed to draw attention) but is wrong for diagram content which should feel structural, not performative.

- **Draw-in** (stroke-dashoffset) is beautiful for paths and connectors but does not apply to filled shapes, text, or raster elements within the SVG. Using draw-in for paths and fade-in for everything else would create inconsistent motion within a single step, which is worse than consistent motion of a less flashy kind.

- **Blur-to-focus** (filter: blur) is expensive to render on complex SVG subtrees and creates a "developing photograph" feeling that is wrong for diagrams. Diagrams are precise. They should arrive precise.

The fade-and-rise is gentle, fast, works on every SVG element type (rects, paths, text, images, groups), and communicates "placed here" without demanding attention. It serves the speaker by saying "this just arrived" clearly enough that the audience tracks it, then immediately becomes static so the speaker's words take over.

**All elements within the same step animate simultaneously** -- they share the same timing. No stagger between elements within a step. Staggering creates a brief period where the step is partially visible, which would be confusing in a diagram context ("is the arrow connected to the box or not?"). When a step appears, it appears as a complete unit.

---

### Prior Element Treatment: Subtle Dim

When step N appears, all elements from steps 1 through N-1 dim to **70% opacity**. The current step's elements are at **100% opacity**. The transition between 100% and 70% takes 200ms.

**Why 70% and not lower or higher:**

- `annotate` uses 60% for prior annotations. But annotations are small markers overlaid on an image -- they need stronger dimming to prevent visual clutter. SVG diagram elements are larger, structural, and interconnected. Dimming them to 60% would make the diagram feel ghostly and disconnected. The prior elements are still part of the system; they are just no longer the focus.

- 100% (no dimming) would leave the audience unable to distinguish "what just appeared" from "what was already there" after the second step. In a complex diagram, this is fatal -- the speaker says "and now the data flows through the message queue" but the audience cannot find the message queue because everything is at equal visual weight.

- 70% is the sweet spot: prior elements are clearly present and readable (the diagram remains coherent as a system) but the new elements have perceptible visual prominence. The audience's eye is drawn to the brighter elements without the older elements feeling faded or irrelevant.

**When all steps are revealed (final state):** All elements return to 100% opacity. The dimming is a navigational aid during the build sequence. Once the build is complete, the full diagram should be visible at full fidelity as a complete reference. The speaker may want to pause on the final state and point to different parts of the diagram during Q&A. All parts should be equally legible at that point.

**Always-visible elements (no `data-step`)** remain at 100% opacity throughout. They are the stage. The stage does not dim.

---

### Going Back

When the speaker goes back a step, elements from the just-departed step **fade out** (opacity 1 to 0, 200ms, ease-out). No spatial motion on exit -- the rise effect is asymmetric. Entrances have ceremony (fade-and-rise). Exits are mechanical corrections (simple fade). This follows the existing system's principle that reverse animations are faster and simpler than forward animations.

Previously dimmed elements (the new "most recent" step) return to 100% opacity (200ms transition). The net effect: the last-revealed piece vanishes, and the second-to-last piece brightens, exactly mirroring the forward behavior.

---

### Slide Layout

**The SVG occupies the full content area with standard slide padding.** Specifically: the SVG is placed within a container at `inset: var(--slide-padding)` (the same 48px padding used by content slides), with the SVG set to `width: 100%; height: 100%` and `preserveAspectRatio` respected from the source file.

**Why not full-bleed like `image`.** Diagrams are not photographs. They have precise boundaries, labeled elements, and content that extends to their own edges. Full-bleed would crop diagram content at the slide edges, which is destructive to information. Padding provides a safe zone. Furthermore, diagrams on a white (or light) background need visual separation from the slide edge to feel composed rather than crammed.

**Optional heading.** A heading field (`# Heading text` in the body) renders above the SVG in the standard `slide-heading` style (same typography as `numbered`, `icon-bullets`, `layers`). The heading zone is outside the SVG area. If no heading is provided, the SVG extends to fill the full padded area. A heading is useful for slides like "System Architecture" or "Data Flow" where the speaker wants the diagram titled. For diagrams that are self-explanatory (or where the speaker provides the title verbally), no heading is needed.

**No per-step caption or description area.** The speaker provides all narration verbally. Adding a text panel that changes with each step would turn the slide into a hybrid content/diagram type, fighting for attention. The diagram IS the content. The speaker IS the caption. This is consistent with how `mosaic-reveal` works (no description area) and distinct from `numbered` (which has a description area because the items are abstract concepts that need explanation, whereas diagram elements are visually self-describing).

---

### Edge Cases

**SVG with 0 `data-step` elements.** The SVG contains no sequenced elements. This is valid -- the speaker is using the `svg-reveal` type to display a static SVG diagram. `stepCount: 0`. The slide behaves like a static slide. All elements are visible immediately. No error, no warning. The speaker may have started with a sequenced SVG and removed the step attributes, or they may want the SVG layout/scaling behavior without progressive reveal. Do not gatekeep this.

**SVG with exactly 1 `data-step` value.** `stepCount: 1`. The stage elements are visible immediately. On first advance within the slide, the single group of stepped elements fades in. On the next advance, the speaker moves to the next slide. This is the simplest progressive case and is useful for a "here is the framework (stage), and here is the key component (step 1)" two-beat reveal.

**Non-contiguous step numbers (1, 2, 5, 7).** Already addressed above: the engine sorts unique step values and advances through them in order. Steps 1, 2, 5, 7 produce a four-step reveal. No error, no warning. The speaker's numbering scheme is their business.

**SVG with `data-step` on deeply nested elements.** The engine scans the entire inline SVG DOM for elements carrying `data-step`, regardless of nesting depth. If a `<g data-step="2">` contains a child `<rect data-step="3">`, both are respected independently. The group appears at step 2 (with all children except the rect, which is hidden until step 3). This nested override behavior is powerful (a container border appears first, then its contents appear later) but the speaker should be warned in documentation that nesting step elements can create unexpected visibility states. The engine's logic is simple: every element with `data-step` starts hidden; it becomes visible when its step is reached. Parent visibility does not override child step assignments.

**SVG file fails to load.** Covered above in the loading section. Explicit error message on a dark background.

**Very large SVGs (many elements, complex paths).** The engine applies CSS transitions to `data-step` elements via their `style` attribute (opacity and transform). This is performant because CSS transitions are GPU-composited for opacity and transform. The engine does not need to animate SVG attributes directly or use requestAnimationFrame loops. Even an SVG with 200+ elements and 15 steps should perform fine because only the current step's elements are transitioning at any given moment, and all transitions use composited properties.

---

### Relationship to `annotate`

The decision boundary:

**Choose `annotate` when:** You have a raster image (photo, screenshot, bitmap) or a static diagram that you want to call out specific points on. The image does not change. The annotations are overlaid on top. The speaker is pointing at regions of a fixed visual and saying "here, here, and here."

**Choose `svg-reveal` when:** You have a vector diagram where the elements themselves are the content, and you want to build the diagram piece by piece. The diagram changes (it grows). There are no annotations overlaid on top -- the diagram's own elements are what appear. The speaker is constructing a system in front of the audience, not annotating a pre-existing picture.

**The metaphor:** `annotate` is a tour guide pointing at parts of a painting that already exists on the wall. `svg-reveal` is a painter adding elements to a canvas in front of the audience.

You would never use `svg-reveal` for a photograph (SVGs are vectors). You would never use `annotate` for a diagram you want to build progressively (annotations sit on top; they do not reveal the underlying content). The types are complementary, not overlapping. If a speaker is confused about which to use, the question is: "Is the visual already complete, and I am pointing at parts of it?" (annotate) or "Am I building the visual piece by piece?" (svg-reveal).

---

### Content Format

```
id: system-architecture
type: svg-reveal
svg: architecture.svg
next: next-slide

# System Architecture
```

The `svg` field is the path to the SVG file, relative to `images/`. The heading in the body is optional. There are no other fields. The entire sequencing logic lives inside the SVG file itself (via `data-step` attributes), not in the slide metadata. This is the correct separation of concerns: the diagram tool (Figma, Illustrator, text editor) owns the diagram's content and structure. YarnCast owns the presentation behavior.

---

### Reduced Motion

Under `prefers-reduced-motion: reduce`, all step transitions are instant: opacity snaps from 0 to 1 (no duration), no translateY shift. The dimming of prior elements still applies (it is a state change, not an animation) but transitions instantly. The slide remains fully functional -- elements still appear and disappear on advance/back -- but without any motion.

---

### What We Are NOT Doing

**NOT doing per-element animation customization.** No `data-animation="draw"` or `data-animation="scale"` attributes. Every stepped element uses the same fade-and-rise. Consistency within the diagram is more important than per-element expressiveness. If one box fades in and the adjacent arrow draws in and the text scales up, the diagram feels chaotic rather than systematic. A system diagram should build systematically.

**NOT doing auto-generated step sequencing.** The speaker explicitly assigns step numbers. The engine does not infer sequence from SVG element order, spatial position, or layer names. Automatic sequencing sounds convenient but would be wrong for almost every real diagram -- the "correct" reveal order depends on the speaker's narrative, not the diagram's spatial layout. A speaker might reveal the database before the API layer because their talk starts with data modeling. Only the speaker knows the right order.

**NOT doing inline SVG authoring in the markdown.** The SVG is an external file. The speaker does not write SVG tags inside the `<script type="text/markdown">` block. SVG diagrams are created in visual tools and should remain as files. Embedding SVG markup in the slide content would be unreadable, uneditable, and would balloon the deck's text block beyond any reasonable size.

**NOT doing per-step color changes or highlighting.** When step 2 appears, step 2's elements show at their original SVG colors. There is no "highlight the new step in accent color." The SVG's own color scheme is respected. The dimming of prior elements (70% opacity) provides sufficient visual distinction. Overriding the diagram's colors would fight the author's design intent and make the diagram look wrong at every intermediate state.

**NOT doing connector-specific draw animation.** It is tempting to detect `<path>` and `<line>` elements and animate them with `stroke-dashoffset` while using opacity for other elements. But this creates two visual languages within one step, complicates the animation code significantly, and does not work on dashed paths, thick paths with rounded caps, or paths that are also filled. The fade-and-rise is universal and correct. If a future version wants draw-in as an opt-in behavior, it can be added as an enhancement, but it is not part of the initial design.

---

## Deviations from Standard Patterns

### Deviation 1: `image` uses dark error states, not light

**Current standard:** Error states render on a light background (`#fff5f5` for the generic error slide) with red-tinted text.

**Why `image` needs dark error states:** The `image` slide is full-bleed by nature. When an image fails to load, the slide should communicate "this was supposed to be a dramatic visual moment" -- a dark void says that better than a light error card. Furthermore, in a live presentation context, a dark screen with small muted text is far less jarring to the audience than a bright red-tinted error. The speaker can smoothly advance past a dark placeholder. A bright error screen draws every eye in the room.

**Recommendation:** Adopt dark error states as the standard for full-bleed visual slide types (`image`, and potentially `svg-reveal` with dark variant). Content-heavy slide types retain the light error state.

### Deviation 2: `svg-reveal` external file loading is new infrastructure

**Current standard:** All slide content is embedded in the `<script type="text/markdown">` block. Images are referenced by filename but rendered via `<img>` tags that handle loading natively.

**Why `svg-reveal` needs `fetch()`:** The engine must parse the SVG's DOM to find `data-step` elements and manipulate their opacity. An `<img>` tag renders SVG as a flat bitmap with no DOM access. Inline embedding via `fetch()` + DOM insertion is the only approach that works. This introduces an async loading step that no other slide type requires.

**Implications:** The renderer for `svg-reveal` must be async (or pre-load the SVG during parse/init). The recommended approach is to load and cache the SVG content during the parse phase, so by the time the renderer is called, the SVG text is already available and can be synchronously injected. This keeps the render path synchronous (consistent with all other types) at the cost of a slightly longer init. For `file://` serving, fetch latency is negligible.

**Recommendation:** Add an SVG preload step in the parser/init pipeline that fetches all referenced SVG files for `svg-reveal` slides and stores the raw SVG text on the slide's data object. The renderer then reads from `slide.data.svgContent` rather than fetching at render time.

### Deviation 3: `svg-reveal` dim behavior differs from `annotate`

**Current standard (from `annotate`):** Prior annotations dim to 60% opacity.

**Why `svg-reveal` uses 70%:** Diagram elements are larger, more structurally interconnected, and more information-dense than annotation markers. At 60%, a diagram with 8+ steps would have its early elements nearly ghosted, making the system look broken rather than built. 70% preserves diagram coherence while still creating visual hierarchy. The 10% difference is deliberate and tested against the use case, not arbitrary.

**Recommendation:** Document the principle: dim intensity scales with element size and information density. Small accent markers (annotate) can dim more aggressively. Large structural elements (svg-reveal) dim less. This is a design rule, not an inconsistency.

---

## Summary

| Property | `image` | `svg-reveal` |
|----------|---------|--------------|
| Type identifier | `image` | `svg-reveal` |
| Primary asset | Raster or vector image file | SVG file with `data-step` attributes |
| Layout | Full-bleed, `object-fit: cover` | Padded (`--slide-padding`), preserveAspectRatio |
| Text | Optional bottom caption with gradient | Optional heading above SVG |
| Step reveal | None (static, stepCount: 0) | N steps (one per unique `data-step` value) |
| Reveal animation | N/A | Fade-and-rise, 350ms, composited |
| Prior element behavior | N/A | Dim to 70% opacity |
| Reverse behavior | N/A | Fade out 200ms, re-brighten prior step |
| Final state | N/A | All elements at 100% opacity |
| Error state | Dark background, muted text | Dark background, muted text |
| Reduced motion | No internal animation | Instant opacity snap, no translateY |
| Speaker's decision | "The image IS the message" | "I am building this diagram for you" |

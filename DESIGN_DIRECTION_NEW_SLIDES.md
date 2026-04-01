# Design Direction: Mosaic Reveal + New Slide Types for the Complete Toolkit
# Companion to: SPEC_V2.md, DESIGN_DIRECTION.md
# Created: 2026-03-31

---

## Design Intent

YarnCast v2 has a strong vocabulary for the headline moments of a talk: the bold statement, the hero number, the dramatic before/after. What it lacks is the connective tissue -- the slide types speakers reach for when they need to show a collection of related things, quote someone else's words to lend authority, let silence do the work between dense sections, or give the audience a sense of spatial terrain before diving in. These new types do not replace anything. They fill the gaps between the existing power moves, so the speaker never has to force their narrative into a slide type that almost-but-not-quite fits.

Every type proposed here serves a moment that currently has no good answer in the system. If an existing type already handles the moment well, the new idea was rejected.

---

## 1. Mosaic Reveal (`mosaic-reveal`)

### Speaker Moment

"I have 4-8 related concepts, features, or team members to introduce. I want to build anticipation by revealing them one at a time, letting each one land before moving to the next -- but I also want the audience to see the whole collection growing, understanding that these pieces form a set."

This is distinct from `numbered` (which is a linear sequence with descriptions) and `icon-bullets` (which is the same thing with icons). Those are lists. This is a **collection** -- the spatial arrangement matters, the items are peers in a grid, and the cumulative effect of seeing the grid fill is the point.

### Critique of the 3D Card-Flip Idea

The card-flip is the right instinct but needs refinement. Here is my assessment:

**What is right about it.** The metaphor of "turning over a card" communicates hidden-to-revealed perfectly. It gives the speaker a physical gesture to reference ("let us turn over the next card"). The face-down/face-up distinction creates genuine anticipation -- the audience sees unrevealed cards and wonders what is coming. This is a strong narrative device.

**What needs to change.** A full 3D 180-degree Y-axis rotation is too much motion for a content slide. At 180 degrees, the card spends a significant portion of the animation edge-on (nearly invisible), which creates a visual "blink" that feels glitchy rather than elegant on projectors with lower refresh rates. The rotation also demands `perspective` on the parent container, and getting perspective values right across different slide sizes (presenter view thumbnails, branch card thumbnails, audience view) is fragile.

**Our approach: the Lift-and-Turn.**

Instead of a full 180-degree flip, the card performs a two-phase animation:

Phase 1 (0-150ms): The face-down card **lifts** -- it scales up slightly (1.0 to 1.06) and gains a subtle shadow, as if the speaker picked it up from the table. A very slight Y-axis rotation begins (0 to about 12 degrees) -- just enough to communicate "turning" without ever going edge-on.

Phase 2 (150-400ms): The card's face-down surface crossfades to the face-up content (icon + title) while the rotation continues to about 8 degrees and then settles back to 0. The scale eases back to 1.0. The shadow dissolves.

The result: the card appears to be gently picked up, turned just enough to glimpse the front, and then set back down face-up. It communicates the same "reveal" as a full flip but is smoother, faster, and more reliable across display hardware.

**Total animation duration per card: 400ms with an ease-out curve.**

### Visual Description

**Initial state (step 0 -- slide appears):** A grid of cards, all face-down. Grid dimensions adapt to card count: 2 cards = 1x2, 3-4 cards = 2x2, 5-6 cards = 2x3, 7-8 cards = 2x4. Cards are evenly spaced with generous gaps (2rem). Each face-down card is a rounded rectangle (border-radius 0.75rem) filled with a muted tone -- `color-mix(in srgb, var(--color-primary) 8%, white)` -- with a subtle centered geometric pattern or a single thin accent-colored line forming a minimal abstract mark. No text, no icons. The back should look intentional, like a well-designed playing card back, but restrained: a single diamond outline or crossed lines in the accent color at 15% opacity. The whole grid is centered on the slide. A heading sits above the grid.

**Each advance (step 1 through N):** The next card in reading order (left to right, top to bottom) performs the Lift-and-Turn animation. The face-up state shows: the icon centered at 2.5rem x 2.5rem, the title below it in caption-weight text, and a very faint accent-colored bottom border (2px) as a grounding line. Previously revealed cards remain face-up. Unrevealed cards remain face-down.

**Final state (all cards revealed):** The full grid is visible, all face-up. The heading persists. No description area is needed -- the grid IS the content. The speaker provides all verbal context.

### Key Design Decisions

**Card back design.** The face-down card must not look broken or missing. It must look deliberately concealed. The muted fill with a faint geometric mark accomplishes this. It says "there is something here" without revealing what.

**No stagger between cards.** Only one card reveals per advance. The speaker controls the pace. If the speaker wants to rush through, they press advance rapidly. If they want to dwell, they pause. The tool does not make pacing decisions for the speaker.

**Grid sizing.** Cards should be approximately 10rem wide by 8rem tall. This gives enough room for an icon and a two-word title without cramming. At 2x4 (8 cards), the grid is roughly 44rem wide by 19rem tall -- comfortable within the 80rem slide width with padding.

**Dot indicator.** Yes, positioned bottom-right as with all step-reveal types. Total dots = card count.

**Reverse navigation.** Going back flips the most recently revealed card face-down again. Same Lift-and-Turn animation but reversed: face-up crossfades to face-down, slight lift, settle.

### Why It Is Different from Existing Types

`numbered` and `icon-bullets` are **linear sequences** with a description panel -- they tell a story in order. `mosaic-reveal` is a **spatial collection** with no descriptions -- it builds a tableau. The grid layout communicates "these are peers in a set" in a way a horizontal row cannot. The face-down/face-up mechanic creates anticipation that scale-from-zero does not.

The existing Mosaic Overlay (`M` key) is a **navigation tool** that shows all topics simultaneously. `mosaic-reveal` is a **content slide** that builds a collection progressively. They share the word "mosaic" and the grid layout, but their purposes and interaction models are completely different.

---

## 2. Layers (`layers`)

### Speaker Moment

"I need to show how things stack or compose -- a technology stack, an organizational hierarchy, a maturity model, a funnel. The audience needs to see that these things are not just a list; they have a spatial relationship. The bottom supports the top. The outer contains the inner. The wide feeds into the narrow."

### Why It Does Not Already Exist

No existing type communicates **vertical spatial relationships**. `numbered` and `sequence` are horizontal. `bar-chart` visualizes quantities, not composition. `comparison` is a binary split. When a speaker wants to show "infrastructure supports platform, platform supports application, application supports user experience," they currently have no slide that makes the spatial metaphor visible. They would resort to a `hero` with body text listing the layers, which strips the visual relationship entirely.

### Visual Description

**Layout:** A vertical stack of 3-5 horizontal bands, each the full width of the content area, centered on the slide. The bottom band is the widest and tallest (the foundation). Each subsequent band is slightly narrower and shorter, creating a subtle trapezoidal/pyramid silhouette. Alternatively, all bands are equal width -- this is a content property (`shape: stack | pyramid`), defaulting to `stack`.

Each band contains: a label (weight 700, left-aligned within the band) and an optional one-line description (weight 400, muted, right-aligned or below the label). Bands are colored using sequential accent colors from the palette, with the bottom-most band in the primary color (the most grounded, authoritative) and upper bands in progressively lighter tints.

**Step reveal:** Each advance adds the next layer from bottom to top. The new band slides in from below with a 300ms ease-out translate, pushing the "from" position 2rem below its final resting place. Previously revealed bands are static. This bottom-to-top build order communicates "we are building on the foundation" -- the opposite of a typical top-down list.

**Heading:** Optional, positioned above the stack. If the speaker is narrating the build, they may not need a heading at all.

### Why Bottom-to-Top

Most presentation tools default to top-down reveals because that is how we read. But layers are not text. Layers are architecture. You build from the ground up. The bottom-to-top reveal communicates construction, foundation, and support in a way that top-down cannot. The audience physically sees the foundation arrive first and each layer settle on top of the previous one. This is spatial meaning through animation -- motion as information, not decoration.

### Content Format

```
type: layers
shape: pyramid

# Our Platform Architecture

1. Infrastructure | Kubernetes, bare-metal, multi-region
2. Data Layer | Postgres, Redis, event streaming
3. Platform Services | Auth, billing, feature flags
4. Application | The product teams build here
5. Experience | What 2 million users actually see
```

### Why It Is Different

`numbered` = horizontal peers. `sequence` = horizontal causality. `layers` = vertical composition. The stacking metaphor is the semantic content. Removing the vertical spatial arrangement and listing these as bullet points would destroy the meaning. That is the test of whether a slide type needs to exist: would flattening it to text lose information? For layers, yes.

---

## 3. Timeline (`timeline`) — The Ascending Path

### Speaker Moment

"I need to show events across time -- a project history, a product roadmap, a series of milestones. The audience needs to feel the journey, not just see a list. Progress is not horizontal and flat; it climbs. Each milestone is a waypoint on a path that winds upward."

### Why It Does Not Already Exist

`sequence` is close but wrong. Sequence shows a chain of causally linked nodes -- "this causes this." Timeline shows a journey through time -- "we climbed from here to here." A horizontal line reads as flat progress. A path that curves and ascends reads as effort, growth, achievement. The visual grammar carries the meaning the speaker intends.

### Visual Description

**Layout:** An SVG path runs from the bottom-left of the content area to the top-right, rising with natural S-curve undulations -- like a mountain trail viewed from the side. The path is a smooth Bézier curve, not a straight diagonal. It ascends across the full slide height. The slide background is clean (white or warm-grey); the path is drawn in accent color at 30% opacity as a thin line (2px). Event nodes are placed along this path at proportional positions based on their dates (or evenly if no dates are given).

**Each event node:** A circle (1rem diameter) on the path, filled with the accent color. A label arm extends perpendicular to the path direction at that point -- alternating left and right to avoid overlap. Each arm is a thin line (1px) ending in the event label (weight 700, caption size) and an optional one-line description below it (muted, weight 400, smaller).

**The path itself is drawn progressively.** At step 0 (slide first appears), the path is invisible. As each event is revealed, the path draws from the previous event node to the next -- the line grows, tracing the route before the node appears. This creates the sensation of travelling the path, not just annotating a pre-existing line.

**Step reveal sequence per advance (total 550ms):**
1. The path draws from the previous node to the new node position (250ms, ease-in-out, using SVG stroke-dashoffset animation)
2. The node circle scales in at the path endpoint (150ms, ease-out, delayed 200ms)
3. The label arm and text fade in (200ms, delayed 350ms)

**Active/inactive state:** The current node is filled (accent color, 1rem). Previous nodes are solid but smaller (0.75rem, accent at 70% opacity). The path segment up to the current node is at full opacity; the path beyond is invisible (not yet drawn).

**Final state:** The full ascending path is drawn, all nodes visible, most recent at full size, older nodes slightly smaller. The slide reads as a complete journey from origin to destination.

### The Ascending Metaphor

The path goes upward because time and progress go upward. The bottom of the slide is the past; the top is the destination. The S-curve undulations communicate that the journey had turns, setbacks, and moments of acceleration -- it was not a straight line. The speaker does not need to say "it was a difficult road." The path communicates it visually.

The path is drawn with two to three natural inflection points regardless of event count. The event nodes are placed along this path at their proportional temporal positions -- early events cluster near the bottom-left; late events appear near the top-right. A long quiet period shows as a long stretch of path with no node; a flurry of activity shows as nodes clustered close together on a short segment.

### Content Format

```
type: timeline

# From Idea to IPO

1. 2019-03 | Founded | Three engineers, one apartment, one terrible idea.
2. 2020-01 | First Customer | A Fortune 500 company took a bet on us.
3. 2021-06 | Series A | $12M to build the team.
4. 2023-11 | 1M Users | Organic growth, no marketing spend.
5. 2025-09 | IPO | Nasdaq opening bell.
```

### Path Generation (Technical Guidance)

The ascending S-curve path is defined by a cubic Bézier with anchor points at fixed positions relative to the slide canvas (e.g. start: 8% x, 88% y; end: 92% x, 12% y; control points at roughly 25% x/65% y and 75% x/35% y). This produces a consistent, balanced S-curve regardless of event count. Event nodes are placed by computing the parametric t value along the Bézier that corresponds to each event's temporal position, then sampling the curve coordinates at that t.

If no dates are provided, t values are distributed evenly (0/(n-1), 1/(n-1), ..., 1).

### Why It Is Different

`sequence` = horizontal causal chain, evenly spaced, identical node sizes, no temporal meaning. `timeline` = ascending curved path, temporally proportional, path-drawing animation communicates the journey of getting there. The visual language is completely different because the semantic intent is different.

---

## 4. Annotated Image (`annotate`)

### Speaker Moment

"I have a screenshot, diagram, or photo and I need to call out specific regions of it -- not with the live Focus mode (which is a one-shot radial spotlight), but with pre-planned annotation points that I reveal one at a time while narrating. Think: an architecture diagram where I walk through each component, or a product screenshot where I highlight three key features."

### Why It Does Not Already Exist

`spotlight` shows a single image with no annotations at all -- the speaker provides all context verbally. This is correct for images that speak for themselves. But some images are dense and need guided navigation. The live Focus mode (`F` key) lets the speaker spotlight one region, but it is freeform (click anywhere) and single-shot (one spotlight at a time, no persistence). It cannot show multiple annotations simultaneously, and it has no labels.

What the speaker needs: a `spotlight` slide with pre-planned, progressively revealed callout markers that draw the audience's eye to specific regions of the image.

### Visual Description

**Layout:** The image occupies the full slide as a background (or near-full, with 5% padding), rendered at reduced brightness (filter: brightness(0.85)) to create contrast for the annotation markers. The image is the stage; the annotations are the actors.

**Annotation markers:** Each annotation is a numbered circle (1.5rem diameter, accent-colored fill, white number) positioned absolutely at specific coordinates on the image. Coordinates are specified as percentages (x%, y%) in the content format, making them resolution-independent. A thin line (1px, accent-colored) connects each marker to a label positioned nearby but outside the marker. The label is caption-sized, white text on a semi-transparent dark pill (rgba(0,0,0,0.7), border-radius, padding).

**Step reveal:** Each advance reveals the next annotation marker. The marker scales from 0 to 1 (200ms ease-out). The connecting line draws from the marker to the label (150ms, delayed 100ms). The label fades in (200ms, delayed 200ms). Previously revealed annotations persist but dim slightly (opacity drops from 1.0 to 0.6) so the current annotation is always the most prominent.

**Final state:** All annotations visible, the most recent at full opacity, others at 60%. The image is a fully annotated reference.

### Content Format

```
type: annotate
image: architecture.svg

1. 32,45 | API Gateway | All traffic enters here
2. 55,30 | Auth Service | Validates tokens in <2ms
3. 68,60 | Event Bus | Async communication backbone
4. 45,80 | Data Lake | 14PB of behavioral analytics
```

### Why It Is Different

`spotlight` = image alone, no annotations, speaker provides all context. `focus` mode = live, freeform, single-region, no labels. `annotate` = pre-planned, progressive, multi-region, labeled callouts on a persistent image. These are three different levels of image-guided narration, from unguided (spotlight) to improvised (focus mode) to scripted (annotate).

---

## Animation and Motion Principles for All New Types

All new types follow the three-tier motion system established in DESIGN_DIRECTION.md:

**Tier 1 (Structural):** Slide transitions use the standard push or vanish. No new transition types are introduced. Duration: 350ms, ease-out.

**Tier 2 (Semantic):** In-slide reveals use type-appropriate animations. Duration range: 200-400ms. Easing: ease-out for entrances, ease-in-out for the Lift-and-Turn (mosaic-reveal). No bounce, no overshoot, no elastic curves.

**Tier 3 (Ambient):** None of the new types introduce ambient animation. The existing ambient system (metric glow, blackout breathe, pulse oscillation) is sufficient. Adding ambient to every new type dilutes the concept. Ambient should remain rare.

### Reverse Navigation (Going Back)

Every step-reveal type supports going back. The principle: reverse animations are faster and simpler than forward animations. Forward reveals communicate new information (they deserve ceremony). Reverse unreveals are mechanical corrections (they should be quick and invisible).

- `mosaic-reveal` back: last revealed card fades face-down (250ms, no lift effect)
- `layers` back: top layer slides down and fades out (250ms)
- `timeline` back: last event's circle, label arm fade out (200ms); path retracts to previous node (200ms)
- `annotate` back: last annotation marker and label fade out (200ms)

---

## Microcopy Guidance

### Empty States (when content is misconfigured)

- Missing image in `annotate`: "Image not found: [filename]. Check the images/ folder." -- with a dashed-border placeholder showing the filename.
- Zero items in `mosaic-reveal`: "No cards defined. Add items to the mosaic-reveal slide." -- do not render an empty grid.
- Zero items in `layers`: "No layers defined. Add items to the layers slide."
- Missing attribution in `quote`: Render the quote without attribution. The decorative quotation mark still appears. No error.
- Missing dates in `timeline`: Fall back to even spacing. No warning. This is a valid use case, not an error.

### Dot Indicator

All step-reveal types (`mosaic-reveal`, `layers`, `timeline`, `focus-list`, `annotate`) use the existing `dotIndicator` component. Position: bottom-right. No new indicator patterns.

---

## What We Are NOT Doing

### NOT doing: A "gallery" or "carousel" slide

The instinct is "what if the speaker has 10 images?" The answer is: they need 10 spotlight slides, or fewer images. A carousel creates a sub-navigation within a slide, which fights the engine's advance/back model and confuses the presenter view's "up next" display. Each image deserves its own moment. Use the branching system if images are optional.

### NOT doing: A "table" or "data grid" slide

Tables are documents projected on walls. They are illegible past the third row of a conference room. If the data is important enough to project, it is important enough to extract the key comparisons and use `comparison`, `metric`, or `bar-chart`. If the full table is needed, it belongs in a handout, not a slide.

### NOT doing: A "code" or "syntax-highlighted" slide

Code on slides is a lie. No one reads code from a projector. If code is essential, it should be shown in a live demo with the actual IDE, not a facsimile on a slide. A `statement` slide with a single function name or a `metric` slide with a line count can reference code without projecting it.

### NOT doing: A "video embed" slide

Video from `file://` is technically possible with `<video>` tags and local files, but video playback introduces buffering states, codec compatibility issues, and audio synchronization problems that are outside the scope of a zero-dependency presentation engine. A speaker who needs video should switch to their video player and then switch back. YarnCast stays in its lane.

### NOT doing: A "matrix" or "2x2 quadrant" slide

This is a specific layout of `comparison` extended to four quadrants. It sounds useful in theory but in practice, 2x2 matrices are the most overused consulting cliche in presentation history. They almost always contain four things that could be a `mosaic-reveal` or four things that could be two `comparison` slides. We do not need to codify the 2x2 matrix as a slide type; we need speakers to question whether they actually need it.

---

## Deviation from Standard Pattern

### Deviation 1: `quote` has no step reveal

**Current standard:** Most non-static slide types use step-by-step reveal triggered by speaker advance.

**Why `quote` needs to be single-state:** A quote is a complete thought from a complete person. Revealing it word by word or sentence by sentence would imply the speaker is constructing the quote in real time, which is semantically wrong -- the quote already exists. The audience should absorb it as a whole, then listen to the speaker's interpretation. The slide arrives complete. The speaker talks. The slide leaves.

**Recommendation:** Document `quote` as a single-state slide type alongside `title`, `statement`, `blackout`, and `spotlight`.

### Deviation 2: `layers` builds bottom-to-top

**Current standard:** All step-reveal types build left-to-right or append-to-end.

**Why `layers` needs bottom-to-top:** The spatial metaphor of layers is "foundation supports upper levels." Building top-down would communicate "roof first, then walls, then foundation" -- architecturally absurd. The animation direction IS the semantic content. This is not inconsistency for its own sake; it is consistency with the metaphor.

**Recommendation:** Add bottom-to-top as a supported reveal direction in the animation system, used exclusively by `layers`.

## Summary of New Types

| Type | Identifier | Steps | Primary Mechanic | Speaker Moment |
|------|-----------|-------|-----------------|----------------|
| Mosaic Reveal | `mosaic-reveal` | N (card count) | Lift-and-Turn card flip | Building a collection with anticipation |
| Layers | `layers` | N (layer count) | Bottom-to-top band entry | Showing composition and architecture |
| Timeline | `timeline` | N (event count) | Ascending curved path + progressive draw | Narrating a journey through time |
| Annotated Image | `annotate` | N (annotation count) | Progressive marker + label reveal on image | Guided tour of a complex visual |

Four types. Each serves a moment no existing type handles. Each is implementable within the 200-line CSS+JS budget. Each respects the zero-dependency, file://, vanilla constraint. Each follows the speaker-first philosophy: the slide creates a moment of focus, then the speaker's voice fills the rest.

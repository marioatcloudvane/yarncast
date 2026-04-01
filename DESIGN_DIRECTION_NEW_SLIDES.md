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

## 2. Quote (`quote`)

### Speaker Moment

"I want to invoke someone else's authority. A customer said something powerful. An industry analyst wrote a sentence that validates our strategy. A team member captured the insight perfectly. I need their words on screen, attributed, so the audience understands this is not me talking -- this is evidence."

### Why It Does Not Already Exist

The `hero` type has a quote variant (the `"` mark with `hero-quote-text`), but it comes packaged inside a hero panel layout -- a colored sidebar, a category label, a full content area. That is too much furniture for a quote. A quote needs to stand alone, like a `statement` slide but in someone else's voice. The quote IS the slide. The attribution is a whisper beneath it.

The `statement` type cannot serve this purpose because statements are the speaker's own declarations -- bold, uppercase, authoritative. A quote needs to feel borrowed: lighter weight, with quotation marks, and an attribution line. Using `statement` for quotes would blur a critical semantic distinction.

### Visual Description

**Layout:** The quote text is centered vertically and horizontally, set in 2.25rem (title scale), weight 500 (medium -- noticeably lighter than statement's 900), with sentence case and generous line-height (1.45). The text is preceded by an oversized opening quotation mark rendered as a decorative element -- 5rem tall, in the accent color at 25% opacity, positioned above and left of the first line of text. The closing quote mark is omitted (it is visually redundant and adds clutter).

**Attribution:** Below the quote, separated by 2rem of space, a single line: "-- [Name], [Role/Title]" in caption size, muted color, weight 400. If no role is provided, just the name. If no attribution at all, the decorative quote mark is still present (it signals "these are not my words").

**Padding:** Extremely generous -- 15% on all sides, matching `statement` slides. The quote floats in white space. The speaker's voice fills the rest.

**No step reveal.** This is a single-state slide. The quote appears in full when the slide arrives. Revealing a quote word-by-word would be theatrical in the wrong way -- it would make the audience read along instead of absorbing the whole thought.

### Content Format

```
type: quote
text: The best way to predict the future is to invent it.
attribution: Alan Kay
role: Computer scientist
```

### Animation

**Entrance:** The quote text and attribution fade in together with the standard push transition. No special entrance animation. The content is confident enough to simply appear.

**Optional:** If the incoming transition is `vanish`, the quote benefits enormously from it -- the previous slide's density dissolves, and the sparse quote arrives in the silence. This is not coded into the quote type; it is a slide-sequencing choice the speaker makes.

### Why It Is Different

`statement` = the speaker's voice, bold and declarative. `quote` = someone else's voice, measured and attributed. `hero` with quote variant = a quote embedded in a larger layout with sidebar and category. `quote` = the quote alone, nothing else. Three different tools for three different rhetorical needs.

---

## 3. Layers (`layers`)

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

## 4. Timeline (`timeline`)

### Speaker Moment

"I need to show events across time -- a project history, a product roadmap, a series of milestones. The audience needs to see when things happened relative to each other, and I want to narrate through the timeline, stopping at each event to explain its significance."

### Why It Does Not Already Exist

`sequence` is close but wrong. Sequence shows a chain of causally linked nodes -- "this causes this." Timeline shows events positioned in time -- "this happened, then months later, this happened." The difference: sequence nodes are evenly spaced (equal visual weight, equal causal importance). Timeline events may have uneven spacing (six months between the first two events, then three weeks between the next two). Sequence has no concept of time; timeline does.

Currently, a speaker would use `sequence` for a timeline and lose the temporal spacing information, or use a `pulse` line chart and lose the ability to attach labels and descriptions to specific moments.

### Visual Description

**Layout:** A single horizontal line spans the width of the content area, positioned at vertical center. The line is thin (1px), accent-colored at low opacity. Events are positioned along this line at proportional positions reflecting their temporal spacing. Each event is a vertical mark (a small circle on the line, 1rem diameter) with a label above or below (alternating to prevent overlap).

**Step reveal:** Each advance adds the next event chronologically. The circle appears at the correct position on the line with a scale-from-zero animation (200ms). A thin vertical connector line draws downward (or upward) from the circle (150ms, delayed 100ms). The label and optional description text fades in at the end of the connector (200ms, delayed 200ms). Total sequence: 400ms.

The timeline line itself is fully drawn from the start -- it is the stage on which events appear. Only the events themselves are progressive.

**Date labels:** Small, muted text directly below (or above) each circle: "Jan 2024", "Q3 2025", "Mar 2026". These appear with the event, not beforehand.

**Active/inactive:** The current event's circle is filled with the accent color. Previous events' circles are hollow with an accent-colored border. This communicates "we are here now, and we have been through all of this."

### Temporal Spacing

This is the critical design decision. Events are NOT evenly spaced. Their horizontal position is calculated proportionally based on their dates. If the first event is January 2024 and the last is December 2025, an event in July 2024 sits at roughly 25% of the line. This means some events may cluster (busy period) and others may be spread far apart (quiet period). Both of these spatial relationships carry information the speaker wants the audience to absorb without explanation.

If the speaker does not provide dates, events are evenly spaced and the timeline degrades gracefully to something resembling a sequence -- but with the vertical connector + label layout instead of the sequence's node-chain layout.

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

### Why It Is Different

`sequence` = causal chain, evenly spaced, horizontal nodes. `timeline` = temporal positioning, proportionally spaced, vertical connectors with labels. The visual grammar is fundamentally different because the semantic content is different. A sequence says "A leads to B." A timeline says "A happened, and much later, B happened." Causality vs. chronology.

---

## 5. Focus List (`focus-list`)

### Speaker Moment

"I have a list of 4-7 items, and I want to talk about each one in depth. Unlike numbered, where all items are visible as a growing row, I want ONE item to dominate the screen at a time -- the current focus. The others should be visible but receded, as a table-of-contents sidebar, so the audience always knows where we are in the list without the other items competing for attention."

### Why It Does Not Already Exist

`numbered` and `icon-bullets` show all revealed items with equal visual weight in a horizontal row, with a small description area below. This works for 3-5 items with short descriptions. It fails when the speaker needs to dedicate significant screen real estate to the current item's content -- a paragraph of explanation, a sub-metric, a key phrase. The description area in `numbered` is a single line of centered text at the bottom of the slide. It is a footnote, not a content area.

`hero` can show one thing prominently, but it has no concept of "item 3 of 6" -- there is no list context, no sense of progression.

What speakers actually need: the depth of `hero` with the progression awareness of `numbered`.

### Visual Description

**Layout:** The slide is divided roughly 25/75. The left 25% is a vertical list of all item labels, rendered in small text (caption size), stacked vertically with comfortable spacing. The current item's label is highlighted -- full opacity, accent-colored left border (3px), slightly larger text (small size). Non-current items are muted (50% opacity, no border). Items above the current one have a subtle checkmark or filled dot. Items below are plain.

The right 75% is the **detail area** for the current item. It contains: the item's title in title size (2.25rem), weight 800. Below it, a thin accent rule. Below that, the item's body text in body size, with room for 2-4 lines. Optionally, a sub-metric or callout rendered as a large number (display size) in accent color, positioned in the upper-right of the detail area.

**Step reveal:** Each advance transitions the focus to the next item. In the left sidebar, the previous item's label dims (opacity 1.0 to 0.5, 200ms) and the next item's label brightens (0.5 to 1.0, 200ms) with the accent border sliding down via a translateY transition. In the right detail area, the content crossfades: current content fades out (150ms) while new content fades in (200ms, delayed 100ms). This is a calm, information-dense transition -- no FLIP gymnastics, no scale effects. The content changes; the structure stays.

**First step:** Only the first item is highlighted. The sidebar shows all items from the start (no progressive sidebar build -- the audience sees the full scope immediately). The detail area shows the first item's content.

### Why the Sidebar Matters

The sidebar is the key differentiator. It gives the audience a persistent sense of progress and scope. After item 3, the audience can glance left and see "we have covered 3, there are 4 more." This reduces the cognitive overhead of "how much longer?" that plagues any step-reveal presentation. The sidebar is the audience's map, and it costs almost no screen real estate.

### Content Format

```
type: focus-list

# Platform Capabilities

1. Authentication
   Enterprise SSO, MFA, and session management for 2M+ daily active users.
   metric: 99.997% | uptime

2. Billing Engine
   Usage-based billing with real-time metering and 14-currency support.
   metric: $4.2B | processed annually

3. Feature Flags
   Progressive rollout with automatic rollback on error-rate spikes.

4. Observability
   Distributed tracing across 340 microservices with 15-second alert latency.
   metric: 15s | alert latency
```

### Why It Is Different

`numbered` = horizontal row of peers, thin description footnote, visual weight distributed equally. `focus-list` = vertical sidebar for navigation, dominant detail panel for depth, visual weight concentrated on the current item. `hero` = single item, no list context. `focus-list` sits between them: one item at a time, but with full awareness of the collection.

---

## 6. Annotated Image (`annotate`)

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
- `timeline` back: last event's circle, connector, and label fade out simultaneously (200ms)
- `focus-list` back: sidebar highlight moves up, detail area crossfades (200ms, same as forward)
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

### Deviation 3: `focus-list` shows all items from step 1

**Current standard:** Step-reveal types progressively add items (numbered, sequence, icon-bullets all start empty and grow).

**Why `focus-list` needs all items visible from the start:** The sidebar functions as a table of contents. Its value comes from the audience seeing the full scope immediately: "there are 6 things, and we are starting with the first." Hiding future items would eliminate the progress-awareness that is the entire reason this type exists. The reveal is not "add the next item" -- it is "shift focus to the next item."

**Recommendation:** Document `focus-list` as a focus-shifting type rather than an additive-reveal type. The sidebar is complete from step 1; the detail area transitions on each advance.

---

## Summary of New Types

| Type | Identifier | Steps | Primary Mechanic | Speaker Moment |
|------|-----------|-------|-----------------|----------------|
| Mosaic Reveal | `mosaic-reveal` | N (card count) | Lift-and-Turn card flip | Building a collection with anticipation |
| Quote | `quote` | 1 (single-state) | None (static) | Invoking someone else's authority |
| Layers | `layers` | N (layer count) | Bottom-to-top band entry | Showing composition and architecture |
| Timeline | `timeline` | N (event count) | Proportional positioning + progressive reveal | Narrating chronological events |
| Focus List | `focus-list` | N (item count) | Sidebar highlight shift + detail crossfade | Deep-diving a list one item at a time |
| Annotated Image | `annotate` | N (annotation count) | Progressive marker + label reveal on image | Guided tour of a complex visual |

Six types. Each serves a moment no existing type handles. Each is implementable within the 200-line CSS+JS budget. Each respects the zero-dependency, file://, vanilla constraint. Each follows the speaker-first philosophy: the slide creates a moment of focus, then the speaker's voice fills the rest.

# Design Direction: Speaker-First Slide Reinvention
# Project: YarnCast v2 — "The Speaker's Instrument"
# Created: 2026-03-31

---

## Design Philosophy Statement

A presentation slide is not a document projected on a wall. It is a **visual instrument the speaker plays in real time**. The slide's job is to create a moment of focus -- a single image, number, or phrase that lands in the audience's mind -- and then get out of the way so the speaker's voice fills the space. YarnCast v2 treats whitespace as the speaker's territory: every pixel not occupied by content is room the human voice is meant to inhabit.

The north star: **the audience should spend 70% of their time looking at the speaker, and the 30% they spend looking at the screen should be involuntary** -- pulled there by something so visually precise it demands attention, then released back to the speaker within seconds.

---

## Part 1: New Slide Type Proposals

### 1. `statement` -- The Room Stopper

**Purpose:** A single sentence, phrase, or question that fills the screen with typographic authority. This is the slide speakers use when they want the audience to stop and absorb one idea before anything else is said.

**Visual concept:** One line of text, set at maximum comfortable scale. The text is vertically and horizontally centered with enormous breathing room around it. No titles, no subtitles, no decoration. The text IS the slide. Typography does all the work: weight, tracking, and case are the only expressive tools. A thin, short horizontal rule can optionally appear below the statement as an anchor, colored with the accent.

**When to use:** Opening a new section. Delivering a thesis. Asking a provocative question. The "let that sink in" moment. After a dense data slide, to crystallize the takeaway.

**Content format:**
```
type: statement
weight: heavy | light
```
`heavy` renders bold, uppercase, tighter tracking -- for declarations. `light` renders regular weight, sentence case, wider tracking -- for reflective questions or quotes. No other configuration. Simplicity is the point.

**Typographic treatment:** Heavy variant: 900 weight, -0.02em letter-spacing, uppercase, size scaled to fill ~70% of horizontal space while never exceeding two lines. Light variant: 400 weight, 0.03em letter-spacing, sentence case, slightly smaller but still commanding. The text should feel like it was chiseled into the slide, not typed onto it.

**What this replaces:** The "title" slide misused as a section divider. The bullet slide where only the first bullet mattered.

---

### 2. `metric` -- The Number That Speaks

**Purpose:** A single number or short numeric phrase, presented so large and with such visual weight that it becomes the center of gravity in the room. The speaker provides all context verbally. The slide just provides the anchor.

**Visual concept:** The number occupies the center-right of the slide at an enormous scale -- think 40-50% of slide height for the numeral itself. A small label sits above or below it in muted, uppercase text (e.g., "PERCENT REDUCTION" or "ACTIVE USERS"). Optionally, a brief context line in the bottom margin. The left side of the slide is deliberately empty -- this is the speaker's zone. When the speaker stands stage-left (the most common position), the number floats beside them like a visual co-presenter.

**Animation philosophy:** The number counts up from zero (or a relevant starting point) to its final value over 1.2 seconds with an ease-out curve. This is not decorative -- the count-up creates anticipation and makes the final number land with weight. The label fades in 200ms before the count begins, giving the audience a frame of reference ("here comes a number about revenue...") before the number resolves.

**When to use:** Revenue figures. Percentage changes. User counts. Time savings. Any moment where a single number tells the whole story and the speaker's job is to explain why it matters.

**Content format:**
```
type: metric
value: 47%
label: Reduction in deployment time
context: Down from 3 hours to 96 minutes
```

**What this replaces:** Bar charts used to show a single data point. Bullet slides where the number was buried in a sentence.

---

### 3. `tension` -- The Before/After Reveal

**Purpose:** A two-act slide that creates narrative tension. First, it shows one state (the problem, the old way, the "before"). On the next advance, it dramatically reveals the contrasting state (the solution, the new way, the "after"). The speaker controls the timing of the reveal.

**Visual concept:** Act one: a full-bleed statement or image representing the problem state, rendered in muted, desaturated tones. Act two: on advance, the problem state compresses to the left third of the slide (or dims significantly), and the resolution state sweeps in from the right in full color and at commanding scale. The transition is not a slide-push -- it is a spatial restructuring. The problem shrinks; the solution expands. This mirrors how the speaker is reframing the audience's understanding.

**When to use:** Problem/solution reveals. Before/after comparisons. "What you expected" vs. "what actually happened." Any moment designed around a reveal.

**Content format:**
```
type: tension

[before]
# The Old Way
body: Three teams. Six weeks. One deployment.

[after]
# The New Way
body: One team. One day. Continuous deployment.
```

**How it differs from `comparison`:** Comparison shows both sides simultaneously and statically -- it is analytical. Tension is *sequential and dramatic* -- it is narrative. The speaker sets up the problem, lets it breathe, then triggers the reveal. This is a storytelling tool, not a reference tool.

---

### 4. `spotlight` -- Focused Image with Voice Space

**Purpose:** When a photograph, diagram, or illustration needs to be shown, this slide presents it at maximum impact while reserving deliberate space for the speaker's voice to provide all context.

**Visual concept:** The image occupies roughly 60% of the slide area, positioned right-of-center with generous padding. No border, no shadow, no frame -- the image floats in clean space. The left portion is empty except for an optional small category label and thin accent rule at the top-left corner. The bottom of the slide may contain a single-line caption in muted text if absolutely necessary, but the strong default is no text at all.

**Critical principle:** This slide type exists to prevent speakers from adding six bullet points next to an image. If you need bullets next to your image, you need two slides: a spotlight for the image, and a separate slide for the analysis. The image gets its moment. Then the speaker moves on.

**When to use:** Product screenshots. Architecture diagrams. Team photos. Any visual that deserves to be *seen*, not read around.

**Content format:**
```
type: spotlight
image: architecture-v2.svg
caption: Platform architecture, Q1 2026
category: TECHNICAL OVERVIEW
```

**Image handling within constraints:** Since YarnCast runs from file:// with no build system, images are referenced from a local `images/` folder alongside `icons/`. SVGs render natively. Raster images (PNG, JPG) are loaded via standard `<img>` tags. No lazy loading complexity -- the slide count in a typical talk means all images fit comfortably in memory.

---

### 5. `pulse` -- The Living Data Moment

**Purpose:** A single data visualization that builds itself segment by segment as the speaker narrates, but with a crucial difference from the existing `bar-chart`: the visualization is not a standard chart. It is a purpose-built visual metaphor -- a radial progress ring, a proportional area comparison, or a simple animated line that draws itself. The speaker narrates as it builds.

**Visual concept:** The visualization occupies the center of the slide with symmetric whitespace. Each advance adds one data point or segment with a fluid animation. A small detail callout appears in the lower-right on each step, showing the current segment's label and value. The visualization draws attention through motion (it is actively animating) and then returns attention to the speaker when it settles.

**Visualization variants:**
- **Ring:** A radial progress ring that fills as segments are added. Each segment is a colored arc. Good for "parts of a whole" narratives.
- **Line:** A line that draws itself left-to-right, point by point. Good for trends and timelines.
- **Scale:** Two proportional circles or rectangles that resize relative to each other. Good for magnitude comparisons ("Company A is 4x the size of Company B").

**When to use:** When the existing bar chart feels like a spreadsheet projected on a wall. When data needs to tell a story over time, not present a reference table.

**Content format:**
```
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

**What this replaces and extends:** The current `bar-chart` type remains for analytical presentations where standard bar visualization is appropriate. `pulse` exists for storytelling contexts where the data needs to feel alive, not reported.

---

### 6. `sequence` -- The Unfolding Process

**Purpose:** Reveals a process, timeline, or flow one step at a time, with each step appearing as a connected node in a horizontal or vertical chain. Unlike `numbered`, which presents items as parallel equals, `sequence` visualizes *causality* -- each step leads to the next.

**Visual concept:** A horizontal chain of connected nodes. Each advance reveals the next node with a connecting line that draws itself from the previous node. Active node is rendered at full opacity with accent color; previous nodes dim to 40% opacity. A description area below the chain shows context for the current node. The chain scrolls or compresses gracefully as nodes are added -- never more than 5-6 visible at once.

**Key difference from `numbered`:** Numbered items are peers -- "here are four reasons." Sequence items are causal -- "this leads to this, which causes this." The connecting line between nodes is the essential semantic element. It communicates dependency, not just order.

**When to use:** Product development phases. User journey maps. Incident timelines. Any narrative where causality matters more than enumeration.

**Content format:**
```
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

---

### 7. `blackout` -- The Planned Silence

**Purpose:** A deliberately empty slide. Not a forgotten slide -- a purposeful moment where the screen goes dark (or nearly dark) and the speaker has the audience's complete, undivided attention. The most powerful slide in any presentation is no slide at all.

**Visual concept:** The slide background matches the letterbox color (near-black, #111) so the projected rectangle effectively disappears. A single, very subtle element prevents the audience from thinking the projector died: a faint YarnCast mark or a barely-visible thin line at the bottom -- something that reads as "this is intentional" at a subconscious level.

**When to use:** Before the most important point of the talk. During a personal story. When asking the audience a genuine question and waiting for responses. After a dense section, to let information settle. The speaker who uses blackout is saying: "right now, I am more important than any visual."

**Content format:**
```
type: blackout
hint: A thin line at the bottom, barely visible
```

Or simply:
```
type: blackout
```

No other configuration needed. This slide is an act of restraint.

---

### 8. `mosaic` -- The Big Picture

**Purpose:** Shows 3-6 key points or themes simultaneously as a spatial arrangement, giving the audience a structural overview before the speaker dives into details. This is the "here is the map of what we will cover" slide -- but instead of a bullet list, it is a visual grid of labeled cards that the speaker can reference spatially ("let us start with the top-left quadrant").

**Visual concept:** A grid of 2-3 columns and 1-2 rows. Each cell contains a short label (one to three words) and optionally a small icon. All cells appear simultaneously -- no step reveal. One cell can be highlighted (brighter, accent-bordered) to indicate the current focus, with the rest at reduced opacity. The speaker uses subsequent mosaic slides (same layout, different highlight) to show progression through the topics.

**When to use:** Agenda/overview slides. Framework introductions. "Three pillars" concepts. Any time the speaker needs the audience to see the whole before the parts.

**Content format:**
```
type: mosaic
highlight: 2

1. compass.svg | Strategy
2. lightning.svg | Execution
3. chart.svg | Measurement
4. branch.svg | Iteration
```

**What this replaces:** The "agenda" bullet list. The four-quadrant diagram built in PowerPoint with shapes.

---

## Part 2: Interaction Innovations

### 1. Presenter View -- The Speaker's Private Cockpit

**Current convention:** Presenter view is a second window showing the current slide, next slide, notes, and a timer. It is essentially a cheat sheet.

**Our approach:** YarnCast's presenter view is opened by pressing `P` and renders in a separate `window.open()` popup (works from file:// without a server). It shows three things, and only three things:

- **The current slide** rendered live (not a screenshot -- it reflects step-reveal state in real time)
- **The graph neighborhood** -- not the full tree, but just the immediate next destinations (1-3 cards showing where advance/branching will go). This is the speaker's navigational awareness.
- **A elapsed time indicator** -- a single number showing minutes since the presentation started, with a subtle color shift from green to amber to red as the talk approaches a configurable time limit. No clock. Speakers do not need to know it is 2:47 PM. They need to know they have used 35 of their 45 minutes.

What we deliberately exclude: speaker notes. The thesis of YarnCast is that slides support the speaker, not the other way around. If the speaker needs notes, the slides are too complex or the speaker is under-prepared. This is an opinionated choice. We provide no escape hatch for it because the constraint improves every presentation that respects it.

**Implementation consideration:** `window.open()` with a specific URL parameter (`?presenter=true`) that the engine detects on init, rendering the presenter layout instead of the audience layout. Communication between windows uses `BroadcastChannel` API (widely supported, works without a server) or falls back to `localStorage` events for older browsers. Both work from file://.

---

### 2. Live Focus -- Drawing Attention Without Drawing

**Current convention:** Laser pointers. Mouse cursor waggling. "As you can see in the upper-right..." while the audience scans the entire slide.

**Our approach:** The speaker presses `F` to enter Focus Mode. Their next click on the slide creates a subtle but unmistakable visual focus: the area around the clicked point dims to 50% opacity, and a generous circular region around the click point remains at full brightness. This is not a spotlight animation -- it is an instant, calm shift that says "look here." Pressing `F` again (or any navigation key) dismisses the focus and returns the slide to normal.

**How it feels:** Like adjusting the depth of field on a camera. The rest of the slide does not disappear -- it recedes. The focused area does not glow or pulse -- it simply remains while everything else quiets. The transition takes 200ms with a soft ease.

**Why not annotation/drawing:** Drawing on slides looks terrible on projectors, creates visual noise, and the results are never as clear as the speaker imagines. Focus mode achieves the same goal (directing attention) with zero skill requirement and zero visual mess.

---

### 3. Ambient Progression -- Slides That Breathe While the Speaker Talks

**Current convention:** Slides are static until the speaker advances. The screen is a frozen image between interactions.

**Our approach:** Certain slide types support optional ambient motion -- subtle, continuous visual change that keeps the slide feeling alive without competing for attention. This is not autoplay. This is environmental animation, like the way a candle flickers in a room without demanding you look at it.

**Specific applications:**
- `metric` slides: after the count-up completes, the number holds steady but a faint, slow gradient shift moves through the background -- barely perceptible, just enough to keep the slide from feeling dead during a long verbal explanation.
- `pulse` ring/line visualizations: after all segments are revealed, a very subtle pulse animation (1% opacity oscillation over 4 seconds) runs on the visualization, suggesting it represents living data.
- `blackout` slides: the hint line at the bottom breathes very slowly (opacity 0.03 to 0.06 over 8 seconds), confirming the projector is alive.

**The rule:** Ambient motion must be invisible if you are listening to the speaker. It should only register if you stare at the slide for 10+ seconds with nothing else to focus on. If anyone in the audience consciously notices the animation, it is too much.

---

### 4. Branch Momentum -- Remembering Where You Have Been

**Current convention:** Branch selection screens treat every option as equally weighted.

**Our approach:** Extend the existing visited-branch tracking (already implemented with the checkmark badges) into a richer narrative signal. Visited branches show their card at reduced scale and opacity with the checkmark. Unvisited branches are full-size and vivid. This creates visual momentum -- the audience sees the conversation narrowing toward unexplored territory. The branch prompt also evolves: instead of always saying "Choose a topic," it adapts:

- First visit: "Where should we go first?"
- Subsequent visits: "We have covered [N] of [total]. What is next?"
- Final branch: "One path remains:" (with auto-focus on the remaining card)
- All visited: "All paths explored. Moving forward." (auto-advances after 1.5 seconds)

This turns the branch mechanic from a menu into a narrative device. The audience feels the presentation progressing through a space, not selecting from a static list.

---

### 5. Tempo Awareness -- The Presentation Knows Its Own Rhythm

**Current convention:** Speakers have no feedback about their pacing. They either rush or drag, and only learn about it from audience body language (if they notice at all).

**Our approach:** The elapsed-time indicator in presenter view is the visible manifestation of a deeper system: tempo tracking. YarnCast silently records the timestamp of every advance. In presenter view, it shows a simple "pace" indicator: a single word -- "Ahead", "On pace", or "Behind" -- calculated from the ratio of slides completed to time elapsed, relative to the total slide count and the configured talk duration.

This is deliberately imprecise. A specific "you are 3 minutes 22 seconds behind schedule" creates anxiety. A gentle "Behind" gives the speaker permission to skip a branch or accelerate through familiar material. The word changes color (green/neutral/amber) but never red -- we do not create panic.

**Configuration:** A single line in the slide metadata:
```
duration: 45
```
Set once at the top of the deck. If omitted, tempo tracking is disabled -- the timer still shows elapsed time, but no pacing judgment.

---

## Part 3: Visual Language Direction

### Typography

The current Inter/system-ui stack is a reasonable default. But "reasonable default" is not a design direction. Here is what changes:

**Display type (statement, metric, titles):** Move to a variable-weight sans-serif with strong contrast between thin and black weights. Inter's weight range (100-900) is technically sufficient, but its design optimizes for UI readability at small sizes, not for commanding a room at 200px. The ideal typeface has wider horizontal proportions and more open counters at display sizes.

Recommendation: keep Inter as the body/UI font but introduce a display face. Since we cannot load from CDN, the display face must either be system-available or bundled. The pragmatic choice: use system-ui for body (which resolves to SF Pro, Segoe UI, or Roboto depending on platform -- all excellent) and **Inter at extreme weights (800-900)** for display, where its geometric precision actually works well. The key is to use display type at a scale where Inter's personality changes -- above 3rem, Inter becomes authoritative rather than neutral.

**Typographic scale:** The current scale (2.5rem / 1.5rem / 1.125rem / 0.875rem / 0.75rem) is too compressed. Display and body are only 2.2x apart. For speaker-first slides, display type needs to be able to go much larger. New scale:

- Display XL: 6rem (for `metric` numbers)
- Display: 3.5rem (for `statement` text, slide headings)
- Title: 2.25rem (for section labels)
- Body: 1.125rem (unchanged -- this is good)
- Caption: 0.8125rem
- Label: 0.6875rem

The ratio from Display XL to Label is now nearly 9:1. This is an intentionally wide range. It creates hierarchy that is felt across a room, not just read at a desk.

**Weight as meaning:** Establish a strict convention. 800-900 weight means "this is the point of the slide." 600 weight means "this is a supporting label." 400 weight means "this is context you can ignore until you need it." Do not use bold for emphasis within body text -- if something is important enough to bold, it is important enough to be its own element at a higher hierarchy level.

### Color

The navy + gold palette is handsome but has a problem: it is always on. Every slide is white background with navy text and gold accents. There is no dynamic range. The eye habituates, and by slide 10, the gold accent has no power to draw attention.

**Direction: chromatic restraint with strategic saturation.**

Base palette stays mostly the same but shifts:
- **Primary background:** Pure white (#ffffff) for most slides -- cleaner than the current warm white
- **Primary text:** Charcoal (#1a1a2e) rather than the current navy (#1a2b4a) -- less blue, more neutral, better contrast. Navy is reserved for when you WANT a navy feeling (hero panels, comparison dark sides)
- **Accent gold remains** but is used MORE sparingly. Gold should appear on a maximum of 40% of slides. When it appears, it should feel like an event, not a default.
- **Secondary accents** (blue, green, orange, purple) are used only in data visualizations and specific semantic contexts. They never appear decoratively.

**The new expressive tool: background color as mood.**

Most slides have white backgrounds. But certain slide types can shift the entire background:

- `blackout`: near-black (#0a0a0f)
- `statement` with `mood: gravity`: dark charcoal (#1a1a2e) background, white text. Used for the most serious moments.
- `tension` "before" state: a barely-perceptible warm gray (#f7f5f2) that shifts to clean white on the "after" reveal. The shift is felt more than seen.
- `metric`: optionally, a single accent color as a full-bleed background with white text for the number. A gold background with a white "47%" at 6rem weight is strikingly different from anything else in the deck, which is exactly the point.

**The principle:** White is the resting state. Any deviation from white is a signal. Use it so rarely that when the background shifts, the audience's attention resets involuntarily.

### Motion

The current animation system is well-built (FLIP morphs, push transitions, bar segment grows). The direction is not to add more animation but to refine the philosophy.

**Three motion tiers:**

**Tier 1: Structural (slide transitions).** These communicate spatial position -- "we are moving forward" or "we are going back." Keep the current push-left/push-right model. Duration: 350ms. Easing: ease-out (fast start, gentle landing). These should feel like turning a page, not like a special effect.

**Tier 2: Semantic (content reveals).** These communicate meaning -- "this element is new" or "this data point was just added." The FLIP morphs for numbered/icon-bullets are excellent examples. Scale-from-zero for new items. Count-up for metrics. Line-draw for sequences. Duration: 200-600ms depending on complexity. Easing: ease-out for entrances, ease-in for exits. These should feel like the content is *arriving*, not *performing*.

**Tier 3: Ambient (environmental).** Described in the Ambient Progression section above. Duration: 4000-8000ms cycles. Easing: sine (perfectly smooth oscillation). These should be invisible to conscious attention.

**What we stop doing:** No bounce. No overshoot. No elastic easing. These belong in consumer apps trying to feel playful. YarnCast is an instrument for professionals. Motion should feel like a well-oiled mechanism: precise, quiet, confident.

### Whitespace

Whitespace is not empty space. Whitespace is the speaker's space.

**The Speaker Zone:** Every slide layout should be designed with an awareness that a human being is standing next to the projected image. In most conference setups, the speaker stands stage-left. This means the left side of the slide is visually "closer" to the speaker. Design implication: when content can be asymmetrically placed, bias it toward the right side of the slide, leaving the left third as breathing room. This is why `metric` places its number center-right, and `spotlight` places its image right-of-center.

This is not a rigid rule -- `hero` panels on the left work well because the colored panel acts as a visual bridge between the speaker and the content area. But as a default gravity, content pulls right, whitespace lives left.

**Padding philosophy:** The current 48px slide padding is appropriate for content-heavy slides. For speaker-first types (`statement`, `metric`, `blackout`), padding should increase dramatically -- up to 15-20% of slide dimensions on each side. The content should feel like it is floating in space, not filling a container.

**Vertical rhythm:** Establish a baseline grid that all elements respect. At the current font-size scaling (1rem = 1/80th of slide width), a good baseline is 1.5rem. All vertical spacing should be multiples of this value: 1.5rem, 3rem, 4.5rem, 6rem. This creates a subtle but perceptible order that makes dense slides feel calm rather than chaotic.

---

## Part 4: Information Hierarchy Philosophy

Every slide in YarnCast v2 follows a strict hierarchy of attention:

1. **The anchor** -- the ONE element the audience sees first. A number. A word. An image. A colored panel. This element is non-negotiable: if you cannot point to one thing and say "that is the anchor," the slide is not designed yet.

2. **The frame** -- labels, categories, and structural elements that give the anchor context. These are seen second, peripherally. They answer "what category is this?" without competing for primary attention.

3. **The depth** -- description text, detail cards, and supporting information available for audiences who want more. In a fast-paced talk, the speaker skips this layer entirely. In a deep-dive, they reference it. It is always present but never demands attention.

4. **The navigation** -- dot indicators, the Map button, branch prompts. These are infrastructure. They should be noticed only when the viewer actively looks for them.

This hierarchy maps directly to visual weight: the anchor is the largest/boldest/most saturated element. The frame is medium. The depth is small and muted. The navigation is smallest and most transparent.

---

## Part 5: The Signature Moment -- "The Vanish"

Every presentation tool has a moment that defines it. Keynote has Magic Move. Prezi has the infinite canvas zoom. PowerPoint has... nothing, which is part of the problem.

YarnCast's signature moment is **The Vanish**.

Here is what happens: the speaker has been building a complex slide -- a `sequence` with five steps revealed, or a `pulse` ring with all segments filled. The slide is full. Dense. Complete. The speaker says: "But none of this matters unless we get one thing right." They advance.

The entire slide *dissolves into nothing* -- not a push-left, not a fade. Every element on the current slide simultaneously and smoothly scales down toward a central vanishing point while fading to transparent, as if the slide is being pulled backward through the screen into infinite depth. It takes 600ms. The easing is ease-in (starts slow, accelerates), which creates a feeling of gravity -- like the content is falling away. What remains is an empty white field for exactly 400ms (one breath). Then the next slide fades in from pure white: a single `statement` that reads, in heavy weight: **"Trust."**

The Vanish is not a default transition. It is triggered by a special marker in the slide metadata:

```
id: the-reveal
type: statement
transition: vanish
```

When the engine encounters `transition: vanish` on the incoming slide, it applies The Vanish to the *outgoing* slide instead of the standard push transition.

**Why this is the signature moment:** It weaponizes whitespace. It creates a breath in the presentation -- a moment of genuine nothing -- that makes whatever comes next feel inevitable and important. It is the visual equivalent of a speaker pausing mid-sentence. And crucially, it can only exist in a tool that believes whitespace is not waste. PowerPoint would never ship this because it would look like a bug. In YarnCast, it looks like the most intentional moment in the talk.

**The Vanish is also the embodiment of the speaker-first philosophy.** During that 400ms of white nothingness, the audience has literally nothing to look at except the speaker. The speaker owns that moment completely. And because it is preceded by a slide dissolving, the audience is primed to feel like something significant is about to happen. The speaker delivers. The next slide confirms.

It should be used exactly once per presentation. Maybe twice. Never more. Its power comes from its rarity.

---

## Part 6: What We Are NOT Doing

### NOT doing: Audience voting or live polling

Audience interaction sounds democratic but creates terrible dynamics. The speaker loses narrative control. The technology becomes the focus ("everyone take out your phones..."). The 30% of the audience who do not participate feel excluded. And it requires a server, which violates our file:// constraint. If the speaker wants audience input, they should ask for a show of hands. The best interaction technology for a live audience is human eye contact.

### NOT doing: Drawing/annotation tools

Drawing on projected slides looks amateur in 100% of real-world conditions. Projector resolution, hand tremor, and the distance between the speaker and the screen all conspire to make annotations illegible. The Focus Mode (dim everything except a region) achieves the goal of directing attention without any of the downsides.

### NOT doing: Slide templates or themes beyond the core palette

Template pickers are the graveyard of design consistency. YarnCast has one visual language. It is opinionated. If you want a different look, you edit `theme.css` -- the custom properties are clearly documented and comprehensive. But we do not provide a dropdown of six themes that are each 80% as good as the one we designed. One excellent design is worth more than six adequate options.

### NOT doing: Speaker notes

This is the most controversial decision. Speaker notes are a crutch that makes both the slides AND the speaker worse. When notes exist, speakers over-script and under-rehearse. They read instead of speak. They look down instead of out. YarnCast's slide types are deliberately minimal -- the slide itself IS the speaker's note. A `statement` slide that reads "Trust" is both the visual for the audience AND the prompt for the speaker. If the speaker needs a paragraph of notes to remember what to say about "Trust," they are not ready to present.

### NOT doing: Markdown rendering / rich text in body content

The current system uses a minimal inline-bold parser (`**text**`). We are not expanding this to support headers, links, lists, or other markdown within slide bodies. If your slide body needs a list, you need a different slide type. If your slide body needs a link, it should not be on a projected slide (no one is going to type a URL from a projector). Content formatting is handled by choosing the right slide type, not by marking up prose.

### NOT doing: Export to PDF or PowerPoint

YarnCast presentations are alive. They branch, animate, and respond to the speaker's choices. A PDF is a corpse. Exporting to static formats would force us to flatten branches (losing the core feature), freeze animations (losing the visual language), and produce something that looks worse than a native PowerPoint while being harder to create. If someone needs a static summary of the talk, they should write a document. A presentation and a document are different artifacts for different purposes, and pretending otherwise degrades both.

---

## Part 7: Migration Path for Existing Slide Types

The seven existing slide types remain. They are well-designed for their purposes. The new types extend the vocabulary rather than replace it:

| Existing Type | Status | Evolution |
|---|---|---|
| `title` | Keep as-is | Remains the standard opening/closing slide |
| `numbered` | Keep as-is | Used for parallel items; `sequence` now handles causal chains |
| `icon-bullets` | Keep as-is | Visual variant of numbered, good for feature lists |
| `hero` | Keep as-is | The accent-panel layout is strong for "section + content" |
| `comparison` | Keep as-is | Analytical side-by-side; `tension` now handles dramatic reveals |
| `bar-chart` | Keep as-is | Standard chart; `pulse` now handles narrative data |
| `__branch__` | Evolve | Add progressive prompts and visited-state visual hierarchy |

---

## Deviation from Standard Pattern

**Current standard:** All slides use the push-left/push-right transition.

**Why The Vanish needs a different approach:** The push transition communicates "we are moving to the next slide." The Vanish communicates "everything you just saw is being cleared to make room for something more important." These are semantically different moments, and using the same transition for both would rob The Vanish of its power. Intentional inconsistency in the important moments, consistency in the ordinary ones.

**Recommendation:** Add `transition` as an optional metadata field on any slide type. Default remains `push`. `vanish` is the only additional value for now, but the architecture supports future additions (e.g., `cut` for an instant, filmlike hard cut with no animation at all).

---

## Summary of Deliverables

**New slide types (8):** statement, metric, tension, spotlight, pulse, sequence, blackout, mosaic

**Interaction innovations (5):** Presenter View (popup), Live Focus (dim-and-reveal), Ambient Progression (environmental animation), Branch Momentum (adaptive prompts), Tempo Awareness (pacing feedback)

**Visual evolution:** Wider typographic scale, chromatic restraint with strategic background color shifts, three-tier motion philosophy, whitespace as speaker territory, strict four-level information hierarchy

**Signature moment:** The Vanish -- a dissolve-to-white transition that gives the speaker ownership of the room's attention for one perfect breath before the next idea lands.

---

## Part 8: Interaction Specifications -- Detailed Decisions

This section provides precise, implementation-ready answers to every behavioral question across Presenter View, Live Focus, Ambient Progression, and Branch Momentum. These are design decisions, not suggestions.

### Presenter View Specifications

#### PV-SPEC-1: Duration metadata location

`duration: 45` is a **deck-level preamble field**, parsed before the first `---` separator. It is NOT inside any slide's YAML block.

Duration describes the presentation, not a slide. The parser must recognize an optional preamble block before the first `---` delimiter. If the file begins directly with a slide chunk (no preamble), duration is undefined and tempo tracking is disabled.

Format:
```
duration: 45

---
id: intro
type: title
```

The preamble is the natural home for any future deck-level metadata (author, event, aspect ratio) without burdening a "magic first slide" with global configuration.

#### PV-SPEC-2: Elapsed time and pace word color rules -- independent systems

**Elapsed time** (the minute counter) follows a three-color gradient based on the ratio of elapsed time to configured duration:
- Green: 0-60% of duration consumed
- Amber: 60-90% of duration consumed
- Red: beyond 90% of duration consumed

Elapsed time is a hard fact. When 42 of 45 minutes are gone, red is honest. It is a small peripheral number, not a flashing alarm.

**Pace word** ("Ahead", "On pace", "Behind") uses only two colors:
- Green: "Ahead" and "On pace"
- Amber: "Behind"
- Never red

The pace word is an interpretation, not a fact. Being "Behind" at the 60% mark is recoverable. Red on an interpretation transforms guidance into judgment. The fact can be red. The guidance stays calm.

These are independent systems. They reinforce each other without compounding anxiety.

#### PV-SPEC-3: Window lifecycle on presenter view close

When presenter view is closed, the audience window **continues normally with full navigation controls**. No state change is triggered. No visual indicator appears. The audience window has no awareness it was ever being controlled externally.

The `BroadcastChannel` messages simply stop arriving. The audience window should detect this via a heartbeat mechanism (see PV-SPEC-4) and silently reactivate its own input handlers.

This matters because the most common "close" scenario is the speaker accidentally closing the wrong browser tab. The presentation must survive that gracefully and silently.

#### PV-SPEC-4: Audience window input suppression while presenter is connected

While the presenter `BroadcastChannel` is active, the audience window **ignores all direct navigation input** (click-to-advance, keyboard navigation). It becomes a pure display surface.

Mechanism: the presenter window sends a heartbeat message every 2 seconds. While the audience window receives heartbeats, its input handlers are suppressed. When heartbeats stop arriving, input handlers reactivate after a **5-second grace period** (covers brief network hiccups or window refocus delays).

Why: if both windows accept input, state will fork. The speaker advances in presenter view while an accidental trackpad tap also triggers advance on the audience window. The audience window is now one slide ahead. This is a catastrophic failure mode during a live talk.

No visible indicator of controlled mode appears on the audience window. The audience should never know this machinery exists.

---

### Live Focus Specifications

#### LF-SPEC-1: Coordinate mapping

Coordinates normalize to **percentage-of-slide**:
```
focusX = (clickX relative to slide element left) / (slide element rendered width) * 100
focusY = (clickY relative to slide element top) / (slide element rendered height) * 100
```

These percentages transmit via `BroadcastChannel` to the audience window and apply at those same percentages of the audience slide's dimensions. Resolution-independent. Aspect-ratio-stable.

#### LF-SPEC-2: Focus region radius

**18% of slide width. Fixed. Not configurable.**

At 1280px slide width, this creates a ~230px diameter circle. Large enough to contain a chart legend, a key metric, a diagram node, or a text paragraph. Smaller than 15% feels like a pinhole. Larger than 22% fails to create meaningful contrast.

No configuration because: the speaker is mid-presentation. They press F and click. They should never think about circle size. One correct default is worth more than a perfect size the speaker has to choose under pressure.

#### LF-SPEC-3: Repositioning without dismiss

**Yes.** The speaker can click a new point while Focus Mode is active. The focus region glides to the new location over **200ms with ease-out**.

This is critical for real use. A speaker walks through a complex diagram: "First, the data layer [click] -- now the API gateway [click] -- notice the cache here [click]." Requiring dismiss-and-re-enter would triple the interaction cost (three F-click-F sequences vs. three clicks) for zero benefit.

#### LF-SPEC-4: Navigation dismisses Focus Mode

**Yes.** Any advance or back action instantly dismisses Focus Mode. No 200ms fade-out -- the slide transition animation provides visual continuity. Adding a focus fade on top of the push transition would create competing animations.

The focus region belongs to the current slide's content. Carrying it to a new slide would place the circle at coordinates corresponding to entirely different content.

#### LF-SPEC-5: Focus Mode availability by slide type

- **Content slides** (all standard and new types except blackout and branch): Focus Mode works.
- **Blackout slides**: Focus Mode is a **no-op**. There is nothing to focus on. A bright circle revealing near-black background is pointless.
- **Branch screens**: Focus Mode is a **no-op**. Branch screens are interactive selection interfaces, not content slides. The speaker's job is to facilitate a choice, not direct attention to a region.

#### LF-SPEC-6: Visual treatment -- overlay model

The dim is a **dark semi-transparent overlay on top of the slide** with the focused region cut out. NOT reduced opacity on non-focused content.

Why: reduced opacity produces inconsistent results. On dark slides, 50% transparent content becomes invisible. On white slides, it remains readable. A dark overlay (black at 50% opacity) over the entire slide with a circular cutout produces **consistent contrast regardless of slide background**. On white slides, non-focused areas become medium gray. On dark slides, they become darker. The focused region at full brightness always reads clearly.

#### LF-SPEC-7: Focus boundary -- feathered gradient

**Soft feathered edge** transitioning from 0% to 50% overlay opacity over **3-4% of slide width**.

A hard circle looks mechanical and draws attention to the circle itself. An extremely soft feather (15%+) produces a vague signal. The 3-4% feather is tight enough for an immediate "look here" while soft enough that the edge dissolves into peripheral vision. This is the depth-of-field analogy: camera bokeh is a gradient, not a binary cutout.

---

### Ambient Progression Specifications

#### AP-SPEC-1: Default state and per-slide override

**Ambient motion is ON by default** for slide types that support it (metric, pulse, blackout). No opt-in required.

Authors can disable it on a specific slide:
```
ambient: off
```

Most authors will never discover opt-in features. The default should reflect our design conviction. The escape hatch exists for rare cases (e.g., a metric showing a precise scientific measurement where subliminal background movement feels inappropriate).

#### AP-SPEC-2: Interaction with Focus Mode

**Ambient animation pauses immediately when Focus Mode is active.** No fade-out of the animation.

Focus Mode asserts maximum directorial control over audience attention. Any motion -- even subliminal -- outside the focused region competes with that control. Motion inside the focused region is distracting at the precise moment the speaker wants stillness.

When Focus Mode is dismissed, ambient motion **resumes from the current position of its internal clock** (not from the beginning). It should feel continuous, as if always running but temporarily invisible.

#### AP-SPEC-3: `prefers-reduced-motion` -- unconditional respect

**Yes. Respect it unconditionally.** The presenter IS a user of this software. If they have `prefers-reduced-motion` enabled, they have a reason. The presenter's machine also runs the audience window from the same browser and origin -- there is no practical way to differentiate.

When `prefers-reduced-motion` is active:
- **Tier 3 (ambient):** Suppressed entirely.
- **Tier 2 (semantic):** Reduced to instant state changes (no duration, end state still appears). Count-up becomes instant display. FLIP morphs become instant placement.
- **Tier 1 (structural):** Reduced to simple crossfades at 150ms instead of spatial push animations.

The presentation remains fully functional. It simply does not move.

---

### Branch Momentum Specifications

#### BM-SPEC-1: Visited card visual treatment -- exact values

- **Scale factor: 0.92** (8% smaller than unvisited). Noticeable but not punitive.
- **Opacity: 0.55.** Below the 0.6 "still active" threshold, above the 0.4 "ghosted" threshold. Combined with the checkmark badge, the signal is unmistakable.
- **Existing checkmark badge remains.** The three signals (scale + opacity + checkmark) reinforce each other through different visual channels.

#### BM-SPEC-2: Audience branch screen style

**Keep existing thumbnail style** with visited-state hierarchy layered on top. Do NOT switch to simplified type+title cards.

The audience branch screen is a public decision moment. Thumbnails give visual preview that words cannot. Stripping to text cards makes it a menu, not a map. The visited hierarchy (smaller, dimmer thumbnails with checkmarks vs. full-size vivid thumbnails) layers naturally on the existing rendering.

The presenter's neighborhood view uses simplified cards because the presenter already knows the content. Different contexts warrant different density levels.

#### BM-SPEC-3: Covered count timing

**Updates immediately** when the speaker returns to the branch screen. The visited-branch set is updated at the moment of selection (when entering a branch). The branch screen re-renders with current state.

If the speaker visited 2 of 4 branches and just finished the second, the branch screen shows "We have covered 2 of 4. What is next?" with both completed branches at reduced scale/opacity. Showing a stale count would feel like the system is not paying attention.

#### BM-SPEC-4: "All paths explored" auto-advance destination

Auto-advances to the **convergence slide** -- the first slide reachable from 2+ branch paths, found via the existing `_findConvergenceSlide()` logic.

**If no convergence slide exists** (all branch paths are terminal):
- The message changes to **"All paths explored."** (no "Moving forward." text).
- It does **NOT auto-advance**. The branch screen holds.
- The speaker can use Tree overlay (T) or press back to navigate manually.

Auto-advancing to nowhere is worse than not auto-advancing. If the deck has no convergence point, the author designed branches as endpoints. The system does not invent a destination.

#### BM-SPEC-5: Keyboard default focus on revisited branch screens

**First unvisited branch.** Not the first card in the list.

The speaker returned specifically to explore unvisited territory. Focusing a visited card (likely first in list) would require arrowing past completed branches. Focusing the first unvisited card puts the speaker one keypress from the most likely action.

If all branches are visited ("All paths explored" state), focus defaults to the first card in list.

#### BM-SPEC-6: Visited branches remain selectable

**Visited cards are selectable. They are NOT locked out.** The speaker can re-enter a visited branch.

A speaker might revisit because an audience member asked a follow-up, because they want to show a specific slide again, or because they made a navigation mistake. Locking out visited branches transforms helpful visual hierarchy into a constraint that removes speaker agency. The reduced scale and opacity already communicate "this is probably not where you want to go." That is sufficient guidance. The speaker can override it.

Keyboard wrap-around (`_branchMoveFocus` modulo) continues to cycle through ALL cards including visited ones. Focus starts at the first unvisited card; where the speaker moves from there is their choice.

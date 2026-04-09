# YarnCast Presentation Builder

Build a YarnCast presentation from a PowerPoint file or from scratch.

**Usage:**
- `/yc-build ./path/to/deck.pptx` — convert an existing PowerPoint
- `/yc-build` — build from scratch (conversational)
- `/yc-build "topic or brief"` — scratch mode with a starting point

---

You are helping the user author a YarnCast presentation. YarnCast is a speaker-controlled interactive presentation system: slides are written as structured markdown, the engine parses them into a graph, and the speaker can branch to different paths based on the room's interest. Your job is to produce the complete deck markdown — ready to paste directly into the `<script type="text/markdown" id="deck">` block in `index.html`.

Work through the steps below in sequence. Be conversational but efficient: minimise the number of questions you ask. Do the analysis first, then present findings, then ask for one round of approval before generating the final output.

---

## STEP 0 — Determine mode

Check `$ARGUMENTS`:

- If it contains a path ending in `.pptx` or `.ppt` → **PPTX mode** (go to STEP 1A)
- If it is empty or contains a topic string → **Scratch mode** (go to STEP 1B)

---

## STEP 1A — PPTX extraction

> Do this silently (no user-facing narration). Extract, analyse, then present findings.

### Extract the file

```bash
PPTX_PATH="$ARGUMENTS"
TMPDIR="/tmp/yc_pptx_$$"
mkdir -p "$TMPDIR"
unzip -q "$PPTX_PATH" -d "$TMPDIR"
echo "Extracted to $TMPDIR"
ls "$TMPDIR/ppt/slides/" | sort -V | head -40
```

### Extract color theme

Read `$TMPDIR/ppt/theme/theme1.xml`. Look for `<a:clrScheme>` and extract:

| XML element | Maps to |
|-------------|---------|
| `<a:dk2>` (or `<a:dk1>` if no dk2) | `--color-primary` |
| `<a:accent1>` | `--color-accent-1` |
| `<a:accent2>` | `--color-accent-2` |
| `<a:accent3>` | `--color-accent-3` |
| `<a:accent4>` | `--color-accent-4` |
| `<a:accent5>` | `--color-accent-5` |
| `<a:lt1>` | `--color-bg` |
| `<a:dk1>` | `--color-text-heading` |

Colors appear as either `<a:srgbClr val="RRGGBB"/>` (use `#RRGGBB`) or `<a:sysClr lastClr="RRGGBB"/>` (use the `lastClr` value). Skip `00000000` / `FFFFFF` for accent slots — use the next non-trivial color.

Record the extracted hex values. You will use them in the CSS override block at the end.

### Extract slides

For each `slide1.xml`, `slide2.xml`, … in `$TMPDIR/ppt/slides/`:

1. Read the file with the Read tool
2. Extract text from every `<a:t>` element — this is the raw text content
3. Note placeholder types from `<p:ph type="..."/>`:
   - `type="title"` or `type="ctrTitle"` → this is the slide title
   - `type="body"` or `type="subTitle"` → body / bullets
   - `type="pic"` → image
   - no type attribute → content placeholder
4. Note bullet hierarchy: count `<a:lvl1pPr>` / indentation levels for nested bullets
5. Note if the slide appears to be layout-only (no meaningful text) → skip it
6. Note shapes that suggest columns (multiple `<p:sp>` with different `<a:off x=.../>` values in the left vs right half of the slide → two-column layout)

Group the extracted content per slide into:

```
Slide N:
  title: "..."
  body:
    - "bullet 1"
      - "sub-bullet"
    - "bullet 2"
  notes: "..." (from ppt/notesSlides/notesSlideN.xml if present)
  layout_hint: two-column | title-only | title-body | blank | image
```

---

## STEP 1B — Scratch mode

Ask the user ONE question:

> "What's this presentation about? Tell me the topic, your audience, and the one thing you want them to leave knowing. I'll design the deck from there."

Wait for their answer. If they also mention things like "it has a section comparing two approaches" or "we usually let the audience choose which case study", note those as branching candidates. You don't need to ask follow-up questions — design a smart deck from whatever they share.

---

## STEP 2 — Analyse structure and propose a slide plan

### Map each slide to a YarnCast type

Use this decision table:

| Content signal | YarnCast type |
|----------------|---------------|
| Very first slide, has title + subtitle + author | `title` |
| Single impactful sentence (< 15 words), no list | `statement` |
| A large number, percentage, or dollar figure as the centrepiece | `metric` |
| Image + text side-by-side OR quote with attribution | `hero` |
| Two named alternatives being contrasted (pros/cons, before/after, A vs B) | `comparison` |
| 2–8 steps/items each needing a reveal (processes, lists) | `numbered` or `sequence` |
| 2–8 items where each has an icon | `icon-bullets` |
| A bar chart or stacked data across categories | `bar-chart` |
| A data breakdown (ring, line, scale) like budget or time allocation | `pulse` |
| Chronological events or milestones with dates | `timeline` |
| Technical/organisational layers (infra stack, org pyramid) | `layers` |
| A diagram or architectural image with callouts | `annotate` |
| A full-bleed image or photograph with a caption | `spotlight` |
| A dramatic pause, audience reset moment, or blackout | `blackout` |
| (end of sequence — wrap) | `statement` (light weight) |

### Detect YarnCast enhancement opportunities

After mapping, look at the deck holistically and flag any of these:

**Branching opportunity**: When 2–4 consecutive slides cover parallel topics (e.g. "Case Study A", "Case Study B"; "Option 1", "Option 2"; different audience segments; different product areas) — suggest collapsing them into a branch point. Tell the user which slides you'd branch and what the convergence point would be.

**Mosaic-reveal opportunity**: When a `numbered` or `icon-bullets` slide has 4–8 items that can be "unveiled one by one" as a dramatic reveal sequence — suggest `mosaic-reveal` instead.

**Timeline opportunity**: When multiple slides describe a company/project history, roadmap, or sequential milestones across time — suggest collapsing them into a single `timeline` slide.

**Layers opportunity**: When a slide describes a technical stack (infrastructure → platform → application → experience) or organisational hierarchy — suggest `layers` with shape `pyramid` or `stack`.

**Annotate opportunity**: When a slide has an architecture diagram, screenshot, or flow chart where specific parts are called out — suggest `annotate`.

### Propose the structure

Present the plan to the user as a numbered list like this:

```
Here's the deck I'm proposing (N slides):

1. [cover] type: title — "Your Title"
2. [thesis] type: statement — "One-sentence core message"
3. [problem] type: tension — Before vs After
4. [explore] type: hero — Branch point introduction
   ↳ PATH A: [path-a] — Case Study X (2 slides)
   ↳ PATH B: [path-b] — Case Study Y (2 slides)
   ↳ (converges at slide 9)
5–6. PATH A slides ...
7–8. PATH B slides ...
9. [landing] type: blackout — Pause before conclusion
10. [close] type: title — Thank you

💡 Enhancements I'm suggesting:
• Slides 3–4 from your original deck look like parallel case studies — I've turned them into a branch so the speaker can choose which to show based on the room.
• Slide 7 had 6 icon bullets — I've upgraded it to mosaic-reveal for a more dramatic progressive unveil.
```

Then ask:

> "Does this structure work? Any slides to add, remove, or reorder? Or say 'generate it' to get the full markdown."

---

## STEP 3 — Generate the YarnCast markdown

Once the user approves (or says "generate it"), produce the full deck markdown.

### Preamble

```
duration: [estimated talk length in minutes, default 20]
title: [presentation title]

[mosaic]
[list 3–5 key topics as mosaic items, in format: N. icon.svg | Label]
```

### Icon generation

**Create a new SVG icon for every icon-bearing slide.** Do not limit yourself to the existing icons — generate icons that match the slide's specific concept.

**SVG template:**
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
     fill="none" stroke="currentColor" stroke-width="1.5"
     stroke-linecap="round" stroke-linejoin="round">
  <!-- 2–5 shapes max; keep all paths within 2px of the 22×22 inner area -->
</svg>
```

**Naming convention:** kebab-case, semantically descriptive. E.g. `api-gateway.svg`, `user-growth.svg`, `compliance-shield.svg`.

**How to use:** Write the SVG file using the Write tool to `./icons/[name].svg`, then reference it in the markdown as `name.svg` (no path prefix).

**SVG primitive vocabulary — draw from these patterns:**

| Concept | Shapes to use |
|---------|---------------|
| Person / user | Circle (head) `cx=12 cy=8 r=4` + arc path for shoulders |
| Lock / security | Rounded rect body + U-arc above |
| Globe / international | Circle + 2 ellipses for latitude/longitude |
| Database / storage | Three stacked ellipses |
| Rocket / launch | Triangle body + two small triangles for fins, circle exhaust |
| Clock / time | Circle + two lines from center (hour + minute hands) |
| Gear / settings | Circle center + 8 small bumps via polygon or path |
| Star / highlight | 5-point star path |
| Arrow up / growth | Vertical line + two angled lines at top |
| Layers / stack | Three overlapping horizontal parallelograms |
| Shield / protect | Rounded shield path |
| Key / access | Circle + rectangle handle + two notches |
| Flag / milestone | Vertical line + triangle flag |
| Message / comms | Rounded rect + small triangle at bottom-left |
| Code / dev | `<` and `>` with a `/` between |
| File / document | Rectangle with folded top-right corner |
| Heart / culture | Two circles + two angled lines at bottom |
| Eye / visibility | Ellipse outline + small circle inside |
| Filter / funnel | Inverted triangle + two horizontal lines inside |
| CPU / compute | Square + smaller square inside + 4 lines on each side |
| Money / revenue | Circle with `$` or `€` or vertical bar + two horizontal lines |
| Puzzle / integration | Square with one tab-in and one tab-out per side |
| Magnifier / search | Circle + angled line handle |
| Clipboard / process | Rectangle + small rect at top center (clip) |
| Award / achievement | Circle + two ribbons at bottom |
| Network / topology | Three circles connected by lines |
| Package / product | Cube outline (isometric) |
| Zap / instant | Jagged lightning path (reuse `lightning.svg` shape) |
| Chart / data | Three vertical bars of different heights |
| Branch / split | Single line splitting into two |

**Existing icons — reuse these when the match is exact:**

| File | Reuse when the concept is exactly… |
|------|-------------------------------------|
| `lightning.svg` | Speed, energy, instant action, performance |
| `chart.svg` | Data, results, analytics, metrics |
| `compass.svg` | Direction, navigation, strategy, orientation |
| `branch.svg` | Branching paths, options, forks, decision points |
| `check.svg` | Completion, success, reliability, approval |
| `x.svg` | Error, risk, contrast, failure, rejection |

For any concept not exactly covered by the six above, generate a new icon and write it to disk before referencing it in the markdown.

### IDs and next links

- Give every slide a short hyphenated-lowercase `id` that describes its role (e.g. `the-problem`, `case-study-a`, `data-moment`, `thank-you`)
- Wire `next:` fields to match the proposed graph — linear slides have one `next`, branch points have comma-separated `next` values
- Branch paths must all converge at a shared convergence slide
- Terminal slide (last slide) has no `next:` field

### Slide content rules

**For `title`:**
```
# Title
## Subtitle (optional)
### Author | Date (optional)
```

**For `statement`:**
```
id: ...
type: statement
weight: heavy   ← use "light" for softer wrap-up statements
mood: gravity   ← optional: use for especially weighty moments
```
Body: the statement text exactly as written (no bullets, no heading).

**For `metric`:**
```
id: ...
type: metric
background: navy   ← or: gold, blue, green, orange, purple
```
Body: three lines — value, label, context.
```
$47M
Revenue in Q3
Up 34% year-over-year
```

**For `hero`:**
```
id: ...
type: hero
hero-position: left   ← or: right
hero-icon: compass.svg
hero-label: SECTION LABEL
hero-color: --color-accent-2
category: Category Name
```
Body: a paragraph of prose, OR a blockquote:
```
> "Quote text here"
— Attribution Name
```

**For `comparison`:**
```
id: ...
type: comparison
```
Body:
```
[left]
icon: x.svg
label: The Old Way
heading: "You're locked in."
body: Description of the problematic approach.
tagline: High cost. Low trust.

[right]
icon: check.svg
label: The New Way
heading: "You're in control."
body: Description of the better approach.
tagline: Fast. Flexible. Yours.
```

**For `numbered`:**
```
id: ...
type: numbered
```
Body:
```
# Section Heading

1. First step
   Description of first step.
2. Second step
   Description.
```

**For `icon-bullets`:**
```
id: ...
type: icon-bullets
```
Body:
```
# Heading

1. compass.svg | Navigation
   How the speaker controls direction.
2. lightning.svg | Speed
   Response time under 2ms.
```

**For `sequence`:**
```
id: ...
type: sequence
direction: horizontal   ← or: vertical
```
Body: same numbered format as numbered.

**For `mosaic-reveal`:**
```
id: ...
type: mosaic-reveal
```
Body:
```
# Optional Heading

1. compass.svg | Navigation
2. lightning.svg | Performance
3. chart.svg | Analytics
```
(up to 8 items; icon is optional)

**For `bar-chart`:**
```
id: ...
type: bar-chart
```
Body:
```
# Chart Title

[chart: Series A Label]
- Segment Name | value | --color-accent-1
  Description of this segment.
- Another Segment | value | --color-accent-2

[chart: Series B Label]
- Segment | value
```

**For `pulse`:**
```
id: ...
type: pulse
viz: ring   ← or: line, scale
ambient: on   ← optional, adds subtle animation
```
Body:
```
# Title

- Label | value | --color-accent-1
  Description.
```

**For `layers`:**
```
id: ...
type: layers
shape: stack   ← or: pyramid
```
Body:
```
# Heading

1. Bottom Layer | Description of bottom
2. Middle Layer | Description
3. Top Layer | Description
```
(item 1 = bottom, last item = top)

**For `timeline`:**
```
id: ...
type: timeline
```
Body:
```
# Heading

1. 2022-Q1 | Milestone Label | Brief description of what happened.
2. 2023-03 | Another Milestone | Description.
```
Date formats: `YYYY`, `YYYY-MM`, `YYYY-Qn` (Q1–Q4).

**For `annotate`:**
```
id: ...
type: annotate
image: filename.svg   ← file must be in images/ folder
```
Body:
```
1. 32,45 | Component Name | What it does
2. 55,30 | Another Component | Description
```
Coordinates are percentage positions (0–100, 0=top-left).

**For `spotlight`:**
```
id: ...
type: spotlight
image: photo.jpg
caption: Optional caption
category: CATEGORY
```

**For `blackout`:**
```
id: ...
type: blackout
ambient: on
```
Body: a hint that appears only in presenter view.

**For `tension`:**
```
id: ...
type: tension
```
Body:
```
[before]
# The Old Way
body: How things were — the pain point.

[after]
# The New Way
body: The resolution — what changed.
```

### Transition hints

Add `transition: vanish` to statement or thesis slides immediately before a major reveal. Use sparingly (1–2 slides per deck).

### Mosaic highlights

Add `mosaic-highlight: N` (N = mosaic item number, 1-based) to slides that belong to a particular section, so the mosaic overlay highlights the current topic while the speaker is presenting it.

### Branch wiring

When creating a branch, the branch point slide has multiple `next:` values:

```
id: branch-point
type: hero
next: path-a, path-b, path-c
```

Each path ends at the convergence slide:

```
id: path-a-last-slide
type: numbered
next: convergence-slide
```

The convergence slide is usually a `blackout` or `statement`:

```
id: convergence-slide
type: blackout
next: next-section
```

---

## STEP 4 — Output

Output the following, clearly separated:

### Section 1: CSS theme override (if PPTX had colors, or if the user specified a brand)

```html
<!-- Paste this into <head> in index.html, after the <link> for theme.css -->
<style>
:root {
  --color-primary:      #1a2b4a;   /* from PPTX: dk2 */
  --color-accent-1:     #c8a44a;   /* from PPTX: accent1 */
  --color-accent-2:     #2d6a9f;   /* from PPTX: accent2 */
  --color-accent-3:     #2ecc71;
  --color-accent-4:     #e67e22;
  --color-accent-5:     #9b59b6;
  --color-bg:           #ffffff;   /* from PPTX: lt1 */
  --color-text-heading: #1a1a2e;   /* from PPTX: dk1 */
}
</style>
```

If no color source, omit this section.

### Section 2: Full deck markdown

Output the complete markdown inside a fenced code block:

````
```
[complete deck markdown here]
```
````

### Section 3: Brief handoff note

One short paragraph: what you converted, what YarnCast enhancements you added, and anything the user should manually provide (e.g. image files for `annotate` or `spotlight` slides, icons that don't match the standard set).

---

## Constraints and quality rules

- Every slide **must** have a unique `id` — no duplicates
- Every `next:` reference must point to a slide that exists in the deck
- The graph must be connected — no orphaned slides
- `stepCount` is implicit in the body content (number of numbered items = steps). Make sure step-reveal slides have at least 2 items; if a slide only has 1 item, merge it into a neighboring slide or use `statement` instead.
- Do not invent facts, data, or quotes. If the source doesn't have content for a slide, use honest placeholder text like "[Add your data here]" — never fabricate numbers.
- Keep body text concise. YarnCast slides display at presentation scale; a `statement` should be under 20 words, a `numbered` item label under 6 words with its description under 30 words.
- For `metric` slides: extract the exact figure from the source. Do not round or approximate.
- For PPTX speaker notes: if a slide has notes, use them as the `description` text in numbered/sequence items or as the caption/body in other types. They usually contain the key message the speaker planned to say aloud.

# Feature Spec: Branch Momentum — Remove Auto-Advance, Restore Speaker Control
# Status: APPROVED
# Created: 2026-03-31
# Requested by: User
# Type: Bug Fix

## 1. Goal

The "All paths explored" state on branch overview screens currently strips the speaker of all control: a 1500ms auto-advance timer forcibly navigates away, and the standard advance gesture (Space / Right Arrow) is blocked by an unconditional early return. This fix restores speaker agency by removing the timer and allowing manual advance via keyboard when all branch paths have been visited. The branch overview becomes a deliberate pause point where the speaker decides when to move on — consistent with YarnCast's "Speaker's Instrument" design philosophy.

**Design direction note:** DESIGN_DIRECTION.md line 268 originally specified "auto-advances after 1.5 seconds" and BM-SPEC-4 codified this. This spec supersedes that decision. The auto-advance behavior proved harmful in practice: it removes speaker agency at a moment that should be a point of narrative control. The replacement behavior (manual advance via Space/Right Arrow) preserves the speaker's ability to stay on the "All paths explored" screen as long as needed, then advance when ready.

## 2. User Stories

- As a speaker, I want to stay on the "All paths explored" branch overview for as long as I need, so that I can gather my thoughts, take audience questions, or simply breathe before moving on.
- As a speaker, I want to press Space or Right Arrow to advance from the "All paths explored" state to the convergence slide, so that I control the pacing of my presentation.
- As a speaker, I want to navigate back to a branch overview after advancing past it, and still be able to advance again manually, so that revisiting a branch point does not trap me or auto-navigate me.

## 3. Changes Required

### 3.1 REMOVE: Auto-advance timer in `_displayCurrent`

**File:** `/Users/cloudvane/DEV/yarncast/src/engine.js`
**Location:** Inside `_displayCurrent`, approximately line 102 (within the `if (allVisited)` block)

**Remove this entire block:**

```js
if (allVisited) {
  const convergenceId = YC.engine._findConvergenceSlide(parentId);
  if (convergenceId) {
    YC.engine._autoAdvanceTimer = setTimeout(() => {
      YC.engine.navigateTo(convergenceId);
    }, 1500);
  }
}
```

**Replace with:** Nothing. Delete the block entirely. The `allVisited` condition may still be computed upstream for rendering purposes (the branch renderer uses it to display "All paths explored" text and visited-state visual hierarchy). Only the timer-and-navigate block inside it must be removed.

**Important:** If there is any `clearTimeout(YC.engine._autoAdvanceTimer)` cleanup elsewhere in the engine (e.g., at the top of `_displayCurrent` or in navigation methods), that cleanup code can be removed as well since nothing sets the timer anymore. However, leaving orphaned `clearTimeout` calls is harmless; removing them is a cleanup preference, not a correctness requirement.

### 3.2 CHANGE: `advance()` behavior for branch slides

**File:** `/Users/cloudvane/DEV/yarncast/src/engine.js`
**Location:** Inside `advance()`, approximately line 176

**Current code:**

```js
if (slideId.startsWith('__branch__')) return; // handled by card clicks
```

**Replace with logic equivalent to:**

```js
if (slideId.startsWith('__branch__')) {
  const parentId = slideId.replace('__branch__', '');
  const allVisited = /* use the same logic the renderer uses to determine
                        whether all branch paths from parentId have been visited */;
  if (allVisited) {
    const convergenceId = YC.engine._findConvergenceSlide(parentId);
    if (convergenceId) {
      YC.engine.navigateTo(convergenceId);
    }
    // If no convergence slide exists, do nothing — the speaker
    // can use the Tree overlay (T) or Back to navigate manually.
  }
  return;
  // If NOT allVisited, fall through to return (same as before).
  // Card clicks handle navigation to individual branch paths.
}
```

**Key behavioral details:**

| Condition | Space / Right Arrow behavior |
|---|---|
| On branch screen, NOT all paths visited | Do nothing (return). Card clicks handle navigation. Unchanged from current behavior. |
| On branch screen, all paths visited, convergence slide exists | Navigate to convergence slide. Speaker-initiated, immediate, no timer. |
| On branch screen, all paths visited, NO convergence slide | Do nothing (return). Speaker uses Tree overlay (T) or Back to navigate. |

**The `return` at the end of the `if` block is critical.** In all cases, `advance()` must not fall through to the normal slide-advance logic when on a branch screen. The branch screen is not a content slide and has no "next slide" in the linear sense.

## 4. What Does NOT Change

These behaviors must remain exactly as they are:

1. **Card clicks** on branch screens still navigate to the corresponding branch path. No change.
2. **Visited/unvisited visual state** (checkmark badges, reduced scale/opacity for visited cards, vivid for unvisited) is unchanged. This is handled by the renderer, not the engine.
3. **Branch prompt text** ("Where should we go first?", "We have covered N of total", "All paths explored") is unchanged. The renderer already computes this from visited state.
4. **Back navigation** to and from branch screens is unchanged.
5. **`_findConvergenceSlide()` logic** is unchanged. It is called from a new location (inside `advance()` instead of inside `_displayCurrent`), but the function itself is not modified.
6. **BM-SPEC-5 (keyboard default focus)** is unchanged. When all visited, focus defaults to first card in list.
7. **BM-SPEC-6 (visited branches remain selectable)** is unchanged. The speaker can still click visited cards to re-enter branches.

## 5. Edge Cases and Error Handling

### 5.1 No convergence slide exists and all paths are visited

**Scenario:** All branch paths are terminal (they do not reconverge). `_findConvergenceSlide(parentId)` returns `null` or `undefined`.

**Behavior:** `advance()` does nothing. The speaker remains on the "All paths explored" branch overview. The branch prompt text should read "All paths explored." (without "Moving forward." — per BM-SPEC-4 line 648 of DESIGN_DIRECTION.md). The speaker can:
- Press T to open the Tree overlay and navigate to any slide
- Press Back to return to the previous slide in history
- Click any visited branch card to re-enter it

This is correct and intentional. Auto-advancing to nowhere is worse than not advancing.

### 5.2 Speaker navigates back to branch overview after advancing past it

**Scenario:** Speaker is on "All paths explored" branch overview, presses Space to advance to convergence slide, then presses Back to return to the branch overview.

**Behavior:** The branch overview renders normally in the "All paths explored" state. The speaker can press Space or Right Arrow again to advance to the convergence slide again. There is no timer, no lock-out, and no special "already advanced" state. Every visit to the branch overview in the "all visited" state behaves identically: the speaker can stay as long as they want and advance when ready.

### 5.3 Speaker presses Space/Right Arrow rapidly on "all visited" branch screen

**Scenario:** Speaker presses Space multiple times quickly while on the "all visited" branch overview.

**Behavior:** The first press calls `navigateTo(convergenceId)` and the engine transitions to the convergence slide. Subsequent presses are handled by `advance()` on the convergence slide (normal slide behavior). There is no timer to double-fire, no race condition. This is inherently safe because `navigateTo` is synchronous in its state update — `currentSlideId` changes immediately.

### 5.4 Branch screen with a single path that has been visited

**Scenario:** A branch has only one child path, and it has been visited.

**Behavior:** `allVisited` is true. Space/Right Arrow navigates to the convergence slide if one exists. This is correct — a single-branch "branch" is an edge case in deck authoring, but the behavior is consistent.

### 5.5 Timer fires during navigation transition (race condition — now eliminated)

**Scenario (was possible before, now impossible):** Previously, the timer could fire while the speaker was mid-navigation (e.g., pressing Back simultaneously). 

**Behavior after fix:** No timer exists. This entire class of race conditions is eliminated.

## 6. Business Rules

1. The speaker always controls when to leave the branch overview. No automated navigation from branch screens.
2. Space and Right Arrow on a branch screen only have effect when all branch paths have been visited. When paths remain unvisited, card clicks are the only navigation mechanism.
3. `_findConvergenceSlide()` is the single source of truth for where "advance from completed branch" navigates. If it returns null, advance does nothing.
4. Branch screens are never treated as linear content slides by `advance()`. The early `return` inside the `__branch__` check must be preserved in all code paths.

## 7. DESIGN_DIRECTION.md Update Required

Line 268 of DESIGN_DIRECTION.md currently reads:

```
- All visited: "All paths explored. Moving forward." (auto-advances after 1.5 seconds)
```

This should be updated to:

```
- All visited: "All paths explored." (speaker advances manually with Space/Right Arrow)
```

BM-SPEC-4 (lines 643-652) should be updated to reflect that the speaker manually advances to the convergence slide via Space/Right Arrow, replacing the auto-advance language. The "no convergence" sub-case (lines 647-652) remains accurate and unchanged.

## 8. Out of Scope

- No changes to branch card rendering, visited-state visuals, or prompt text logic
- No changes to `_findConvergenceSlide()` algorithm
- No changes to keyboard focus behavior (BM-SPEC-5) or card selectability (BM-SPEC-6)
- No changes to the audience view of branch screens
- No new UI elements, animations, or visual indicators for the "ready to advance" state
- No changes to the Presenter View's representation of branch screens
- No changes to the Tree overlay (T) behavior

## 9. Acceptance Criteria

- [ ] The auto-advance timer block in `_displayCurrent` is fully removed
- [ ] No `setTimeout` call navigates away from a branch screen anywhere in the engine
- [ ] Pressing Space or Right Arrow on a branch screen where all paths are visited navigates to the convergence slide (when one exists)
- [ ] Pressing Space or Right Arrow on a branch screen where all paths are visited and no convergence slide exists does nothing (speaker remains on branch screen)
- [ ] Pressing Space or Right Arrow on a branch screen where NOT all paths are visited does nothing (unchanged behavior)
- [ ] Card clicks on branch screens continue to navigate to branch paths regardless of visited state
- [ ] Navigating back to a branch overview from the convergence slide shows the "All paths explored" state, and Space/Right Arrow advances to convergence again
- [ ] No timer-related race conditions exist (no `setTimeout` in any branch-screen code path)
- [ ] All existing branch navigation tests continue to pass (with auto-advance assertions updated)
- [ ] DESIGN_DIRECTION.md line 268 and BM-SPEC-4 are updated to reflect manual advance instead of auto-advance

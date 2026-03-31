// engine.js — YC.engine — orchestrates everything

window.YC = window.YC || {};

document.addEventListener('DOMContentLoaded', () => {
  YC.engine.init();
});

YC.engine = {
  graph:              null,
  history:            [],  // Array of { slideId, step }
  thumbnailCache:     null,
  visitedBranches:    null, // Set of 'branchPointId:targetId' strings
  _navigating:        false,
  _branchCards:       null,
  _branchFocusedIdx:  0,
  _branchUpdateFocus: null,

  // ── Init ──────────────────────────────────────────────────────────

  init() {
    const deckEl = document.getElementById('deck');
    if (!deckEl) { YC.engine._fatal('No #deck element found in index.html.'); return; }

    const text = deckEl.textContent;
    if (!text.trim()) { YC.engine._fatal('No slides found. Check your deck content.'); return; }

    const result = YC.parse(text);

    if (result.errors && result.errors.length) {
      YC.engine._fatal(result.errors.join('<br>'));
      return;
    }

    YC.engine.graph = result;
    YC.engine.visitedBranches = new Set();

    // Pre-render thumbnails for tree overlay and branch cards
    YC.engine.thumbnailCache = YC.tree.buildThumbnailCache(result);

    // Render first slide
    const firstSlide = result.slides.get(result.entryId);
    const firstStep  = firstSlide.stepCount > 0 ? 1 : 0;
    YC.engine.history.push({ slideId: result.entryId, step: firstStep });
    YC.engine._displayCurrent({ animate: false });

    // Wire inputs
    YC.engine._wireInputs();
  },

  // ── Current state ─────────────────────────────────────────────────

  _current() {
    return YC.engine.history[YC.engine.history.length - 1];
  },

  _currentSlide() {
    const { slideId } = YC.engine._current();
    if (slideId.startsWith('__branch__')) return null;
    return YC.engine.graph.slides.get(slideId);
  },

  // ── Display ───────────────────────────────────────────────────────

  _displayCurrent({ animate, direction }) {
    const container = document.getElementById('slide-container');
    const { slideId, step } = YC.engine._current();
    const graph = YC.engine.graph;

    let slideEl;

    if (slideId.startsWith('__branch__')) {
      const parentId = slideId.slice('__branch__'.length);
      const parentSlide = graph.slides.get(parentId);
      slideEl = YC.renderers.branch(parentSlide, graph, YC.engine.thumbnailCache, 0);
      YC.engine._bindBranchCards(slideEl, parentSlide);
    } else {
      const slide = graph.slides.get(slideId);
      if (!slide) { YC.engine._fatal(`Slide "${slideId}" not found.`); return; }
      slideEl = YC.renderers.render(slide, step);
    }

    if (animate && direction) {
      YC.animate.push(container, slideEl, direction);
    } else {
      // Replace without animation (uses first-appear fade-in)
      const existing = container.querySelector('.slide-pane.active');
      if (existing) existing.remove();
      const pane = document.createElement('div');
      pane.className = 'slide-pane active first-appear';
      pane.appendChild(slideEl);
      container.appendChild(pane);
      pane.addEventListener('animationend', () => pane.classList.remove('first-appear'), { once: true });
    }
  },

  // ── Navigation ────────────────────────────────────────────────────

  async advance() {
    if (YC.engine._navigating) return;
    YC.engine._navigating = true;
    try {
      const { slideId, step } = YC.engine._current();

      if (slideId.startsWith('__branch__')) return; // handled by card clicks

      const slide = YC.engine.graph.slides.get(slideId);
      if (!slide) return;

      // Step reveal: advance to next step within the same slide
      if (slide.stepCount > 0 && step < slide.stepCount) {
        const newStep = step + 1;
        YC.engine.history.push({ slideId, step: newStep });
        const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
        const slideEl = pane?.querySelector('.slide');
        if (slideEl) {
          if (slide.type === 'bar-chart') {
            await YC.animate.barGrow(slideEl, slide, newStep);
          } else if (slide.type === 'numbered' || slide.type === 'icon-bullets') {
            await YC.animate.morph(slideEl, slide, newStep);
          }
        }
        return;
      }

      // ── Branch re-entry check ──────────────────────────────────────
      // Before following next, check if we're at the end of a branch subtree
      // and unvisited sibling branches remain.
      const next = slide.next;
      const branchPointId = YC.engine._activeBranchPointId();

      if (branchPointId) {
        const branchPathEnded = YC.engine._isBranchPathEnded(slide, branchPointId);
        if (branchPathEnded) {
          const branchPointSlide = YC.engine.graph.slides.get(branchPointId);
          const hasUnvisited = branchPointSlide.next.some(
            targetId => !YC.engine.visitedBranches.has(branchPointId + ':' + targetId)
          );
          if (hasUnvisited) {
            // Bounce back to the branch selection screen
            YC.engine.history.push({ slideId: '__branch__' + branchPointId, step: 0 });
            YC.engine._displayCurrent({ animate: true, direction: 'back' });
            return;
          }
        }
      }

      // Normal navigation
      if (next.length === 0) return; // terminal

      if (next.length === 1) {
        const target = YC.engine.graph.slides.get(next[0]);
        const firstStep = target?.stepCount > 0 ? 1 : 0;
        YC.engine.history.push({ slideId: next[0], step: firstStep });
      } else {
        YC.engine.history.push({ slideId: '__branch__' + slideId, step: 0 });
      }
      YC.engine._displayCurrent({ animate: true, direction: 'forward' });
    } finally {
      YC.engine._navigating = false;
    }
  },

  async back() {
    if (YC.engine._navigating) return;
    if (YC.engine.history.length <= 1) return;
    YC.engine._navigating = true;
    try {
      const prevState = YC.engine._current();
      YC.engine.history.pop();
      const newState = YC.engine._current();

      // Morph-back: if same slide, same type, going back one step
      if (
        prevState.slideId === newState.slideId &&
        !prevState.slideId.startsWith('__branch__') &&
        newState.step === prevState.step - 1
      ) {
        const slide = YC.engine.graph.slides.get(prevState.slideId);
        if (slide && (slide.type === 'numbered' || slide.type === 'icon-bullets')) {
          const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
          const slideEl = pane?.querySelector('.slide');
          if (slideEl) {
            await YC.animate.morphBack(slideEl, slide, newState.step);
            return;
          }
        }
        if (slide && slide.type === 'bar-chart') {
          const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
          const slideEl = pane?.querySelector('.slide');
          if (slideEl) {
            await YC.animate.barShrink(slideEl, slide, newState.step);
            return;
          }
        }
      }

      YC.engine._displayCurrent({ animate: true, direction: 'back' });
    } finally {
      YC.engine._navigating = false;
    }
  },

  async navigateTo(targetId, options) {
    if (YC.engine._navigating) return;
    YC.engine._navigating = true;
    try {
      const target = YC.engine.graph.slides.get(targetId);
      if (!target) return;
      const firstStep = target.stepCount > 0 ? 1 : 0;
      YC.engine.history.push({ slideId: targetId, step: firstStep });
      const fromTree = options && options.fromTree;
      YC.engine._displayCurrent({ animate: !fromTree, direction: 'forward' });
    } finally {
      YC.engine._navigating = false;
    }
  },

  // ── Branch re-entry helpers ───────────────────────────────────────

  // Returns the branch point ID of the most recent __branch__ in history, or null.
  _activeBranchPointId() {
    for (let i = YC.engine.history.length - 1; i >= 0; i--) {
      const { slideId } = YC.engine.history[i];
      if (slideId.startsWith('__branch__')) {
        return slideId.slice('__branch__'.length);
      }
    }
    return null;
  },

  // Returns true if advancing from `slide` would exit the branch subtree rooted
  // at `branchPointId` — either by reaching the convergence slide or a terminal.
  _isBranchPathEnded(slide, branchPointId) {
    const next = slide.next;
    if (next.length === 0) return true; // terminal
    if (next.length !== 1) return false; // multi-next: it's a new branch point, not an exit
    const convergenceId = YC.engine._findConvergenceSlide(branchPointId);
    if (convergenceId && next[0] === convergenceId) return true;
    return false;
  },

  // Finds the first slide ID reachable from 2+ branch targets via single-next chains.
  _findConvergenceSlide(branchPointId) {
    const branchPointSlide = YC.engine.graph.slides.get(branchPointId);
    if (!branchPointSlide || branchPointSlide.next.length < 2) return null;

    const targets = branchPointSlide.next;

    // Build one chain set per target (walk single-next paths)
    const chainSets = targets.map(targetId => {
      const chain = new Set();
      let currentId = targetId;
      const visited = new Set();
      while (currentId) {
        if (visited.has(currentId)) break; // cycle protection
        visited.add(currentId);
        chain.add(currentId);
        const s = YC.engine.graph.slides.get(currentId);
        if (!s || s.next.length !== 1) break;
        currentId = s.next[0];
      }
      // Include the final slide if the walk stopped at a node not yet in chain
      if (currentId && !chain.has(currentId)) chain.add(currentId);
      return chain;
    });

    // Count how many chains contain each slide ID
    const counts = new Map();
    for (const chain of chainSets) {
      for (const id of chain) {
        counts.set(id, (counts.get(id) || 0) + 1);
      }
    }

    // Walk outward from targets simultaneously (BFS order) to find nearest convergence
    const queues = targets.map(t => [t]);
    const seen   = new Set();
    while (queues.some(q => q.length > 0)) {
      for (const queue of queues) {
        if (queue.length === 0) continue;
        const currentId = queue.shift();
        if (seen.has(currentId) && (counts.get(currentId) || 0) >= 2) {
          return currentId;
        }
        seen.add(currentId);
        const s = YC.engine.graph.slides.get(currentId);
        if (s && s.next.length === 1) queue.push(s.next[0]);
      }
    }

    return null;
  },

  // ── Branch card binding ───────────────────────────────────────────

  _bindBranchCards(slideEl, parentSlide) {
    let focusedIdx = 0;
    const cards = slideEl.querySelectorAll('.branch-card');

    const updateFocus = () => {
      cards.forEach((c, i) => c.classList.toggle('focused', i === focusedIdx));
    };
    updateFocus();

    cards.forEach(card => {
      card.addEventListener('click', () => {
        YC.engine.visitedBranches.add(parentSlide.id + ':' + card.dataset.targetId);
        YC.engine.navigateTo(card.dataset.targetId);
      });
    });

    // Store refs for keyboard access
    slideEl.dataset.branchParentId = parentSlide.id;
    YC.engine._branchFocusedIdx = focusedIdx;
    YC.engine._branchCards = cards;
    YC.engine._branchUpdateFocus = updateFocus;
  },

  // ── Inputs ────────────────────────────────────────────────────────

  _wireInputs() {
    const container = document.getElementById('slide-container');

    // Click anywhere on slide (except buttons/interactive)
    container.addEventListener('click', e => {
      if (e.target.closest('.branch-card, #btn-tree, button')) return;
      YC.engine.advance();
    });

    // Keyboard
    document.addEventListener('keydown', e => {
      const isBranch = YC.engine._isBranchScreen();
      switch (e.key) {
        case ' ':
          e.preventDefault();
          isBranch ? YC.engine._branchSelectFocused() : YC.engine.advance();
          break;
        case 'ArrowRight':
          e.preventDefault();
          isBranch ? YC.engine._branchMoveFocus(1) : YC.engine.advance();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          isBranch ? YC.engine._branchMoveFocus(-1) : YC.engine.back();
          break;
        case 'Escape':
          YC.tree.close();
          break;
        case 'Enter':
          if (isBranch) YC.engine._branchSelectFocused();
          break;
        case 't':
        case 'T':
          YC.tree.open(
            YC.engine.graph,
            YC.engine._current().slideId,
            YC.engine.thumbnailCache,
            (id, opts) => YC.engine.navigateTo(id, opts)
          );
          break;
      }
    });

    // Tree button
    const btnTree = document.getElementById('btn-tree');
    if (btnTree) {
      btnTree.addEventListener('click', e => {
        e.stopPropagation();
        YC.tree.open(
          YC.engine.graph,
          YC.engine._current().slideId,
          YC.engine.thumbnailCache,
          (id, opts) => YC.engine.navigateTo(id, opts)
        );
      });
    }

    // Tree close button
    const btnClose = document.getElementById('btn-tree-close');
    if (btnClose) {
      btnClose.addEventListener('click', () => YC.tree.close());
    }
  },

  _isBranchScreen() {
    const { slideId } = YC.engine._current();
    return slideId.startsWith('__branch__');
  },

  _branchMoveFocus(delta) {
    if (!YC.engine._branchCards) return;
    const n = YC.engine._branchCards.length;
    YC.engine._branchFocusedIdx = (YC.engine._branchFocusedIdx + delta + n) % n;
    YC.engine._branchCards.forEach((c, i) => c.classList.toggle('focused', i === YC.engine._branchFocusedIdx));
  },

  _branchSelectFocused() {
    if (!YC.engine._branchCards) return;
    const card = YC.engine._branchCards[YC.engine._branchFocusedIdx];
    if (!card) return;
    const branchSlideId = YC.engine._current().slideId;
    const parentId = branchSlideId.slice('__branch__'.length);
    YC.engine.visitedBranches.add(parentId + ':' + card.dataset.targetId);
    YC.engine.navigateTo(card.dataset.targetId);
  },

  // ── Error display ─────────────────────────────────────────────────

  _fatal(message) {
    const container = document.getElementById('slide-container') || document.body;
    container.innerHTML = `
      <div class="slide slide-error">
        <h1>YarnCast Error</h1>
        <p>${message}</p>
      </div>`;
  },
};

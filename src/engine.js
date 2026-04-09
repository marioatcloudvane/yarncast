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
  reducedMotion:      false,
  _autoAdvanceTimer:  null,
  _presenterControlled: false,

  // ── Init ──────────────────────────────────────────────────────────

  async init() {
    const deckEl = document.getElementById('deck');
    if (!deckEl) { YC.engine._fatal('No #deck element found in index.html.'); return; }

    const text = deckEl.textContent;
    if (!text.trim()) { YC.engine._fatal('No slides found. Check your deck content.'); return; }

    // Check reduced motion
    YC.engine.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => {
      YC.engine.reducedMotion = e.matches;
    });

    const result = YC.parse(text);

    if (result.errors && result.errors.length) {
      YC.engine._fatal(result.errors.join('<br>'));
      return;
    }

    YC.engine.graph = result;
    YC.engine.visitedBranches = new Set();

    // Preload SVG files for svg-reveal slides
    await YC.svgReveal.preload(result);

    // Detect presenter mode
    const isPresenter = new URLSearchParams(window.location.search).has('presenter');
    if (isPresenter && YC.presenter) {
      YC.presenter._initPresenterView(result);
      return;
    }

    // Pre-render thumbnails for tree overlay and branch cards
    YC.engine.thumbnailCache = YC.tree.buildThumbnailCache(result);

    // Render first slide
    const firstSlide = result.slides.get(result.entryId);
    const firstStep  = firstSlide.stepCount > 0 ? 1 : 0;
    YC.engine.history.push({ slideId: result.entryId, step: firstStep });
    YC.engine._displayCurrent({ animate: false });

    // Wire inputs
    YC.engine._wireInputs();

    // Init presenter channel
    if (YC.presenter) YC.presenter._initChannel(result);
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

    // Stop any ambient animations on outgoing slide
    YC.ambient.stop();

    let slideEl;
    let currentSlide = null;

    if (slideId.startsWith('__branch__')) {
      const parentId = slideId.slice('__branch__'.length);
      const parentSlide = graph.slides.get(parentId);
      // Pass null so renderer computes default focus (first unvisited)
      slideEl = YC.renderers.branch(parentSlide, graph, YC.engine.thumbnailCache, null);
      YC.engine._bindBranchCards(slideEl, parentSlide);

      // No auto-advance: speaker controls when to leave the branch overview
    } else {
      currentSlide = graph.slides.get(slideId);
      if (!currentSlide) { YC.engine._fatal(`Slide "${slideId}" not found.`); return; }
      slideEl = YC.renderers.render(currentSlide, step);
    }

    const useVanish = animate && direction === 'forward' && currentSlide && currentSlide.data && currentSlide.data.transition === 'vanish';

    const afterInsert = () => {
      // Start metric count-up if applicable
      if (currentSlide && currentSlide.type === 'metric') {
        const pane = container.querySelector('.slide-pane.active');
        const metricEl = pane && pane.querySelector('.slide-metric');
        if (metricEl) {
          YC.animate.metricCountUp(metricEl, currentSlide.data);
        }
      }
      // Start ambient if applicable
      if (currentSlide) {
        const pane = container.querySelector('.slide-pane.active');
        const sl = pane && pane.querySelector('.slide');
        if (sl) YC.ambient.start(sl, currentSlide);
      }
      // Broadcast to presenter
      if (YC.presenter) YC.presenter._broadcast({ type: 'state', slideId, step, history: YC.engine.history });
    };

    if (useVanish) {
      // Dismiss focus/mosaic instantly before vanish
      YC.focus._dismissInstant();
      YC.mosaic._dismissInstant();
      YC.animate.vanish(container, slideEl, direction).then(afterInsert);
    } else if (animate && direction) {
      YC.animate.push(container, slideEl, direction).then(afterInsert);
    } else {
      // Replace without animation (uses first-appear fade-in)
      const existing = container.querySelector('.slide-pane.active');
      if (existing) existing.remove();
      const pane = document.createElement('div');
      pane.className = 'slide-pane active first-appear';
      pane.appendChild(slideEl);
      container.appendChild(pane);
      pane.addEventListener('animationend', () => pane.classList.remove('first-appear'), { once: true });
      afterInsert();
    }
  },

  // ── Navigation ────────────────────────────────────────────────────

  async advance() {
    if (YC.engine._navigating) return;
    if (YC.engine._presenterControlled) return;

    // Dismiss focus/mosaic on navigation
    YC.focus.dismiss();
    YC.mosaic.dismiss();
    if (YC.engine._autoAdvanceTimer) { clearTimeout(YC.engine._autoAdvanceTimer); YC.engine._autoAdvanceTimer = null; }

    YC.engine._navigating = true;
    try {
      const { slideId, step } = YC.engine._current();

      if (slideId.startsWith('__branch__')) {
        const parentId = slideId.slice('__branch__'.length);
        const parentSlide = YC.engine.graph.slides.get(parentId);
        const visitedSet = YC.engine.visitedBranches;
        const allVisited = parentSlide && parentSlide.next.every(id => visitedSet.has(parentId + ':' + id));
        if (allVisited) {
          const convergenceId = YC.engine._findConvergenceSlide(parentId);
          if (convergenceId) YC.engine.navigateTo(convergenceId);
        }
        return; // card clicks handle navigation when paths remain unvisited
      }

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
          } else if (slide.type === 'tension') {
            await YC.animate.tensionReveal(slideEl, slide, newStep);
          } else if (slide.type === 'pulse') {
            await YC.animate.pulseReveal(slideEl, slide, newStep);
          } else if (slide.type === 'sequence') {
            await YC.animate.sequenceMorph(slideEl, slide, newStep);
          } else if (slide.type === 'mosaic-reveal') {
            await YC.animate.mosaicReveal(slideEl, slide, newStep);
          } else if (slide.type === 'layers') {
            await YC.animate.layersReveal(slideEl, slide, newStep);
          } else if (slide.type === 'timeline') {
            await YC.animate.timelineReveal(slideEl, slide, newStep);
          } else if (slide.type === 'annotate') {
            await YC.animate.annotateReveal(slideEl, slide, newStep);
          } else if (slide.type === 'svg-reveal') {
            await YC.animate.svgRevealStep(slideEl, slide, newStep);
          }
        }
        if (YC.presenter) YC.presenter._broadcast({ type: 'state', slideId, step: newStep, history: YC.engine.history });
        return;
      }

      // ── Branch re-entry check ──────────────────────────────────────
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
    if (YC.engine._presenterControlled) return;
    if (YC.engine.history.length <= 1) return;

    YC.focus.dismiss();
    YC.mosaic.dismiss();
    if (YC.engine._autoAdvanceTimer) { clearTimeout(YC.engine._autoAdvanceTimer); YC.engine._autoAdvanceTimer = null; }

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
        if (slide && slide.type === 'tension') {
          const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
          const slideEl = pane?.querySelector('.slide');
          if (slideEl) {
            await YC.animate.tensionRevealBack(slideEl, slide, newState.step);
            return;
          }
        }
        if (slide && slide.type === 'pulse') {
          const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
          const slideEl = pane?.querySelector('.slide');
          if (slideEl) {
            await YC.animate.pulseRevealBack(slideEl, slide, newState.step);
            return;
          }
        }
        if (slide && slide.type === 'sequence') {
          const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
          const slideEl = pane?.querySelector('.slide');
          if (slideEl) {
            await YC.animate.sequenceMorphBack(slideEl, slide, newState.step);
            return;
          }
        }
        if (slide && slide.type === 'mosaic-reveal') {
          const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
          const slideEl = pane?.querySelector('.slide');
          if (slideEl) {
            await YC.animate.mosaicRevealBack(slideEl, slide, newState.step);
            return;
          }
        }
        if (slide && slide.type === 'layers') {
          const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
          const slideEl = pane?.querySelector('.slide');
          if (slideEl) {
            await YC.animate.layersRevealBack(slideEl, slide, newState.step);
            return;
          }
        }
        if (slide && slide.type === 'timeline') {
          const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
          const slideEl = pane?.querySelector('.slide');
          if (slideEl) {
            await YC.animate.timelineRevealBack(slideEl, slide, newState.step);
            return;
          }
        }
        if (slide && slide.type === 'annotate') {
          const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
          const slideEl = pane?.querySelector('.slide');
          if (slideEl) {
            await YC.animate.annotateRevealBack(slideEl, slide, newState.step);
            return;
          }
        }
        if (slide && slide.type === 'svg-reveal') {
          const pane = document.getElementById('slide-container').querySelector('.slide-pane.active');
          const slideEl = pane?.querySelector('.slide');
          if (slideEl) {
            await YC.animate.svgRevealStepBack(slideEl, slide, newState.step);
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
    YC.focus.dismiss();
    YC.mosaic.dismiss();
    if (YC.engine._autoAdvanceTimer) { clearTimeout(YC.engine._autoAdvanceTimer); YC.engine._autoAdvanceTimer = null; }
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
    const cards = slideEl.querySelectorAll('.branch-card');

    // Determine initial focused index from DOM (renderer set .focused on the right card)
    let focusedIdx = 0;
    cards.forEach((c, i) => { if (c.classList.contains('focused')) focusedIdx = i; });

    const updateFocus = () => {
      cards.forEach((c, i) => c.classList.toggle('focused', i === focusedIdx));
    };

    cards.forEach(card => {
      card.addEventListener('click', () => {
        if (YC.engine._presenterControlled) return;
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
      // Focus mode: handle click as focus placement
      if (YC.focus._active) {
        YC.focus._handleClick(e);
        return;
      }
      if (YC.engine._presenterControlled) return;
      YC.engine.advance();
    });

    // Keyboard
    document.addEventListener('keydown', e => {
      const isBranch = YC.engine._isBranchScreen();

      // Mosaic overlay captures arrow keys and certain keys
      if (YC.mosaic._active) {
        switch (e.key) {
          case 'ArrowRight':
            e.preventDefault();
            YC.mosaic._cycleHighlight(1);
            return;
          case 'ArrowLeft':
            e.preventDefault();
            YC.mosaic._cycleHighlight(-1);
            return;
          case 'Escape':
          case 'm': case 'M':
            e.preventDefault();
            YC.mosaic.dismiss();
            return;
          default:
            // Any other key (space, etc): dismiss mosaic
            if (e.key === ' ') { e.preventDefault(); YC.mosaic.dismiss(); }
            return;
        }
      }

      switch (e.key) {
        case ' ':
          e.preventDefault();
          if (isBranch) { YC.engine._branchSelectFocused(); }
          else { YC.focus.dismiss(); YC.engine.advance(); }
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (isBranch) { YC.engine._branchMoveFocus(1); }
          else { YC.focus.dismiss(); YC.engine.advance(); }
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (isBranch) { YC.engine._branchMoveFocus(-1); }
          else { YC.focus.dismiss(); YC.engine.back(); }
          break;
        case 'Escape':
          YC.tree.close();
          YC.focus.dismiss();
          YC.mosaic.dismiss();
          break;
        case 'Enter':
          if (isBranch) YC.engine._branchSelectFocused();
          break;
        case 't': case 'T':
          YC.tree.open(
            YC.engine.graph,
            YC.engine._current().slideId,
            YC.engine.thumbnailCache,
            (id, opts) => YC.engine.navigateTo(id, opts)
          );
          break;
        case 'p': case 'P':
          if (YC.presenter) YC.presenter.open();
          break;
        case 'f': case 'F': {
          const slide = YC.engine._currentSlide();
          if (!slide || slide.type === 'blackout' || YC.engine._isBranchScreen()) break;
          YC.focus.toggle();
          break;
        }
        case 'm': case 'M':
          YC.mosaic.toggle();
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

// ── Ambient Progression ────────────────────────────────────────────

YC.ambient = {
  _slideEl: null,
  _slide:   null,
  _paused:  false,

  start(slideEl, slide) {
    YC.ambient.stop();
    if (YC.engine.reducedMotion) return;
    if (!slide || !['metric', 'pulse', 'blackout'].includes(slide.type)) return;
    if (slide.data && slide.data.ambient === false) return;

    YC.ambient._slideEl = slideEl;
    YC.ambient._slide   = slide;

    if (slide.type === 'blackout') {
      const hint = slideEl.querySelector('.blackout-hint');
      if (hint) hint.classList.add('running');
    } else if (slide.type === 'metric') {
      const overlay = slideEl.querySelector('.metric-ambient');
      if (overlay) overlay.classList.add('running');
    }
    // pulse ambient: subtle (currently CSS-only via class)
  },

  stop() {
    if (!YC.ambient._slideEl) return;
    const slideEl = YC.ambient._slideEl;
    const hint = slideEl.querySelector('.blackout-hint');
    if (hint) hint.classList.remove('running');
    const overlay = slideEl.querySelector('.metric-ambient');
    if (overlay) overlay.classList.remove('running');
    YC.ambient._slideEl = null;
    YC.ambient._slide   = null;
  },

  pause() {
    if (!YC.ambient._slideEl || YC.ambient._paused) return;
    YC.ambient._paused = true;
    const slideEl = YC.ambient._slideEl;
    const hint = slideEl.querySelector('.blackout-hint');
    if (hint) hint.style.animationPlayState = 'paused';
    const overlay = slideEl.querySelector('.metric-ambient');
    if (overlay) overlay.style.animationPlayState = 'paused';
  },

  resume() {
    if (!YC.ambient._slideEl || !YC.ambient._paused) return;
    YC.ambient._paused = false;
    const slideEl = YC.ambient._slideEl;
    const hint = slideEl.querySelector('.blackout-hint');
    if (hint) hint.style.animationPlayState = '';
    const overlay = slideEl.querySelector('.metric-ambient');
    if (overlay) overlay.style.animationPlayState = '';
  }
};

// ── Focus Mode ─────────────────────────────────────────────────────

YC.focus = {
  _active: false,

  toggle() {
    if (YC.focus._active) {
      YC.focus.dismiss();
    } else {
      // Dismiss mosaic first
      YC.mosaic._dismissInstant();
      YC.focus._active = true;
      const overlay = document.getElementById('focus-overlay');
      if (overlay) {
        overlay.style.background = 'radial-gradient(circle at 50% 50%, transparent 14%, rgba(0,0,0,0.5) 18%)';
        overlay.classList.add('active');
        overlay.style.pointerEvents = 'all';
        // Wait for click to place focus point
      }
      YC.ambient.pause();
    }
  },

  _handleClick(e) {
    if (!YC.focus._active) return;
    const container = document.getElementById('slide-container');
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width * 100).toFixed(1);
    const y = ((e.clientY - rect.top)  / rect.height * 100).toFixed(1);

    const overlay = document.getElementById('focus-overlay');
    if (overlay) {
      overlay.style.transition = 'background 0.2s ease-out';
      overlay.style.background = `radial-gradient(circle at ${x}% ${y}%, transparent 14%, rgba(0,0,0,0.5) 18%)`;
    }
  },

  dismiss() {
    if (!YC.focus._active) return;
    YC.focus._active = false;
    const overlay = document.getElementById('focus-overlay');
    if (overlay) {
      overlay.classList.remove('active');
      overlay.style.pointerEvents = '';
      overlay.style.background = '';
    }
    YC.ambient.resume();
  },

  _dismissInstant() {
    if (!YC.focus._active) return;
    YC.focus._active = false;
    const overlay = document.getElementById('focus-overlay');
    if (overlay) {
      overlay.style.transition = 'none';
      overlay.classList.remove('active');
      overlay.style.pointerEvents = '';
      overlay.style.background = '';
      // Re-enable transition on next frame
      requestAnimationFrame(() => { if (overlay) overlay.style.transition = ''; });
    }
    YC.ambient.resume();
  }
};

// ── Mosaic Overlay ─────────────────────────────────────────────────

YC.mosaic = {
  _active:    false,
  _highlight: 0,   // 1-based, 0 = none
  _cells:     null,

  toggle() {
    if (YC.mosaic._active) {
      YC.mosaic.dismiss();
    } else {
      YC.mosaic.open();
    }
  },

  open() {
    const graph = YC.engine.graph;
    if (!graph || !graph.preamble || !graph.preamble.mosaic) return; // no mosaic defined

    // Dismiss focus first
    YC.focus._dismissInstant();
    YC.mosaic._active = true;

    // Determine initial highlight from current slide
    const currentSlide = YC.engine._currentSlide();
    YC.mosaic._highlight = (currentSlide && currentSlide.data && currentSlide.data.mosaicHighlight) || 0;

    // Build grid cells
    YC.mosaic._buildCells(graph.preamble.mosaic);
    YC.mosaic._updateHighlight();

    const overlay = document.getElementById('mosaic-overlay');
    if (overlay) overlay.classList.add('visible');

    YC.ambient.pause();
  },

  _buildCells(items) {
    const grid = document.getElementById('mosaic-grid');
    if (!grid) return;
    grid.innerHTML = '';
    YC.mosaic._cells = null;
    items.forEach((item, i) => {
      const cell = document.createElement('div');
      cell.className = 'mosaic-cell';
      cell.dataset.idx = i + 1; // 1-based

      const num = document.createElement('div');
      num.className = 'mosaic-cell-num';
      num.textContent = i + 1;
      cell.appendChild(num);

      const img = document.createElement('img');
      img.src = './icons/' + item.icon;
      img.alt = item.label || '';
      img.onerror = function() { this.style.display = 'none'; };
      cell.appendChild(img);

      const label = document.createElement('div');
      label.className = 'mosaic-cell-label';
      label.textContent = item.label;
      cell.appendChild(label);

      grid.appendChild(cell);
    });
    YC.mosaic._cells = [...grid.querySelectorAll('.mosaic-cell')];
  },

  _updateHighlight() {
    const cells = YC.mosaic._cells;
    if (!cells) return;
    const h = YC.mosaic._highlight;
    cells.forEach(cell => {
      const idx = parseInt(cell.dataset.idx, 10);
      cell.classList.toggle('highlighted', idx === h);
      cell.classList.toggle('dimmed', h > 0 && idx !== h);
    });
  },

  _cycleHighlight(delta) {
    const cells = YC.mosaic._cells;
    if (!cells) return;
    const total = cells.length;
    if (total === 0) return;
    if (YC.mosaic._highlight === 0) {
      YC.mosaic._highlight = delta > 0 ? 1 : total;
    } else {
      YC.mosaic._highlight = ((YC.mosaic._highlight - 1 + delta + total) % total) + 1;
    }
    YC.mosaic._updateHighlight();
  },

  dismiss() {
    if (!YC.mosaic._active) return;
    YC.mosaic._active = false;
    YC.mosaic._highlight = 0;
    const overlay = document.getElementById('mosaic-overlay');
    if (overlay) overlay.classList.remove('visible');
    YC.ambient.resume();
  },

  _dismissInstant() {
    if (!YC.mosaic._active) return;
    YC.mosaic._active = false;
    YC.mosaic._highlight = 0;
    const overlay = document.getElementById('mosaic-overlay');
    if (overlay) {
      overlay.style.transition = 'none';
      overlay.classList.remove('visible');
      requestAnimationFrame(() => { if (overlay) overlay.style.transition = ''; });
    }
    YC.ambient.resume();
  }
};

// ── SVG Reveal Infrastructure ─────────────────────────────────────

YC.svgReveal = {

  async preload(graph) {
    const svgSlides = [];
    for (const [, slide] of graph.slides) {
      if (slide.type === 'svg-reveal' && slide.data.svg) {
        svgSlides.push(slide);
      }
    }

    if (svgSlides.length === 0) return;

    const results = await Promise.allSettled(
      svgSlides.map(slide =>
        fetch('./images/' + slide.data.svg).then(r => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.text();
        })
      )
    );

    results.forEach((result, i) => {
      const slide = svgSlides[i];
      if (result.status === 'fulfilled') {
        const svgText = result.value;
        slide.data.svgContent = svgText;

        const parser = new DOMParser();
        const doc = parser.parseFromString(svgText, 'image/svg+xml');
        const uniqueSteps = new Set();
        doc.querySelectorAll('[data-step]').forEach(el => {
          const v = parseInt(el.getAttribute('data-step'), 10);
          if (!isNaN(v) && v > 0) uniqueSteps.add(v);
        });
        const sorted = [...uniqueSteps].sort((a, b) => a - b);
        slide.data.stepValues = sorted;
        slide.stepCount = sorted.length;
      } else {
        console.warn(`[YarnCast] Svg-reveal "${slide.id}": failed to load "${slide.data.svg}". ${result.reason?.message || result.reason}`);
        slide.data.svgContent = null;
        slide.data.stepValues = [];
        slide.stepCount = 0;
      }
    });
  },

  _updateDots(slideEl, slide, step) {
    const dots    = slideEl.querySelector('.dot-indicator');
    const newDots = YC.renderers.dotIndicator(slide.stepCount, step);
    if (dots && newDots)  dots.replaceWith(newDots);
    else if (dots)        dots.remove();
    else if (newDots)     slideEl.appendChild(newDots);
  },
};

// animator.js — YC.animate.* — all transition and animation logic

window.YC = window.YC || {};
YC.animate = {};

// ── Push / Slide transition ────────────────────────────────────────

/**
 * Transition from current slide to next slide with a push animation.
 * @param {HTMLElement} container - the #slide-container element
 * @param {HTMLElement} incoming  - new slide DOM (not yet in container)
 * @param {'forward'|'back'} direction
 * @returns {Promise} resolves when animation is complete
 */
YC.animate.push = function(container, incoming, direction) {
  return new Promise(resolve => {
    const outgoing = container.querySelector('.slide-pane.active');

    // Wrap incoming in a pane
    const inPane = document.createElement('div');
    inPane.className = 'slide-pane';
    inPane.appendChild(incoming);
    container.appendChild(inPane);

    if (!outgoing) {
      // First slide — just fade in
      inPane.classList.add('first-appear');
      inPane.classList.add('active');
      inPane.addEventListener('animationend', () => {
        inPane.classList.remove('first-appear');
        resolve();
      }, { once: true });
      setTimeout(resolve, 500); // safety fallback
      return;
    }

    const outClass = direction === 'forward' ? 'transitioning-out-left'  : 'transitioning-out-right';
    const inClass  = direction === 'forward' ? 'transitioning-in-right'  : 'transitioning-in-left';

    outgoing.classList.add(outClass);
    inPane.classList.add(inClass);

    let done = 0;
    const finish = () => {
      done++;
      if (done < 2) return;
      outgoing.remove();
      inPane.classList.remove(inClass);
      inPane.classList.add('active');
      resolve();
    };

    outgoing.addEventListener('animationend', finish, { once: true });
    inPane.addEventListener('animationend', finish, { once: true });

    // Safety fallback
    setTimeout(finish, 500);
  });
};

// ── Morph animation (FLIP) ─────────────────────────────────────────

/**
 * Animate a numbered or icon-bullets slide from one step to the next.
 * Reads current positions (FLIP First), updates DOM to new step (Flip Last),
 * inverts transforms, then releases to play.
 *
 * @param {HTMLElement} slideEl   - the existing .slide element in the DOM
 * @param {object} slide          - SlideData
 * @param {number} newStep        - new step to animate to
 */
YC.animate.morph = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const row = slideEl.querySelector('.items-row');
    if (!row) { resolve(); return; }

    // ── FIRST: record current positions ──
    const existingCells = [...row.querySelectorAll('.item-cell')];
    const firstRects = existingCells.map(c => c.getBoundingClientRect());

    // ── Update circles' active/inactive state ──
    existingCells.forEach((cell, i) => {
      const circle = cell.querySelector('.num-circle, .icon-circle');
      const badge  = cell.querySelector('.icon-badge');
      const isNowActive = i === newStep - 1;
      if (circle) {
        circle.classList.toggle('active',   isNowActive);
        circle.classList.toggle('inactive', !isNowActive);
      }
      if (badge) {
        badge.classList.toggle('active', isNowActive);
      }
    });

    // ── Add new item ──
    const items = slide.data.items;
    const newItem = items[newStep - 1];
    const newCell = document.createElement('div');
    newCell.className = 'item-cell';
    newCell.dataset.idx = newStep - 1;
    newCell.style.transform = 'scale(0)';
    newCell.style.opacity = '0';

    if (slide.type === 'numbered') {
      const circle = document.createElement('div');
      circle.className = 'num-circle active';
      circle.textContent = newStep;
      newCell.appendChild(circle);
      if (newItem.label) {
        const lbl = document.createElement('div');
        lbl.className = 'item-label';
        lbl.textContent = newItem.label;
        newCell.appendChild(lbl);
      }
    } else {
      // icon-bullets
      const circle = document.createElement('div');
      circle.className = 'icon-circle active';
      if (newItem.icon) {
        const img = document.createElement('img');
        img.src = './icons/' + newItem.icon;
        img.alt = newItem.label || '';
        img.onerror = function() {
          this.replaceWith(Object.assign(document.createElement('span'), { textContent: '?', style: 'font-size:1.5em;font-weight:700;' }));
        };
        img.style.filter = 'brightness(0) invert(1)';
        circle.appendChild(img);
      }
      newCell.appendChild(circle);
      const badge = document.createElement('div');
      badge.className = 'icon-badge active';
      badge.textContent = newStep;
      newCell.appendChild(badge);
      if (newItem.label) {
        const lbl = document.createElement('div');
        lbl.className = 'item-label';
        lbl.textContent = newItem.label;
        newCell.appendChild(lbl);
      }
    }
    row.appendChild(newCell);

    // ── LAST: read new positions ──
    // Force a layout reflow to get final flex positions
    row.getBoundingClientRect();
    const lastRects = existingCells.map(c => c.getBoundingClientRect());

    // ── INVERT: snap existing cells back to old positions ──
    existingCells.forEach((cell, i) => {
      const dx = firstRects[i].left - lastRects[i].left;
      const dy = firstRects[i].top  - lastRects[i].top;
      cell.style.transition = 'none';
      cell.style.transform = `translate(${dx}px, ${dy}px)`;
    });

    // ── PLAY: release transitions on next frame ──
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        existingCells.forEach(cell => {
          cell.style.transition = 'transform 0.35s ease-out';
          cell.style.transform = '';
        });
        // Animate new cell in
        newCell.style.transition = 'transform 0.35s ease-out, opacity 0.35s ease-out';
        newCell.style.transform = 'scale(1)';
        newCell.style.opacity = '1';
      });
    });

    // ── Description crossfade ──
    const descArea = slideEl.querySelector('.desc-area');
    if (descArea && newItem.description !== undefined) {
      descArea.classList.add('fading');
      setTimeout(() => {
        descArea.textContent = newItem.description;
        descArea.classList.remove('fading');
      }, 150);
    }

    // ── Update dot indicator ──
    const dots = slideEl.querySelector('.dot-indicator');
    if (dots) {
      dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
    }

    // Resolve after animation
    setTimeout(resolve, 400);
  });
};

// ── Bar chart segment grow ─────────────────────────────────────────

/**
 * Animate the bar chart from the previous step to the new step.
 * @param {HTMLElement} slideEl - existing .slide-barchart element
 * @param {object} slide        - SlideData
 * @param {number} newStep
 */
YC.animate.barGrow = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    // Re-render the slide at the new step and replace content
    // (Simpler than DOM surgery on bars; bar grow is handled via CSS height transition)
    const newSlide = YC.renderers.barChart(slide, newStep);

    // Apply grow animation to the newly added segment
    // We swap the content of the barchart-body
    const oldBody = slideEl.querySelector('.barchart-body');
    const newBody = newSlide.querySelector('.barchart-body');

    // Find the new segment (last segment in the active bar track)
    const segments = newBody.querySelectorAll('.bar-segment');
    const newSeg = segments[segments.length - 1];
    if (newSeg) {
      const targetHeight = newSeg.style.height;
      newSeg.style.height = '0';
      newSeg.style.transition = 'height 0.35s ease-out';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          newSeg.style.height = targetHeight;
        });
      });
    }

    if (oldBody) oldBody.replaceWith(newBody);
    else slideEl.appendChild(newBody);

    // Update dots
    const oldDots = slideEl.querySelector('.dot-indicator');
    const totalSteps = slide.data.charts.reduce((s, c) => s + c.segments.length, 0);
    const newDots = YC.renderers.dotIndicator(totalSteps, newStep);
    if (oldDots && newDots) oldDots.replaceWith(newDots);
    else if (newDots) slideEl.appendChild(newDots);

    setTimeout(resolve, 350);
  });
};

// ── Bar chart segment shrink (reverse of barGrow) ─────────────────

/**
 * Animate going back one step on a bar chart: the last segment shrinks to
 * height:0, then the body is replaced with the re-rendered previous step.
 *
 * @param {HTMLElement} slideEl - existing .slide-barchart element
 * @param {object} slide        - SlideData
 * @param {number} newStep      - target step (current step - 1)
 */
YC.animate.barShrink = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const segments = slideEl.querySelectorAll('.bar-segment');
    const lastSeg  = segments.length > 0 ? segments[segments.length - 1] : null;

    if (lastSeg) {
      lastSeg.style.transition = 'height 0.35s ease-in';
      lastSeg.style.height = '0';
    }

    setTimeout(() => {
      const newSlide = YC.renderers.barChart(slide, newStep);
      const oldBody  = slideEl.querySelector('.barchart-body');
      const newBody  = newSlide.querySelector('.barchart-body');
      if (oldBody && newBody) oldBody.replaceWith(newBody);
      else if (newBody) slideEl.appendChild(newBody);

      const oldDots    = slideEl.querySelector('.dot-indicator');
      const totalSteps = slide.data.charts.reduce((s, c) => s + c.segments.length, 0);
      const newDots    = YC.renderers.dotIndicator(totalSteps, newStep);
      if (oldDots && newDots) oldDots.replaceWith(newDots);
      else if (newDots) slideEl.appendChild(newDots);

      resolve();
    }, 380);
  });
};

// ── Morph-back animation (FLIP in reverse) ────────────────────────

/**
 * Animate a numbered or icon-bullets slide from one step back to the previous.
 * The last item scales/fades out, then the remaining items FLIP back to the
 * positions they occupied when that item was present.
 *
 * @param {HTMLElement} slideEl  - the existing .slide element in the DOM
 * @param {object} slide         - SlideData
 * @param {number} newStep       - target step after going back (newStep = current - 1)
 */
YC.animate.morphBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const row = slideEl.querySelector('.items-row');
    if (!row) { resolve(); return; }

    const allCells = [...row.querySelectorAll('.item-cell')];
    if (allCells.length === 0) { resolve(); return; }

    const leavingCell    = allCells[allCells.length - 1];
    const remainingCells = allCells.slice(0, allCells.length - 1);

    // FIRST: record positions of remaining cells (while leaving cell still in DOM)
    const firstRects = remainingCells.map(c => c.getBoundingClientRect());

    // Update active/inactive state on remaining cells
    remainingCells.forEach((cell, i) => {
      const circle = cell.querySelector('.num-circle, .icon-circle');
      const badge  = cell.querySelector('.icon-badge');
      const isNowActive = i === newStep - 1;
      if (circle) {
        circle.classList.toggle('active',   isNowActive);
        circle.classList.toggle('inactive', !isNowActive);
      }
      if (badge) badge.classList.toggle('active', isNowActive);
    });

    // Animate leaving cell out
    leavingCell.style.transition = 'transform 0.35s ease-in, opacity 0.35s ease-in';
    leavingCell.style.transform  = 'scale(0)';
    leavingCell.style.opacity    = '0';

    // Description crossfade immediately
    const items = slide.data.items;
    const prevItem = items[newStep - 1];
    const descArea = slideEl.querySelector('.desc-area');
    if (descArea && prevItem !== undefined) {
      descArea.classList.add('fading');
      setTimeout(() => {
        descArea.textContent = prevItem ? (prevItem.description || '') : '';
        descArea.classList.remove('fading');
      }, 150);
    }

    // Update dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    if (dots) {
      dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
    }

    // After leave animation, remove cell and FLIP remaining
    setTimeout(() => {
      leavingCell.remove();

      if (remainingCells.length === 0) { resolve(); return; }

      // LAST: read new positions (browser reflows after remove)
      row.getBoundingClientRect();
      const lastRects = remainingCells.map(c => c.getBoundingClientRect());

      // INVERT: snap cells back to pre-remove positions
      remainingCells.forEach((cell, i) => {
        const dx = firstRects[i].left - lastRects[i].left;
        const dy = firstRects[i].top  - lastRects[i].top;
        cell.style.transition = 'none';
        cell.style.transform  = `translate(${dx}px, ${dy}px)`;
      });

      // PLAY: release on next frame
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          remainingCells.forEach(cell => {
            cell.style.transition = 'transform 0.35s ease-out';
            cell.style.transform  = '';
          });
        });
      });

      setTimeout(resolve, 400);
    }, 380);
  });
};

// ── Zoom from tree ─────────────────────────────────────────────────

/**
 * Animate zooming from a tree thumbnail into full slide view.
 * @param {HTMLElement} overlay        - #tree-overlay
 * @param {HTMLElement} thumbWrapEl    - the .tree-thumb-wrap that was clicked
 * @param {Function} onComplete        - called after animation
 */
YC.animate.zoomFromTree = function(overlay, thumbWrapEl, onComplete) {
  const rect = thumbWrapEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const scaleX = vw / rect.width;
  const scaleY = vh / rect.height;
  const scale = Math.max(scaleX, scaleY);

  const originX = rect.left + rect.width / 2;
  const originY = rect.top  + rect.height / 2;

  overlay.style.transition = 'transform 0.35s ease-out, opacity 0.35s ease-out';
  overlay.style.transformOrigin = `${originX}px ${originY}px`;
  overlay.style.transform = `scale(${scale})`;
  overlay.style.opacity = '0';

  setTimeout(() => {
    // Reset overlay styles
    overlay.style.transition = '';
    overlay.style.transform = '';
    overlay.style.transformOrigin = '';
    overlay.style.opacity = '';
    onComplete();
  }, 400);
};

// ── Vanish transition ──────────────────────────────────────────────

/**
 * Focus-pull crossfade: both panes overlap — outgoing blurs/scales up and fades out
 * while incoming sharpens and fades in (700ms + 100ms stagger, no gap, no flash).
 * @param {HTMLElement} container  - #slide-container
 * @param {HTMLElement} incoming   - new slide DOM (not yet in container)
 * @param {'forward'|'back'} direction
 * @returns {Promise}
 */
YC.animate.vanish = function(container, incoming, direction) {
  return new Promise(resolve => {
    const outgoing = container.querySelector('.slide-pane.active');

    // Wrap incoming in a pane
    const inPane = document.createElement('div');
    inPane.className = 'slide-pane';
    inPane.appendChild(incoming);

    if (!outgoing || direction !== 'forward') {
      // Fallback: simple fade-in
      container.appendChild(inPane);
      inPane.classList.add('vanish-in');
      inPane.classList.add('active');
      inPane.addEventListener('animationend', () => {
        inPane.classList.remove('vanish-in');
        resolve();
      }, { once: true });
      setTimeout(resolve, 900);
      return;
    }

    // Both panes overlap for the full duration — no gap, no flash
    container.appendChild(inPane);

    requestAnimationFrame(() => {
      outgoing.classList.add('vanish-out');
      inPane.classList.add('vanish-in');
      inPane.classList.add('active');
    });

    // Incoming finishes last (700ms animation + 100ms delay)
    inPane.addEventListener('animationend', function handler(e) {
      if (e.target !== inPane) return;
      inPane.removeEventListener('animationend', handler);
      if (outgoing.parentNode) outgoing.remove();
      inPane.classList.remove('vanish-in');
      resolve();
    });

    // Safety fallback
    setTimeout(() => {
      if (outgoing.parentNode) outgoing.remove();
      inPane.classList.remove('vanish-in');
      resolve();
    }, 900);
  });
};

// ── Tension reveal ─────────────────────────────────────────────────

YC.animate.tensionReveal = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const overlay     = slideEl.querySelector('.tension-before-overlay');
    const split       = slideEl.querySelector('.tension-split');
    const after       = slideEl.querySelector('.tension-after');
    const beforeFinal = slideEl.querySelector('.tension-before-final');
    const divider     = slideEl.querySelector('.tension-divider');

    if (!overlay || !split) { resolve(); return; }

    const ease = 'cubic-bezier(0.4,0,0.2,1)';

    // Overlay recedes: blur + scale down + fade out
    overlay.style.transition = `opacity 600ms ${ease}, transform 600ms ${ease}, filter 600ms ${ease}`;
    overlay.style.opacity    = '0';
    overlay.style.transform  = 'scale(0.92)';
    overlay.style.filter     = 'blur(4px)';

    // Split fades in
    split.style.transition = `opacity 600ms ${ease}`;
    split.style.opacity    = '1';

    // Before-final dims in at reduced opacity (muted past)
    if (beforeFinal) {
      beforeFinal.style.transition = 'opacity 500ms ease-out';
      beforeFinal.style.opacity    = '0.55';
    }

    // Divider appears with slight delay
    if (divider) {
      divider.style.transition = 'opacity 400ms ease-out 200ms';
      divider.style.opacity    = '1';
    }

    // After content arrives with a translate (delayed: new information entering the frame)
    if (after) {
      after.style.transition = `opacity 600ms ${ease} 120ms, transform 600ms ${ease} 120ms`;
      after.style.opacity    = '1';
      after.style.transform  = 'translateX(0)';
    }

    setTimeout(() => {
      overlay.remove();
      resolve();
    }, 750);
  });
};

YC.animate.tensionRevealBack = function(slideEl, slide) {
  return new Promise(resolve => {
    // Mechanical reverse: simple crossfade back to step 1
    slideEl.style.transition = 'opacity 0.3s ease-out';
    slideEl.style.opacity    = '0';
    setTimeout(() => {
      while (slideEl.firstChild) slideEl.removeChild(slideEl.firstChild);
      const newSlide = YC.renderers.tension(slide, 1);
      while (newSlide.firstChild) slideEl.appendChild(newSlide.firstChild);
      requestAnimationFrame(() => { slideEl.style.opacity = '1'; });
      setTimeout(() => {
        slideEl.style.transition = '';
        resolve();
      }, 320);
    }, 300);
  });
};

// ── Metric count-up ────────────────────────────────────────────────

YC.animate.metricCountUp = function(slideEl, data) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Just reveal everything immediately
    const label = slideEl.querySelector('.metric-label');
    const value = slideEl.querySelector('.metric-value');
    const ctx   = slideEl.querySelector('.metric-context');
    if (label) label.style.opacity = '1';
    if (value) value.style.opacity = '1';
    if (ctx)   ctx.style.opacity   = '1';
    return;
  }

  const label = slideEl.querySelector('.metric-label');
  const valueEl = slideEl.querySelector('.metric-value');
  const ctx = slideEl.querySelector('.metric-context');

  // Phase 1: fade in label (200ms)
  if (label) {
    label.style.transition = 'opacity 0.2s ease-out';
    requestAnimationFrame(() => { label.style.opacity = '1'; });
  }

  setTimeout(() => {
    if (!valueEl) return;
    valueEl.style.transition = 'opacity 0.1s ease-out';
    valueEl.style.opacity = '1';

    // Extract numeric portion
    const raw = data.value || '';
    const numMatch = raw.match(/^([^0-9\-]*)(-?[\d.]+)(.*)$/);

    if (!numMatch) {
      // Non-parseable: fade/scale in
      valueEl.style.transform = 'scale(0.85)';
      valueEl.style.transition = 'opacity 0.4s ease-out, transform 0.4s ease-out';
      requestAnimationFrame(() => {
        valueEl.style.opacity = '1';
        valueEl.style.transform = 'scale(1)';
      });
      setTimeout(() => {
        if (ctx) {
          ctx.style.transition = 'opacity 0.2s ease-out';
          requestAnimationFrame(() => { ctx.style.opacity = '1'; });
        }
      }, 420);
      return;
    }

    const prefix = numMatch[1];
    const finalNum = parseFloat(numMatch[2]);
    const suffix = numMatch[3];
    const decimals = (numMatch[2].split('.')[1] || '').length;

    // Count-up over 1200ms ease-out
    const duration = 1200;
    const start = performance.now();

    function tick(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out: 1 - (1-t)^3
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = finalNum * eased;
      valueEl.textContent = prefix + current.toFixed(decimals) + suffix;
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        valueEl.textContent = raw; // ensure exact final value
        // Phase 3: fade in context
        setTimeout(() => {
          if (ctx) {
            ctx.style.transition = 'opacity 0.2s ease-out';
            requestAnimationFrame(() => { ctx.style.opacity = '1'; });
          }
        }, 200);
      }
    }
    requestAnimationFrame(tick);
  }, 200);
};

// ── Pulse reveal ───────────────────────────────────────────────────

YC.animate.pulseReveal = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const newSlideEl = YC.renderers.pulse(slide, newStep);
    const oldViz  = slideEl.querySelector('.pulse-viz-area');
    const newViz  = newSlideEl.querySelector('.pulse-viz-area');
    if (oldViz && newViz) oldViz.replaceWith(newViz);
    const oldDetail = slideEl.querySelector('.pulse-detail');
    const newDetail = newSlideEl.querySelector('.pulse-detail');
    if (oldDetail && newDetail) { oldDetail.replaceWith(newDetail); }
    else if (!oldDetail && newDetail) { slideEl.appendChild(newDetail); }
    else if (oldDetail && !newDetail) { oldDetail.remove(); }
    const oldDots = slideEl.querySelector('.dot-indicator');
    const newDots = newSlideEl.querySelector('.dot-indicator');
    if (oldDots && newDots) oldDots.replaceWith(newDots);
    else if (!oldDots && newDots) slideEl.appendChild(newDots);
    setTimeout(resolve, 400);
  });
};

YC.animate.pulseRevealBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const newSlideEl = YC.renderers.pulse(slide, newStep);
    const oldViz  = slideEl.querySelector('.pulse-viz-area');
    const newViz  = newSlideEl.querySelector('.pulse-viz-area');
    if (oldViz && newViz) oldViz.replaceWith(newViz);
    const oldDetail = slideEl.querySelector('.pulse-detail');
    const newDetail = newSlideEl.querySelector('.pulse-detail');
    if (oldDetail && newDetail) { oldDetail.replaceWith(newDetail); }
    else if (oldDetail && !newDetail) { oldDetail.remove(); }
    const oldDots = slideEl.querySelector('.dot-indicator');
    const newDots = newSlideEl.querySelector('.dot-indicator');
    if (oldDots && newDots) oldDots.replaceWith(newDots);
    setTimeout(resolve, 360);
  });
};

// ── Sequence morph ─────────────────────────────────────────────────

YC.animate.sequenceMorph = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const row = slideEl.querySelector('.items-row');
    if (!row) { resolve(); return; }

    // Re-render new state and swap rows
    const newSlideEl = YC.renderers.sequence(slide, newStep);
    const newRow = newSlideEl.querySelector('.items-row');
    if (newRow) row.replaceWith(newRow);

    // Description crossfade
    const desc = slideEl.querySelector('.desc-area');
    const newDesc = newSlideEl.querySelector('.desc-area');
    if (desc && newDesc) {
      desc.classList.add('fading');
      setTimeout(() => {
        desc.textContent = newDesc.textContent;
        desc.classList.remove('fading');
      }, 150);
    }

    // Dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    const newDots = newSlideEl.querySelector('.dot-indicator');
    if (dots && newDots) dots.replaceWith(newDots);
    else if (!dots && newDots) slideEl.appendChild(newDots);

    setTimeout(resolve, 350);
  });
};

YC.animate.sequenceMorphBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const row = slideEl.querySelector('.items-row');
    if (!row) { resolve(); return; }

    const newSlideEl = YC.renderers.sequence(slide, newStep);
    const newRow = newSlideEl.querySelector('.items-row');
    if (newRow) row.replaceWith(newRow);

    const desc = slideEl.querySelector('.desc-area');
    const newDesc = newSlideEl.querySelector('.desc-area');
    if (desc && newDesc) {
      desc.classList.add('fading');
      setTimeout(() => {
        desc.textContent = newDesc.textContent;
        desc.classList.remove('fading');
      }, 150);
    }

    const dots = slideEl.querySelector('.dot-indicator');
    const newDots = newSlideEl.querySelector('.dot-indicator');
    if (dots && newDots) dots.replaceWith(newDots);

    setTimeout(resolve, 300);
  });
};

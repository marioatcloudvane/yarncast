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

    // Both panes overlap for the full duration — no gap, no flash.
    // Set starting visual state before insert so browser never renders a visible frame.
    inPane.style.opacity = '0';
    inPane.style.filter = 'blur(6px)';
    container.appendChild(inPane);

    requestAnimationFrame(() => {
      // Clear inline styles — CSS keyframe takes over from this point
      inPane.style.opacity = '';
      inPane.style.filter = '';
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

    // Update viz area (donut/line/scale)
    const oldViz = slideEl.querySelector('.pulse-viz-area');
    const newViz = newSlideEl.querySelector('.pulse-viz-area');
    if (oldViz && newViz) oldViz.replaceWith(newViz);

    // Animate pill history: slide existing pills up, fade by age, add new pill at bottom
    const oldHistory = slideEl.querySelector('.pulse-history');
    const newHistory = newSlideEl.querySelector('.pulse-history');

    if (oldHistory && newHistory) {
      const existingPills = [...oldHistory.querySelectorAll('.pulse-pill')];

      // Animate existing pills: shift up and age them
      existingPills.forEach(pill => {
        const currentAge = parseInt(pill.dataset.age || '0', 10);
        const newAge = currentAge + 1;
        pill.style.transform = 'translateY(-44px)';
        pill.dataset.age = newAge; // triggers CSS opacity transition
      });

      // Append new bottom pill from the re-rendered history (age=0)
      const newBottomPill = newHistory.querySelector('.pulse-pill[data-age="0"]');
      if (newBottomPill) {
        newBottomPill.style.opacity = '0';
        newBottomPill.style.transform = 'translateY(12px)';
        oldHistory.appendChild(newBottomPill);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            newBottomPill.style.opacity = '1';
            newBottomPill.style.transform = 'translateY(0)';
          });
        });
      }

      // After animation, clean up pills that are now too old and reset transforms
      setTimeout(() => {
        [...oldHistory.querySelectorAll('.pulse-pill')].forEach(pill => {
          if (parseInt(pill.dataset.age, 10) > 3) pill.remove();
          else pill.style.transform = '';
        });
      }, 380);
    } else if (oldHistory && !newHistory) {
      oldHistory.remove();
    } else if (!oldHistory && newHistory) {
      slideEl.appendChild(newHistory);
    }

    // Dot indicator
    const oldDots = slideEl.querySelector('.dot-indicator');
    const newDots = newSlideEl.querySelector('.dot-indicator');
    if (oldDots && newDots) oldDots.replaceWith(newDots);
    else if (!oldDots && newDots) slideEl.appendChild(newDots);

    setTimeout(resolve, 420);
  });
};

YC.animate.pulseRevealBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const newSlideEl = YC.renderers.pulse(slide, newStep);

    // Update viz area
    const oldViz = slideEl.querySelector('.pulse-viz-area');
    const newViz = newSlideEl.querySelector('.pulse-viz-area');
    if (oldViz && newViz) oldViz.replaceWith(newViz);

    // Replace pill history directly (back navigation is mechanical)
    const oldHistory = slideEl.querySelector('.pulse-history');
    const newHistory = newSlideEl.querySelector('.pulse-history');
    if (oldHistory && newHistory) oldHistory.replaceWith(newHistory);
    else if (oldHistory && !newHistory) oldHistory.remove();
    else if (!oldHistory && newHistory) slideEl.appendChild(newHistory);

    // Dot indicator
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

    const items = slide.data.items;
    const newItem = items[newStep - 1];

    // ── FIRST: record existing cell positions ──
    const existingWraps = [...row.querySelectorAll('.seq-node-wrap')];
    const existingConns = [...row.querySelectorAll('.seq-connector')];
    const firstRectsWraps = existingWraps.map(c => c.getBoundingClientRect());

    // Mark all previous nodes as inactive
    existingWraps.forEach(wrap => {
      const node = wrap.querySelector('.seq-node');
      if (node) { node.classList.remove('active'); node.classList.add('previous'); }
    });

    // Add new connector + node (invisible at first)
    const newConn = document.createElement('div');
    newConn.className = 'seq-connector';
    newConn.style.opacity = '0';
    row.appendChild(newConn);

    const newWrap = document.createElement('div');
    newWrap.className = 'seq-node-wrap';
    newWrap.style.transform = 'scale(0)';
    newWrap.style.opacity = '0';
    const newNode = document.createElement('div');
    newNode.className = 'seq-node active';
    newNode.textContent = newStep;
    newWrap.appendChild(newNode);
    const newLabel = document.createElement('div');
    newLabel.className = 'seq-node-label';
    newLabel.textContent = newItem.label;
    newWrap.appendChild(newLabel);
    row.appendChild(newWrap);

    // ── LAST: read new positions after layout ──
    row.getBoundingClientRect();
    const lastRectsWraps = existingWraps.map(c => c.getBoundingClientRect());

    // ── INVERT: snap existing wraps back to first positions ──
    existingWraps.forEach((wrap, i) => {
      const dx = firstRectsWraps[i].left - lastRectsWraps[i].left;
      wrap.style.transition = 'none';
      wrap.style.transform = `translateX(${dx}px)`;
    });

    // ── PLAY: release on next frame ──
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        existingWraps.forEach(wrap => {
          wrap.style.transition = 'transform 0.35s ease-out';
          wrap.style.transform = '';
        });
        newConn.style.transition = 'opacity 0.25s ease-out 0.15s';
        newConn.style.opacity = '1';
        newWrap.style.transition = 'transform 0.35s ease-out 0.1s, opacity 0.25s ease-out 0.1s';
        newWrap.style.transform = 'scale(1)';
        newWrap.style.opacity = '1';
      });
    });

    // Description crossfade
    const desc = slideEl.querySelector('.desc-area');
    if (desc) {
      desc.classList.add('fading');
      setTimeout(() => {
        desc.textContent = newItem.description || '';
        desc.classList.remove('fading');
      }, 150);
    }

    // Dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    const newDots = YC.renderers.dotIndicator(items.length, newStep);
    if (dots && newDots) dots.replaceWith(newDots);
    else if (!dots && newDots) slideEl.appendChild(newDots);

    setTimeout(resolve, 420);
  });
};

// ── Mosaic reveal ──────────────────────────────────────────────────

YC.animate.mosaicReveal = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    if (YC.engine.reducedMotion) {
      const card = slideEl.querySelector(`.mosaic-card[data-idx="${newStep - 1}"]`);
      if (card) { card.dataset.state = 'revealed'; }
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
      requestAnimationFrame(resolve);
      return;
    }

    const card = slideEl.querySelector(`.mosaic-card[data-idx="${newStep - 1}"]`);
    if (!card) { resolve(); return; }

    const back = card.querySelector('.mosaic-card-back');
    const face = card.querySelector('.mosaic-card-face');

    card.style.transition = 'transform 150ms ease-out, box-shadow 150ms ease-out';
    card.style.transform = 'scale(1.06) perspective(600px) rotateY(12deg)';
    card.style.boxShadow = '0 8px 24px rgba(0,0,0,0.15)';

    setTimeout(() => {
      if (back) { back.style.transition = 'opacity 250ms ease-out'; back.style.opacity = '0'; }
      if (face) { face.style.transition = 'opacity 250ms ease-out'; face.style.opacity = '1'; }
      card.style.transition = 'transform 250ms ease-out, box-shadow 250ms ease-out';
      card.style.transform = 'scale(1) perspective(600px) rotateY(0deg)';
      card.style.boxShadow = 'none';
    }, 150);

    setTimeout(() => {
      card.dataset.state = 'revealed';
      card.style.transition = '';
      card.style.transform = '';
      card.style.boxShadow = '';
      if (back) { back.style.transition = ''; }
      if (face) { face.style.transition = ''; }
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
      resolve();
    }, 420);
  });
};

YC.animate.mosaicRevealBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    if (YC.engine.reducedMotion) {
      const card = slideEl.querySelector(`.mosaic-card[data-idx="${newStep}"]`);
      if (card) { card.dataset.state = 'hidden'; }
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
      requestAnimationFrame(resolve);
      return;
    }

    const card = slideEl.querySelector(`.mosaic-card[data-idx="${newStep}"]`);
    if (!card) { resolve(); return; }

    const back = card.querySelector('.mosaic-card-back');
    const face = card.querySelector('.mosaic-card-face');

    if (face) { face.style.transition = 'opacity 250ms ease-out'; face.style.opacity = '0'; }
    if (back) { back.style.transition = 'opacity 250ms ease-out'; back.style.opacity = '1'; }

    setTimeout(() => {
      card.dataset.state = 'hidden';
      if (face) { face.style.transition = ''; }
      if (back) { back.style.transition = ''; }
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
      resolve();
    }, 270);
  });
};

// ── Layers reveal ──────────────────────────────────────────────────

YC.animate.layersReveal = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const stack = slideEl.querySelector('.layers-stack');
    if (!stack) { resolve(); return; }

    const items = slide.data.items;
    const item = items[newStep - 1];
    if (!item) { resolve(); return; }

    const prevActive = stack.querySelector('.layers-band[data-active="true"]');
    if (prevActive) prevActive.dataset.active = 'false';

    const band = YC.renderers._layersBand(item, newStep - 1, true, slide.data.shape);

    if (YC.engine.reducedMotion) {
      stack.insertBefore(band, stack.firstChild);
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
      requestAnimationFrame(resolve);
      return;
    }

    band.style.transform = 'translateY(2rem)';
    band.style.opacity = '0';
    stack.insertBefore(band, stack.firstChild);
    stack.getBoundingClientRect();

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        band.style.transition = 'transform 300ms ease-out, opacity 300ms ease-out';
        band.style.transform = 'translateY(0)';
        band.style.opacity = '1';
      });
    });

    setTimeout(() => {
      band.style.transition = '';
      band.style.transform = '';
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
      resolve();
    }, 320);
  });
};

YC.animate.layersRevealBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const stack = slideEl.querySelector('.layers-stack');
    if (!stack) { resolve(); return; }

    const topBand = stack.querySelector('.layers-band:first-child');
    if (!topBand) { resolve(); return; }

    const newTopBand = stack.querySelector('.layers-band:nth-child(2)');
    if (newTopBand) newTopBand.dataset.active = 'true';

    if (YC.engine.reducedMotion) {
      topBand.remove();
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
      requestAnimationFrame(resolve);
      return;
    }

    topBand.style.transition = 'transform 250ms ease-in, opacity 250ms ease-in';
    topBand.style.transform = 'translateY(2rem)';
    topBand.style.opacity = '0';

    setTimeout(() => {
      topBand.remove();
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
      resolve();
    }, 270);
  });
};

// ── Timeline reveal ────────────────────────────────────────────────

YC.animate.timelineReveal = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const svg = slideEl.querySelector('.timeline-svg');
    if (!svg) { resolve(); return; }

    const items = slide.data.items;
    const item = items[newStep - 1];
    if (!item) { resolve(); return; }

    const P0 = {x:80,y:880}, C1 = {x:250,y:650}, C2 = {x:750,y:350}, P3 = {x:920,y:120};

    const drawnPath = svg.querySelector('.timeline-path-drawn');
    if (drawnPath) {
      const P0r = {x:80,y:880}, C1r = {x:250,y:650}, C2r = {x:750,y:350}, P3r = {x:920,y:120};
      const totalArcLen = YC.renderers._bezierArcLength(1, P0r, C1r, C2r, P3r);
      const lenToEvent = YC.renderers._bezierArcLength(item.t, P0r, C1r, C2r, P3r);
      const targetOffset = totalArcLen - lenToEvent;
      drawnPath.setAttribute('stroke-dasharray', totalArcLen);
      if (!YC.engine.reducedMotion) {
        drawnPath.style.transition = 'stroke-dashoffset 250ms ease-in-out';
      }
      drawnPath.setAttribute('stroke-dashoffset', targetOffset);
    }

    const prevNode = svg.querySelector('.timeline-node.active');
    if (prevNode) {
      prevNode.classList.remove('active');
      prevNode.classList.add('previous');
      if (!YC.engine.reducedMotion) {
        prevNode.style.transition = 'r 150ms ease-out, opacity 150ms ease-out';
      }
      prevNode.setAttribute('r', '12');
      prevNode.setAttribute('opacity', '0.7');
    }

    if (YC.engine.reducedMotion) {
      const eventGroup = YC.renderers._timelineEventGroup(item, newStep - 1, P0, C1, C2, P3, true);
      svg.appendChild(eventGroup);
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
      requestAnimationFrame(resolve);
      return;
    }

    setTimeout(() => {
      const eventGroup = YC.renderers._timelineEventGroup(item, newStep - 1, P0, C1, C2, P3, true);
      const node = eventGroup.querySelector('.timeline-node');
      const arm  = eventGroup.querySelector('.timeline-arm');
      const labelGroup = eventGroup.querySelector('.timeline-label-group');

      node.setAttribute('r', '0');
      arm.setAttribute('opacity', '0');
      labelGroup.setAttribute('opacity', '0');

      svg.appendChild(eventGroup);

      requestAnimationFrame(() => {
        node.style.transition = 'r 150ms ease-out';
        node.setAttribute('r', '16');
      });

      setTimeout(() => {
        arm.style.transition = 'opacity 200ms ease-out';
        arm.setAttribute('opacity', '0.4');
        labelGroup.style.transition = 'opacity 200ms ease-out';
        labelGroup.setAttribute('opacity', '1');
      }, 150);
    }, 200);

    setTimeout(() => {
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
      resolve();
    }, 570);
  });
};

YC.animate.timelineRevealBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const svg = slideEl.querySelector('.timeline-svg');
    if (!svg) { resolve(); return; }

    const items = slide.data.items;
    const removedIdx = newStep;
    const eventGroup = svg.querySelector(`.timeline-event[data-idx="${removedIdx}"]`);

    if (eventGroup) {
      const arm = eventGroup.querySelector('.timeline-arm');
      const labelGroup = eventGroup.querySelector('.timeline-label-group');
      const node = eventGroup.querySelector('.timeline-node');
      if (!YC.engine.reducedMotion) {
        if (arm) { arm.style.transition = 'opacity 200ms ease-out'; arm.setAttribute('opacity', '0'); }
        if (labelGroup) { labelGroup.style.transition = 'opacity 200ms ease-out'; labelGroup.setAttribute('opacity', '0'); }
        if (node) { node.style.transition = 'r 200ms ease-out, opacity 200ms ease-out'; node.setAttribute('r', '0'); node.setAttribute('opacity', '0'); }
      }
    }

    const drawnPath = svg.querySelector('.timeline-path-drawn');
    if (drawnPath) {
      const P0r = {x:80,y:880}, C1r = {x:250,y:650}, C2r = {x:750,y:350}, P3r = {x:920,y:120};
      const totalArcLen = YC.renderers._bezierArcLength(1, P0r, C1r, C2r, P3r);
      const targetOffset = newStep > 0
        ? totalArcLen - YC.renderers._bezierArcLength(items[newStep - 1].t, P0r, C1r, C2r, P3r)
        : totalArcLen;
      drawnPath.setAttribute('stroke-dasharray', totalArcLen);
      if (!YC.engine.reducedMotion) {
        drawnPath.style.transition = 'stroke-dashoffset 200ms ease-in-out';
      }
      drawnPath.setAttribute('stroke-dashoffset', targetOffset);
    }

    const newActiveGroup = svg.querySelector(`.timeline-event[data-idx="${newStep - 1}"]`);
    if (newActiveGroup) {
      const node = newActiveGroup.querySelector('.timeline-node');
      if (node) {
        node.classList.remove('previous');
        node.classList.add('active');
        if (!YC.engine.reducedMotion) {
          node.style.transition = 'r 150ms ease-out, opacity 150ms ease-out';
        }
        node.setAttribute('r', '16');
        node.setAttribute('opacity', '1');
      }
    }

    setTimeout(() => {
      if (eventGroup) eventGroup.remove();
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
      resolve();
    }, YC.engine.reducedMotion ? 0 : 220);
  });
};

// ── Annotate reveal ────────────────────────────────────────────────

YC.animate.annotateReveal = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const layer = slideEl.querySelector('.annotate-layer');
    if (!layer) { resolve(); return; }

    const items = slide.data.items;
    const item = items[newStep - 1];
    if (!item) { resolve(); return; }

    layer.querySelectorAll('.annotate-marker-group').forEach(g => {
      g.dataset.dimmed = 'true';
    });

    const { x, y } = item;
    const armLen = 6;
    let pillX, pillY;
    if (x < 50 && y < 50)       { pillX = x + armLen; pillY = y + armLen; }
    else if (x >= 50 && y < 50) { pillX = x - armLen; pillY = y + armLen; }
    else if (x < 50 && y >= 50) { pillX = x + armLen; pillY = y - armLen; }
    else                         { pillX = x - armLen; pillY = y - armLen; }

    const NS = 'http://www.w3.org/2000/svg';

    const group = document.createElement('div');
    group.className = 'annotate-marker-group';
    group.style.cssText = 'position:absolute;inset:0;';
    group.dataset.idx = newStep - 1;
    group.dataset.dimmed = 'false';

    const marker = document.createElement('div');
    marker.className = 'annotate-marker';
    marker.style.left = x + '%';
    marker.style.top  = y + '%';
    const numEl = document.createElement('span');
    numEl.className = 'annotate-marker-num';
    numEl.textContent = String(newStep);
    marker.appendChild(numEl);
    group.appendChild(marker);

    const connSvg = document.createElementNS(NS, 'svg');
    connSvg.setAttribute('class', 'annotate-connector');
    connSvg.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:visible;width:100%;height:100%;';
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', x + '%'); line.setAttribute('y1', y + '%');
    line.setAttribute('x2', pillX + '%'); line.setAttribute('y2', pillY + '%');
    line.setAttribute('stroke', 'var(--color-accent-1)');
    line.setAttribute('stroke-width', '1.5');
    line.setAttribute('opacity', '0.6');
    connSvg.appendChild(line);
    group.appendChild(connSvg);

    const pill = document.createElement('div');
    pill.className = 'annotate-pill';
    pill.style.left = pillX + '%';
    pill.style.top  = pillY + '%';
    const labelEl = document.createElement('div');
    labelEl.className = 'annotate-pill-label';
    labelEl.textContent = item.label;
    pill.appendChild(labelEl);
    if (item.description) {
      const descEl = document.createElement('div');
      descEl.className = 'annotate-pill-desc';
      descEl.textContent = item.description;
      pill.appendChild(descEl);
    }
    group.appendChild(pill);

    if (YC.engine.reducedMotion) {
      layer.appendChild(group);
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
      requestAnimationFrame(resolve);
      return;
    }

    marker.style.transform = 'translate(-50%, -50%) scale(0)';
    pill.style.opacity = '0';

    try {
      const totalLen = line.getTotalLength();
      line.setAttribute('stroke-dasharray', totalLen);
      line.setAttribute('stroke-dashoffset', totalLen);
    } catch(e) { /* SVG not in DOM yet — skip dashoffset animation */ }

    layer.appendChild(group);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        marker.style.transition = 'transform 200ms ease-out';
        marker.style.transform = 'translate(-50%, -50%) scale(1)';
      });
    });

    setTimeout(() => {
      try {
        const totalLen = line.getTotalLength();
        line.setAttribute('stroke-dasharray', totalLen);
        line.setAttribute('stroke-dashoffset', totalLen);
        line.style.transition = 'stroke-dashoffset 150ms ease-out';
        line.setAttribute('stroke-dashoffset', '0');
      } catch(e) { /* not in DOM */ }
    }, 100);

    setTimeout(() => {
      pill.style.transition = 'opacity 200ms ease-out';
      pill.style.opacity = '1';
    }, 200);

    setTimeout(() => {
      marker.style.transition = '';
      line.style.transition = '';
      pill.style.transition = '';
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(items.length, newStep));
      resolve();
    }, 420);
  });
};

YC.animate.annotateRevealBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const layer = slideEl.querySelector('.annotate-layer');
    if (!layer) { resolve(); return; }

    const removedGroup = layer.querySelector(`.annotate-marker-group[data-idx="${newStep}"]`);

    if (removedGroup && !YC.engine.reducedMotion) {
      removedGroup.style.transition = 'opacity 200ms ease-out';
      removedGroup.style.opacity = '0';
    }

    const newActive = layer.querySelector(`.annotate-marker-group[data-idx="${newStep - 1}"]`);
    if (newActive) newActive.dataset.dimmed = 'false';

    setTimeout(() => {
      if (removedGroup) removedGroup.remove();
      const dots = slideEl.querySelector('.dot-indicator');
      if (dots) dots.replaceWith(YC.renderers.dotIndicator(slide.data.items.length, newStep));
      resolve();
    }, YC.engine.reducedMotion ? 0 : 220);
  });
};

YC.animate.sequenceMorphBack = function(slideEl, slide, newStep) {
  return new Promise(resolve => {
    const row = slideEl.querySelector('.items-row');
    if (!row) { resolve(); return; }

    const items = slide.data.items;
    const wraps = [...row.querySelectorAll('.seq-node-wrap')];
    const conns = [...row.querySelectorAll('.seq-connector')];

    if (wraps.length === 0) { resolve(); return; }

    const leavingWrap = wraps[wraps.length - 1];
    const leavingConn = conns[conns.length - 1];
    const remainingWraps = wraps.slice(0, wraps.length - 1);

    // ── FIRST: record remaining positions before removal ──
    const firstRects = remainingWraps.map(c => c.getBoundingClientRect());

    // Reactivate last remaining node
    if (remainingWraps.length > 0) {
      const lastNode = remainingWraps[remainingWraps.length - 1].querySelector('.seq-node');
      if (lastNode) { lastNode.classList.remove('previous'); lastNode.classList.add('active'); }
    }

    // Animate leaving wrap out
    leavingWrap.style.transition = 'transform 0.3s ease-in, opacity 0.3s ease-in';
    leavingWrap.style.transform = 'scale(0)';
    leavingWrap.style.opacity = '0';
    if (leavingConn) {
      leavingConn.style.transition = 'opacity 0.2s ease-in';
      leavingConn.style.opacity = '0';
    }

    // Description crossfade immediately
    const prevItem = items[newStep - 1];
    const desc = slideEl.querySelector('.desc-area');
    if (desc) {
      desc.classList.add('fading');
      setTimeout(() => {
        desc.textContent = prevItem ? (prevItem.description || '') : '';
        desc.classList.remove('fading');
      }, 150);
    }

    // Dot indicator
    const dots = slideEl.querySelector('.dot-indicator');
    const newDots = YC.renderers.dotIndicator(items.length, newStep);
    if (dots && newDots) dots.replaceWith(newDots);

    setTimeout(() => {
      leavingWrap.remove();
      if (leavingConn) leavingConn.remove();

      if (remainingWraps.length === 0) { resolve(); return; }

      // ── LAST: read positions after removal ──
      row.getBoundingClientRect();
      const lastRects = remainingWraps.map(c => c.getBoundingClientRect());

      // ── INVERT ──
      remainingWraps.forEach((wrap, i) => {
        const dx = firstRects[i].left - lastRects[i].left;
        wrap.style.transition = 'none';
        wrap.style.transform = `translateX(${dx}px)`;
      });

      // ── PLAY ──
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          remainingWraps.forEach(wrap => {
            wrap.style.transition = 'transform 0.35s ease-out';
            wrap.style.transform = '';
          });
        });
      });

      setTimeout(resolve, 400);
    }, 320);
  });
};

// ── SVG Reveal step ────────────────────────────────────────────────

YC.animate.svgRevealStep = function(slideEl, slide, step) {
  return new Promise(resolve => {
    const svgEl = slideEl.querySelector('.svg-reveal-canvas svg');
    if (!svgEl) { resolve(); return; }

    const stepValues = slide.data.stepValues;
    if (!stepValues || stepValues.length === 0) { resolve(); return; }

    const newStepVal  = stepValues[step - 1];
    const isFinalState = step >= stepValues.length;

    if (YC.engine.reducedMotion) {
      svgEl.querySelectorAll('[data-step]').forEach(el => {
        const sv = parseInt(el.getAttribute('data-step'), 10);
        const idx = stepValues.indexOf(sv);
        if (idx < 0) return;
        el.style.transition = 'none';
        if (idx < step) el.style.opacity = isFinalState ? '1' : '0.7';
      });
      svgEl.querySelectorAll(`[data-step="${newStepVal}"]`).forEach(el => {
        el.style.opacity = '1';
        el.style.transform = 'translateY(0)';
      });
      YC.svgReveal._updateDots(slideEl, slide, step);
      requestAnimationFrame(resolve);
      return;
    }

    // Dim prior steps
    stepValues.slice(0, step - 1).forEach(sv => {
      svgEl.querySelectorAll(`[data-step="${sv}"]`).forEach(el => {
        el.style.transition = 'opacity 200ms ease-out';
        el.style.opacity = isFinalState ? '1' : '0.7';
      });
    });

    // Set start state for new step (no transition)
    svgEl.querySelectorAll(`[data-step="${newStepVal}"]`).forEach(el => {
      el.style.transition = 'none';
      el.style.opacity = '0';
      el.style.transform = 'translateY(0.5rem)';
    });

    // Force reflow, then play fade-and-rise
    svgEl.getBoundingClientRect();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        svgEl.querySelectorAll(`[data-step="${newStepVal}"]`).forEach(el => {
          el.style.transition = 'opacity 350ms cubic-bezier(0.4,0,0.2,1), transform 350ms cubic-bezier(0.4,0,0.2,1)';
          el.style.opacity = '1';
          el.style.transform = 'translateY(0)';
        });
      });
    });

    YC.svgReveal._updateDots(slideEl, slide, step);
    setTimeout(resolve, 380);
  });
};

YC.animate.svgRevealStepBack = function(slideEl, slide, step) {
  return new Promise(resolve => {
    const svgEl = slideEl.querySelector('.svg-reveal-canvas svg');
    if (!svgEl) { resolve(); return; }

    const stepValues = slide.data.stepValues;
    if (!stepValues || stepValues.length === 0) { resolve(); return; }

    const departingStepVal = stepValues[step];
    const restoredStepVal  = step > 0 ? stepValues[step - 1] : null;

    if (YC.engine.reducedMotion) {
      if (departingStepVal !== undefined) {
        svgEl.querySelectorAll(`[data-step="${departingStepVal}"]`).forEach(el => {
          el.style.transition = 'none'; el.style.opacity = '0';
        });
      }
      if (restoredStepVal !== null) {
        svgEl.querySelectorAll(`[data-step="${restoredStepVal}"]`).forEach(el => {
          el.style.transition = 'none'; el.style.opacity = '1';
        });
      }
      if (step === 0) {
        svgEl.querySelectorAll('[data-step]').forEach(el => {
          el.style.transition = 'none'; el.style.opacity = '0';
        });
      }
      YC.svgReveal._updateDots(slideEl, slide, step);
      requestAnimationFrame(resolve);
      return;
    }

    if (departingStepVal !== undefined) {
      svgEl.querySelectorAll(`[data-step="${departingStepVal}"]`).forEach(el => {
        el.style.transition = 'opacity 200ms ease-out';
        el.style.opacity = '0';
      });
    }

    if (restoredStepVal !== null) {
      svgEl.querySelectorAll(`[data-step="${restoredStepVal}"]`).forEach(el => {
        el.style.transition = 'opacity 200ms ease-out';
        el.style.opacity = '1';
      });
    }

    if (step === 0) {
      svgEl.querySelectorAll('[data-step]').forEach(el => {
        el.style.transition = 'opacity 200ms ease-out';
        el.style.opacity = '0';
      });
    }

    YC.svgReveal._updateDots(slideEl, slide, step);
    setTimeout(resolve, 220);
  });
};

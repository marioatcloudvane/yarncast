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
    setTimeout(finish, 600);
    setTimeout(finish, 600);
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
          cell.style.transition = 'transform 0.4s ease-out';
          cell.style.transform = '';
        });
        // Animate new cell in
        newCell.style.transition = 'transform 0.3s ease-out, opacity 0.3s ease-out';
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
    setTimeout(resolve, 420);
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
      newSeg.style.transition = 'height 0.3s ease-out';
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
      lastSeg.style.transition = 'height 0.3s ease-in';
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
    }, 350);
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
    leavingCell.style.transition = 'transform 0.25s ease-in, opacity 0.25s ease-in';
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

      setTimeout(resolve, 380);
    }, 280);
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

  overlay.style.transition = 'transform 0.5s ease-in-out, opacity 0.5s ease-in-out';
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
  }, 520);
};

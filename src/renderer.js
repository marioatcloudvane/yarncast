// renderer.js — YC.renderers.* — each returns a .slide DOM element

window.YC = window.YC || {};
YC.renderers = {};

// ── Helpers ────────────────────────────────────────────────────────

function el(tag, cls, attrs) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (k === 'style') e.style.cssText = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v);
  }
  return e;
}

function hRule(extraStyle) {
  const hr = document.createElement('hr');
  hr.className = 'h-rule';
  if (extraStyle) hr.style.cssText = extraStyle;
  return hr;
}

// Resolve CSS variable value for a given property name like '--color-accent-1'
function resolveColor(varName) {
  const v = varName.trim();
  if (v.startsWith('--')) return `var(${v})`;
  return v;
}

// Parse inline markdown bold: **text** → <strong> with optional color
function parseInlineBold(text, boldColor) {
  return text.replace(/\*\*(.+?)\*\*/g, (_, inner) => {
    const style = boldColor ? ` style="color:${resolveColor(boldColor)}"` : '';
    return `<strong${style}>${inner}</strong>`;
  });
}

// Build dot indicator DOM
YC.renderers.dotIndicator = function(total, current /* 1-based */) {
  if (total <= 1) return null;
  const wrap = el('div', 'dot-indicator');
  if (total <= 15) {
    for (let i = 1; i <= total; i++) {
      const d = el('div', 'dot ' + (i < current ? 'completed' : i === current ? 'active' : 'upcoming'));
      wrap.appendChild(d);
    }
  } else {
    // Compact mode
    const show = new Set();
    [1,2,3, total-2, total-1, total].forEach(n => { if (n >= 1 && n <= total) show.add(n); });
    for (let c = current-2; c <= current+2; c++) { if (c >= 1 && c <= total) show.add(c); }
    const sorted = [...show].sort((a,b)=>a-b);
    let prev = 0;
    for (const n of sorted) {
      if (prev && n - prev > 1) {
        wrap.appendChild(el('span', 'dot-ellipsis', { text: '···' }));
      }
      const d = el('div', 'dot ' + (n < current ? 'completed' : n === current ? 'active' : 'upcoming'));
      wrap.appendChild(d);
      prev = n;
    }
  }
  return wrap;
};

// ── 1. Title ───────────────────────────────────────────────────────

YC.renderers.title = function(slide) {
  const { title, subtitle, author, date } = slide.data;
  const s = el('div', 'slide slide-title');
  const content = el('div', 'title-content');
  if (title)    content.appendChild(el('div', 't-title',    { text: title }));
  if (subtitle) content.appendChild(el('div', 't-subtitle', { text: subtitle }));
  const meta = [author, date].filter(Boolean).join(' | ');
  if (meta)     content.appendChild(el('div', 't-meta',     { text: meta }));
  s.appendChild(content);
  return s;
};

// ── 2. Numbered Reveal ─────────────────────────────────────────────

YC.renderers.numbered = function(slide, step /* 1-based */) {
  const { title, items } = slide.data;
  const s = el('div', 'slide slide-numbered');

  s.appendChild(el('div', 'slide-heading', { text: title }));
  s.appendChild(hRule());

  const row = el('div', 'items-row');
  const visibleItems = items.slice(0, step);
  visibleItems.forEach((item, idx) => {
    const isActive = idx === step - 1;
    const cell = el('div', 'item-cell');
    cell.dataset.idx = idx;

    const circle = el('div', 'num-circle ' + (isActive ? 'active' : 'inactive'));
    circle.textContent = idx + 1;
    cell.appendChild(circle);

    if (item.label) {
      cell.appendChild(el('div', 'item-label', { text: item.label }));
    }
    row.appendChild(cell);
  });
  s.appendChild(row);

  s.appendChild(hRule('margin-top:auto;'));
  const desc = el('div', 'desc-area');
  const active = items[step - 1];
  desc.textContent = active ? active.description : '';
  s.appendChild(desc);

  const dots = YC.renderers.dotIndicator(items.length, step);
  if (dots) s.appendChild(dots);

  return s;
};

// ── 3. Icon Bullet List ────────────────────────────────────────────

YC.renderers.iconBullets = function(slide, step) {
  const { title, items } = slide.data;
  const s = el('div', 'slide slide-icon-bullets');

  s.appendChild(el('div', 'slide-heading', { text: title }));
  s.appendChild(hRule());

  const row = el('div', 'items-row');
  const visibleItems = items.slice(0, step);
  visibleItems.forEach((item, idx) => {
    const isActive = idx === step - 1;
    const cell = el('div', 'item-cell');
    cell.dataset.idx = idx;

    const circle = el('div', 'icon-circle ' + (isActive ? 'active' : 'inactive'));
    if (item.icon) {
      const img = el('img', null, { src: './icons/' + item.icon, alt: item.label || '' });
      img.onerror = function() {
        this.replaceWith(el('span', null, { text: '?', style: 'font-size:1.5em;font-weight:700;color:currentColor;' }));
        console.warn(`[YarnCast] Icon not found: ./icons/${item.icon}`);
      };
      circle.appendChild(img);
    }
    cell.appendChild(circle);

    const badge = el('div', 'icon-badge ' + (isActive ? 'active' : ''));
    badge.textContent = idx + 1;
    cell.appendChild(badge);

    if (item.label) {
      cell.appendChild(el('div', 'item-label', { text: item.label }));
    }
    row.appendChild(cell);
  });
  s.appendChild(row);

  s.appendChild(hRule('margin-top:auto;'));
  const desc = el('div', 'desc-area');
  const active = items[step - 1];
  desc.textContent = active ? active.description : '';
  s.appendChild(desc);

  const dots = YC.renderers.dotIndicator(items.length, step);
  if (dots) s.appendChild(dots);

  return s;
};

// ── 4. Hero + Content ──────────────────────────────────────────────

YC.renderers.hero = function(slide) {
  const d = slide.data;
  const pos = d.heroPosition || 'left';
  const s = el('div', `slide slide-hero hero-${pos}`);

  // Hero panel
  const heroPanel = el('div', 'hero-panel');
  heroPanel.style.background = resolveColor(d.heroColor || '--color-primary');

  if (d.heroIcon) {
    const img = el('img', 'hero-icon', { src: './icons/' + d.heroIcon, alt: d.heroLabel || '' });
    img.onerror = function() {
      this.replaceWith(el('span', null, { text: '?', style: 'font-size:2em;color:#fff;' }));
    };
    heroPanel.appendChild(img);
  }
  if (d.heroLabel) heroPanel.appendChild(el('div', 'hero-label', { text: d.heroLabel }));
  s.appendChild(heroPanel);

  // Content area
  const content = el('div', 'hero-content');
  const accentColor = resolveColor(d.heroColor || '--color-primary');

  if (d.category) {
    const cat = el('div', 'hero-category', { text: d.category });
    cat.style.color = accentColor;
    content.appendChild(cat);
  }

  const hr = hRule();
  hr.style.background = accentColor;
  content.appendChild(hr);

  if (d.isQuote) {
    const qMark = el('div', 'hero-quote-mark', { text: '\u201C' });
    qMark.style.color = accentColor;
    content.appendChild(qMark);
    if (d.quote) content.appendChild(el('div', 'hero-quote-text', { html: parseInlineBold(d.quote, d.heroColor || '--color-primary') }));
    if (d.attribution) {
      const attr = el('div', 'hero-attribution');
      attr.textContent = '— ' + d.attribution;
      content.appendChild(attr);
    }
  } else if (d.body) {
    const body = el('div', 'hero-body');
    body.innerHTML = parseInlineBold(d.body, d.heroColor || '--color-primary');
    content.appendChild(body);
  }

  s.appendChild(content);
  return s;
};

// ── 5. Comparison / VS ─────────────────────────────────────────────

YC.renderers.comparison = function(slide) {
  const { left, right } = slide.data;
  const s = el('div', 'slide slide-comparison');

  const buildPanel = (data, side) => {
    const panel = el('div', `comparison-panel ${side}`);
    if (data.icon) {
      const img = el('img', 'c-icon', { src: './icons/' + data.icon, alt: data.label || '' });
      img.onerror = function() { this.replaceWith(el('span', null, { text: '?' })); };
      panel.appendChild(img);
    }
    if (data.label)   panel.appendChild(el('div', 'c-label',   { text: data.label }));
    if (data.heading) panel.appendChild(el('div', 'c-heading',  { text: `"${data.heading}"` }));
    panel.appendChild(el('hr', 'c-rule'));
    if (data.body)    panel.appendChild(el('div', 'c-body',    { text: data.body }));
    if (data.tagline) panel.appendChild(el('div', 'c-tagline', { text: data.tagline }));
    return panel;
  };

  s.appendChild(buildPanel(left,  'left'));
  s.appendChild(buildPanel(right, 'right'));
  s.appendChild(el('div', 'vs-badge', { text: 'VS' }));
  return s;
};

// ── 6. Bar Chart ───────────────────────────────────────────────────

YC.renderers.barChart = function(slide, step) {
  const { title, charts } = slide.data;
  const s = el('div', 'slide slide-barchart');

  s.appendChild(el('div', 'slide-heading', { text: title }));

  const body = el('div', 'barchart-body');

  // ── Build chart area ──
  const chartsArea = el('div', 'charts-area');

  // Determine which segments are revealed up to this step
  let globalStep = 0;
  const revealedByChart = charts.map(chart => {
    const segs = [];
    for (const seg of chart.segments) {
      globalStep++;
      if (globalStep <= step) segs.push(seg);
    }
    return segs;
  });

  // Compute max bar total across all charts (for scale)
  let maxTotal = 0;
  charts.forEach((chart, ci) => {
    const total = chart.segments.reduce((s, seg) => s + seg.value, 0);
    const revealedTotal = revealedByChart[ci].reduce((s, seg) => s + seg.value, 0);
    // Use full chart total for scale once chart has started being revealed
    if (revealedByChart[ci].length > 0) maxTotal = Math.max(maxTotal, total);
  });
  if (maxTotal === 0) maxTotal = 1;

  const defaultColors = ['--color-accent-2', '--color-accent-1', '--color-accent-3', '--color-accent-4', '--color-accent-5'];

  charts.forEach((chart, ci) => {
    if (revealedByChart[ci].length === 0) return; // Don't show unrevealed charts

    const col = el('div', 'chart-column');
    const barWrapper = el('div', 'bar-wrapper');

    const chartTotal = chart.segments.reduce((s, seg) => s + seg.value, 0);
    const barHeightPct = (chartTotal / maxTotal) * 100;

    const barTrack = el('div', 'bar-track');
    barTrack.style.height = barHeightPct + '%';
    barTrack.style.maxWidth = '';

    // Segments stacked bottom-to-top (column-reverse makes last item on bottom)
    const revealed = revealedByChart[ci];
    const revealedTotal = revealed.reduce((s, seg) => s + seg.value, 0);

    revealed.forEach((seg, si) => {
      const segEl = el('div', 'bar-segment');
      const heightPct = (seg.value / chartTotal) * 100;
      segEl.style.height = heightPct + '%';
      const colorVar = seg.color || defaultColors[si % defaultColors.length];
      segEl.style.background = resolveColor(colorVar);
      barTrack.appendChild(segEl);
    });

    barWrapper.appendChild(barTrack);
    col.appendChild(barWrapper);
    col.appendChild(el('div', 'chart-label', { text: chart.label }));
    chartsArea.appendChild(col);
  });

  body.appendChild(chartsArea);

  // ── Detail panel ──
  const detail = el('div', 'barchart-detail');

  // Find the currently active segment (step-th overall)
  let gStep = 0;
  let activeSeg = null, activeChartIdx = -1, activeSegIdx = -1;
  outer: for (let ci = 0; ci < charts.length; ci++) {
    for (let si = 0; si < charts[ci].segments.length; si++) {
      gStep++;
      if (gStep === step) {
        activeSeg = charts[ci].segments[si];
        activeChartIdx = ci;
        activeSegIdx = si;
        break outer;
      }
    }
  }

  if (activeSeg) {
    const colorVar = activeSeg.color || defaultColors[activeSegIdx % defaultColors.length];

    // ── Segment info card ──
    const segCard = el('div', 'detail-card detail-card-segment');
    segCard.style.borderLeftColor = resolveColor(colorVar);

    const badgeRow = el('div', 'detail-badge-row');
    const badge = el('div', 'detail-badge', { text: step });
    badgeRow.appendChild(badge);
    badgeRow.appendChild(el('div', 'detail-name', { text: activeSeg.name }));
    segCard.appendChild(badgeRow);

    const valEl = el('div', 'detail-value', { text: activeSeg.rawValue || String(activeSeg.value) });
    valEl.style.color = resolveColor(colorVar);
    segCard.appendChild(valEl);

    if (activeSeg.description) {
      segCard.appendChild(el('div', 'detail-desc', { text: activeSeg.description }));
    }

    detail.appendChild(segCard);

    // ── Running total card (scoped to active chart only) ──
    const activeChart = charts[activeChartIdx];
    const activeRevealedSegs = revealedByChart[activeChartIdx];
    const runningTotal = activeRevealedSegs.reduce((sum, seg) => sum + seg.value, 0);

    const totalCard = el('div', 'detail-card detail-card-total');
    const totalLabel = activeChart.label ? `${activeChart.label} Total` : 'Running Total';
    totalCard.appendChild(el('div', 'detail-total-label', { text: totalLabel }));

    // Format: match currency symbol from first segment of active chart
    const sampleRaw = activeChart.segments[0]?.rawValue || '';
    let totalStr;
    if (sampleRaw.includes('$')) totalStr = '$' + runningTotal.toLocaleString();
    else if (sampleRaw.includes('%')) totalStr = runningTotal.toLocaleString() + '%';
    else totalStr = runningTotal.toLocaleString();
    totalCard.appendChild(el('div', 'detail-total-value', { text: totalStr }));

    detail.appendChild(totalCard);
  }

  body.appendChild(detail);
  s.appendChild(body);

  // Dot indicator
  const totalSteps = charts.reduce((s, c) => s + c.segments.length, 0);
  const dots = YC.renderers.dotIndicator(totalSteps, step);
  if (dots) s.appendChild(dots);

  return s;
};

// ── 7. Branch Choice Screen ────────────────────────────────────────

YC.renderers.branch = function(parentSlide, graph, thumbnailCache, focusedIdx) {
  const nextIds = parentSlide.next;
  const visitedSet = YC.engine.visitedBranches || new Set();

  // Count visited branches for this branch point
  const visitedCount = nextIds.filter(id => visitedSet.has(parentSlide.id + ':' + id)).length;
  const totalCount = nextIds.length;

  // Adaptive prompt text
  let promptText;
  if (visitedCount === 0) {
    promptText = 'Where should we go first?';
  } else if (visitedCount === totalCount) {
    promptText = 'All paths explored.';
  } else if (visitedCount === totalCount - 1) {
    promptText = 'One path remains:';
  } else {
    promptText = `We have covered ${visitedCount} of ${totalCount}. What is next?`;
  }

  const s = el('div', 'slide slide-branch');
  s.appendChild(el('div', 'branch-prompt', { text: promptText }));

  const cardsRow = el('div', 'branch-cards');

  // Determine default focus: first unvisited, or first if all visited
  let defaultFocus = 0;
  for (let i = 0; i < nextIds.length; i++) {
    if (!visitedSet.has(parentSlide.id + ':' + nextIds[i])) {
      defaultFocus = i;
      break;
    }
  }
  if (focusedIdx !== undefined && focusedIdx !== null) defaultFocus = focusedIdx;

  nextIds.forEach((nextId, idx) => {
    const targetSlide = graph.slides.get(nextId);
    const label = (targetSlide?.data?.title) || nextId;
    const isVisited = visitedSet.has(parentSlide.id + ':' + nextId);

    const card = el('div', 'branch-card');
    card.dataset.targetId = nextId;
    if (idx === defaultFocus) card.classList.add('focused');
    if (isVisited) card.classList.add('visited');

    const thumbWrap = el('div', 'branch-thumb-wrap');

    // Build thumbnail
    const cached = thumbnailCache?.get(nextId);
    if (cached) {
      const thumb = YC.renderers._makeThumb(cached);
      thumbWrap.appendChild(thumb.inner);
      requestAnimationFrame(() => {
        const w = thumbWrap.clientWidth || 250;
        YC.renderers._scaleThumb(thumb, w);
      });
    }

    // Visited indicator (checkmark badge)
    if (isVisited) {
      const badge = el('div', 'branch-visited-badge', { text: '\u2713' });
      thumbWrap.appendChild(badge);
    }

    card.appendChild(thumbWrap);
    card.appendChild(el('div', 'branch-card-label', { text: label }));
    cardsRow.appendChild(card);
  });

  s.appendChild(cardsRow);
  return s;
};

// ── Thumbnail helpers ──────────────────────────────────────────────

YC.renderers._makeThumb = function(slideEl, containerWidth) {
  // Returns { wrapper, inner } — wrapper is the .branch-thumb-inner container
  const SLIDE_W = 1280, SLIDE_H = 720;
  const inner = el('div', 'branch-thumb-inner');
  inner.style.width = SLIDE_W + 'px';
  inner.style.height = SLIDE_H + 'px';
  const clone = slideEl.cloneNode(true);
  // Remove dot indicators and toolbar from clone to keep it clean
  clone.querySelectorAll('.dot-indicator, #toolbar').forEach(e => e.remove());
  inner.appendChild(clone);
  return { inner };
};

YC.renderers._scaleThumb = function({ inner }, containerWidth) {
  const SLIDE_W = 1280;
  const scale = containerWidth / SLIDE_W;
  inner.style.transform = `scale(${scale})`;
};

// Pre-render a slide at step 0 (or step 1) for thumbnails
YC.renderers.renderForThumb = function(slide) {
  const step = slide.stepCount > 0 ? 1 : 0;
  return YC.renderers.render(slide, step);
};

YC.renderers.render = function(slide, step) {
  const s = step !== undefined ? step : (slide.stepCount > 0 ? 1 : 0);
  switch (slide.type) {
    case 'title':        return YC.renderers.title(slide);
    case 'numbered':     return YC.renderers.numbered(slide, s || 1);
    case 'icon-bullets': return YC.renderers.iconBullets(slide, s || 1);
    case 'hero':         return YC.renderers.hero(slide);
    case 'comparison':   return YC.renderers.comparison(slide);
    case 'bar-chart':    return YC.renderers.barChart(slide, s || 1);
    case 'statement':    return YC.renderers.statement(slide);
    case 'metric':       return YC.renderers.metric(slide);
    case 'tension':      return YC.renderers.tension(slide, s || 1);
    case 'pulse':        return YC.renderers.pulse(slide, s || 1);
    case 'sequence':     return YC.renderers.sequence(slide, s || 1);
    case 'blackout':      return YC.renderers.blackout(slide);
    case 'spotlight':     return YC.renderers.spotlight(slide);
    case 'mosaic-reveal': return YC.renderers.mosaicReveal(slide, s || 1);
    case 'layers':        return YC.renderers.layers(slide, s || 1);
    case 'timeline':      return YC.renderers.timeline(slide, s || 1);
    case 'annotate':      return YC.renderers.annotate(slide, s || 1);
    case 'image':         return YC.renderers.image(slide);
    case 'svg-reveal':    return YC.renderers.svgReveal(slide, s !== undefined ? s : 0);
    default: {
      const err = el('div', 'slide slide-error');
      err.innerHTML = `<h1>Unknown type</h1><p>${slide.type}</p>`;
      return err;
    }
  }
};

// ── v2 New Renderers ───────────────────────────────────────────────

// ── 8. Statement ───────────────────────────────────────────────────

YC.renderers.statement = function(slide) {
  const d = slide.data;
  const s = el('div', 'slide slide-statement');
  s.dataset.weight = d.weight || 'heavy';
  if (d.mood) s.dataset.mood = d.mood;

  if (d.text) {
    const textEl = el('div', 'statement-text', { html: parseInlineBold(d.text) });
    s.appendChild(textEl);
  }

  if (d.rule !== false && d.text) {
    s.appendChild(el('hr', 'statement-rule'));
  }

  return s;
};

// ── 9. Metric ──────────────────────────────────────────────────────

YC.renderers.metric = function(slide) {
  const d = slide.data;
  const bgMap = {
    gold:   '--color-accent-1',
    blue:   '--color-accent-2',
    green:  '--color-accent-3',
    orange: '--color-accent-4',
    purple: '--color-accent-5',
    navy:   '--color-primary'
  };

  const s = el('div', 'slide slide-metric');
  if (d.background && bgMap[d.background]) {
    s.style.background = `var(${bgMap[d.background]})`;
    s.classList.add('bg-colored');
  }

  if (d.label) s.appendChild(el('div', 'metric-label', { text: d.label }));
  s.appendChild(el('div', 'metric-value', { text: d.value || '' }));
  if (d.context) s.appendChild(el('div', 'metric-context', { text: d.context }));
  s.appendChild(el('div', 'metric-ambient'));

  return s;
};

// ── 10. Tension ────────────────────────────────────────────────────

YC.renderers.tension = function(slide, step) {
  const d = slide.data;
  const s = el('div', 'slide slide-tension');

  // Split layout is always in the DOM — animation only toggles opacity/transform
  const split = el('div', 'tension-split');

  const beforeFinal = el('div', 'tension-before-final');
  beforeFinal.appendChild(el('div', 't-heading', { text: d.before.heading }));
  if (d.before.body) beforeFinal.appendChild(el('div', 't-body', { text: d.before.body }));

  const divider = el('div', 'tension-divider');

  const after = el('div', 'tension-after');
  after.appendChild(el('div', 't-heading', { text: d.after.heading }));
  if (d.after.body) after.appendChild(el('div', 't-body', { text: d.after.body }));

  split.appendChild(beforeFinal);
  split.appendChild(divider);
  split.appendChild(after);
  s.appendChild(split);

  if (step <= 1) {
    // Overlay covers the split; split starts invisible for the reveal animation
    split.style.opacity = '0';
    beforeFinal.style.opacity = '0';
    divider.style.opacity = '0';
    after.style.opacity = '0';
    after.style.transform = 'translateX(40px)';

    const overlay = el('div', 'tension-before-overlay');
    overlay.appendChild(el('div', 't-heading', { text: d.before.heading }));
    if (d.before.body) overlay.appendChild(el('div', 't-body', { text: d.before.body }));
    s.appendChild(overlay);
  } else {
    // Direct render at step 2 (e.g. navigating from tree view)
    beforeFinal.style.opacity = '0.55';
    divider.style.opacity = '1';
    after.style.opacity = '1';
    after.style.transform = 'translateX(0)';
  }

  return s;
};

// ── 11. Pulse ──────────────────────────────────────────────────────

YC.renderers.pulse = function(slide, step) {
  const d = slide.data;
  const s = el('div', 'slide slide-pulse');

  if (d.title) {
    s.appendChild(el('div', 'pulse-title', { text: d.title }));
  }

  const vizArea = el('div', 'pulse-viz-area');
  const defaultColors = ['--color-accent-2', '--color-accent-1', '--color-accent-3', '--color-accent-4', '--color-accent-5'];
  const visibleSegs = d.segments.slice(0, step);

  if (d.viz === 'ring') {
    vizArea.appendChild(YC.renderers.donutRing(visibleSegs, d.segments, defaultColors));
  } else if (d.viz === 'line') {
    vizArea.appendChild(YC.renderers._pulseLine(visibleSegs, d.segments, defaultColors));
  } else {
    vizArea.appendChild(YC.renderers._pulseScale(visibleSegs, defaultColors));
  }

  s.appendChild(vizArea);

  // Stacking pill history — all revealed segments, newest at bottom
  if (visibleSegs.length > 0) {
    const history = el('div', 'pulse-history');
    visibleSegs.forEach((seg, idx) => {
      const age = visibleSegs.length - 1 - idx; // 0 = newest (bottom)
      if (age > 3) return; // hide very old items
      const colorVar = seg.color || defaultColors[idx % defaultColors.length];
      const pill = el('div', 'pulse-pill');
      pill.dataset.age = age;

      const swatch = el('div', 'pulse-pill-swatch');
      swatch.style.background = resolveColor(colorVar);
      pill.appendChild(swatch);

      pill.appendChild(el('div', 'pulse-pill-name', { text: seg.name }));

      const val = el('div', 'pulse-pill-value', { text: seg.rawValue || String(seg.value) });
      val.style.color = resolveColor(colorVar);
      pill.appendChild(val);

      history.appendChild(pill);
    });
    s.appendChild(history);
  }

  const dots = YC.renderers.dotIndicator(d.segments.length, step);
  if (dots) s.appendChild(dots);

  return s;
};

// ── Reusable donut ring ────────────────────────────────────────────
// segs: visible segments to draw; allSegs: all segments (for total scale)
YC.renderers.donutRing = function(segs, allSegs, defaultColors, size) {
  size = size || 260;
  const NS = 'http://www.w3.org/2000/svg';
  const cx = size / 2, cy = size / 2;
  const outerR = size * 0.42;
  const innerR = outerR * 0.55;
  const strokeW = outerR - innerR;
  const midR = innerR + strokeW / 2;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.style.overflow = 'visible';

  // Total is always the full dataset so the arc represents partial fill
  const total = (allSegs || segs).reduce((a, s) => a + s.value, 0) || 1;
  const totalSegs = (allSegs || segs).length;
  const gapDeg = totalSegs > 1 ? 2 : 0;
  let cumAngle = -90;

  segs.forEach((seg, i) => {
    const colorVar = seg.color || defaultColors[i % defaultColors.length];
    const span = (seg.value / total) * 360 - gapDeg;
    const startRad = (cumAngle * Math.PI) / 180;
    const endRad   = ((cumAngle + span) * Math.PI) / 180;

    const path = document.createElementNS(NS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', `var(${colorVar})`);
    path.setAttribute('stroke-width', strokeW);

    if (span >= 359.5) {
      const x1 = cx + midR * Math.cos(startRad);
      const y1 = cy + midR * Math.sin(startRad);
      const xM = cx + midR * Math.cos(startRad + Math.PI);
      const yM = cy + midR * Math.sin(startRad + Math.PI);
      path.setAttribute('d', `M${x1},${y1} A${midR},${midR} 0 1,1 ${xM},${yM} A${midR},${midR} 0 1,1 ${x1},${y1}`);
    } else {
      const x1 = cx + midR * Math.cos(startRad);
      const y1 = cy + midR * Math.sin(startRad);
      const x2 = cx + midR * Math.cos(endRad);
      const y2 = cy + midR * Math.sin(endRad);
      const large = span > 180 ? 1 : 0;
      path.setAttribute('d', `M${x1},${y1} A${midR},${midR} 0 ${large},1 ${x2},${y2}`);
    }
    svg.appendChild(path);

    cumAngle += span + gapDeg;
  });

  return svg;
};

// Keep old name as alias for backward compatibility
YC.renderers._pulseRing = function(segs, defaultColors) {
  return YC.renderers.donutRing(segs, segs, defaultColors);
};

YC.renderers._pulseLine = function(visSegs, allSegs, defaultColors) {
  const NS = 'http://www.w3.org/2000/svg';
  const w = 420, h = 180;
  const count = allSegs.length;
  const maxVal = Math.max(...allSegs.map(s => s.value)) * 1.15 || 1;
  const padX = 24, padY = 16;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);

  const xOf = i => padX + (i / Math.max(count - 1, 1)) * (w - 2 * padX);
  const yOf = v => h - padY - ((v / maxVal) * (h - 2 * padY));

  // Draw line segments
  for (let i = 1; i < visSegs.length; i++) {
    const line = document.createElementNS(NS, 'line');
    const colorVar = visSegs[i].color || defaultColors[i % defaultColors.length];
    line.setAttribute('x1', xOf(i - 1));
    line.setAttribute('y1', yOf(visSegs[i - 1].value));
    line.setAttribute('x2', xOf(i));
    line.setAttribute('y2', yOf(visSegs[i].value));
    line.setAttribute('stroke', `var(${colorVar})`);
    line.setAttribute('stroke-width', 3);
    svg.appendChild(line);
  }

  // Draw dots
  visSegs.forEach((seg, i) => {
    const colorVar = seg.color || defaultColors[i % defaultColors.length];
    const isActive = i === visSegs.length - 1;
    const circle = document.createElementNS(NS, 'circle');
    circle.setAttribute('cx', xOf(i));
    circle.setAttribute('cy', yOf(seg.value));
    circle.setAttribute('r', 6);
    circle.setAttribute('fill', `var(${colorVar})`);
    circle.setAttribute('opacity', isActive ? 1 : 0.5);
    svg.appendChild(circle);
  });

  return svg;
};

YC.renderers._pulseScale = function(segs, defaultColors) {
  const wrap = el('div', 'pulse-scale-wrap');
  const total = segs.reduce((a, s) => a + s.value, 0) || 1;

  segs.forEach((seg, i) => {
    const colorVar = seg.color || defaultColors[i % defaultColors.length];
    const pct = (seg.value / total) * 100;
    const item = el('div', 'pulse-scale-item');
    const bar = el('div', 'pulse-scale-bar');
    bar.style.width = Math.max(pct * 1.5, 20) + 'px';
    bar.style.height = '80px';
    bar.style.background = resolveColor(colorVar);
    item.appendChild(bar);
    item.appendChild(el('div', 'pulse-scale-label', { text: seg.name }));
    wrap.appendChild(item);
  });

  return wrap;
};

// ── 12. Sequence ───────────────────────────────────────────────────

YC.renderers.sequence = function(slide, step) {
  const d = slide.data;
  const s = el('div', 'slide slide-sequence');

  if (d.title) {
    s.appendChild(el('div', 'slide-heading', { text: d.title }));
    s.appendChild(hRule());
  }

  const row = el('div', 'items-row');
  const visItems = d.items.slice(0, step);

  visItems.forEach((item, idx) => {
    const isActive = idx === step - 1;

    // Connector line (before node, except first)
    if (idx > 0) {
      const conn = el('div', 'seq-connector');
      row.appendChild(conn);
    }

    const wrap = el('div', 'seq-node-wrap');
    const node = el('div', 'seq-node ' + (isActive ? 'active' : 'previous'));
    node.textContent = idx + 1;
    wrap.appendChild(node);
    wrap.appendChild(el('div', 'seq-node-label', { text: item.label }));
    row.appendChild(wrap);
  });

  s.appendChild(row);
  s.appendChild(hRule('margin-top:auto;'));

  const desc = el('div', 'desc-area');
  const active = d.items[step - 1];
  desc.textContent = active ? active.description : '';
  s.appendChild(desc);

  const dots = YC.renderers.dotIndicator(d.items.length, step);
  if (dots) s.appendChild(dots);

  return s;
};

// ── 13. Blackout ───────────────────────────────────────────────────

YC.renderers.blackout = function(slide) {
  const s = el('div', 'slide slide-blackout');
  s.appendChild(el('hr', 'blackout-hint'));
  return s;
};

// ── 14. Spotlight ──────────────────────────────────────────────────

YC.renderers.spotlight = function(slide) {
  const d = slide.data;
  const s = el('div', 'slide slide-spotlight');

  if (d.category) {
    const leftZone = el('div', 'spotlight-left');
    leftZone.appendChild(el('div', 'spotlight-category', { text: d.category }));
    leftZone.appendChild(el('hr', 'spotlight-accent-rule'));
    s.appendChild(leftZone);
  }

  const imgWrap = el('div', 'spotlight-image-wrap');
  if (d.image) {
    const img = el('img', null, { src: './images/' + d.image, alt: d.caption || '' });
    img.onerror = function() {
      this.replaceWith(el('div', 'spotlight-image-error', { text: '?' }));
    };
    imgWrap.appendChild(img);
  } else {
    imgWrap.appendChild(el('div', 'spotlight-image-error', { text: '?' }));
  }
  s.appendChild(imgWrap);

  if (d.caption) {
    s.appendChild(el('div', 'spotlight-caption', { text: d.caption }));
  }

  return s;
};

// ── v3 New Renderers ───────────────────────────────────────────────

// ── 15. Mosaic Reveal ──────────────────────────────────────────────

YC.renderers.mosaicReveal = function(slide, step) {
  const { heading, items } = slide.data;
  const s = el('div', 'slide slide-mosaic-reveal');

  const headingEl = el('div', 'mosaic-heading');
  headingEl.dataset.hasHeading = heading ? 'true' : 'false';
  headingEl.textContent = heading;
  s.appendChild(headingEl);

  if (items.length <= 1) {
    s.appendChild(el('div', 'mosaic-empty', { text: 'No cards defined. Add items to the mosaic-reveal slide.' }));
    return s;
  }

  const count = items.length;
  let cols, rows;
  if (count === 2)             { cols = 1; rows = 2; }
  else if (count <= 4)         { cols = 2; rows = 2; }
  else if (count <= 6)         { cols = 2; rows = 3; }
  else if (count <= 8)         { cols = 2; rows = 4; }
  else                         { cols = 2; rows = Math.ceil(count / 2); }

  const grid = el('div', 'mosaic-grid');
  grid.style.gridTemplateColumns = `repeat(${cols}, 10rem)`;
  grid.style.gridTemplateRows = `repeat(${rows}, 8rem)`;

  items.forEach((item, idx) => {
    const revealed = idx <= step - 1;
    const card = el('div', 'mosaic-card');
    card.dataset.idx = idx;
    card.dataset.state = revealed ? 'revealed' : 'hidden';

    const back = el('div', 'mosaic-card-back');
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'mosaic-diamond');
    svg.setAttribute('viewBox', '0 0 40 40');
    svg.setAttribute('width', '40');
    svg.setAttribute('height', '40');
    const rect = document.createElementNS(NS, 'rect');
    rect.setAttribute('x', '10'); rect.setAttribute('y', '10');
    rect.setAttribute('width', '20'); rect.setAttribute('height', '20');
    rect.setAttribute('transform', 'rotate(45 20 20)');
    rect.setAttribute('fill', 'none');
    rect.setAttribute('stroke', 'var(--color-accent-1)');
    rect.setAttribute('stroke-width', '1.5');
    rect.setAttribute('opacity', '0.15');
    svg.appendChild(rect);
    back.appendChild(svg);
    card.appendChild(back);

    const face = el('div', 'mosaic-card-face');
    if (item.icon) {
      const img = el('img', 'mosaic-card-icon', { src: './icons/' + item.icon, alt: item.title });
      img.onerror = function() {
        this.style.display = 'none';
        console.warn(`[YarnCast] Icon not found: ./icons/${item.icon}`);
      };
      face.appendChild(img);
    }
    face.appendChild(el('div', 'mosaic-card-title', { text: item.title }));
    card.appendChild(face);
    grid.appendChild(card);
  });

  s.appendChild(grid);

  const dots = YC.renderers.dotIndicator(items.length, step);
  if (dots) s.appendChild(dots);

  return s;
};

// ── 16. Layers ─────────────────────────────────────────────────────

YC.renderers.layers = function(slide, step) {
  const { heading, shape, items } = slide.data;
  const s = el('div', 'slide slide-layers');

  const headingEl = el('div', 'layers-heading');
  headingEl.dataset.hasHeading = heading ? 'true' : 'false';
  headingEl.textContent = heading;
  s.appendChild(headingEl);

  if (items.length === 0) {
    s.appendChild(el('div', 'layers-empty', { text: 'No layers defined. Add items to the layers slide.' }));
    return s;
  }

  const stack = el('div', 'layers-stack');
  const visibleCount = Math.min(step, items.length);

  for (let i = 0; i < visibleCount; i++) {
    const item = items[i];
    const isActive = i === visibleCount - 1;
    const band = YC.renderers._layersBand(item, i, isActive, shape);
    stack.appendChild(band);
  }

  s.appendChild(stack);

  const dots = YC.renderers.dotIndicator(items.length, step);
  if (dots) s.appendChild(dots);

  return s;
};

YC.renderers._layersBand = function(item, i, isActive, shape) {
  const band = el('div', 'layers-band');
  band.dataset.idx = i;
  band.dataset.active = isActive ? 'true' : 'false';

  // Color
  let bg;
  if (i === 0)      bg = 'color-mix(in srgb, var(--color-primary) 90%, black)';
  else if (i === 1) bg = 'var(--color-primary)';
  else              bg = `color-mix(in srgb, var(--color-primary) ${100 - i * 20}%, white)`;
  band.style.background = bg;

  // Width for pyramid
  if (shape === 'pyramid') {
    const widthPct = Math.max(4, 100 - i * 16);
    band.style.width = widthPct + '%';
  }

  // Text colors
  const isDark = i <= 1;
  const labelColor = isDark ? '#ffffff' : 'var(--color-text-heading)';
  const descColor  = isDark ? 'rgba(255,255,255,0.7)' : 'var(--color-text-muted)';

  const labelEl = el('div', 'layers-band-label', { text: item.label });
  labelEl.style.color = labelColor;
  band.appendChild(labelEl);

  if (item.description) {
    const descEl = el('div', 'layers-band-desc', { text: item.description });
    descEl.style.color = descColor;
    band.appendChild(descEl);
  }

  return band;
};

// ── 17. Timeline ───────────────────────────────────────────────────

function _bezierPoint(t, p0, p1, p2, p3) {
  const u = 1 - t;
  return {
    x: u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x,
    y: u*u*u*p0.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p3.y
  };
}

function _bezierTangent(t, p0, p1, p2, p3) {
  const u = 1 - t;
  return {
    x: 3*u*u*(p1.x-p0.x) + 6*u*t*(p2.x-p1.x) + 3*t*t*(p3.x-p2.x),
    y: 3*u*u*(p1.y-p0.y) + 6*u*t*(p2.y-p1.y) + 3*t*t*(p3.y-p2.y)
  };
}

YC.renderers._bezierArcLength = function _bezierArcLength(t, p0, p1, p2, p3, segments) {
  segments = segments || 50;
  let length = 0;
  let prev = _bezierPoint(0, p0, p1, p2, p3);
  const steps = Math.ceil(segments * t);
  for (let i = 1; i <= steps; i++) {
    const ti = i / segments;
    const curr = _bezierPoint(ti, p0, p1, p2, p3);
    length += Math.sqrt((curr.x - prev.x)**2 + (curr.y - prev.y)**2);
    prev = curr;
  }
  return length;
}

YC.renderers.timeline = function(slide, step) {
  const { heading, items } = slide.data;
  const s = el('div', 'slide slide-timeline');

  const headingEl = el('div', 'timeline-heading');
  headingEl.dataset.hasHeading = heading ? 'true' : 'false';
  headingEl.textContent = heading;
  s.appendChild(headingEl);

  if (items.length === 0) {
    s.appendChild(el('div', 'timeline-empty', { text: 'No events defined. Add items to the timeline slide.' }));
    return s;
  }

  const canvas = el('div', 'timeline-canvas');
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'timeline-svg');
  svg.setAttribute('viewBox', '0 0 1000 1000');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const P0 = {x:80,y:880}, C1 = {x:250,y:650}, C2 = {x:750,y:350}, P3 = {x:920,y:120};
  const pathD = 'M 80 880 C 250 650 750 350 920 120';

  const totalLen = YC.renderers._bezierArcLength(1, P0, C1, C2, P3);

  // Background path
  const pathBg = document.createElementNS(NS, 'path');
  pathBg.setAttribute('class', 'timeline-path-bg');
  pathBg.setAttribute('d', pathD);
  pathBg.setAttribute('fill', 'none');
  pathBg.setAttribute('stroke', 'var(--color-accent-1)');
  pathBg.setAttribute('stroke-width', '3');
  pathBg.setAttribute('opacity', '0.15');
  pathBg.setAttribute('stroke-dasharray', totalLen);
  pathBg.setAttribute('stroke-dashoffset', totalLen);
  svg.appendChild(pathBg);

  // Drawn path up to current event
  const currentItem = items[step - 1];
  const lenToEvent = currentItem ? YC.renderers._bezierArcLength(currentItem.t, P0, C1, C2, P3) : 0;
  const drawnOffset = totalLen - lenToEvent;

  const pathDrawn = document.createElementNS(NS, 'path');
  pathDrawn.setAttribute('class', 'timeline-path-drawn');
  pathDrawn.setAttribute('d', pathD);
  pathDrawn.setAttribute('fill', 'none');
  pathDrawn.setAttribute('stroke', 'var(--color-accent-1)');
  pathDrawn.setAttribute('stroke-width', '3');
  pathDrawn.setAttribute('opacity', '0.3');
  pathDrawn.setAttribute('stroke-dasharray', totalLen);
  pathDrawn.setAttribute('stroke-dashoffset', drawnOffset);
  svg.appendChild(pathDrawn);

  // Render revealed events (uses _timelineEventGroup defined below)
  for (let i = 0; i < step && i < items.length; i++) {
    svg.appendChild(YC.renderers._timelineEventGroup(items[i], i, P0, C1, C2, P3, i === step - 1));
  }

  canvas.appendChild(svg);
  s.appendChild(canvas);

  const dots = YC.renderers.dotIndicator(items.length, step);
  if (dots) s.appendChild(dots);

  return s;
};

YC.renderers._timelineEventGroup = function(item, idx, P0, C1, C2, P3, isActive) {
  const NS = 'http://www.w3.org/2000/svg';
  const armLen = 80;
  const pt = _bezierPoint(item.t, P0, C1, C2, P3);
  const tang = _bezierTangent(item.t, P0, C1, C2, P3);
  const len = Math.sqrt(tang.x * tang.x + tang.y * tang.y);
  const nx = len > 0 ? -tang.y / len : 0;
  const ny = len > 0 ?  tang.x / len : 1;
  const isLeft = idx % 2 === 0;
  const armEndX = isLeft ? pt.x + nx * armLen : pt.x - nx * armLen;
  const armEndY = isLeft ? pt.y + ny * armLen : pt.y - ny * armLen;
  const anchor  = isLeft ? 'end' : 'start';

  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'timeline-event');
  g.setAttribute('data-idx', idx);

  const circle = document.createElementNS(NS, 'circle');
  circle.setAttribute('class', 'timeline-node ' + (isActive ? 'active' : 'previous'));
  circle.setAttribute('cx', pt.x);
  circle.setAttribute('cy', pt.y);
  circle.setAttribute('r', isActive ? '16' : '12');
  circle.setAttribute('fill', 'var(--color-accent-1)');
  circle.setAttribute('opacity', isActive ? '1.0' : '0.7');
  g.appendChild(circle);

  const arm = document.createElementNS(NS, 'line');
  arm.setAttribute('class', 'timeline-arm');
  arm.setAttribute('x1', pt.x); arm.setAttribute('y1', pt.y);
  arm.setAttribute('x2', armEndX); arm.setAttribute('y2', armEndY);
  arm.setAttribute('stroke', 'var(--color-accent-1)');
  arm.setAttribute('stroke-width', '1.5');
  arm.setAttribute('opacity', '0.4');
  g.appendChild(arm);

  const labelG = document.createElementNS(NS, 'g');
  labelG.setAttribute('class', 'timeline-label-group');
  labelG.setAttribute('transform', `translate(${armEndX},${armEndY})`);
  labelG.setAttribute('opacity', '1');

  const dateText = document.createElementNS(NS, 'text');
  dateText.setAttribute('class', 'timeline-date');
  dateText.setAttribute('text-anchor', anchor);
  dateText.setAttribute('dy', '-12');
  dateText.setAttribute('font-size', '28');
  dateText.setAttribute('font-weight', '700');
  dateText.setAttribute('fill', 'var(--color-text-heading)');
  dateText.textContent = item.date;
  labelG.appendChild(dateText);

  const labelText = document.createElementNS(NS, 'text');
  labelText.setAttribute('class', 'timeline-label-text');
  labelText.setAttribute('text-anchor', anchor);
  labelText.setAttribute('dy', '14');
  labelText.setAttribute('font-size', '24');
  labelText.setAttribute('font-weight', '600');
  labelText.setAttribute('fill', 'var(--color-text-heading)');
  labelText.textContent = item.label;
  labelG.appendChild(labelText);

  if (item.description) {
    const descText = document.createElementNS(NS, 'text');
    descText.setAttribute('class', 'timeline-desc');
    descText.setAttribute('text-anchor', anchor);
    descText.setAttribute('dy', '40');
    descText.setAttribute('font-size', '20');
    descText.setAttribute('font-weight', '400');
    descText.setAttribute('fill', 'var(--color-text-muted)');
    descText.textContent = item.description;
    labelG.appendChild(descText);
  }

  g.appendChild(labelG);
  return g;
};

// ── 18. Annotate ───────────────────────────────────────────────────

YC.renderers.annotate = function(slide, step) {
  const { image, items } = slide.data;
  const s = el('div', 'slide slide-annotate');

  const imageWrap = el('div', 'annotate-image-wrap');
  if (image) {
    const img = el('img', 'annotate-image', { src: './images/' + image, alt: '' });
    img.onerror = function() {
      this.replaceWith(el('div', 'annotate-image-error', { text: `Image not found: ${image}. Check the images/ folder.` }));
    };
    imageWrap.appendChild(img);
  } else {
    imageWrap.appendChild(el('div', 'annotate-image-error', { text: 'No image specified. Add an image field to the annotate slide.' }));
  }
  s.appendChild(imageWrap);

  const layer = el('div', 'annotate-layer');
  const armLen = 6;

  for (let i = 0; i < step && i < items.length; i++) {
    const item = items[i];
    const isActive = i === step - 1;
    const { x, y } = item;

    let pillX, pillY;
    if (x < 50 && y < 50)       { pillX = x + armLen; pillY = y + armLen; }
    else if (x >= 50 && y < 50) { pillX = x - armLen; pillY = y + armLen; }
    else if (x < 50 && y >= 50) { pillX = x + armLen; pillY = y - armLen; }
    else                         { pillX = x - armLen; pillY = y - armLen; }

    const group = el('div', 'annotate-marker-group');
    group.dataset.idx = i;
    group.dataset.dimmed = isActive ? 'false' : 'true';

    const marker = el('div', 'annotate-marker');
    marker.style.left = x + '%';
    marker.style.top  = y + '%';
    marker.appendChild(el('span', 'annotate-marker-num', { text: String(i + 1) }));
    group.appendChild(marker);

    const NS = 'http://www.w3.org/2000/svg';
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

    const pill = el('div', 'annotate-pill');
    pill.style.left = pillX + '%';
    pill.style.top  = pillY + '%';
    pill.appendChild(el('div', 'annotate-pill-label', { text: item.label }));
    if (item.description) {
      pill.appendChild(el('div', 'annotate-pill-desc', { text: item.description }));
    }
    group.appendChild(pill);

    layer.appendChild(group);
  }

  s.appendChild(layer);

  const dots = YC.renderers.dotIndicator(items.length, step);
  if (dots) s.appendChild(dots);

  return s;
};

// ── v4 New Renderers ───────────────────────────────────────────────

// ── 19. Image ─────────────────────────────────────────────────────

YC.renderers.image = function(slide) {
  const d = slide.data;
  const s = el('div', 'slide slide-image');

  if (!d.image) {
    s.classList.add('slide-image-error');
    s.appendChild(el('div', 'image-error-msg', { text: 'No image specified. Add an image field to use the image slide type.' }));
    return s;
  }

  const img = el('img', 'image-img', {
    src: './images/' + d.image,
    alt: d.caption || '',
    style: 'object-position: ' + (d.focus || 'center center'),
  });

  img.onerror = function() {
    s.querySelector('.image-caption-gradient')?.remove();
    s.querySelector('.image-caption')?.remove();
    this.replaceWith(el('div', 'image-error-msg', {
      text: `Image not found: ${d.image}. Check the images/ folder.`
    }));
    s.classList.add('slide-image-error');
  };

  s.appendChild(img);

  if (d.caption) {
    s.appendChild(el('div', 'image-caption-gradient'));
    s.appendChild(el('div', 'image-caption', { text: d.caption }));
  }

  return s;
};

// ── 20. SVG Reveal ────────────────────────────────────────────────

YC.renderers.svgReveal = function(slide, step) {
  const d = slide.data;
  const s = el('div', 'slide slide-svg-reveal');

  // Error: no svg field
  if (!d.svg) {
    s.classList.add('slide-svg-reveal-error');
    s.appendChild(el('div', 'svg-reveal-error-msg', { text: 'No SVG specified. Add an svg field to use the svg-reveal slide type.' }));
    return s;
  }

  // Error: svg failed to load
  if (d.svgContent === null) {
    s.classList.add('slide-svg-reveal-error');
    s.appendChild(el('div', 'svg-reveal-error-msg', { text: `SVG not found: ${d.svg}. Check the images/ folder and ensure the file is accessible.` }));
    return s;
  }

  // Heading
  const headingEl = el('div', 'svg-reveal-heading');
  headingEl.dataset.hasHeading = d.heading ? 'true' : 'false';
  headingEl.textContent = d.heading || '';
  s.appendChild(headingEl);

  // Canvas
  const canvas = el('div', 'svg-reveal-canvas');
  canvas.innerHTML = d.svgContent;

  const svgEl = canvas.querySelector('svg');
  if (svgEl) {
    const stepValues = d.stepValues;
    const isFinalState = step >= stepValues.length && stepValues.length > 0;

    svgEl.querySelectorAll('[data-step]').forEach(stepEl => {
      const sv = parseInt(stepEl.getAttribute('data-step'), 10);
      if (isNaN(sv) || sv <= 0) return;
      const idx = stepValues.indexOf(sv);
      if (idx < 0) return;

      stepEl.style.transition = 'none';
      if (idx < step - 1) {
        stepEl.style.opacity = isFinalState ? '1' : '0.7';
        stepEl.style.transform = 'translateY(0)';
      } else if (idx === step - 1) {
        stepEl.style.opacity = '1';
        stepEl.style.transform = 'translateY(0)';
      } else {
        stepEl.style.opacity = '0';
        stepEl.style.transform = 'translateY(0)';
      }
    });
  }

  s.appendChild(canvas);

  const dots = YC.renderers.dotIndicator(slide.stepCount, step);
  if (dots) s.appendChild(dots);

  return s;
};

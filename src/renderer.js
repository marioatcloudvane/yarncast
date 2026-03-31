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

    // ── Running total card ──
    const totalCard = el('div', 'detail-card detail-card-total');
    totalCard.appendChild(el('div', 'detail-total-label', { text: 'Running Total' }));

    // Running total = sum of all revealed segments
    let runningTotal = 0;
    let gS2 = 0;
    for (const chart of charts) {
      for (const seg of chart.segments) {
        gS2++;
        if (gS2 <= step) runningTotal += seg.value;
      }
    }
    // Format: if original values used currency symbols, show matching format
    const sampleRaw = charts[0]?.segments[0]?.rawValue || '';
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
  const s = el('div', 'slide slide-branch');
  s.appendChild(el('div', 'branch-prompt', { text: 'Choose a topic:' }));

  const cardsRow = el('div', 'branch-cards');
  const nextIds = parentSlide.next;

  nextIds.forEach((nextId, idx) => {
    const targetSlide = graph.slides.get(nextId);
    const label = (targetSlide?.data?.title) || nextId;

    const card = el('div', 'branch-card');
    card.dataset.targetId = nextId;
    if (idx === focusedIdx) card.classList.add('focused');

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
    if (YC.engine.visitedBranches && YC.engine.visitedBranches.has(parentSlide.id + ':' + nextId)) {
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
    default: {
      const err = el('div', 'slide slide-error');
      err.innerHTML = `<h1>Unknown type</h1><p>${slide.type}</p>`;
      return err;
    }
  }
};

// parser.js — YC.parse(text) → SlideGraph
// Parses the <script type="text/markdown" id="deck"> content into a slide graph.

window.YC = window.YC || {};

/**
 * @typedef {{ id:string, type:string, next:string[], stepCount:number, data:object }} SlideData
 * @typedef {{ slides:Map<string,SlideData>, entryId:string }} SlideGraph
 */

YC.parse = function(text) {
  // Split on bare "---" lines (slide separators)
  // Trim leading/trailing whitespace first
  const raw = text.trim();
  const chunks = raw.split(/\n---\n/).map(c => c.trim()).filter(c => c.length > 0);

  const slides = new Map();
  const errors = [];

  // ── Preamble detection ──
  let preamble = null;
  let slideChunks = chunks;

  if (chunks.length > 0 && !chunks[0].match(/^id:/m)) {
    // First chunk has no 'id:' field — it's a preamble
    preamble = YC._parsePreamble(chunks[0]);
    slideChunks = chunks.slice(1);
  }

  for (const chunk of slideChunks) {
    const slide = YC._parseSlide(chunk, errors);
    if (!slide) continue;
    if (slides.has(slide.id)) {
      errors.push(`Duplicate slide ID: "${slide.id}"`);
      continue;
    }
    slides.set(slide.id, slide);
  }

  if (slides.size === 0 && errors.length === 0) {
    errors.push('No slides found. Check your deck content.');
  }

  const entryId = slides.size > 0 ? [...slides.keys()][0] : null;

  // Validate next references
  for (const [, slide] of slides) {
    const valid = [];
    for (const nextId of slide.next) {
      if (!slides.has(nextId)) {
        console.warn(`[YarnCast] Slide "${slide.id}" references unknown next ID "${nextId}" — treating as dead end.`);
      } else {
        valid.push(nextId);
      }
    }
    slide.next = valid;
  }

  return { slides, entryId, errors, preamble };
};

YC._parsePreamble = function(chunk) {
  const lines = chunk.split('\n');
  const result = { duration: null, title: null, mosaic: null };

  let inMosaic = false;
  const mosaicItems = [];

  for (const line of lines) {
    const tl = line.trim();
    if (tl === '[mosaic]') { inMosaic = true; continue; }
    if (inMosaic) {
      const mm = tl.match(/^(\d+)\.\s+([^\|]+\.svg)\s*\|\s*(.+)$/i);
      if (mm) mosaicItems.push({ icon: mm[2].trim(), label: mm[3].trim() });
      continue;
    }
    const kv = tl.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (kv) {
      const key = kv[1].trim().toLowerCase();
      const val = kv[2].trim();
      if (key === 'duration') result.duration = parseInt(val, 10) || null;
      else if (key === 'title') result.title = val;
    }
  }

  if (mosaicItems.length >= 2) result.mosaic = mosaicItems;
  return result;
};

YC._parseSlide = function(chunk, errors) {
  const lines = chunk.split('\n');

  // Parse YAML-like metadata until blank line
  const meta = {};
  let i = 0;
  while (i < lines.length && lines[i].trim() !== '') {
    const m = lines[i].match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (m) meta[m[1].trim()] = m[2].trim();
    i++;
  }
  // Skip blank line separator
  while (i < lines.length && lines[i].trim() === '') i++;
  const body = lines.slice(i).join('\n').trim();

  if (!meta.id) {
    errors.push(`Slide missing required 'id' field. Chunk: "${chunk.slice(0, 60)}..."`);
    return null;
  }
  if (!meta.type) {
    errors.push(`Slide "${meta.id}" missing required 'type' field.`);
    return null;
  }

  const next = meta.next
    ? meta.next.split(',').map(s => s.trim()).filter(Boolean)
    : [];

  const base = { id: meta.id, type: meta.type, next, data: {}, stepCount: 0 };

  let slide;
  switch (meta.type) {
    case 'title':       slide = YC._parseTitle(base, body); break;
    case 'numbered':    slide = YC._parseNumbered(base, body); break;
    case 'icon-bullets':slide = YC._parseIconBullets(base, body); break;
    case 'hero':        slide = YC._parseHero(base, meta, body); break;
    case 'comparison':  slide = YC._parseComparison(base, body); break;
    case 'bar-chart':   slide = YC._parseBarChart(base, body); break;
    case 'statement':   slide = YC._parseStatement(base, meta, body); break;
    case 'metric':      slide = YC._parseMetric(base, meta, body); break;
    case 'tension':     slide = YC._parseTension(base, body); break;
    case 'pulse':       slide = YC._parsePulse(base, meta, body); break;
    case 'sequence':    slide = YC._parseSequence(base, meta, body); break;
    case 'blackout':       slide = YC._parseBlackout(base, meta, body); break;
    case 'spotlight':      slide = YC._parseSpotlight(base, meta, body); break;
    case 'mosaic-reveal':  slide = YC._parseMosaicReveal(base, body); break;
    case 'layers':         slide = YC._parseLayers(base, meta, body); break;
    case 'timeline':       slide = YC._parseTimeline(base, meta, body); break;
    case 'annotate':       slide = YC._parseAnnotate(base, meta, body); break;
    case 'image':          slide = YC._parseImage(base, meta, body); break;
    case 'svg-reveal':     slide = YC._parseSvgReveal(base, meta, body); break;
    default:
      errors.push(`Slide "${meta.id}" has unknown type "${meta.type}".`);
      return null;
  }

  // ── Cross-cutting metadata extraction ──
  if (slide) {
    slide.data.transition = YC._parseTransition(meta, slide.id);
    slide.data.mosaicHighlight = meta['mosaic-highlight'] ? parseInt(meta['mosaic-highlight'], 10) : null;
    if (['metric', 'pulse', 'blackout'].includes(slide.type)) {
      slide.data.ambient = meta['ambient'] === 'off' ? false : true;
    }
  }

  return slide;
};

// ── Title ──────────────────────────────────────────────────────────

YC._parseTitle = function(base, body) {
  const lines = body.split('\n').map(l => l.trim()).filter(Boolean);
  const data = { title: '', subtitle: '', author: '', date: '' };
  for (const line of lines) {
    if (line.startsWith('### '))      { data.author = line.slice(4).trim(); }
    else if (line.startsWith('## '))  { data.subtitle = line.slice(3).trim(); }
    else if (line.startsWith('# '))   { data.title = line.slice(2).trim(); }
    else if (!data.title)             { data.title = line; }
  }
  base.data = data;
  base.stepCount = 0;
  return base;
};

// ── Numbered Reveal ────────────────────────────────────────────────

YC._parseNumbered = function(base, body) {
  const lines = body.split('\n');
  let title = '';
  const items = [];
  let currentItem = null;
  let descLines = [];

  for (const line of lines) {
    const tl = line.trim();
    if (tl.startsWith('# ')) { title = tl.slice(2).trim(); continue; }

    // Numbered item: "1. Label text"
    const im = tl.match(/^(\d+)\.\s+(.+)$/);
    if (im) {
      if (currentItem) { currentItem.description = descLines.join(' ').trim(); }
      currentItem = { label: im[2].trim(), description: '' };
      descLines = [];
      items.push(currentItem);
      continue;
    }

    // Indented description
    if (currentItem && tl.length > 0) {
      descLines.push(tl);
    }
  }
  if (currentItem) currentItem.description = descLines.join(' ').trim();

  if (items.length < 2) {
    console.warn(`[YarnCast] Numbered slide "${base.id}" has fewer than 2 items.`);
  }

  base.data = { title, items };
  base.stepCount = items.length;
  return base;
};

// ── Icon Bullet List ───────────────────────────────────────────────

YC._parseIconBullets = function(base, body) {
  const lines = body.split('\n');
  let title = '';
  const items = [];
  let currentItem = null;
  let descLines = [];

  for (const line of lines) {
    const tl = line.trim();
    if (tl.startsWith('# ')) { title = tl.slice(2).trim(); continue; }

    // "1. icon.svg | Label"
    const im = tl.match(/^(\d+)\.\s+([^\|]+\.svg)\s*\|\s*(.+)$/i);
    if (im) {
      if (currentItem) { currentItem.description = descLines.join(' ').trim(); }
      currentItem = { icon: im[2].trim(), label: im[3].trim(), description: '' };
      descLines = [];
      items.push(currentItem);
      continue;
    }

    if (currentItem && tl.length > 0) {
      descLines.push(tl);
    }
  }
  if (currentItem) currentItem.description = descLines.join(' ').trim();

  base.data = { title, items };
  base.stepCount = items.length;
  return base;
};

// ── Hero + Content ─────────────────────────────────────────────────

YC._parseHero = function(base, meta, body) {
  const tl = body.trim();
  const isQuote = tl.startsWith('> ');

  let quote = '', attribution = '', bodyText = '';

  if (isQuote) {
    const qLines = tl.split('\n');
    const quoteParts = [];
    let attrFound = false;
    for (const l of qLines) {
      const trl = l.trim();
      if (trl.startsWith('> ')) { quoteParts.push(trl.slice(2)); }
      else if (trl.startsWith('--') || trl.startsWith('—')) { attribution = trl.replace(/^[-—]+\s*/, ''); attrFound = true; }
      else if (attrFound) { attribution += ' ' + trl; }
    }
    quote = quoteParts.join(' ').trim();
  } else {
    bodyText = tl;
  }

  base.data = {
    heroPosition: meta['hero-position'] || 'left',
    heroIcon:     meta['hero-icon'] || '',
    heroLabel:    meta['hero-label'] || '',
    heroColor:    meta['hero-color'] || '--color-primary',
    category:     meta['category'] || '',
    isQuote:      isQuote,
    body:         bodyText,
    quote,
    attribution,
  };
  base.stepCount = 0;
  return base;
};

// ── Comparison / VS ────────────────────────────────────────────────

YC._parseComparison = function(base, body) {
  // Parse [left] and [right] sections
  const parseSide = (sectionText) => {
    const result = { icon: '', label: '', heading: '', body: '', tagline: '' };
    const lines = sectionText.split('\n');
    let bodyLines = [];
    let inBody = false;
    for (const line of lines) {
      const tl = line.trim();
      const kv = tl.match(/^(icon|label|heading|body|tagline):\s*(.+)$/i);
      if (kv) {
        const key = kv[1].toLowerCase();
        if (key === 'body') { inBody = true; bodyLines = [kv[2]]; }
        else { inBody = false; result[key] = kv[2].trim(); }
      } else if (inBody && tl.length > 0) {
        bodyLines.push(tl);
      }
    }
    if (bodyLines.length) result.body = bodyLines.join(' ').trim();
    return result;
  };

  const leftMatch  = body.match(/\[left\]([\s\S]*?)(?=\[right\]|$)/i);
  const rightMatch = body.match(/\[right\]([\s\S]*?)$/i);

  base.data = {
    left:  leftMatch  ? parseSide(leftMatch[1])  : {},
    right: rightMatch ? parseSide(rightMatch[1]) : {},
  };
  base.stepCount = 0;
  return base;
};

// ── Bar Chart ──────────────────────────────────────────────────────

YC._parseBarChart = function(base, body) {
  const lines = body.split('\n');
  let title = '';
  const charts = [];
  let currentChart = null;
  let currentSeg = null;
  let segDescLines = [];

  const flushSeg = () => {
    if (currentSeg) {
      currentSeg.description = segDescLines.join(' ').trim();
      segDescLines = [];
    }
  };

  for (const line of lines) {
    const tl = line.trim();

    if (tl.startsWith('# ')) { title = tl.slice(2).trim(); continue; }

    // [chart: Label]
    const cm = tl.match(/^\[chart:\s*(.+)\]$/i);
    if (cm) {
      flushSeg();
      currentSeg = null;
      currentChart = { label: cm[1].trim(), segments: [] };
      charts.push(currentChart);
      continue;
    }

    // "- Name | value | --color-var" (color optional)
    const sm = tl.match(/^-\s+([^|]+)\|\s*([\d,.$%\s\w]+?)(?:\s*\|\s*(--[\w-]+))?\s*$/);
    if (sm && currentChart) {
      flushSeg();
      const rawValue = sm[2].trim().replace(/[,$%\s]/g, '');
      const value = parseFloat(rawValue) || 0;
      if (value <= 0) console.warn(`[YarnCast] Bar chart segment value "${sm[2]}" in "${base.id}" is not a positive number.`);
      currentSeg = {
        name: sm[1].trim(),
        value,
        rawValue: sm[2].trim(),
        description: '',
        color: sm[3] ? sm[3].trim() : null,
      };
      currentChart.segments.push(currentSeg);
      segDescLines = [];
      continue;
    }

    // Indented segment description
    if (currentSeg && tl.length > 0 && !tl.startsWith('[')) {
      segDescLines.push(tl);
    }
  }
  flushSeg();

  const totalSteps = charts.reduce((s, c) => s + c.segments.length, 0);

  base.data = { title, charts };
  base.stepCount = totalSteps;
  return base;
};

// ── v2 Parsers ─────────────────────────────────────────────────────

YC._parseTransition = function(meta, slideId) {
  const raw = meta['transition'];
  if (!raw) return 'push';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'push' || normalized === 'vanish') return normalized;
  console.warn(`[YarnCast] Slide "${slideId}": unknown transition "${raw}" — using "push". Valid values: push, vanish.`);
  return 'push';
};

YC._parseStatement = function(base, meta, body) {
  const weight = (meta['weight'] || 'heavy').toLowerCase();
  const mood = meta['mood'] === 'gravity' ? 'gravity' : null;
  base.data = {
    text: body.trim(),
    weight: weight === 'light' ? 'light' : 'heavy',
    mood: mood,
    rule: meta['rule'] !== 'false'
  };
  base.stepCount = 0;
  return base;
};

YC._parseMetric = function(base, meta, body) {
  const lines = body.split('\n').map(l => l.trim()).filter(Boolean);
  const validBgs = ['gold', 'blue', 'green', 'orange', 'purple', 'navy'];
  const bg = meta['background'];
  base.data = {
    value:   lines[0] || '',
    label:   lines[1] || '',
    context: lines[2] || '',
    background: (bg && validBgs.includes(bg.toLowerCase())) ? bg.toLowerCase() : null
  };
  base.stepCount = 0;
  return base;
};

YC._parseTension = function(base, body) {
  const parseSection = function(sectionText) {
    const lines = sectionText.split('\n');
    let heading = '', bodyText = '';
    for (const line of lines) {
      const tl = line.trim();
      if (tl.startsWith('# ')) { heading = tl.slice(2).trim(); continue; }
      const kv = tl.match(/^body:\s*(.+)$/i);
      if (kv) { bodyText = kv[1].trim(); }
    }
    return { heading, body: bodyText };
  };
  const beforeMatch = body.match(/\[before\]([\s\S]*?)(?=\[after\]|$)/i);
  const afterMatch  = body.match(/\[after\]([\s\S]*?)$/i);
  base.data = {
    before: beforeMatch ? parseSection(beforeMatch[1]) : { heading: '', body: '' },
    after:  afterMatch  ? parseSection(afterMatch[1])  : { heading: '', body: '' }
  };
  base.stepCount = 2;
  return base;
};

YC._parsePulse = function(base, meta, body) {
  const lines = body.split('\n');
  let title = '';
  const segments = [];
  let currentSeg = null;
  let descLines = [];
  const validViz = ['ring', 'line', 'scale'];
  const viz = (meta['viz'] || '').toLowerCase();

  if (!validViz.includes(viz)) {
    console.warn(`[YarnCast] Pulse slide "${base.id}" has invalid viz "${meta['viz']}". Valid: ring, line, scale.`);
  }

  const flushSeg = () => {
    if (currentSeg) { currentSeg.description = descLines.join(' ').trim(); descLines = []; }
  };

  for (const line of lines) {
    const tl = line.trim();
    if (tl.startsWith('# ')) { title = tl.slice(2).trim(); continue; }
    const sm = tl.match(/^-\s+([^|]+)\|\s*([\d,.$%\s\w]+?)(?:\s*\|\s*(--[\w-]+))?\s*$/);
    if (sm) {
      flushSeg();
      const rawValue = sm[2].trim().replace(/[,$%\s]/g, '');
      currentSeg = {
        name: sm[1].trim(),
        value: parseFloat(rawValue) || 0,
        rawValue: sm[2].trim(),
        color: sm[3] ? sm[3].trim() : null,
        description: ''
      };
      segments.push(currentSeg);
      descLines = [];
      continue;
    }
    if (currentSeg && tl.length > 0) { descLines.push(tl); }
  }
  flushSeg();

  base.data = { title, viz: validViz.includes(viz) ? viz : 'ring', segments };
  base.stepCount = segments.length;
  return base;
};

YC._parseSequence = function(base, meta, body) {
  const lines = body.split('\n');
  let title = '';
  const items = [];
  let currentItem = null;
  let descLines = [];

  for (const line of lines) {
    const tl = line.trim();
    if (tl.startsWith('# ')) { title = tl.slice(2).trim(); continue; }
    const im = tl.match(/^(\d+)\.\s+(.+)$/);
    if (im) {
      if (currentItem) { currentItem.description = descLines.join(' ').trim(); }
      currentItem = { label: im[2].trim(), description: '' };
      descLines = [];
      items.push(currentItem);
      continue;
    }
    if (currentItem && tl.length > 0) { descLines.push(tl); }
  }
  if (currentItem) currentItem.description = descLines.join(' ').trim();

  base.data = {
    title,
    direction: (meta['direction'] || 'horizontal').toLowerCase(),
    items
  };
  base.stepCount = items.length;
  return base;
};

YC._parseBlackout = function(base, meta, body) {
  base.data = { hint: body.trim() };
  base.stepCount = 0;
  return base;
};

YC._parseSpotlight = function(base, meta, body) {
  base.data = {
    image:   meta['image']   || '',
    caption: meta['caption'] || '',
    category:meta['category']|| ''
  };
  if (!base.data.image) {
    console.warn(`[YarnCast] Spotlight slide "${base.id}" has no image field.`);
  }
  base.stepCount = 0;
  return base;
};

// ── Mosaic Reveal ──────────────────────────────────────────────────

YC._parseMosaicReveal = function(base, body) {
  const lines = body.split('\n');
  let heading = '';
  const items = [];

  for (const line of lines) {
    const tl = line.trim();
    if (tl.startsWith('# ')) { heading = tl.slice(2).trim(); continue; }
    const im = tl.match(/^(\d+)\.\s+(?:([^\|]+\.svg)\s*\|\s*)?(.+)$/i);
    if (im) {
      items.push({ icon: im[2] ? im[2].trim() : null, title: im[3].trim() });
    }
  }

  if (items.length <= 1) {
    console.warn(`[YarnCast] Mosaic-reveal slide "${base.id}" has fewer than 2 items. Rendering empty state.`);
  } else if (items.length >= 9) {
    console.warn(`[YarnCast] Mosaic-reveal slide "${base.id}" has ${items.length} items (recommended: 2-8). All items will be rendered.`);
  }

  base.data = { heading, items };
  base.stepCount = items.length <= 1 ? 0 : items.length;
  return base;
};

// ── Layers ─────────────────────────────────────────────────────────

YC._parseLayers = function(base, meta, body) {
  const lines = body.split('\n');
  let heading = '';
  const items = [];
  const rawShape = (meta['shape'] || 'stack').toLowerCase();
  let shape = rawShape;
  if (shape !== 'stack' && shape !== 'pyramid') {
    console.warn(`[YarnCast] Layers slide "${base.id}" has unknown shape "${meta['shape']}". Using "stack".`);
    shape = 'stack';
  }

  for (const line of lines) {
    const tl = line.trim();
    if (tl.startsWith('# ')) { heading = tl.slice(2).trim(); continue; }
    const im = tl.match(/^(\d+)\.\s+([^\|]+?)(?:\s*\|\s*(.+))?$/);
    if (im) {
      items.push({ label: im[2].trim(), description: im[3] ? im[3].trim() : '' });
    }
  }

  base.data = { heading, shape, items };
  base.stepCount = items.length;
  return base;
};

// ── Timeline ───────────────────────────────────────────────────────

YC._parseTimeline = function(base, meta, body) {
  const lines = body.split('\n');
  let heading = '';
  const items = [];

  const parseDate = (str) => {
    const s = str.trim();
    let m;
    m = s.match(/^(\d{4})-(\d{2})$/);
    if (m) return parseInt(m[1], 10) * 12 + (parseInt(m[2], 10) - 1);
    m = s.match(/^(\d{4})$/);
    if (m) return parseInt(m[1], 10) * 12;
    m = s.match(/^(\d{4})-Q([1-4])$/i);
    if (m) {
      const qMap = [1, 4, 7, 10];
      return parseInt(m[1], 10) * 12 + (qMap[parseInt(m[2], 10) - 1] - 1);
    }
    return null;
  };

  for (const line of lines) {
    const tl = line.trim();
    if (tl.startsWith('# ')) { heading = tl.slice(2).trim(); continue; }
    const im = tl.match(/^(\d+)\.\s+([^\|]+?)\s*\|\s*([^\|]+?)(?:\s*\|\s*(.+))?$/);
    if (im) {
      items.push({
        date: im[2].trim(),
        label: im[3].trim(),
        description: im[4] ? im[4].trim() : ''
      });
    }
  }

  const dateValues = items.map(it => parseDate(it.date));
  const hasValidDates = dateValues.every(v => v !== null);

  if (!hasValidDates) {
    console.warn(`[YarnCast] Timeline "${base.id}" has non-date values. Events will be evenly spaced.`);
  }

  items.forEach((item, i) => {
    if (hasValidDates) {
      item.dateValue = dateValues[i];
    }
  });

  let minDate, maxDate;
  if (hasValidDates) {
    minDate = Math.min(...dateValues);
    maxDate = Math.max(...dateValues);
  }

  items.forEach((item, i) => {
    if (hasValidDates && minDate !== maxDate) {
      item.t = (item.dateValue - minDate) / (maxDate - minDate);
    } else {
      item.t = items.length <= 1 ? 0.5 : i / (items.length - 1);
    }
  });

  base.data = { heading, hasValidDates, items };
  base.stepCount = items.length;
  return base;
};

// ── Image ──────────────────────────────────────────────────────────

YC._parseImage = function(base, meta, body) {
  const image = meta['image'] || '';
  if (!image) {
    console.warn(`[YarnCast] Image slide "${base.id}" has no image field.`);
  }
  base.data = {
    image,
    caption: meta['caption'] || '',
    focus:   meta['focus']   || 'center center',
  };
  base.stepCount = 0;
  return base;
};

// ── SVG Reveal ─────────────────────────────────────────────────────

YC._parseSvgReveal = function(base, meta, body) {
  const svg = meta['svg'] || '';
  if (!svg) {
    console.warn(`[YarnCast] Svg-reveal slide "${base.id}" has no svg field.`);
  }

  let heading = '';
  for (const line of body.split('\n')) {
    const tl = line.trim();
    if (tl.startsWith('# ')) { heading = tl.slice(2).trim(); break; }
  }

  base.data = {
    svg,
    heading,
    svgContent: null,   // populated during preload
    stepValues: [],     // populated during preload
  };
  base.stepCount = 0;   // updated during preload
  return base;
};

// ── Annotate ───────────────────────────────────────────────────────

YC._parseAnnotate = function(base, meta, body) {
  const image = meta['image'] || '';
  if (!image) {
    console.warn(`[YarnCast] Annotate slide "${base.id}" has no image field.`);
  }

  const lines = body.split('\n');
  const items = [];

  for (const line of lines) {
    const tl = line.trim();
    const im = tl.match(/^(\d+)\.\s+(\d+)\s*,\s*(\d+)\s*\|\s*([^\|]+?)(?:\s*\|\s*(.+))?$/);
    if (im) {
      const xRaw = im[2], yRaw = im[3];
      const xInt = parseInt(xRaw, 10), yInt = parseInt(yRaw, 10);
      if (isNaN(xInt) || isNaN(yInt) || xRaw !== String(xInt) || yRaw !== String(yInt)) {
        console.warn(`[YarnCast] Annotate slide "${base.id}" item ${im[1]}: coordinates must be integers 0-100.`);
      }
      items.push({
        x: Math.max(0, Math.min(100, parseInt(xRaw, 10))),
        y: Math.max(0, Math.min(100, parseInt(yRaw, 10))),
        label: im[4].trim(),
        description: im[5] ? im[5].trim() : ''
      });
    }
  }

  base.data = { image, items };
  base.stepCount = items.length;
  return base;
};

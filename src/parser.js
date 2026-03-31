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

  for (const chunk of chunks) {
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

  return { slides, entryId, errors };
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

  switch (meta.type) {
    case 'title':       return YC._parseTitle(base, body);
    case 'numbered':    return YC._parseNumbered(base, body);
    case 'icon-bullets':return YC._parseIconBullets(base, body);
    case 'hero':        return YC._parseHero(base, meta, body);
    case 'comparison':  return YC._parseComparison(base, body);
    case 'bar-chart':   return YC._parseBarChart(base, body);
    default:
      errors.push(`Slide "${meta.id}" has unknown type "${meta.type}".`);
      return null;
  }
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

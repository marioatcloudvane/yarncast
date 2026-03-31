// tree.js — YC.tree.* — tree overlay, BFS layout, thumbnails

window.YC = window.YC || {};
YC.tree = {};

const NODE_W = 160; // px
const NODE_H = 90;  // px (16:9)
const H_GAP  = 56;  // horizontal gap between levels (left-to-right layout)
const V_GAP  = 24;  // vertical gap between nodes within a level

// ── Build & open ───────────────────────────────────────────────────

YC.tree.open = function(graph, currentId, thumbnailCache, onNavigate) {
  const overlay = document.getElementById('tree-overlay');
  if (!overlay) return;

  // Build the graph contents fresh each time (currentId may have changed)
  YC.tree._buildGraph(overlay, graph, currentId, thumbnailCache, onNavigate);

  overlay.classList.add('visible');

  // Scroll to current node
  requestAnimationFrame(() => {
    const currentNode = overlay.querySelector('.tree-node.current');
    if (currentNode) {
      currentNode.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    }
  });
};

YC.tree.close = function() {
  const overlay = document.getElementById('tree-overlay');
  if (overlay) overlay.classList.remove('visible');
};

// ── Graph layout ───────────────────────────────────────────────────

YC.tree._buildGraph = function(overlay, graph, currentId, thumbnailCache, onNavigate) {
  const graphEl = document.getElementById('tree-graph');
  if (!graphEl) return;
  graphEl.innerHTML = '';

  // BFS to assign positions: level (column) and vertical slot
  const positions = new Map(); // id → { x, y }
  const levels    = new Map(); // level → [id, ...]
  const visited   = new Set();
  const queue     = [{ id: graph.entryId, level: 0 }];

  while (queue.length) {
    const { id, level } = queue.shift();
    if (visited.has(id)) continue;
    visited.add(id);
    if (!levels.has(level)) levels.set(level, []);
    levels.get(level).push(id);

    const slide = graph.slides.get(id);
    if (slide) {
      for (const nextId of slide.next) {
        if (!visited.has(nextId)) {
          queue.push({ id: nextId, level: level + 1 });
        }
      }
    }
  }

  // Left-to-right layout:
  //   x = H_GAP + level * (NODE_W + H_GAP)
  //   y = centred within vertical space for that level's nodes
  const maxLevel = levels.size - 1;
  let maxNodesInLevel = 1;
  for (const [, nodes] of levels) maxNodesInLevel = Math.max(maxNodesInLevel, nodes.length);

  const graphW = (maxLevel + 1) * (NODE_W + H_GAP) + H_GAP;
  const graphH = Math.max(maxNodesInLevel * (NODE_H + V_GAP) + V_GAP, 300);

  graphEl.style.width  = graphW + 'px';
  graphEl.style.height = graphH + 'px';

  for (const [level, nodes] of levels) {
    const n = nodes.length;
    const totalColH = n * NODE_H + (n - 1) * V_GAP;
    const startY = (graphH - totalColH) / 2;
    const x = H_GAP + level * (NODE_W + H_GAP);
    nodes.forEach((id, i) => {
      const y = startY + i * (NODE_H + V_GAP);
      positions.set(id, { x, y });
    });
  }

  // ── Draw edges as SVG ──
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('id', 'tree-edges');
  svg.setAttribute('width',  graphW);
  svg.setAttribute('height', graphH);
  svg.style.cssText = `position:absolute;top:0;left:0;pointer-events:none;overflow:visible;`;

  for (const [fromId, slide] of graph.slides) {
    const from = positions.get(fromId);
    if (!from) continue;
    for (const toId of slide.next) {
      const to = positions.get(toId);
      if (!to) continue;
      // Edge: right-center of parent → left-center of child (horizontal bezier)
      const x1 = from.x + NODE_W;
      const y1 = from.y + NODE_H / 2;
      const x2 = to.x;
      const y2 = to.y   + NODE_H / 2;
      const cx = (x1 + x2) / 2;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'rgba(255,255,255,0.25)');
      path.setAttribute('stroke-width', '1.5');
      svg.appendChild(path);
    }
  }
  graphEl.appendChild(svg);

  // ── Draw nodes ──
  for (const [id, pos] of positions) {
    const slide = graph.slides.get(id);
    if (!slide) continue;

    const node = document.createElement('div');
    node.className = 'tree-node' + (id === currentId ? ' current' : '');
    node.style.cssText = `left:${pos.x}px;top:${pos.y}px;width:${NODE_W}px;`;
    node.dataset.slideId = id;

    // Thumbnail
    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'tree-thumb-wrap';
    thumbWrap.style.cssText = `width:${NODE_W}px;height:${NODE_H}px;`;

    const cached = thumbnailCache?.get(id);
    if (cached) {
      const inner = document.createElement('div');
      inner.className = 'tree-thumb-inner';
      inner.style.cssText = `width:1280px;height:720px;`;
      inner.appendChild(cached.cloneNode(true));
      const scale = NODE_W / 1280;
      inner.style.transform = `scale(${scale})`;
      thumbWrap.appendChild(inner);
    }

    node.appendChild(thumbWrap);

    const label = document.createElement('div');
    label.className = 'tree-node-label';
    label.textContent = (slide.data?.title) || id;
    node.appendChild(label);

    // Click handler — swap slide BEFORE zoom so new content is behind the fading overlay
    node.addEventListener('click', () => {
      onNavigate(id, { fromTree: true });
      YC.animate.zoomFromTree(overlay, thumbWrap, () => {
        YC.tree.close();
      });
    });

    graphEl.appendChild(node);
  }
};

// ── Pre-render thumbnails ──────────────────────────────────────────

YC.tree.buildThumbnailCache = function(graph) {
  const cache = new Map();
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;top:-9999px;left:-9999px;width:1280px;height:720px;visibility:hidden;pointer-events:none;';
  document.body.appendChild(host);

  for (const [id, slide] of graph.slides) {
    const slideEl = YC.renderers.renderForThumb(slide);
    host.innerHTML = '';
    host.appendChild(slideEl);
    // Clone before removing from host
    cache.set(id, slideEl.cloneNode(true));
  }

  document.body.removeChild(host);
  return cache;
};

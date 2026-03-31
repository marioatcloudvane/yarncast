// presenter.js — YC.presenter — Presenter View (popup window) support

window.YC = window.YC || {};

YC.presenter = {
  _channel:      null,
  _startTime:    null,
  _autoStartTimer: null,
  _heartbeatInterval: null,
  _connected:    false,
  _graph:        null,

  // ── Open presenter popup ──────────────────────────────────────────

  open() {
    const url = window.location.href.split('?')[0] + '?presenter=true';
    const title = (YC.engine.graph && YC.engine.graph.preamble && YC.engine.graph.preamble.title) || 'YarnCast Presenter';
    const popup = window.open(url, 'yarncast-presenter', 'width=960,height=540');
    if (popup) popup.document.title = title;
  },

  // ── Audience window: init BroadcastChannel ────────────────────────

  _initChannel(graph) {
    YC.presenter._graph = graph;

    // Start timer: auto-start 30s after init, or on first advance
    YC.presenter._autoStartTimer = setTimeout(() => {
      if (!YC.presenter._startTime) YC.presenter._startTime = Date.now();
    }, 30000);

    try {
      const ch = new BroadcastChannel('yarncast');
      YC.presenter._channel = ch;

      ch.onmessage = e => {
        const msg = e.data;
        if (!msg) return;
        if (msg.type === 'heartbeat') {
          // Presenter is connected — suppress input
          YC.engine._presenterControlled = true;
          clearTimeout(YC.presenter._heartbeatTimer);
          YC.presenter._heartbeatTimer = setTimeout(() => {
            // Heartbeats stopped — reactivate after 5s grace
            YC.engine._presenterControlled = false;
          }, 5000);
        } else if (msg.type === 'navigate') {
          // Presenter navigating
          if (!YC.presenter._startTime) YC.presenter._startTime = Date.now();
          if (msg.slideId) {
            YC.engine.navigateTo(msg.slideId);
          }
        } else if (msg.type === 'focus') {
          if (msg.active) {
            const overlay = document.getElementById('focus-overlay');
            if (overlay && msg.x !== undefined && msg.y !== undefined) {
              overlay.style.background = `radial-gradient(circle at ${msg.x}% ${msg.y}%, transparent 14%, rgba(0,0,0,0.5) 18%)`;
              overlay.classList.add('active');
            }
          } else {
            YC.focus.dismiss();
          }
        }
      };
    } catch (e) {
      // BroadcastChannel not available — localStorage fallback
      window.addEventListener('storage', ev => {
        if (ev.key !== 'yarncast_msg') return;
        try { YC.presenter._handleMsg(JSON.parse(ev.newValue)); } catch (_) {}
      });
    }
  },

  _broadcast(msg) {
    if (!YC.presenter._startTime && msg.type === 'state') {
      YC.presenter._startTime = Date.now();
      if (YC.presenter._autoStartTimer) { clearTimeout(YC.presenter._autoStartTimer); }
    }
    if (YC.presenter._channel) {
      try { YC.presenter._channel.postMessage(msg); } catch (_) {}
    } else {
      try { localStorage.setItem('yarncast_msg', JSON.stringify(msg)); } catch (_) {}
    }
  },

  // ── Presenter window: init layout ────────────────────────────────

  _initPresenterView(graph) {
    YC.presenter._graph = graph;
    document.body.classList.add('presenter-mode');
    document.title = (graph.preamble && graph.preamble.title) || 'YarnCast Presenter';

    // Build presenter layout
    document.body.innerHTML = '';
    const layout = document.createElement('div');
    layout.className = 'presenter-layout';

    const slidePanel = document.createElement('div');
    slidePanel.className = 'presenter-slide-panel';
    slidePanel.id = 'pres-slide';

    const rightPanel = document.createElement('div');
    rightPanel.className = 'presenter-right';

    const neighborPanel = document.createElement('div');
    neighborPanel.className = 'presenter-neighbor';
    neighborPanel.id = 'pres-neighbor';

    const timePanel = document.createElement('div');
    timePanel.className = 'presenter-time';
    timePanel.id = 'pres-time';

    rightPanel.appendChild(neighborPanel);
    rightPanel.appendChild(timePanel);
    layout.appendChild(slidePanel);
    layout.appendChild(rightPanel);
    document.body.appendChild(layout);

    // Listen for state from main window
    let currentSlideId = null, currentStep = 0;
    let remoteHistory = [];

    const updateView = (slideId, step) => {
      currentSlideId = slideId;
      currentStep = step;

      // Render current slide (scaled down)
      const slide = graph.slides.get(slideId);
      if (slide) {
        const slideEl = YC.renderers.render(slide, step);
        const pane = document.createElement('div');
        pane.className = 'pres-slide-inner';
        slidePanel.innerHTML = '';
        slidePanel.appendChild(pane);
        pane.appendChild(slideEl);
      }

      // Render neighborhood
      neighborPanel.innerHTML = '<div class="pres-section-label">Up Next</div>';
      if (slideId && !slideId.startsWith('__branch__') && slide) {
        const next = slide.next || [];
        if (next.length === 0) {
          neighborPanel.appendChild(YC.presenter._neighborCard('End of path', null, 'terminal'));
        } else if (next.length === 1) {
          const ns = graph.slides.get(next[0]);
          neighborPanel.appendChild(YC.presenter._neighborCard(ns ? (ns.data && ns.data.title) || next[0] : next[0], next[0], ns ? ns.type : ''));
        } else {
          next.forEach(id => {
            const ns = graph.slides.get(id);
            neighborPanel.appendChild(YC.presenter._neighborCard(ns ? (ns.data && ns.data.title) || id : id, id, ns ? ns.type : ''));
          });
        }
      }
    };

    // Time panel updater
    const updateTime = () => {
      if (!YC.presenter._startTime) {
        timePanel.innerHTML = '<div class="pres-time-value" style="opacity:0.4">Not started</div>';
        return;
      }
      const elapsedMs = Date.now() - YC.presenter._startTime;
      const elapsedMin = elapsedMs / 60000;
      let timeStr;
      if (elapsedMin >= 60) {
        const h = Math.floor(elapsedMin / 60);
        const m = Math.floor(elapsedMin % 60);
        timeStr = `${h}h ${m.toString().padStart(2,'0')} min`;
      } else {
        timeStr = `${Math.floor(elapsedMin)} min`;
      }

      const duration = graph.preamble && graph.preamble.duration;
      let timeColor = 'rgba(255,255,255,0.8)';
      let paceHtml = '';

      if (duration) {
        const ratio = elapsedMin / duration;
        if (ratio > 0.9) timeColor = '#c0392b';
        else if (ratio > 0.6) timeColor = '#e67e22';
        else timeColor = '#2ecc71';

        // Pace word
        const totalSlides = graph.slides.size;
        const visited = remoteHistory ? new Set(remoteHistory.map(h => h.slideId)).size : 1;
        if (elapsedMin > 0) {
          const paceRatio = (visited / totalSlides) / (elapsedMin / duration);
          let paceWord, paceColor;
          if (paceRatio > 1.1) { paceWord = 'Ahead'; paceColor = '#2ecc71'; }
          else if (paceRatio >= 0.9) { paceWord = 'On pace'; paceColor = '#2ecc71'; }
          else { paceWord = 'Behind'; paceColor = '#e67e22'; }
          paceHtml = `<div class="pres-pace" style="color:${paceColor}">${paceWord}</div>`;
        }
      }

      timePanel.innerHTML = `<div class="pres-time-value" style="color:${timeColor}">${timeStr}</div>${paceHtml}`;
    };

    const timeInterval = setInterval(updateTime, 1000);
    window.addEventListener('beforeunload', () => clearInterval(timeInterval), { once: true });
    updateTime();

    // Connect to main window via BroadcastChannel
    try {
      const ch = new BroadcastChannel('yarncast');
      YC.presenter._channel = ch;

      ch.onmessage = e => {
        const msg = e.data;
        if (!msg) return;
        if (msg.type === 'state') {
          if (!YC.presenter._startTime) YC.presenter._startTime = Date.now();
          remoteHistory = msg.history || [];
          updateView(msg.slideId, msg.step || 0);
        }
      };

      // Send heartbeat every 2s
      YC.presenter._heartbeatInterval = setInterval(() => {
        try { ch.postMessage({ type: 'heartbeat', timestamp: Date.now() }); } catch (_) {}
      }, 2000);

    } catch (_) {}

    // Keyboard in presenter window
    document.addEventListener('keydown', e => {
      switch (e.key) {
        case ' ': case 'ArrowRight':
          e.preventDefault();
          YC.presenter._sendNavigate('advance');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          YC.presenter._sendNavigate('back');
          break;
      }
    });

    // Render initial blank state
    const firstSlide = graph.slides.get(graph.entryId);
    if (firstSlide) updateView(graph.entryId, firstSlide.stepCount > 0 ? 1 : 0);
  },

  _neighborCard(label, slideId, type) {
    const card = document.createElement('div');
    card.className = 'pres-neighbor-card';
    if (type) {
      const badge = document.createElement('span');
      badge.className = 'pres-type-badge';
      badge.textContent = type;
      card.appendChild(badge);
    }
    const lbl = document.createElement('div');
    lbl.className = 'pres-neighbor-label';
    lbl.textContent = label;
    card.appendChild(lbl);
    if (slideId) {
      let holdTimer = null;
      card.addEventListener('mousedown', () => {
        holdTimer = setTimeout(() => {
          if (YC.presenter._channel) {
            YC.presenter._channel.postMessage({ type: 'navigate', slideId });
          }
        }, 500);
      });
      card.addEventListener('mouseup', () => clearTimeout(holdTimer));
      card.addEventListener('mouseleave', () => clearTimeout(holdTimer));
    }
    return card;
  },

  _sendNavigate(action) {
    if (YC.presenter._channel) {
      try { YC.presenter._channel.postMessage({ type: 'navigate', action }); } catch (_) {}
    }
  }
};

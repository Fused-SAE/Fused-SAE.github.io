/* Fused Kernels for Training Sparse Autoencoders: diagrams, the per-tile toy and the charts.
   Every number in the charts is from the report (docs/report/report.pdf). */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';

  // Create an SVG element with attributes, append it to a parent, and optionally set its text.
  function s(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) {
      if (k === 'style' && typeof attrs[k] === 'object') Object.assign(e.style, attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const $ = (q) => document.querySelector(q);

  // Small deterministic random number generator, so the diagrams look the same on every visit.
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ================================================================
     Static diagrams
     ================================================================ */

  function drawSae() {
    const r = rng(7);
    const gx = $('#sae-x'), gp = $('#sae-p'), gz = $('#sae-z'), gxh = $('#sae-xh');
    if (!gx) return;
    for (let i = 0; i < 10; i++) s('rect', { x: 50, y: 70 + i * 12, width: 28, height: 12, class: 'cell' }, gx);
    for (let i = 0; i < 10; i++) s('rect', { x: 596, y: 70 + i * 12, width: 28, height: 12, class: 'cell-soft' }, gxh);
    const lit = new Set([3, 11, 24, 36]);
    for (let i = 0; i < 44; i++) {
      const o = lit.has(i) ? 0.95 : 0.12 + r() * 0.5;
      s('rect', { x: 232, y: 20 + i * 5, width: 26, height: 5, class: 'fill-muted', opacity: o.toFixed(2) }, gp);
      s('rect', { x: 412, y: 20 + i * 5, width: 26, height: 5, class: lit.has(i) ? 'cell-on' : 'cell' }, gz);
    }
    s('rect', { x: 232, y: 20, width: 26, height: 220, fill: 'none', class: 'tensor', style: { fill: 'none' } }, gp);
    const arrows = [[80, 130, 98, 130], [212, 130, 230, 130], [440, 130, 460, 130], [574, 130, 594, 130]];
    const svg = gx.ownerSVGElement;
    for (const [x1, y1, x2, y2] of arrows) s('line', { x1, y1, x2, y2, class: 'arrow', 'marker-end': 'url(#ah)' }, svg);
  }

  function drawWaste() {
    const g = $('#waste-rows');
    if (!g) return;
    const rows = [
      ['Forward', 'scores (encoder)'],
      ['Forward', 'reconstruction (decoder)'],
      ['Backward', 'gradient of the scores'],
      ['Backward', 'decoder weight gradient'],
      ['Backward', 'input gradient'],
      ['Backward', 'encoder weight gradient'],
    ];
    rows.forEach(([pass, what], i) => {
      const y = 46 + i * 36;
      const t = s('text', { x: 0, y: y + 16 }, g);
      s('tspan', { class: 't-muted' }, t, pass + ' · ');
      s('tspan', {}, t, what);
      s('rect', { x: 330, y, width: 260, height: 22, rx: 3, class: 'fill-dense' }, g);
      if (i === 0) {
        s('rect', { x: 620, y, width: 260, height: 22, rx: 3, class: 'fill-accent' }, g);
        s('text', { x: 750, y: y + 16, class: 't-mid t-sm', style: { fill: '#fff', fontWeight: 600 } }, g, 'must stay dense');
      } else {
        s('rect', { x: 620, y, width: 3, height: 22, class: 'fill-accent' }, g);
        s('text', { x: 632, y: y + 16, class: 't-sm t-muted' }, g, '≈ 0.1% of the work');
      }
    });
  }

  function drawEncoder() {
    const grid = $('#enc-grid'), bars = $('#enc-bars'), cands = $('#enc-cands');
    if (!grid) return;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
      const hl = r === 1 && c === 3;
      s('rect', { x: 20 + c * 34, y: 50 + r * 28, width: 34, height: 28, class: hl ? 'kernel' : 'cell',
        style: hl ? {} : { strokeDasharray: '3 2' } }, grid);
    }
    const hs = [30, 85, 20, 55, 140, 25, 65, 15, 112, 40, 35, 125, 50, 28, 70, 45];
    const top = [...hs].sort((a, b) => b - a).slice(0, 3);
    hs.forEach((h, i) => {
      s('rect', { x: 560 + i * 10.4, y: 190 - h, width: 8, height: h, rx: 1.5,
        class: top.includes(h) ? 'fill-accent' : 'fill-muted' }, bars);
    });
    s('line', { x1: 556, y1: 190, x2: 728, y2: 190, class: 'rule', style: { stroke: 'var(--axis)' } }, bars);
    for (let gI = 0; gI < 5; gI++) {
      const x = 770 + gI * 25;
      s('rect', { x, y: 98, width: 20, height: 46, rx: 3, class: 'cell' }, cands);
      for (let j = 0; j < 3; j++) {
        const h = 30 - j * 7 - (gI % 2) * 3;
        s('rect', { x: x + 2.5 + j * 5.2, y: 140 - h, width: 4, height: h, rx: 1, class: 'fill-accent' }, cands);
      }
    }
  }

  function drawBackward() {
    const gl = $('#bw-left'), gr = $('#bw-right');
    if (!gl) return;
    // left: one block per token
    for (let i = 0; i < 4; i++) {
      const x = 24 + i * 100;
      s('rect', { x, y: 150, width: 84, height: 40, rx: 6, class: 'lib' }, gl);
      s('text', { x: x + 42, y: 175, class: 't-mid t-sm' }, gl, `block t${i + 1}`);
      s('line', { x1: 215, y1: 98, x2: x + 42, y2: 146, class: 'arrow', 'marker-end': 'url(#ah)' }, gl);
      s('line', { x1: x + 42, y1: 192, x2: 215, y2: 258, class: 'arrow-warn', 'marker-end': 'url(#ah-warn)' }, gl);
    }
    // right: sorted runs
    const lat = [3, 3, 7, 7, 7, 7];
    lat.forEach((l, i) => {
      const x = 470 + i * 38;
      s('rect', { x, y: 66, width: 34, height: 28, rx: 4, class: l === 3 ? 'fill-plum-soft' : 'kernel' }, gr);
      s('text', { x: x + 17, y: 85, class: 't-mid t-sm t-bold' }, gr, String(l));
    });
    s('text', { x: 506, y: 114, class: 't-mid t-xs t-plum' }, gr, 'run of 3');
    s('text', { x: 641, y: 114, class: 't-mid t-xs t-accent' }, gr, 'run of 7');
    s('path', { d: 'M472,100 v4 h68 v-4', class: 'arrow-plum', style: { strokeWidth: 1.2 } }, gr);
    s('path', { d: 'M548,100 v4 h148 v-4', class: 'arrow-accent', style: { strokeWidth: 1.2 } }, gr);
    s('rect', { x: 470, y: 140, width: 120, height: 52, rx: 8, class: 'fill-plum-soft' }, gr);
    s('text', { x: 530, y: 162, class: 't-mid t-sm' }, gr, 'block for');
    s('text', { x: 530, y: 180, class: 't-mid t-sm' }, gr, 'latent 3');
    s('line', { x1: 506, y1: 120, x2: 520, y2: 136, class: 'arrow-plum', 'marker-end': 'url(#ah-plum)' }, gr);
    s('line', { x1: 641, y1: 120, x2: 680, y2: 136, class: 'arrow-accent', 'marker-end': 'url(#ah-accent)' }, gr);
  }

  function drawWaffles() {
    const a = $('#waffle-threshold'), b = $('#waffle-tile');
    if (!a) return;
    // 4096 tokens, 16 per square. The threshold encoder recomputed 3,555 to 3,638 tokens: about 223 squares.
    const r = rng(42);
    const idx = [...Array(256).keys()];
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    const red = new Set(idx.slice(0, 223));
    for (let i = 0; i < 256; i++) {
      const e = document.createElement('i'); if (red.has(i)) e.className = 'redo'; a.appendChild(e);
      b.appendChild(document.createElement('i'));
    }
  }

  /* ================================================================
     Interactive per-tile selection
     ================================================================ */

  function toy() {
    const root = $('#toy-tiles');
    if (!root) return;
    const TILES = 8, PER = 6, T = 3, K = 4, N = TILES * PER;
    const R = Math.random;

    function distinct(n) {
      const pool = [...Array(99).keys()].map((i) => i + 1);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      return pool.slice(0, n);
    }
    function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

    // Put the given winners into the given positions and fill the rest at random.
    function place(vals, winnerPositions) {
      const sorted = [...vals].sort((x, y) => y - x);
      const winners = sorted.slice(0, winnerPositions.length);
      const rest = shuffle(sorted.slice(winnerPositions.length));
      const out = new Array(N);
      winnerPositions.forEach((p, i) => { out[p] = winners[i]; });
      let j = 0;
      for (let i = 0; i < N; i++) if (out[i] === undefined) out[i] = rest[j++];
      return out;
    }

    function analyse(v) {
      const tiles = [];
      for (let t = 0; t < TILES; t++) {
        const idx = [...Array(PER).keys()].map((i) => t * PER + i);
        const cand = [...idx].sort((a, b) => v[b] - v[a]).slice(0, T);
        tiles.push({ idx, cand });
      }
      const allCand = tiles.flatMap((t) => t.cand).sort((a, b) => v[b] - v[a]);
      const chosen = allCand.slice(0, K);
      const X = v[chosen[K - 1]];
      const trueTop = [...Array(N).keys()].sort((a, b) => v[b] - v[a]).slice(0, K);
      const candSet = new Set(allCand);
      const missed = trueTop.filter((i) => !candSet.has(i));
      const flagged = tiles.map((t) => Math.min(...t.cand.map((i) => v[i])) >= X);
      return { tiles, allCand, chosen, X, trueTop, missed, flagged };
    }

    function make(mode) {
      if (mode === 'typical') {
        for (;;) { const v = distinct(N); const a = analyse(v); if (!a.flagged.some(Boolean)) return v; }
      }
      const t = Math.floor(R() * TILES);
      const inTile = shuffle([...Array(PER).keys()]).map((i) => t * PER + i);
      if (mode === 'unlucky') return place(distinct(N), inTile.slice(0, 4));
      // close call: three winners in one tile, the fourth elsewhere
      let other;
      do { other = Math.floor(R() * N); } while (Math.floor(other / PER) === t);
      return place(distinct(N), [...inTile.slice(0, 3), other]);
    }

    function render(v) {
      const a = analyse(v);
      const chosen = new Set(a.chosen), cand = new Set(a.allCand), truek = new Set(a.trueTop), missed = new Set(a.missed);
      root.innerHTML = '';
      a.tiles.forEach((t, ti) => {
        const d = document.createElement('div');
        d.className = 'toy-tile' + (a.flagged[ti] ? ' flag' : '');
        d.innerHTML = `<div class="tl"><span>tile ${ti + 1}</span>${a.flagged[ti] ? '<b>flagged</b>' : ''}</div>`;
        const cells = document.createElement('div'); cells.className = 'toy-cells';
        t.idx.forEach((i) => {
          const c = document.createElement('div');
          let cls = 'toy-cell';
          if (missed.has(i)) cls += ' missed';
          else if (chosen.has(i)) cls += ' win';
          else if (cand.has(i)) cls += ' cand';
          if (truek.has(i)) cls += ' truek';
          c.className = cls; c.textContent = v[i];
          cells.appendChild(c);
        });
        d.appendChild(cells); root.appendChild(d);
      });
      const names = a.chosen.map((i) => v[i]);
      const flaggedTiles = a.flagged.map((f, i) => (f ? i : -1)).filter((i) => i >= 0);
      let check;
      if (!flaggedTiles.length) {
        check = `Is the smallest candidate of any tile at least X = ${a.X}? No. So no tile can be hiding a winner.`;
      } else {
        const ft = flaggedTiles[0];
        const m = Math.min(...a.tiles[ft].cand.map((i) => v[i]));
        check = `In tile ${ft + 1}, even the smallest candidate (${m}) is at least X = ${a.X}, so this tile might be hiding a winner.`;
      }
      $('#toy-steps').innerHTML = [
        `Each tile keeps its ${T} largest scores: ${a.allCand.length} candidates instead of ${N}. (For Qwen3 0.6B, the real kernel keeps 1,280 of 32,768.)`,
        `The top ${K} of the candidates are ${names.slice(0, -1).join(', ')} and ${names[K - 1]}. The ${K}th largest is X = ${a.X}.`,
        check,
      ].map((t, i) => `<div class="toy-step"><span class="n">${i + 1}</span><span>${t}</span></div>`).join('');
      const vd = $('#toy-verdict');
      if (!flaggedTiles.length) {
        vd.className = 'toy-verdict ok';
        vd.textContent = `✓ Not flagged. The selection is exactly the true top ${K}.`;
      } else if (a.missed.length) {
        vd.className = 'toy-verdict bad';
        vd.textContent = `⚑ Flagged, and rightly so: the score ${v[a.missed[0]]} was cut from tile ${Math.floor(a.missed[0] / PER) + 1}. We recompute this token with the dense product, which gives the true top ${K}.`;
      } else {
        vd.className = 'toy-verdict bad';
        vd.textContent = '⚑ Flagged, although nothing was lost this time. The check is cautious. It may recompute a token for nothing, but it never lets a cut winner through.';
      }
    }

    document.querySelectorAll('.toy-controls button').forEach((b) => b.addEventListener('click', () => render(make(b.dataset.mode))));
    render(make('typical'));
  }

  /* ================================================================
     Charts
     ================================================================ */

  const tip = $('#tooltip');
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.classList.add('on');
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let left = x + 14, top = y + 14;
    if (left + w > window.innerWidth - 8) left = x - w - 14;
    if (top + h > window.innerHeight - 8) top = y - h - 14;
    tip.style.left = Math.max(8, left) + 'px'; tip.style.top = Math.max(8, top) + 'px';
  }
  function hideTip() { tip.classList.remove('on'); }
  function bindTip(el, html) {
    el.setAttribute('tabindex', '0');
    el.addEventListener('mousemove', (e) => showTip(html(), e.clientX, e.clientY));
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); showTip(html(), r.right - 40, r.top); });
    el.addEventListener('blur', hideTip);
  }
  const row = (color, name, val) => `<div class="tt-r"><i style="background:${color}"></i>${name}<b>${val}</b></div>`;

  function legend(el, items) {
    el.innerHTML = items.map((it) => `<span><i class="${it.kind || ''}" style="${it.kind === 'ring' ? 'border-color' : 'background'}:${it.color}"></i>${it.name}</span>`).join('');
  }

  // Bar path: square at the baseline, 4px rounded data-end.
  function barPath(x0, x1, y, h, round) {
    const w = Math.max(0, x1 - x0);
    const r = round ? Math.min(4, h / 2, w) : 0;
    return `M${x0},${y} H${x1 - r} Q${x1},${y} ${x1},${y + r} V${y + h - r} Q${x1},${y + h} ${x1 - r},${y + h} H${x0} Z`;
  }

  /* Horizontal bar chart. groups: [{label, sub, bars: [{segs: [{v, color}], end, tip}]}] */
  function barChart(el, cfg) {
    el.innerHTML = '';
    const W = el.clientWidth || 700;
    const narrow = W < 560;
    const labelW = cfg.labelW ? cfg.labelW(narrow) : 140;
    const padR = narrow ? 76 : 96;
    const x0 = narrow ? 2 : labelW + 8, x1 = W - padR;
    const barH = cfg.barH || 14, gap = 2, groupGap = cfg.groupGap || 18;
    const [d0, d1] = cfg.domain;
    const sx = (v) => x0 + ((v - d0) / (d1 - d0)) * (x1 - x0);

    let y = 22;
    const layout = cfg.groups.map((g) => {
      const n = g.bars.length;
      const inner = n * barH + (n - 1) * gap;
      const gh = narrow ? 20 + inner : Math.max(inner, g.sub ? 34 : 18);
      const top = y, barsTop = narrow ? y + 20 : y + (gh - inner) / 2;
      y += gh + groupGap;
      return { g, top, gh, barsTop };
    });
    const plotBottom = y - groupGap + 8;
    const H = plotBottom + 46;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': cfg.aria || '' }, el);

    for (const t of cfg.ticks) {
      const x = sx(t);
      s('line', { x1: x, y1: 14, x2: x, y2: plotBottom, class: t === d0 ? 'base' : 'grid' }, svg);
      s('text', { x, y: plotBottom + 18, class: 'tick', 'text-anchor': 'middle' }, svg, cfg.fmt(t));
    }
    if (cfg.axisTitle) s('text', { x: (x0 + x1) / 2, y: plotBottom + 40, class: 'axis-title', 'text-anchor': 'middle' }, svg, cfg.axisTitle);
    if (cfg.ref) {
      const x = sx(cfg.ref.x);
      s('line', { x1: x, y1: 10, x2: x, y2: plotBottom, class: 'ref' }, svg);
      s('text', { x: x + 5, y: 10, class: 'cat-sub' }, svg, cfg.ref.label);
    }

    for (const { g, top, gh, barsTop } of layout) {
      if (narrow) {
        const t = s('text', { x: 0, y: top + 13, class: 'cat' }, svg, g.label);
        if (g.sub) s('tspan', { class: 'cat-sub', dx: 6 }, t, g.sub);
      } else {
        const ly = top + gh / 2 + (g.sub ? -2 : 4);
        s('text', { x: 0, y: ly, class: 'cat' }, svg, g.label);
        if (g.sub) s('text', { x: 0, y: ly + 16, class: 'cat-sub' }, svg, g.sub);
      }
      g.bars.forEach((b, i) => {
        const by = barsTop + i * (barH + gap);
        let acc = d0, xEnd = sx(d0);
        b.segs.forEach((sg, j) => {
          const last = j === b.segs.length - 1;
          const xa = sx(acc) + (j ? 1 : 0);
          acc += sg.v;
          const xb = sx(acc) - (last ? 0 : 1);
          xEnd = sx(acc);
          s('path', { d: barPath(xa, xb, by, barH, last), class: 'mark', style: { fill: sg.color } }, svg);
        });
        if (b.end) s('text', { x: xEnd + 6, y: by + barH / 2 + 4, class: 'val' }, svg, b.end);
        if (b.tip) {
          const hit = s('rect', { x: x0, y: by - 1, width: x1 - x0 + padR - 4, height: barH + gap, class: 'hit' }, svg);
          bindTip(hit, b.tip);
        }
      });
    }
  }

  const MODELS = [
    { label: 'Gemma 3 270M', sub: '20k latents' },
    { label: 'Qwen3 0.6B', sub: '32k latents' },
    { label: 'Gemma 3 1B', sub: '36k latents' },
    { label: 'Qwen3 1.7B', sub: '32k latents, k = 64' },
  ];
  const C = { dense: 'var(--s-dense)', openai: 'var(--s-openai)', unfused: 'var(--s-unfused)', ours: 'var(--s-ours)' };
  const NAMES = {
    dense: 'Dense step, sae_lens + torch.compile',
    openai: 'OpenAI’s sparse kernels',
    unfused: 'Our unfused sparse kernels',
    ours: 'Ours, fused',
  };

  // Step time (ms) and energy per step (J) on the trained SAEs, report tables 6, 11 and 12.
  const STEP = {
    '2080': { name: 'RTX 2080 Ti', dense: [108.5, 241.6, 316.6, 450.8], openai: [61.5, 117.1, 187.7, 305.5], unfused: [49.4, 105.2, 131.6, 207.5], ours: [36.4, 83.4, 104.2, 145.5], speedup: [2.98, 2.90, 3.04, 3.10], eDense: [27.1, 57.8, 78.9, 107.4], eOurs: [8.9, 20.0, 24.4, 34.2] },
    'l40s': { name: 'L40S', dense: [46.9, 97.3, 121.2, 168.1], openai: [27.0, 51.1, 79.7, 111.2], unfused: [23.5, 48.7, 59.9, 83.5], ours: [16.5, 34.5, 43.2, 60.3], speedup: [2.84, 2.82, 2.81, 2.79], eDense: [15.7, 29.2, 39.6, 54.6], eOurs: [4.8, 10.8, 13.0, 18.8] },
    '4090': { name: 'RTX 4090', dense: [37.4, 75.5, 96.4, 130.8], openai: [23.1, 42.9, 63.4, 88.4], unfused: [19.2, 39.2, 47.8, 70.4], ours: [15.2, 30.4, 37.5, 51.4], speedup: [2.45, 2.48, 2.57, 2.54], eDense: [14.3, 31.1, 38.9, 49.5], eOurs: [4.6, 11.1, 13.6, 19.2] },
  };
  const state = { gpu: '2080', metric: 'time', psModel: 1, q: 'ev' };

  function drawStep() {
    const el = $('#chart-step'); if (!el) return;
    const d = STEP[state.gpu];
    const pct = (t) => Math.round(t * 100) + '%';
    let groups, items;
    if (state.metric === 'time') {
      $('#step-title').textContent = 'Training step time, relative to the compiled dense step';
      $('#step-sub').textContent = `Shorter is better. Trained SAEs on the ${d.name}, one step of 4,096 tokens.`;
      const keys = ['dense', 'openai', 'unfused', 'ours'];
      items = keys.map((k) => ({ name: NAMES[k], color: C[k] }));
      groups = MODELS.map((m, i) => ({
        ...m,
        bars: keys.map((k) => ({
          segs: [{ v: d[k][i] / d.dense[i], color: C[k] }],
          end: k === 'ours' ? `${d.speedup[i].toFixed(2)}× faster` : null,
          tip: () => `<div class="tt-h">${m.label} · ${d.name}</div>` +
            row(C[k], NAMES[k], `${d[k][i].toFixed(1)} ms`) +
            (k === 'dense' ? '' : `<div class="tt-r">${k === 'ours' ? d.speedup[i].toFixed(2) : (d.dense[i] / d[k][i]).toFixed(2)}× faster than the compiled dense step</div>`),
        })),
      }));
    } else {
      $('#step-title').textContent = 'GPU energy per training step, relative to the compiled dense step';
      $('#step-sub').textContent = `Lower is better. Trained SAEs on the ${d.name}, measured with NVML.`;
      items = [{ name: NAMES.dense, color: C.dense }, { name: NAMES.ours, color: C.ours }];
      groups = MODELS.map((m, i) => ({
        ...m,
        bars: [
          { segs: [{ v: 1, color: C.dense }], tip: () => `<div class="tt-h">${m.label} · ${d.name}</div>` + row(C.dense, NAMES.dense, `${d.eDense[i].toFixed(1)} J`) },
          { segs: [{ v: d.eOurs[i] / d.eDense[i], color: C.ours }], end: `${(d.eDense[i] / d.eOurs[i]).toFixed(1)}× less`,
            tip: () => `<div class="tt-h">${m.label} · ${d.name}</div>` + row(C.ours, NAMES.ours, `${d.eOurs[i].toFixed(1)} J`) +
              `<div class="tt-r">${(d.eDense[i] / d.eOurs[i]).toFixed(1)}× less energy than the compiled dense step</div>` },
        ],
      }));
    }
    legend($('#step-legend'), items);
    barChart(el, {
      groups, domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1], fmt: pct, barH: state.metric === 'time' ? 13 : 16,
      axisTitle: state.metric === 'time' ? 'step time, as a share of the compiled dense step' : 'energy per step, as a share of the compiled dense step',
      aria: 'Bar chart of step time or energy for four SAEs, relative to the compiled dense step.',
    });
  }

  // Kernel time of each step in units of one dense encoder product, RTX 2080 Ti (report table 25).
  const PARTS = {
    dense: [14.9, 12.4, 13.7, 11.3],
    ours: [
      [1.00, 0.79, 1.48, 1.46],
      [1.00, 0.52, 1.42, 1.12],
      [1.00, 0.59, 1.53, 1.27],
      [1.00, 0.14, 1.36, 1.02],
    ],
    total: [4.73, 4.06, 4.38, 3.53],
  };
  const PART_NAMES = ['Encoder product (the floor)', 'Selecting the top k', 'Sparse decode and gradients', 'Element-wise and optimizer'];
  const PART_COL = ['var(--r1)', 'var(--r2)', 'var(--r3)', 'var(--r4)'];

  function drawParts() {
    const el = $('#chart-parts'); if (!el) return;
    legend($('#parts-legend'), [{ name: 'Dense step (uncompiled)', color: C.dense }, ...PART_NAMES.map((n, i) => ({ name: 'Ours: ' + n.toLowerCase(), color: PART_COL[i] }))]);
    const groups = MODELS.map((m, i) => ({
      label: m.label, sub: m.sub,
      bars: [
        { segs: [{ v: PARTS.dense[i], color: C.dense }], end: PARTS.dense[i].toFixed(1),
          tip: () => `<div class="tt-h">${m.label}</div>` + row(C.dense, 'Dense step', `${PARTS.dense[i].toFixed(1)} products`) },
        { segs: PARTS.ours[i].map((v, j) => ({ v, color: PART_COL[j] })), end: PARTS.total[i].toFixed(1),
          tip: () => `<div class="tt-h">${m.label} · our step</div>` + PARTS.ours[i].map((v, j) => row(PART_COL[j], PART_NAMES[j], v.toFixed(2))).join('') +
            `<div class="tt-r">Total<b>${PARTS.total[i].toFixed(2)} products</b></div>` },
      ],
    }));
    barChart(el, {
      groups, domain: [0, 16], ticks: [0, 2, 4, 6, 8, 10, 12, 14, 16], fmt: (t) => String(t), barH: 16,
      axisTitle: 'GPU time, in units of one dense encoder product', ref: { x: 1, label: 'floor' },
      aria: 'Stacked bars: the dense step costs 11 to 15 encoder products, our step 3.5 to 4.7.',
    });
  }

  // Speedup of each part over the dense step, RTX 2080 Ti (report table 7).
  const PS = [
    ['Encoder + top-k', [1.24, 1.11, 1.07, 1.19]],
    ['Sparse decode', [7.31, 7.05, 8.42, 5.98]],
    ['Decoder backward', [5.68, 5.63, 6.06, 8.47]],
    ['Encoder backward', [3.33, 3.42, 3.38, 2.77]],
    ['Element-wise', [3.95, 3.90, 3.22, 2.65]],
    ['Optimizer', [1.00, 1.01, 1.00, 1.00]],
    ['Whole step', [3.12, 3.09, 3.18, 3.21]],
  ];
  function drawPartSpeed() {
    const el = $('#chart-partspeed'); if (!el) return;
    const i = state.psModel;
    const groups = PS.map(([name, vals]) => {
      const whole = name === 'Whole step';
      const color = whole ? 'var(--plum)' : C.ours;
      return {
        label: name,
        bars: [{ segs: [{ v: vals[i], color }], end: vals[i].toFixed(1) + '×',
          tip: () => `<div class="tt-h">${name} · ${MODELS[i].label}</div>` + row(color, 'Speedup over dense', vals[i].toFixed(2) + '×') }],
      };
    });
    barChart(el, {
      groups, domain: [0, 10], ticks: [0, 2, 4, 6, 8, 10], fmt: (t) => t + '×', barH: 16, groupGap: 10,
      ref: { x: 1, label: 'no change' },
      aria: 'Bar chart of the speedup of each part of the step over the dense step.',
    });
  }

  // DRAM traffic of one step in GB, RTX 4090 (report table 13).
  const DRAM = { dense: [23.45, 40.95, 50.32, 54.60], openai: [10.09, 19.57, 25.43, 32.64], unfused: [9.75, 19.12, 22.95, 29.31], ours: [3.94, 10.01, 12.38, 18.81] };
  function drawDram() {
    const el = $('#chart-dram'); if (!el) return;
    const keys = ['dense', 'openai', 'unfused', 'ours'];
    const nm = { ...NAMES, dense: 'Dense step (uncompiled)' };
    legend($('#dram-legend'), keys.map((k) => ({ name: nm[k], color: C[k] })));
    const groups = MODELS.map((m, i) => ({
      ...m,
      bars: keys.map((k) => ({
        segs: [{ v: DRAM[k][i], color: C[k] }],
        end: k === 'ours' ? DRAM[k][i].toFixed(1) + ' GB' : null,
        tip: () => `<div class="tt-h">${m.label} · RTX 4090</div>` + row(C[k], nm[k], DRAM[k][i].toFixed(1) + ' GB'),
      })),
    }));
    barChart(el, {
      groups, domain: [0, 60], ticks: [0, 10, 20, 30, 40, 50, 60], fmt: (t) => t + ' GB', barH: 13,
      axisTitle: 'gigabytes read and written per step',
      aria: 'Bar chart of the data moved to and from GPU memory per step.',
    });
  }

  // Quality over four seeds (report table 9): [mean, sd].
  const Q = {
    ev: { dense: [[0.9717, 0.0002], [0.9919, 0.0001], [0.9612, 0.0002], [0.9792, 0.0002]], ours: [[0.9719, 0.0003], [0.9919, 0.0001], [0.9612, 0.0002], [0.9793, 0.0001]],
      domain: [0.95, 1.0], ticks: [0.95, 0.96, 0.97, 0.98, 0.99, 1.0], fmt: (t) => t.toFixed(2), dp: 4,
      title: 'Explained variance of the trained SAEs', sub: 'Mean over four seeds, ± one standard deviation. Higher is better. The axis starts at 0.95.' },
    ce: { dense: [[0.350, 0.005], [0.186, 0.001], [0.385, 0.013], [0.072, 0.003]], ours: [[0.347, 0.005], [0.184, 0.003], [0.382, 0.006], [0.074, 0.002]],
      domain: [0, 0.45], ticks: [0, 0.1, 0.2, 0.3, 0.4], fmt: (t) => t.toFixed(1), dp: 3,
      title: 'Increase in the language model’s loss with the SAE in place', sub: 'Mean over four seeds, ± one standard deviation. Lower is better.' },
  };
  function drawQuality() {
    const el = $('#chart-quality'); if (!el) return;
    const q = Q[state.q];
    $('#q-title').textContent = q.title; $('#q-sub').textContent = q.sub;
    legend($('#q-legend'), [{ name: 'Dense step (sae_lens)', color: C.dense, kind: 'ring' }, { name: 'Ours, fused', color: C.ours, kind: 'dot' }]);
    el.innerHTML = '';
    const W = el.clientWidth || 700, narrow = W < 560;
    const x0 = narrow ? 8 : 148, x1 = W - (narrow ? 16 : 40);
    const rowH = narrow ? 58 : 46, top = 16, plotBottom = top + rowH * MODELS.length;
    const H = plotBottom + 46;
    const sx = (v) => x0 + ((v - q.domain[0]) / (q.domain[1] - q.domain[0])) * (x1 - x0);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': q.title + ': the dense and fused markers overlap for every model.' }, el);
    for (const t of q.ticks) {
      const x = sx(t);
      s('line', { x1: x, y1: top - 6, x2: x, y2: plotBottom, class: 'grid' }, svg);
      s('text', { x, y: plotBottom + 18, class: 'tick', 'text-anchor': 'middle' }, svg, q.fmt(t));
    }
    s('text', { x: (x0 + x1) / 2, y: plotBottom + 40, class: 'axis-title', 'text-anchor': 'middle' }, svg, state.q === 'ev' ? 'explained variance' : 'loss increase (nats per token)');
    MODELS.forEach((m, i) => {
      const cy = top + i * rowH + rowH / 2 + (narrow ? 8 : 0);
      s('line', { x1: x0, y1: cy, x2: x1, y2: cy, class: 'grid', style: { opacity: 0.6 } }, svg);
      if (narrow) {
        const t = s('text', { x: 0, y: cy - 16, class: 'cat' }, svg, m.label);
        s('tspan', { class: 'cat-sub', dx: 6 }, t, m.sub);
      } else {
        s('text', { x: 0, y: cy - 2, class: 'cat' }, svg, m.label);
        s('text', { x: 0, y: cy + 14, class: 'cat-sub' }, svg, m.sub);
      }
      for (const k of ['dense', 'ours']) {
        const [mu, sd] = q[k][i];
        s('line', { x1: sx(mu - sd), y1: cy, x2: sx(mu + sd), y2: cy, class: 'whisker', style: { stroke: C[k], strokeWidth: 3 } }, svg);
      }
      const [dm] = q.dense[i], [om] = q.ours[i];
      s('circle', { cx: sx(dm), cy, r: 8, style: { fill: 'none', stroke: C.dense, strokeWidth: 2.5 } }, svg);
      s('circle', { cx: sx(om), cy, r: 4.5, style: { fill: C.ours, stroke: 'var(--surface)', strokeWidth: 2 } }, svg);
      const hit = s('rect', { x: 0, y: cy - rowH / 2 - (narrow ? 8 : 0), width: W, height: rowH, class: 'hit' }, svg);
      bindTip(hit, () => `<div class="tt-h">${m.label}</div>` +
        row(C.dense, 'Dense step', `${dm.toFixed(q.dp)} ± ${q.dense[i][1].toFixed(q.dp)}`) +
        row(C.ours, 'Ours, fused', `${om.toFixed(q.dp)} ± ${q.ours[i][1].toFixed(q.dp)}`));
    });
  }

  // Segmented controls.
  function seg(id, onPick) {
    const g = $(id); if (!g) return;
    g.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      onPick(b.dataset.v);
    });
  }
  seg('#step-gpu', (v) => { state.gpu = v; drawStep(); });
  seg('#step-metric', (v) => { state.metric = v; drawStep(); });
  seg('#ps-model', (v) => { state.psModel = Number(v); drawPartSpeed(); });
  seg('#q-metric', (v) => { state.q = v; drawQuality(); });

  function drawCharts() { drawStep(); drawParts(); drawPartSpeed(); drawDram(); drawQuality(); }

  /* ================================================================
     Page chrome: theme switch, reading progress, active section
     ================================================================ */

  function chrome() {
    const btn = $('#theme-btn');
    btn.addEventListener('click', () => {
      const dark = getComputedStyle(document.documentElement).colorScheme.includes('dark');
      const next = dark ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
    const bar = $('#progress');
    const onScroll = () => {
      const h = document.documentElement;
      bar.style.width = (100 * h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) + '%';
    };
    document.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const links = [...document.querySelectorAll('.toc a')];
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) {
        links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main section[id]').forEach((sec) => io.observe(sec));
  }

  drawSae(); drawWaste(); drawEncoder(); drawBackward(); drawWaffles(); toy(); drawCharts(); chrome();
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawCharts, 120); });
})();

/* ===================================================================
   Per-slide behaviour: typewriter, Mr. Market, partnership bars,
   tide bars, the bet, the 61-year chart and calculator, the snowball,
   the tax calendar, the letters archive and the rings.
   =================================================================== */
(() => {
  'use strict';
  const q = (s, r) => (r || document).querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  // An explicit fill is also set inline, because stylesheet `fill` rules beat SVG presentation attributes.
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (attrs.fill && attrs.fill[0] === '#') e.style.fill = attrs.fill; if (parent) parent.appendChild(e); return e; };
  const pct = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d) + '%';
  const perf = DATA.perf;
  const byYear = {}; perf.forEach(r => { byYear[r.y] = r; });
  // The report's yearly figures are rounded to 0.1%; compounded, they fall short of its exact
  // 1965-2025 totals (by 0.2% for Berkshire, 1.5% for the S&P 500). Spread the gap evenly.
  const PS = DATA.perfSummary, yN = perf[perf.length - 1].y, nY = yN - 1964;
  const kB = Math.pow((PS.gainB / 100 + 1) / byYear[yN].bIdx, 1 / nY), kS = Math.pow((PS.gainS / 100 + 1) / byYear[yN].sIdx, 1 / nY);
  const idxB = (y) => y <= 1964 ? 1 : byYear[y].bIdx * Math.pow(kB, y - 1964);
  const idxS = (y) => y <= 1964 ? 1 : byYear[y].sIdx * Math.pow(kS, y - 1964);
  const money = (v) => {
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(v >= 1e10 ? 1 : 2) + ' billion';
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + ' million';
    if (v >= 1e5) return '$' + Math.round(v / 1e3).toLocaleString('en-US') + ' thousand';
    return '$' + Math.round(v).toLocaleString('en-US');
  };

  /* ---------- 02 typewriter ---------- */
  Deck.on('s-obit', {
    enter(step, base, back) {
      const p = q('#s-obit .ob-q'), text = p.dataset.text, out = p.querySelector('.ob-typed');
      if (back) { out.textContent = text; return; }
      out.textContent = ''; let i = 0;
      const tick = () => { i++; out.textContent = text.slice(0, i); if (i % 2) Sfx.key(); if (i < text.length) Deck.later(tick, text[i - 1] === ' ' ? 75 : 34 + Math.random() * 36); };
      Deck.later(tick, (base + 0.6) * 1000);
    }
  });

  /* ---------- 05 Mr. Market ---------- */
  (function mrMarket() {
    const svg = q('#s-graham .mm-svg'); if (!svg) return;
    const W = 900, H = 430, L = 58, R = 120, T = 16, B = 34, N = 500;
    let seed = 1951; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gauss = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
    const val = [], price = []; let dev = 0.05;
    for (let i = 0; i < N; i++) { const v = 100 * Math.exp(0.0011 * i) * (1 + 0.02 * Math.sin(i / 41)); val.push(v); dev = dev * 0.965 + gauss() * 0.05; price.push(v * Math.exp(dev)); }
    const lo = Math.min(...price, ...val) * 0.95, hi = Math.max(...price, ...val) * 1.03;
    const X = i => L + (W - L - R) * i / (N - 1), Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    for (let g = Math.ceil(lo / 25) * 25; g < hi; g += 25) { el('line', { x1: L, x2: W - R, y1: Y(g), y2: Y(g), class: 'mm-grid' }, svg); const t = el('text', { x: L - 10, y: Y(g) + 5, 'text-anchor': 'end' }, svg); t.textContent = '$' + g; }
    const band = el('path', { class: 'mm-band' }, svg);
    el('path', { class: 'mm-price', d: price.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(p).toFixed(1)).join('') }, svg);
    el('path', { class: 'mm-val-l', d: val.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join('') }, svg);
    const dots = el('g', {}, svg);
    const t1 = el('text', { x: W - R + 10, y: Y(val[N - 1]) + 6, class: 'mm-tag', fill: '#1c5a43' }, svg); t1.textContent = 'Value';
    const t2 = el('text', { x: W - R + 10, y: Y(price[N - 1]) + (price[N - 1] > val[N - 1] ? -16 : 30), class: 'mm-tag' }, svg); t2.textContent = 'Mr. Market';
    const tx = el('text', { x: L, y: H - 6 }, svg); tx.textContent = '500 trading days';
    const rng = q('#s-graham .mm-rng'), vOut = q('#s-graham .mm-val'), dOut = q('#s-graham .mm-days'), cOut = q('#s-graham .mm-disc');
    function update() {
      const m = +rng.value / 100;
      vOut.textContent = rng.value + '%';
      let d = ''; for (let i = 0; i < N; i++) d += (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(val[i] * (1 - m)).toFixed(1);
      for (let i = N - 1; i >= 0; i--) d += 'L' + X(i).toFixed(1) + ',' + Y(val[i]).toFixed(1);
      band.setAttribute('d', d + 'Z');
      dots.textContent = ''; let n = 0, sum = 0;
      for (let i = 0; i < N; i++) if (price[i] < val[i] * (1 - m)) { n++; sum += 1 - price[i] / val[i]; el('circle', { cx: X(i), cy: Y(price[i]), r: 4, class: 'mm-buy' }, dots); }
      dOut.textContent = n; cOut.textContent = n ? Math.round(100 * sum / n) + '%' : '—';
    }
    rng.addEventListener('input', update); update();
  })();

  /* ---------- 06 partnership bars ---------- */
  (function bpl() {
    const svg = q('#s-bpl .bp-svg'); if (!svg) return;
    const W = 1540, y0 = 262, k = 3.9, gw = W / 12;
    el('line', { x1: 0, x2: W, y1: y0, y2: y0, class: 'bp-zero' }, svg);
    DATA.bpl.forEach((r, i) => {
      const x = i * gw + (gw - 100) / 2;
      [[r.bpl, 'bp-p', 0], [r.dow, 'bp-d', 52]].forEach(([v, c, dx]) => {
        const h = Math.abs(v) * k;
        const rect = el('rect', { x: x + dx, y: v >= 0 ? y0 - h : y0, width: 46, height: h, class: c + (v < 0 ? ' neg' : '') }, svg);
        rect.style.transitionDelay = (i * 0.11 + (dx ? 0.05 : 0)) + 's';
      });
      const t = el('text', { x: x + 23, y: y0 - Math.abs(r.bpl) * k - 12, class: 'bp-v' }, svg); t.textContent = '+' + r.bpl.toFixed(1); t.style.transitionDelay = (i * 0.11 + 0.6) + 's';
      const yl = el('text', { x: x + 48, y: y0 + 100 }, svg); yl.textContent = r.y;
      if (r.dow < 0) { const tv = el('text', { x: x + 75, y: y0 + Math.abs(r.dow) * k + 20, class: 'bp-v', fill: '#7d7766' }, svg); tv.style.fill = '#7d7766'; tv.textContent = r.dow.toFixed(1); tv.style.transitionDelay = (i * 0.11 + 0.6) + 's'; }
    });
    Deck.on('s-bpl', {
      enter(step, base, back) { svg.classList.remove('on'); if (back) { svg.classList.add('on'); return; } Deck.later(() => svg.classList.add('on'), (base + 0.9) * 1000); },
      leave() { setTimeout(() => svg.classList.remove('on'), 700); }
    });
  })();

  /* ---------- 12 tide bars ---------- */
  (function tide() {
    const svg = q('#s-tide .td-svg'); if (!svg) return;
    const ys = [1998, 1999, 2000, 2001, 2002], y0 = 168, k = 2.2, gw = 820 / 5;
    el('line', { x1: 0, x2: 820, y1: y0, y2: y0, class: 'td-zero' }, svg);
    ys.forEach((y, i) => {
      const r = byYear[y], x = i * gw + (gw - 110) / 2;
      [[r.brk, 'td-b', 0], [r.spx, 'td-s', 58]].forEach(([v, c, dx]) => {
        const h = Math.abs(v) * k;
        const rect = el('rect', { x: x + dx, y: v >= 0 ? y0 - h : y0, width: 52, height: h, class: c + (v < 0 ? ' neg' : '') }, svg);
        rect.style.transitionDelay = (i * 0.16 + (dx ? 0.06 : 0)) + 's';
        const t = el('text', { x: x + dx + 26, y: v >= 0 ? y0 - h - 10 : y0 + h + 22, class: 'td-v' }, svg); t.textContent = pct(v); t.style.transitionDelay = (i * 0.16 + 0.5) + 's';
      });
      const yl = el('text', { x: x + 55, y: 322 }, svg); yl.textContent = y;
    });
    const k1 = el('text', { x: 520, y: 14, class: 'td-k', fill: '#c9a45c' }, svg); k1.textContent = '■ Berkshire';
    const k2 = el('text', { x: 680, y: 14, class: 'td-k' }, svg); k2.textContent = '■ S&P 500';
    Deck.on('s-tide', {
      enter(step, base, back) {
        svg.classList.remove('on');
        if (back) { svg.classList.add('on'); Engine.param([830, 0.55, 0.55, 0]); return; }
        Deck.later(() => svg.classList.add('on'), (base + 1.1) * 1000);
        Deck.later(() => Engine.param([830, 0.55, 0.55, 0]), (base + 2.2) * 1000);
      },
      leave() { setTimeout(() => svg.classList.remove('on'), 700); }
    });
  })();

  /* ---------- 15 the bet ---------- */
  (function bet() {
    const svg = q('#s-bet .bt-svg'); if (!svg) return;
    const W = 900, H = 700, L = 64, R = 250, T = 40, B = 46, lo = -45, hi = 135;
    const X = y => L + (W - L - R) * (y - 2007) / 10, Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    [-25, 0, 25, 50, 75, 100, 125].forEach(g => { el('line', { x1: L, x2: W - R, y1: Y(g), y2: Y(g), class: g === 0 ? 'bt-zero' : 'bt-grid' }, svg); const t = el('text', { x: L - 10, y: Y(g) + 5, 'text-anchor': 'end' }, svg); t.textContent = (g > 0 ? '+' : '') + g + '%'; });
    [2007, 2009, 2011, 2013, 2015, 2017].forEach(y => { const t = el('text', { x: X(y), y: H - 14, 'text-anchor': 'middle' }, svg); t.textContent = y; });
    const names = ['Fund-of-funds A', 'Fund-of-funds B', 'Fund-of-funds C', 'Fund-of-funds D', 'Fund-of-funds E', 'S&P 500 index fund'];
    const series = names.map(() => [[2007, 0]]);
    const cum = [1, 1, 1, 1, 1, 1];
    DATA.bet.forEach(r => r.v.forEach((v, c) => { if (v == null) return; cum[c] *= 1 + v / 100; series[c].push([r.y, (cum[c] - 1) * 100]); }));
    const clip = el('clipPath', { id: 'bt-clip' }, el('defs', {}, svg));
    const cr = el('rect', { x: 0, y: 0, width: L, height: H }, clip);
    const g = el('g', { 'clip-path': 'url(#bt-clip)' }, svg);
    const order = [0, 1, 3, 4, 2, 5];
    order.forEach(c => el('path', { class: 'bt-l' + (c === 5 ? ' bt-sp' : ''), d: series[c].map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join('') }, g));
    // end labels, spread so they never touch
    const ends = series.map((s, c) => ({ c, v: s[s.length - 1][1], x: X(s[s.length - 1][0]), y: Y(s[s.length - 1][1]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 30) ends[i].y = ends[i - 1].y + 30;
    const lab = el('g', { opacity: 0, style: 'transition:opacity .6s' }, svg);
    ends.forEach(e => {
      const fin = DATA.betFinal['ABCDE'[e.c] || 'SP'];
      el('line', { x1: e.x + 4, x2: W - R + 14, y1: Y(series[e.c][series[e.c].length - 1][1]), y2: e.y, stroke: '#8a8472', 'stroke-width': 1 }, lab);
      const t = el('text', { x: W - R + 20, y: e.y + 7, class: 'bt-end' + (e.c === 5 ? ' sp' : '') }, lab);
      t.textContent = (e.c === 5 ? 'Index fund ' : names[e.c].replace('Fund-of-funds ', 'Fund ')) + ' +' + fin.toFixed(1) + '%' + (e.c === 3 ? '*' : '');
    });
    const yr = el('text', { x: W - R, y: T + 18, 'text-anchor': 'end', style: 'font-family:var(--f-disp);font-size:34px;fill:#18231e' }, svg);
    let raf = 0;
    function run(instant) {
      cancelAnimationFrame(raf); lab.setAttribute('opacity', 0);
      const t0 = performance.now(), dur = 5200;
      const f = (now) => {
        const t = instant ? 1 : Math.min(1, (now - t0) / dur);
        cr.setAttribute('width', L + (W - L - R + 6) * t);
        yr.textContent = Math.min(2017, 2007 + Math.floor(t * 10.0001));
        if (t < 1) raf = requestAnimationFrame(f); else { lab.setAttribute('opacity', 1); yr.textContent = ''; }
      };
      raf = requestAnimationFrame(f);
    }
    q('#s-bet .bt-play').addEventListener('click', () => run(false));
    Deck.on('s-bet', {
      enter(step, base, back) { cr.setAttribute('width', L); if (back) { run(true); return; } Deck.later(() => run(false), (base + 0.9) * 1000); },
      leave() { cancelAnimationFrame(raf); }
    });
  })();

  /* ---------- 16 sixty-one years ---------- */
  (function logChart() {
    const svg = q('#s-log .lg-svg'); if (!svg) return;
    const W = 1680, H = 520, L = 84, R = 190, T = 16, B = 40, lo = Math.log10(0.5), hi = Math.log10(200000);
    const X = y => L + (W - L - R) * (y - 1964) / 61, Y = v => T + (H - T - B) * (1 - (Math.log10(v) - lo) / (hi - lo));
    [1, 10, 100, 1000, 10000, 100000].forEach(g => { el('line', { x1: L, x2: W - R, y1: Y(g), y2: Y(g), class: 'lg-grid' }, svg); const t = el('text', { x: L - 12, y: Y(g) + 5, 'text-anchor': 'end' }, svg); t.textContent = '$' + g.toLocaleString('en-US'); });
    for (let y = 1965; y <= 2025; y += 10) { const t = el('text', { x: X(y), y: H - 10, 'text-anchor': 'middle' }, svg); t.textContent = y; }
    const shade = el('rect', { x: L, y: T, width: 0, height: H - T - B, class: 'lg-shade' }, svg);
    const ptsB = [[1964, 1]].concat(perf.map(r => [r.y, idxB(r.y)])), ptsS = [[1964, 1]].concat(perf.map(r => [r.y, idxS(r.y)]));
    const path = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join('');
    el('path', { class: 'lg-s', d: path(ptsS), pathLength: 1, 'data-draw': '', 'data-d': '0.5' }, svg);
    el('path', { class: 'lg-b', d: path(ptsB), pathLength: 1, 'data-draw': '', 'data-d': '0.3' }, svg);
    const evs = [[1967, 'National Indemnity'], [1972, 'See’s Candies'], [1988, 'Coca-Cola'], [1999, '“What’s Wrong, Warren?”'], [2009, 'BNSF'], [2023, 'Charlie dies']];
    evs.forEach(([y, s], i) => {
      const g = el('g', { class: 'lg-ev', 'data-a': 'up', 'data-d': (1.4 + i * 0.25).toFixed(2) }, svg);
      const x = X(y), yy = Y(idxB(y));
      el('line', { x1: x, x2: x, y1: yy - 8, y2: yy - 52 }, g);
      el('circle', { cx: x, cy: yy, r: 6 }, g);
      const t = el('text', { x: x - (i === 0 ? 14 : 0), y: yy - 60, 'text-anchor': i === 0 ? 'start' : 'middle' }, g); t.textContent = s;
    });
    const eB = el('text', { x: W - R + 14, y: Y(idxB(2025)) + 8, class: 'lg-end', fill: '#1c5a43', 'data-a': 'up', 'data-d': '2.6' }, svg); eB.textContent = 'Berkshire ×60,994';
    const eS = el('text', { x: W - R + 14, y: Y(idxS(2025)) + 8, class: 'lg-end', fill: '#6f6a59', 'data-a': 'up', 'data-d': '2.8' }, svg); eS.textContent = 'S&P 500 ×462';
    const cur = el('line', { x1: X(1964), x2: X(1964), y1: T, y2: H - B, class: 'lg-cur' }, svg);
    const rng = q('#s-log .lg-rng'), oy = q('#s-log .lg-yr'), oa = q('#s-log .lg-age'), ob = q('#s-log .lg-out .lg-b'), os = q('#s-log .lg-out .lg-s');
    function update() {
      const y = +rng.value; oy.textContent = y; oa.textContent = '(he was ' + (y - 1930) + ')';
      cur.setAttribute('x1', X(y)); cur.setAttribute('x2', X(y)); shade.setAttribute('width', X(y) - L);
      ob.textContent = money(1000 * idxB(2025) / idxB(y)); os.textContent = money(1000 * idxS(2025) / idxS(y));
    }
    rng.addEventListener('input', update); update();
  })();

  /* ---------- 17 the snowball ---------- */
  (function snowball() {
    const s = q('#s-snow'); if (!s) return;
    const slope = x => 300 + 0.30 * x - 60 * Math.sin(x * 0.0021);
    const dslope = x => 0.30 - 0.126 * Math.cos(x * 0.0021);
    const ball = q('.sn-ball', s), circ = q('.sn-ball circle', s), tex = q('.sn-tex', s), trail = q('.sn-trail', s);
    const rng = q('.sn-rng', s), oAge = q('.sn-age', s), oYr = q('.sn-yr', s), oPct = q('.sn-pct', s);
    const xOf = a => 150 + (a - 34) / 61 * 1620;
    const final = idxB(2025);
    let shown = 90, raf = 0;
    function draw(a) {
      const age = Math.max(34, Math.min(95, a));
      const yr = Math.floor(1930 + age), f = (1930 + age) - yr;
      const iv = yr >= 2025 ? final : idxB(yr) * Math.pow(idxB(Math.min(2025, yr + 1)) / idxB(yr), f);
      const r = 9 + 150 * Math.cbrt(iv / final);
      const x = xOf(age), th = Math.atan(dslope(x));
      const cx = x + r * Math.sin(th), cy = slope(x) - r * Math.cos(th);
      ball.setAttribute('transform', `translate(${cx.toFixed(1)},${cy.toFixed(1)})`);
      circ.setAttribute('r', r.toFixed(1));
      const rot = (x / 40) % (Math.PI * 2);
      let d = '';
      [[0.55, 0.0], [0.8, 2.1], [0.35, 4.0]].forEach(([k, o]) => { const a0 = rot + o, rr = r * k; d += `M${(rr * Math.cos(a0)).toFixed(1)},${(rr * Math.sin(a0)).toFixed(1)}A${rr.toFixed(1)},${rr.toFixed(1)} 0 0 1 ${(rr * Math.cos(a0 + 1.3)).toFixed(1)},${(rr * Math.sin(a0 + 1.3)).toFixed(1)}`; });
      tex.setAttribute('d', d);
      let p = ''; for (let xx = 150; xx <= x; xx += 12) p += (p ? 'L' : 'M') + xx + ',' + (slope(xx) - 3).toFixed(1);
      trail.setAttribute('d', p);
    }
    function label(age) {
      oAge.textContent = age; oYr.textContent = 1930 + age;
      oPct.textContent = (100 * DATA.afterAge[String(age)]).toFixed(age >= 50 && age < 65 ? 2 : 1) + '%';
    }
    let touched = false;
    rng.addEventListener('input', () => { touched = true; cancelAnimationFrame(raf); shown = +rng.value; draw(shown); label(shown); });
    function roll(from, to, ms) {
      cancelAnimationFrame(raf); const t0 = performance.now();
      const f = now => { const t = Math.min(1, (now - t0) / ms), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; shown = from + (to - from) * e; draw(shown); const a = Math.round(shown); rng.value = a; label(a); if (t < 1) raf = requestAnimationFrame(f); };
      raf = requestAnimationFrame(f);
    }
    draw(90); label(90);
    Deck.on('s-snow', {
      enter(step, base, back) {
        if (back) { draw(+rng.value); return; }
        touched = false; draw(34); rng.value = 34; label(34);
        Deck.later(() => { if (!touched) roll(34, 90, 4200); }, (base + 1.0) * 1000);
      },
      leave() { cancelAnimationFrame(raf); }
    });
  })();

  /* ---------- 18 the tax calendar ---------- */
  (function taxes() {
    const s = q('#s-tax'); if (!s) return;
    const cv = q('.tx-cv', s), n = q('.tx-n', s), short = q('.tx-short', s);
    const SC = 2, W = 1680, H = 300, cell = 27, gap = 4, top = 34;
    cv.width = W * SC; cv.height = H * SC;
    const ctx = cv.getContext('2d'); ctx.scale(SC, SC);
    const start = new Date(Date.UTC(2024, 0, 1)), dow0 = 0; // Jan 1, 2024 was a Monday (row 0)
    const pos = d => { const k = d + dow0; return [Math.floor(k / 7) * (cell + gap), top + (k % 7) * (cell + gap)]; };
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function base() {
      ctx.clearRect(0, 0, W, H);
      ctx.font = '500 14px "IBM Plex Mono"'; ctx.fillStyle = '#6b7166'; ctx.textBaseline = 'alphabetic';
      for (let m = 0; m < 12; m++) { const d = Math.round((Date.UTC(2024, m, 1) - start) / 864e5); ctx.fillText(MONTHS[m].toUpperCase(), pos(d)[0], 20); }
      ctx.fillStyle = '#9b3226'; ctx.textAlign = 'right'; ctx.fillText('JAN 2025', W - 2, 20); ctx.textAlign = 'left';
      for (let d = 0; d < 373; d++) { const [x, y] = pos(d); ctx.strokeStyle = d < 366 ? 'rgba(24,35,30,.16)' : 'rgba(155,50,38,.35)'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, cell - 1, cell - 1); }
    }
    function dot(i) { // check i (0-based)
      const d = Math.floor(i / 72), k = i % 72, [x, y] = pos(d);
      ctx.fillStyle = d < 366 ? '#1c5a43' : '#9b3226';
      ctx.fillRect(x + 1.5 + (k % 9) * 2.75, y + 2 + Math.floor(k / 9) * 2.95, 1.9, 1.9);
    }
    const total = 26352, extra = 448;
    let raf = 0, drawn = 0;
    function paintTo(m) { while (drawn < m) dot(drawn++); }
    function run(instant) {
      cancelAnimationFrame(raf); base(); drawn = 0; short.classList.remove('on');
      if (instant) { paintTo(total + extra); n.textContent = total.toLocaleString('en-US'); short.classList.add('on'); return; }
      const t0 = performance.now(), dur = 6000;
      const f = now => {
        const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 1.6);
        paintTo(Math.floor(total * e)); n.textContent = Math.floor(total * e).toLocaleString('en-US');
        if (t < 1) { raf = requestAnimationFrame(f); return; }
        n.textContent = total.toLocaleString('en-US'); short.classList.add('on');
        const t1 = performance.now();
        const g = now2 => { const u = Math.min(1, (now2 - t1) / 1600); paintTo(total + Math.floor(extra * u)); if (u < 1) raf = requestAnimationFrame(g); };
        raf = requestAnimationFrame(g);
      };
      raf = requestAnimationFrame(f);
    }
    base();
    Deck.on('s-tax', {
      enter(step, base_, back) { if (back) { run(true); return; } base(); drawn = 0; n.textContent = '0'; short.classList.remove('on'); Deck.later(() => run(false), (base_ + 1.2) * 1000); },
      leave() { cancelAnimationFrame(raf); }
    });
  })();

  /* ---------- 19 the letters ---------- */
  (function letters() {
    const s = q('#s-letters'); if (!s) return;
    const LQ = {
      1986: ['1986 letter', '“We simply attempt to be fearful when others are greedy and to be greedy only when others are fearful.”'],
      1988: ['1988 letter', '“When we own portions of outstanding businesses with outstanding managements, our favorite holding period is forever.”'],
      1989: ['1989 letter', '“It’s far better to buy a wonderful company at a fair price than a fair company at a wonderful price. Charlie understood this early; I was a slow learner.”'],
      1993: ['1993 letter', 'On Coca-Cola and Gillette: their strengths set up “a protective moat around their economic castles.”'],
      2001: ['2001 letter', '“After all, you only find out who is swimming naked when the tide goes out.”'],
      2008: ['2008 letter', '“Long ago, Ben Graham taught me that ‘Price is what you pay; value is what you get.’ Whether we’re talking about socks or stocks, I like buying quality merchandise when it is marked down.”'],
      2010: ['2010 letter', '“Time is the friend of the wonderful business.”'],
      2014: ['2014 letter', 'On Berkshire’s founding quarrel: “…after all, what was an eighth of a point to either of us?”'],
      2017: ['2017 letter', '“Performance comes, performance goes. Fees never falter.”'],
      2022: ['2022 letter', '“The weeds wither away in significance as the flowers bloom. Over time, it takes just a few winners to work wonders. And, yes, it helps to start early and live into your 90s as well.”'],
      2023: ['2023 letter', '“Charlie should forever be credited with being the architect.”'],
      2024: ['2024 letter, his last', '“…if you start fooling your shareholders, you will soon believe your own baloney and be fooling yourself as well.”'],
      2025: ['2025 letter, Greg Abel’s first', '“Warren is obviously a very hard act to follow.”']
    };
    const grid = q('.lt-grid', s), yrO = q('.lt-yr', s), numO = q('.lt-nums', s), txtO = q('.lt-text', s);
    const btns = {};
    perf.forEach(r => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = r.y;
      const diff = r.brk - r.spx; b.className = (diff >= 0 ? 'up' : 'dn') + (LQ[r.y] ? ' q' : '');
      b.style.setProperty('--m', Math.min(1, Math.abs(diff) / 45).toFixed(3));
      b.addEventListener('click', () => { touched = true; pick(r.y); });
      grid.appendChild(b); btns[r.y] = b;
    });
    let touched = false, sel = null;
    function pick(y) {
      if (sel) btns[sel].classList.remove('sel'); sel = y; btns[y].classList.add('sel');
      const r = byYear[y];
      yrO.textContent = y + (y <= 1966 ? ' *' : y === 1967 ? ' **' : '');
      numO.innerHTML = `Berkshire <b class="${r.brk < 0 ? 'neg' : ''}">${pct(r.brk)}</b> &nbsp;·&nbsp; S&amp;P 500 <b class="${r.spx < 0 ? 'neg' : ''}">${pct(r.spx)}</b>` + (LQ[y] ? ` &nbsp;·&nbsp; ${LQ[y][0]}` : '') + (y <= 1966 ? ' &nbsp;·&nbsp; * year to Sep 30' : y === 1967 ? ' &nbsp;·&nbsp; ** 15 months' : '');
      const gap = r.brk - r.spx;
      txtO.classList.toggle('lt-plain', !LQ[y]);
      txtO.textContent = LQ[y] ? LQ[y][1] : (gap >= 0 ? 'Ahead of the S&P 500 by ' : 'Behind the S&P 500 by ') + Math.abs(gap).toFixed(1) + ' percentage points.';
    }
    const tour = Object.keys(LQ).map(Number);
    let ti = 0;
    function step() { if (touched) return; pick(tour[ti % tour.length]); ti++; Deck.later(step, 5200); }
    pick(1986);
    Deck.on('s-letters', {
      enter(stepN, base, back) { touched = false; ti = 0; Deck.later(step, (base + 0.4) * 1000); }
    });
  })();

  /* ---------- 23 the rings ---------- */
  (function rings() {
    const svg = q('#s-rings .rg-svg'); if (!svg) return;
    const tip = q('#s-rings .rg-tip');
    const r0 = 26, Rmax = 440, minW = 1.6, negW = 2.6;
    const g = perf.map(r => Math.log(1 + r.brk / 100));
    const posSum = g.reduce((a, v) => a + (v > 0 ? v : 0), 0);
    const fixed = g.reduce((a, v) => a + (v > 0 ? 0 : negW), 0);
    let scale = (Rmax - r0 - fixed) / posSum;
    const widths = g.map(v => v > 0 ? Math.max(minW, v * scale) : negW);
    const extra = widths.reduce((a, w) => a + w, 0) + r0 - Rmax; scale *= 1 - extra / (Rmax - r0);
    const W2 = g.map(v => v > 0 ? Math.max(minW, v * scale) : negW);
    const radii = []; let acc = r0; W2.forEach(w => { acc += w; radii.push(acc); });
    const shape = (R, k) => { let d = ''; for (let i = 0; i <= 180; i++) { const a = i / 180 * Math.PI * 2; const rr = R * (1 + 0.016 * Math.sin(3 * a + k * 0.7) + 0.009 * Math.sin(7 * a - k * 1.3)) * (1 + 0.035 * Math.cos(a - 0.9)); d += (i ? 'L' : 'M') + (rr * Math.cos(a)).toFixed(1) + ',' + (rr * Math.sin(a)).toFixed(1); } return d + 'Z'; };
    const bands = el('g', {}, svg), lines = el('g', {}, svg);
    el('circle', { r: r0 * 0.55, class: 'rg-core' }, svg);
    const ringEls = [];
    radii.forEach((R, k) => {
      const mid = R - W2[k] / 2;
      if (k % 2 === 0) el('path', { d: shape(mid, k), class: 'rg-band', 'stroke-width': W2[k].toFixed(2) }, bands);
      const p = el('path', { d: shape(R, k), class: 'rg-ring' + (g[k] <= 0 ? ' dn' : '') }, lines);
      ringEls.push(p);
    });
    const hi = el('path', { class: 'rg-hi' }, svg);
    function at(evt) {
      const pt = svg.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
      const m = svg.getScreenCTM(); if (!m) return -1; const p = pt.matrixTransform(m.inverse());
      const a = Math.atan2(p.y, p.x), rr = Math.hypot(p.x, p.y) / ((1 + 0.035 * Math.cos(a - 0.9)));
      if (rr < r0 || rr > Rmax + 6) return -1;
      for (let k = 0; k < radii.length; k++) if (rr <= radii[k] + 1) return k;
      return -1;
    }
    function show(k) {
      if (k < 0) { tip.classList.remove('on'); hi.classList.remove('on'); return; }
      const r = perf[k];
      tip.innerHTML = `<b>${r.y}</b><span>Berkshire ${pct(r.brk)} · S&amp;P 500 ${pct(r.spx)}</span>`; tip.classList.add('on');
      hi.setAttribute('d', shape(radii[k] - W2[k] / 2, k)); hi.setAttribute('stroke-width', Math.max(3, W2[k]).toFixed(2)); hi.classList.add('on');
    }
    svg.addEventListener('pointermove', e => show(at(e)));
    svg.addEventListener('pointerleave', () => show(-1));
    svg.addEventListener('click', e => show(at(e)));
    Deck.on('s-rings', {
      enter(step, base, back) {
        ringEls.forEach(p => p.classList.remove('on'));
        if (back) { ringEls.forEach(p => p.classList.add('on')); return; }
        ringEls.forEach((p, k) => Deck.later(() => p.classList.add('on'), (base + 0.3) * 1000 + k * 62));
        Deck.later(() => Sfx.bell(), (base + 0.3) * 1000 + 61 * 62);
      },
      leave() { show(-1); }
    });
  })();
})();

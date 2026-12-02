/* ===================================================================
   Deck controller: stage scaling, navigation, build steps, reveals,
   counters, chrome, act cards, overview, optional sound.
   =================================================================== */
const Sfx = (() => {
  let ctx = null, on = false, master = null;
  function ensure() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume(); return true;
  }
  function noise(d) { const n = Math.floor(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s; }
  function page() {
    if (!on) return; const t = ctx.currentTime, d = 0.7, s = noise(d), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(5200, t + 0.25); f.frequency.exponentialRampToValueAtTime(900, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  function key() {
    if (!on) return; const t = ctx.currentTime, s = noise(0.05), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 2400; g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  function bell() {
    if (!on) return; const t = ctx.currentTime;
    [523.25, 784.0, 1046.5].forEach((fr, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = fr; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 / (i + 1), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6); o.connect(g); g.connect(master); o.start(t); o.stop(t + 2.7); });
  }
  return { toggle() { if (!on) { if (!ensure()) return false; on = true; } else on = false; return on; }, page, key, bell, get on() { return on; } };
})();

const Deck = (() => {
  'use strict';
  const stage = document.getElementById('stage');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const hooks = {};
  const ACTS = ['Prologue', 'I · Omaha', 'II · Berkshire', 'III · The long hill', 'IV · The teacher', 'Notes'];
  const ROMAN = ['', 'I', 'II', 'III', 'IV'];
  let cur = -1, step = 0, timers = [], wheelLock = 0, idleT = 0;
  const $ = (s, r) => (r || document).querySelector(s);

  /* ----- text splitting ----- */
  function splitAll() {
    document.querySelectorAll('[data-split]').forEach(el => {
      const mode = el.dataset.split; let i = 0;
      const walk = (node) => {
        Array.from(node.childNodes).forEach(ch => {
          if (ch.nodeType === 3) {
            const frag = document.createDocumentFragment();
            ch.textContent.split(/(\s+)/).forEach(p => {
              if (!p) return;
              if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
              if (mode === 'chars') {
                const w = document.createElement('span'); w.style.display = 'inline-block'; w.style.whiteSpace = 'nowrap';
                for (const c of p) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; s.style.setProperty('--i', i++); w.appendChild(s); }
                frag.appendChild(w);
              } else {
                const w = document.createElement('span'); w.className = 'w'; const wi = document.createElement('span'); wi.className = 'wi'; wi.textContent = p; wi.style.setProperty('--i', i++); w.appendChild(wi); frag.appendChild(w);
              }
            });
            node.replaceChild(frag, ch);
          } else if (ch.nodeType === 1 && ch.tagName !== 'svg') walk(ch);
        });
      };
      walk(el);
    });
  }

  /* ----- manual kerning: Bodoni Moda has no W + lowercase kerning pairs ----- */
  function kernW() {
    const tw = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    const hits = [];
    while (tw.nextNode()) { const n = tw.currentNode; if (/W(?=[a-z’'])/.test(n.nodeValue) && n.parentElement && /Bodoni/.test(getComputedStyle(n.parentElement).fontFamily)) hits.push(n); }
    hits.forEach(n => {
      const frag = document.createDocumentFragment();
      n.nodeValue.split(/(W(?=[a-z’']))/).forEach(part => {
        if (!part) return;
        if (part === 'W') { const k = document.createElement('span'); k.className = 'kw'; k.textContent = 'W'; frag.appendChild(k); }
        else frag.appendChild(document.createTextNode(part));
      });
      n.parentNode.replaceChild(frag, n);
    });
  }

  /* ----- reveal ----- */
  const SEL = '[data-a],[data-split],[data-count],[data-draw]';
  const stepOf = (el) => { const s = el.closest('[data-step]'); return s ? +s.dataset.step : 0; };
  const maxStep = (sl) => { let m = 0; sl.querySelectorAll('[data-step]').forEach(e => { m = Math.max(m, +e.dataset.step); }); const h = hooks[sl.id]; if (h && h.steps) m = Math.max(m, h.steps); return m; };
  const delayOf = (el) => { if (el.dataset.d != null) return parseFloat(el.dataset.d); const host = el.parentElement && el.parentElement.closest('[data-a],[data-split]'); return host && host.dataset.d != null ? parseFloat(host.dataset.d) : 0; };

  function playAct(a) {
    const e = $('#act'); if (!e) return;
    e.querySelector('.ac-n').textContent = ROMAN[a];
    e.querySelector('.ac-t').textContent = ACTS[a].split(' · ')[1];
    e.classList.remove('go'); void e.offsetWidth; e.classList.add('go');
  }

  function fmt(v, dec, sep) { const s = v.toFixed(dec); if (!sep) return s; const p = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); return p.join('.'); }
  function runCount(el, delay) {
    const to = parseFloat(el.dataset.count), from = parseFloat(el.dataset.from || 0), dec = +(el.dataset.dec || 0), sep = el.dataset.sep === '1' || to >= 10000, dur = +(el.dataset.dur || 1600);
    const log = el.dataset.log === '1';
    const id = (el._cid = (el._cid || 0) + 1); const t0 = performance.now() + delay * 1000;
    el.textContent = fmt(from, dec, sep);
    const tickFn = (now) => {
      if (el._cid !== id) return; const t = Math.min(1, Math.max(0, (now - t0) / dur)), e = 1 - Math.pow(1 - t, 4);
      const v = log ? from * Math.pow(to / from, e) : from + (to - from) * e;
      el.textContent = fmt(v, dec, sep); if (t < 1) requestAnimationFrame(tickFn); else el.textContent = fmt(to, dec, sep);
    };
    requestAnimationFrame(tickFn);
  }
  function finalCount(el) { el._cid = (el._cid || 0) + 1; const to = parseFloat(el.dataset.count); el.textContent = fmt(to, +(el.dataset.dec || 0), el.dataset.sep === '1' || to >= 10000); }
  function show(el, base, instant) {
    const d = instant ? 0 : delayOf(el) + base;
    el.style.setProperty('--d', d + 's');
    if (instant) { el.style.transitionDuration = '0s'; el.querySelectorAll('.wi,.ch').forEach(x => { x.style.transitionDuration = '0s'; x.style.transitionDelay = '0s'; }); requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transitionDuration = ''; el.querySelectorAll('.wi,.ch').forEach(x => { x.style.transitionDuration = ''; x.style.transitionDelay = ''; }); })); }
    el.classList.add('in');
    if (el.dataset.count != null) { if (instant) finalCount(el); else runCount(el, d); }
  }
  function hide(el) { el.classList.remove('in'); if (el.dataset.count != null) { el._cid = (el._cid || 0) + 1; el.textContent = el.dataset.from || '0'; } }
  function revealUpTo(sl, n, base, instant) { sl.querySelectorAll(SEL).forEach(el => { if (stepOf(el) <= n) show(el, stepOf(el) === 0 || instant ? base : 0, instant && stepOf(el) > 0); }); }
  function reset(sl) { sl.querySelectorAll(SEL).forEach(hide); }

  /* ----- timers that die with the slide ----- */
  function later(fn, ms) { const id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  /* ----- chrome ----- */
  const prog = $('#progress'), cBr = $('.c-br'), cTr = $('.c-tr'), cTl = $('.c-tl');
  function buildChrome() {
    let h = '', lastAct = null;
    slides.forEach((s, i) => { if (lastAct !== null && s.dataset.act !== lastAct) h += '<i class="gap"></i>'; lastAct = s.dataset.act; h += `<i data-i="${i}"></i>`; });
    prog.innerHTML = h;
    const ov = $('#overview .ov-grid'); ov.innerHTML = slides.map((s, i) => `<button data-i="${i}"><b>${String(i + 1).padStart(2, '0')} · ${ACTS[+s.dataset.act]}</b><span>${s.dataset.name}</span></button>`).join('');
    ov.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; toggleOverview(false); go(+b.dataset.i, 1); });
  }
  function updateChrome() {
    prog.querySelectorAll('i[data-i]').forEach(i => { const n = +i.dataset.i; i.className = n === cur ? 'cur' : (n < cur ? 'done' : ''); });
    cBr.innerHTML = `${String(cur + 1).padStart(2, '0')} <span>/ ${slides.length}</span>`;
    const a = ACTS[+slides[cur].dataset.act];
    cTr.textContent = a;
    const first = cur === 0; cTl.classList.toggle('hide', first); cTr.classList.toggle('hide', first);
    document.querySelectorAll('#overview button').forEach((b, i) => b.classList.toggle('cur', i === cur));
    try { history.replaceState(null, '', '#' + (cur + 1)); } catch (e) { }
  }

  function themeOf(sl) { return sl.dataset.theme || 'paper'; }
  function paramsOf(sl) { return sl.dataset.p ? sl.dataset.p.split(',').map(Number) : null; }

  /* ----- navigation ----- */
  function go(n, dir, instant) {
    n = Math.max(0, Math.min(slides.length - 1, n)); if (n === cur) return;
    const prev = slides[cur], next = slides[n];
    clearTimers();
    slides.forEach(s => { if (s !== prev && s.classList.contains('is-leaving')) { s.classList.remove('is-leaving', 'back'); reset(s); } });
    if (prev) {
      const h = hooks[prev.id]; if (h && h.leave) h.leave();
      prev.classList.remove('is-active'); prev.classList.add('is-leaving'); if (dir < 0) prev.classList.add('back');
      setTimeout(() => { if (prev.classList.contains('is-leaving')) { prev.classList.remove('is-leaving', 'back'); reset(prev); } }, 700);
    }
    cur = n; step = dir < 0 ? maxStep(next) : 0;
    reset(next); next.classList.add('is-active');
    let base = prev && !instant ? 0.45 : 0.15;
    if (prev && dir > 0 && !instant && next.dataset.act !== prev.dataset.act && ROMAN[+next.dataset.act]) { playAct(+next.dataset.act); base += 1.35; }
    requestAnimationFrame(() => requestAnimationFrame(() => revealUpTo(next, step, base, dir < 0)));
    const th = themeOf(next);
    document.documentElement.classList.toggle('night', th === 'night');
    Engine.scene(next.dataset.scene || 'rest', paramsOf(next), th);
    Engine.setFade(next.dataset.fade ? +next.dataset.fade : 1);
    updateChrome(); Sfx.page();
    const h = hooks[next.id]; if (h && h.enter) h.enter(step, base, dir < 0);
    if (h && h.step && step > 0) for (let k = 1; k <= step; k++) h.step(k, 1, true);
    $('#help').classList.toggle('hide', cur !== 0);
  }
  function nextStep() {
    const sl = slides[cur];
    if (step < maxStep(sl)) { step++; sl.querySelectorAll(SEL).forEach(el => { if (stepOf(el) === step) show(el, 0); }); const h = hooks[sl.id]; if (h && h.step) h.step(step, 1); Sfx.key(); }
    else go(cur + 1, 1);
  }
  function prevStep() {
    const sl = slides[cur];
    if (step > 0) { sl.querySelectorAll(SEL).forEach(el => { if (stepOf(el) === step) hide(el); }); step--; const h = hooks[sl.id]; if (h && h.step) h.step(step, -1); }
    else go(cur - 1, -1);
  }
  function toggleOverview(force) { const o = $('#overview'); const open = force == null ? !o.classList.contains('open') : force; o.classList.toggle('open', open); }
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 1400); }

  function fit() {
    const W = window.innerWidth, H = window.innerHeight, s = Math.min(W / 1920, H / 1080), ox = (W - 1920 * s) / 2, oy = (H - 1080 * s) / 2;
    stage.style.transform = `translate(${ox}px,${oy}px) scale(${s})`;
    Engine.resize(W, H, s, ox, oy);
  }

  function bind() {
    window.addEventListener('resize', fit);
    (function watchDpr() { if (!window.matchMedia) return; const mq = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`); if (mq.addEventListener) mq.addEventListener('change', () => { fit(); watchDpr(); }, { once: true }); })();
    document.addEventListener('keydown', e => {
      if (e.target && e.target.tagName === 'INPUT') { if (e.key.startsWith('Arrow')) return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if ($('#overview').classList.contains('open')) { if (k === 'Escape' || k === 'g' || k === 'G') toggleOverview(false); return; }
      if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' || k === 'Enter' || k === 'ArrowDown') { e.preventDefault(); nextStep(); }
      else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace' || k === 'ArrowUp') { e.preventDefault(); prevStep(); }
      else if (k === 'Home') go(0, -1); else if (k === 'End') go(slides.length - 1, 1);
      else if (k === 'g' || k === 'G' || k === 'Escape') toggleOverview();
      else if (k === 'f' || k === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => { }); }
      else if (k === 's' || k === 'S') toast(Sfx.toggle() ? 'Sound on' : 'Sound off');
    });
    stage.addEventListener('click', e => {
      if (e.target.closest('[data-interactive],input,button,a')) return;
      const r = e.clientX / window.innerWidth; if (r < 0.18) prevStep(); else nextStep();
    });
    window.addEventListener('wheel', e => { const now = Date.now(); if (now < wheelLock || Math.abs(e.deltaY) < 12) return; if ($('#overview').classList.contains('open')) return; if (e.target.closest && e.target.closest('[data-interactive]')) return; wheelLock = now + 750; if (e.deltaY > 0) nextStep(); else prevStep(); }, { passive: true });
    let tx = 0, ty = 0, tskip = false;
    // A swipe that starts on a control (slider, button, link, interactive figure) or with the overview open is not navigation.
    window.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; const t = e.target; tskip = !!(t && t.closest && t.closest('[data-noswipe],[data-interactive],input,button,a')) || $('#overview').classList.contains('open'); }, { passive: true });
    window.addEventListener('touchend', e => { if (tskip) return; const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) nextStep(); else prevStep(); } }, { passive: true });
    const wake = () => { document.body.style.cursor = ''; clearTimeout(idleT); idleT = setTimeout(() => { document.body.style.cursor = 'none'; }, 3200); };
    window.addEventListener('pointermove', wake); wake();
    document.querySelectorAll('input[type=range]').forEach(i => i.addEventListener('pointerup', () => i.blur()));
    window.addEventListener('hashchange', () => { const n = parseInt(location.hash.slice(1), 10); if (n && n - 1 !== cur) go(n - 1, 1); });
  }

  function start() {
    kernW(); splitAll(); buildChrome(); bind(); fit();
    const n = parseInt(location.hash.slice(1), 10);
    go(n && n >= 1 && n <= slides.length ? n - 1 : 0, 1, true);
  }

  return {
    start, go, next: nextStep, prev: prevStep, later, fit, toast, fmt,
    on: (id, h) => { hooks[id] = h; },
    get index() { return cur; }, get step() { return step; }, get max() { return maxStep(slides[cur]); }, get current() { return slides[cur]; }, slides
  };
})();

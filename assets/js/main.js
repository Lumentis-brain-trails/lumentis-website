/* Lumentis: animations, landscape demo, nav and contact form */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TRAIL = ['#f9ba4a', '#60d8e8', '#a082ee', '#ff9cce'];
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const TRGB = TRAIL.map(hex);
  const trailAt = f => {
    f = Math.min(1, Math.max(0, f)) * (TRGB.length - 1);
    const i = Math.min(TRGB.length - 2, Math.floor(f)), k = f - i, a = TRGB[i], b = TRGB[i + 1];
    return [0, 1, 2].map(j => Math.round(a[j] + (b[j] - a[j]) * k));
  };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function fit(c) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = c.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  /* ---------- tiny animation scheduler: only draws what is on screen ---------- */
  const widgets = [];
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(es => es.forEach(e => { const w = widgets.find(x => x.el === e.target); if (w) w.visible = e.isIntersecting; }), { rootMargin: '120px' })
    : null;
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000;
  function add(w) {
    if (!w.el) return;
    w.visible = !io; widgets.push(w); if (io) io.observe(w.el);
    w.resize(); w.draw(reduce ? 8 : 0);
    return w;
  }
  function frame() { const t = now(); for (const w of widgets) if (w.visible) w.draw(t); requestAnimationFrame(frame); }
  if (!reduce) requestAnimationFrame(frame);
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => widgets.forEach(w => { w.resize(); w.draw(reduce ? 8 : now()); }), 120); });

  /* ---------- the data mountains ---------- */
  function Terrain(el, opts) {
    const o = Object.assign({ rows: 36, cols: 160, horizon: .46, depth: .54, height: .3, intro: true, labels: true, labelMinW: 640, fill: '#07090e', target: el, mouseAmp: .55 }, opts);
    const T = { el, o, peaks: o.peaks.map(p => ({ ...p })), rough: o.rough ?? .12, speed: o.speed ?? 1, phi: o.peaks.map(p => p.ph || 0), tt: 0, last: null, morph: null, m: { x: .5, y: .5, a: 0, ta: 0 }, introK: 1 };
    const hz = () => typeof o.horizon === 'function' ? o.horizon(T.w, T.h) : o.horizon;
    T.resize = () => {
      Object.assign(T, fit(el));
      const g = T.ctx.createLinearGradient(0, 0, T.w, 0);
      TRAIL.forEach((c, i) => g.addColorStop(i / (TRAIL.length - 1), c));
      T.grad = g;
    };
    const KEYS = ['x', 'y', 'a', 'w', 'd', 's', 'osc'];
    function applyMorph(k) {
      const M = T.morph, e = ease(k);
      T.peaks = M.from.map((p, i) => { const q = M.to[i], r = { ...q }; KEYS.forEach(key => r[key] = p[key] + (q[key] - p[key]) * e); return r; });
      T.rough = M.r0 + (M.r1 - M.r0) * e; T.speed = M.s0 + (M.s1 - M.s0) * e;
    }
    T.setState = (st) => {
      T.morph = { from: T.peaks.map(p => ({ ...p })), to: st.peaks, r0: T.rough, r1: st.rough, s0: T.speed, s1: st.speed, start: performance.now(), dur: reduce ? 1 : 1400 };
      if (reduce) { applyMorph(1); T.morph = null; T.draw(8); }
    };
    function H(wx, v) {
      let h = 0; const P = T.peaks;
      for (let i = 0; i < P.length; i++) {
        const p = P[i]; if (p.a <= .001) continue;
        const amp = p.a * (1 - p.osc * .5 + p.osc * .5 * Math.sin(T.phi[i]));
        const dx = (wx - p.x) / p.w, dv = (v - p.y) / p.d;
        h += amp * Math.exp(-(dx * dx + dv * dv) * .5);
      }
      const t = T.tt;
      h += .05 + .05 * Math.sin(wx * 9 + v * 4 + t * .6) * Math.cos(wx * 3.3 - v * 5 + t * .4);
      if (T.rough > .01) h += T.rough * .09 * (Math.sin(wx * 47 + t * 2.1 + v * 13) * Math.sin(wx * 29 - t * 1.7 + v * 21) + .5 * Math.sin(wx * 83 + t * 3.3 - v * 9));
      if (T.m.a > .002) { const dx = (wx - T.m.x) / .07, dv = (v - T.m.y) / .12; h += T.m.a * Math.exp(-(dx * dx + dv * dv) * .5); }
      return h * T.introK;
    }
    const persp = v => .55 + .45 * v;
    const rowY = (v, top, bot) => top + (bot - top) * Math.pow(v, 1.25);
    // the session's trail: a smooth loop through the taller regions, walked at the
    // state's speed, with a fading tail behind the present moment
    function drawTrail(top, bot, A) {
      const pts = T.peaks.filter(p => p.a > .25).sort((a, b) => a.x - b.x), L = pts.length;
      if (L < 2) return;
      const N = 240, path = [];
      for (let k = 0; k < N; k++) {
        const s = k / N * L, i = Math.floor(s), f = s - i;
        const p0 = pts[(i - 1 + L) % L], p1 = pts[i % L], p2 = pts[(i + 1) % L], p3 = pts[(i + 2) % L];
        const cr = (a, b, c, d) => .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
        const wx = cr(p0.x, p1.x, p2.x, p3.x), v = Math.min(1, Math.max(0, cr(p0.y, p1.y, p2.y, p3.y)));
        const u = .5 + (wx - .5) * persp(v);
        path.push([-4 + u * (T.w + 8), rowY(v, top, bot) - H(wx, v) * A * (.5 + .5 * v) - 2]);
      }
      const ctx = T.ctx, head = Math.floor((T.tt * .06 % 1) * N), tail = Math.floor(N * .55);
      ctx.lineCap = 'round';
      for (let j = tail; j > 0; j--) {
        const a = path[(head - j + N) % N], b = path[(head - j + 1 + N) % N], k = 1 - j / tail;
        ctx.strokeStyle = rgba(trailAt(((head - j + N) % N) / N), .15 + .85 * k);
        ctx.lineWidth = 1.4 + 2.4 * k;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
      const [hx, hy] = path[head];
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(hx, hy, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, 3.6, 0, 7); ctx.fill();
    }
    T.draw = (t) => {
      const { ctx, w, h } = T; if (!ctx) return;
      const dt = T.last == null ? 0 : Math.min(.05, Math.max(0, t - T.last)); T.last = t;
      if (T.morph) { const k = Math.min(1, (performance.now() - T.morph.start) / T.morph.dur); applyMorph(k); if (k >= 1) T.morph = null; }
      for (let i = 0; i < T.peaks.length; i++) T.phi[i] += dt * T.peaks[i].s * T.speed;
      T.tt += dt * T.speed;
      T.m.a += (T.m.ta - T.m.a) * Math.min(1, dt * 4);
      T.introK = o.intro && !reduce ? easeOut(Math.min(1, t / 2.6)) : 1;
      ctx.clearRect(0, 0, w, h);
      const top = h * hz(), bot = h * (hz() + o.depth), R = o.rows, C = o.cols, A = h * o.height;
      for (let r = 0; r < R; r++) {
        const v = r / (R - 1), ps = persp(v), yb = rowY(v, top, bot), amp = A * (.5 + .5 * v);
        ctx.beginPath();
        for (let i = 0; i <= C; i++) {
          const u = i / C, wx = .5 + (u - .5) / ps, x = -4 + u * (w + 8), y = yb - H(wx, v) * amp;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.lineTo(w + 8, h + 8); ctx.lineTo(-4, h + 8); ctx.closePath();
        ctx.globalAlpha = 1; ctx.fillStyle = o.fill; ctx.fill();
        ctx.globalAlpha = .1 + .9 * Math.pow(v, 1.5); ctx.lineWidth = .7 + .9 * v; ctx.strokeStyle = T.grad; ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (o.trail) drawTrail(top, bot, A);
      if (o.labels && w > o.labelMinW) {
        ctx.font = `500 11px ${MONO}`; ctx.textBaseline = 'middle';
        // a peak's height is the time spent in that region of the embedding space,
        // so its label is its share of the session: the same figure the bars show
        const sh = shares(T.peaks);
        T.peaks.forEach((p, i) => {
          if (!p.label || p.a < .08) return;
          const v = p.y, u = .5 + (p.x - .5) * persp(v), x = -4 + u * (w + 8);
          const amp = A * (.5 + .5 * v), y = rowY(v, top, bot) - H(p.x, v) * amp;
          const share = sh[i] * T.introK;
          const txt = `Region ${p.label} · ${share.toFixed(0)}% of time`, tw = ctx.measureText(txt).width;
          const c = trailAt(u), ly = y - 38;
          ctx.strokeStyle = rgba(c, .6); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, ly + 11); ctx.stroke();
          ctx.fillStyle = rgba(c, 1); ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill();
          ctx.fillStyle = rgba(c, .25); ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill();
          const bx = x - tw / 2 - 10, bw = tw + 20;
          ctx.fillStyle = 'rgba(7,9,14,.78)'; ctx.strokeStyle = 'rgba(255,255,255,.16)';
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, ly - 11, bw, 22, 11) : ctx.rect(bx, ly - 11, bw, 22); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#f5f5f7'; ctx.fillText(txt, bx + 10, ly + .5);
        });
      }
    };
    const tgt = o.target;
    tgt.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      const top = T.h * hz(), bot = T.h * (hz() + o.depth);
      const v = Math.pow(Math.min(1, Math.max(0, (my - top) / (bot - top))), 1 / 1.25);
      T.m.x = .5 + (mx / T.w - .5) / persp(v); T.m.y = v; T.m.ta = my > top - 40 ? o.mouseAmp : 0;
    });
    tgt.addEventListener('pointerleave', () => { T.m.ta = 0; });
    return T;
  }

  const P = (x, y, a, w, d, s, osc, extra) => Object.assign({ x, y, a, w, d, s, osc }, extra || {});
  const A_ = { label: 'A' }, TH = { label: 'B' }, BE = { label: 'C' };
  // share of the session spent in each peak's region: mean height over the sum of heights
  const shares = peaks => {
    const m = peaks.map(p => p.a * (1 - p.osc * .5)), s = m.reduce((a, b) => a + b, 0) || 1;
    return m.map(x => Math.round(100 * x / s));
  };

  // hero: peaks sit right of the headline so the text stays readable
  add(Terrain(document.getElementById('heroTerrain'), {
    target: document.getElementById('top'),
    horizon: (w) => w < 700 ? .62 : .44, depth: .56, height: .3,
    peaks: [
      P(.68, .34, 1.0, .09, .22, .5, .5, { ph: 0, ...A_ }),
      P(.86, .56, .72, .07, .17, .7, .55, { ph: 1.7, ...TH }),
      P(.58, .72, .5, .05, .12, 1.1, .6, { ph: 3.1, ...BE }),
      P(.2, .4, .45, .12, .25, .35, .45, { ph: 2 }),
      P(.97, .22, .6, .1, .2, .4, .4, { ph: 4.2 }),
      P(.1, .82, .3, .06, .1, .9, .5, { ph: 5.1 })
    ], rough: .12, speed: 1
  }));

  /* ---------- interactive landscape ---------- */
  const STATES = {
    rest: { label: 'Eyes-closed rest', rough: .06, speed: .7,
      caption: 'Eyes closed, slow breathing. Most of the time goes to one broad region and the trail barely leaves it: the landscape is wide and regular.',
      peaks: [P(.5, .45, 1.15, .13, .26, .35, .25, A_), P(.25, .6, .45, .08, .16, .5, .3, TH), P(.76, .65, .3, .05, .1, .9, .4, BE), P(.85, .3, .35, .1, .2, .3, .3), P(.12, .3, .3, .1, .2, .3, .3), P(.6, .85, .15, .08, .1, .5, .3)] },
    focus: { label: 'Attention task', rough: .3, speed: 1.1,
      caption: 'During an attention task the trail moves to other regions of the map: narrower, more numerous peaks, and region C takes over.',
      peaks: [P(.5, .4, .45, .1, .2, .4, .3, A_), P(.28, .62, .35, .07, .14, .6, .35, TH), P(.72, .6, .95, .05, .12, 1.2, .45, BE), P(.62, .35, .7, .04, .1, 1.4, .45), P(.85, .78, .6, .045, .1, 1.1, .45), P(.4, .8, .45, .04, .09, 1.3, .45)] },
    memory: { label: 'Memory task', rough: .85, speed: 1.6,
      caption: 'During a working-memory task time scatters across many small regions and the trail moves quickly between them.',
      peaks: [P(.5, .4, .25, .08, .16, .6, .4, A_), P(.25, .55, .7, .06, .13, 1.4, .55, TH), P(.7, .55, 1.05, .035, .08, 2.2, .6, BE), P(.55, .75, .8, .03, .07, 2.6, .65), P(.86, .35, .75, .035, .08, 2.4, .6), P(.35, .3, .6, .03, .07, 2, .6)] },
    after: { label: 'After neurofeedback training', rough: .15, speed: .85,
      caption: 'After a neurofeedback session the landscape settles again and region A comes back. Comparing the two moments on the same map shows the effect of the training.',
      peaks: [P(.52, .45, .9, .12, .22, .45, .3, A_), P(.27, .6, .5, .08, .15, .55, .3, TH), P(.74, .62, .45, .06, .12, .8, .4, BE), P(.82, .3, .35, .09, .18, .35, .3), P(.15, .35, .3, .09, .18, .35, .3), P(.62, .82, .2, .07, .1, .5, .3)] }
  };
  const landEl = document.getElementById('landTerrain');
  const land = add(Terrain(landEl, { horizon: .24, depth: .7, height: .3, rows: 40, intro: false, labelMinW: 360, fill: '#0c1018', mouseAmp: .6, trail: true, peaks: STATES.rest.peaks, rough: STATES.rest.rough, speed: STATES.rest.speed }));
  const setBand = (id, vid, val) => { document.getElementById(id).style.setProperty('--w', val + '%'); document.getElementById(vid).textContent = val + '%'; };
  // the bars are the same shares the map's labels show: regions A, B, C are the first three peaks
  const setRegions = st => { const s = shares(st.peaks); setBand('bA', 'vA', s[0]); setBand('bB', 'vB', s[1]); setBand('bC', 'vC', s[2]); };
  setRegions(STATES.rest);
  document.querySelectorAll('.state-btn').forEach(btn => btn.addEventListener('click', () => {
    const st = STATES[btn.dataset.state];
    document.querySelectorAll('.state-btn').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    land && land.setState(st);
    setRegions(st);
    document.getElementById('landCaption').textContent = st.caption;
    document.getElementById('landLabel').textContent = 'State · ' + st.label;
  }));

  /* ---------- mini visuals ---------- */
  function Signal(el) {
    const S = { el };
    const ch = [['AF7', 0], ['AF8', 1], ['TP9', 2], ['TP10', 3]];
    S.resize = () => Object.assign(S, fit(el));
    S.draw = t => {
      const { ctx, w, h } = S; ctx.clearRect(0, 0, w, h);
      const lane = h / (ch.length + .4);
      ch.forEach(([name, k]) => {
        const y0 = lane * (k + .7);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 2) {
          const X = x * .05 + t * 2.2;
          const y = y0 + Math.sin(X + k) * lane * .12 + Math.sin(X * 2.7 + k * 2) * lane * .08 + Math.sin(X * 6.1 + k * 3) * lane * .05 * (1 + Math.sin(t * .7 + k)) + Math.sin(X * 13.3 + k) * lane * .03;
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = TRAIL[k]; ctx.globalAlpha = .9; ctx.lineWidth = 1.4; ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(12,16,24,.85)'; ctx.fillRect(10, y0 - lane * .42, 40, 16);
        ctx.fillStyle = '#9ea8bd'; ctx.font = `500 10px ${MONO}`; ctx.textBaseline = 'middle'; ctx.fillText(name, 14, y0 - lane * .42 + 8);
      });
      const g = ctx.createLinearGradient(w - 60, 0, w, 0); g.addColorStop(0, 'rgba(12,16,24,0)'); g.addColorStop(1, 'rgba(12,16,24,1)');
      ctx.fillStyle = g; ctx.fillRect(w - 60, 0, 60, h);
    };
    return S;
  }
  function Network(el) {
    const N = { el }, r = rng(7);
    const nodes = Array.from({ length: 26 }, (_, i) => ({ x: .08 + r() * .84, y: .1 + r() * .8, a: r() * 6.28, s: .2 + r() * .4, rad: .03 + r() * .05, c: trailAt(i / 25) }));
    N.resize = () => Object.assign(N, fit(el));
    N.draw = t => {
      const { ctx, w, h } = N; ctx.clearRect(0, 0, w, h);
      const pts = nodes.map(n => ({ x: (n.x + Math.cos(t * n.s + n.a) * n.rad) * w, y: (n.y + Math.sin(t * n.s * 1.3 + n.a) * n.rad) * h, c: n.c }));
      const lim = Math.min(w, h) * .42;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d < lim) { ctx.strokeStyle = rgba(pts[i].c, (1 - d / lim) * .45); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke(); }
      }
      pts.forEach((p, i) => {
        const pulse = 2.4 + Math.sin(t * 1.4 + i) * .8;
        ctx.fillStyle = rgba(p.c, .18); ctx.beginPath(); ctx.arc(p.x, p.y, pulse * 3, 0, 7); ctx.fill();
        ctx.fillStyle = rgba(p.c, 1); ctx.beginPath(); ctx.arc(p.x, p.y, pulse, 0, 7); ctx.fill();
      });
    };
    return N;
  }
  function Progress(el, n, showLabels) {
    const G = { el };
    G.resize = () => Object.assign(G, fit(el));
    G.draw = t => {
      const { ctx, w, h } = G; ctx.clearRect(0, 0, w, h);
      const padX = 22, padTop = 24, padBot = showLabels ? 30 : 22, bw = (w - padX * 2) / n;
      const base = h - padBot, H_ = base - padTop;
      ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1;
      for (let g = 0; g <= 3; g++) { const y = base - H_ * g / 3; ctx.beginPath(); ctx.moveTo(padX, y); ctx.lineTo(w - padX, y); ctx.stroke(); }
      const tops = [];
      for (let i = 0; i < n; i++) {
        const v = .28 + .52 * (i / (n - 1)) + .07 * Math.sin(i * 1.7 + t * .9) + .04 * Math.sin(i * 3.1 - t * .6);
        const x = padX + i * bw + bw * .22, bwi = bw * .56, y = base - H_ * v;
        const c = trailAt(i / (n - 1));
        const g = ctx.createLinearGradient(0, y, 0, base); g.addColorStop(0, rgba(c, .95)); g.addColorStop(1, rgba(c, .15));
        ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, bwi, base - y, [5, 5, 2, 2]) : ctx.rect(x, y, bwi, base - y); ctx.fill();
        tops.push([x + bwi / 2, y]);
      }
      ctx.strokeStyle = 'rgba(245,245,247,.75)'; ctx.lineWidth = 1.6; ctx.beginPath();
      tops.forEach(([x, y], i) => i ? ctx.lineTo(x, y - 8) : ctx.moveTo(x, y - 8)); ctx.stroke();
      const [lx, ly] = tops[tops.length - 1], ping = (t % 2) / 2;
      ctx.strokeStyle = `rgba(255,255,255,${.6 * (1 - ping)})`; ctx.beginPath(); ctx.arc(lx, ly - 8, 4 + ping * 12, 0, 7); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(lx, ly - 8, 4, 0, 7); ctx.fill();
      if (showLabels) {
        ctx.fillStyle = '#7c8497'; ctx.font = `500 10px ${MONO}`; ctx.textBaseline = 'alphabetic';
        ctx.fillText('Session 1', padX, h - 10); const lt = `Session ${n}`; ctx.fillText(lt, w - padX - ctx.measureText(lt).width, h - 10);
      }
    };
    return G;
  }
  add(Signal(document.getElementById('vizSignal')));
  add(Network(document.getElementById('vizNetwork')));
  add(Progress(document.getElementById('vizProgress'), 12, true));
  add(Progress(document.getElementById('vizDash'), 16, false));

  /* ---------- 24-session protocol grid ---------- */
  const sg = document.getElementById('sg'), cells = [];
  for (let wk = 0; wk < 8; wk++) {
    const col = document.createElement('div'); col.className = 'sg-col';
    for (let s = 0; s < 3; s++) {
      const c = document.createElement('div'); c.className = 'sg-cell on';
      c.style.setProperty('--c', rgba(trailAt(wk / 7), 1)); col.appendChild(c); cells.push(c);
    }
    sg.appendChild(col);
  }
  const counter = document.getElementById('sgCounter'), minEl = document.getElementById('sgMin');
  if (!reduce && io) {
    let k = 0, timer = null;
    const tick = () => {
      if (k < cells.length) { cells[k].classList.add('on'); k++; counter.textContent = `${k} / 24 sessions`; minEl.textContent = k * 16; }
      else if (k < cells.length + 10) k++;
      else { cells.forEach(c => c.classList.remove('on')); k = 0; counter.textContent = '0 / 24 sessions'; minEl.textContent = 0; }
    };
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !timer) { cells.forEach(c => c.classList.remove('on')); k = 0; timer = setInterval(tick, 170); }
      else if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; cells.forEach(c => c.classList.add('on')); counter.textContent = '24 / 24 sessions'; minEl.textContent = 384; }
    }), { threshold: .35 }).observe(document.getElementById('sessions'));
  }

  /* ---------- report markers replay when seen ---------- */
  const report = document.getElementById('report');
  if (io && !reduce) new IntersectionObserver((es, ob) => es.forEach(e => { if (e.isIntersecting) { report.classList.add('play'); ob.disconnect(); } }), { threshold: .4 }).observe(report);

  /* ---------- nav, contact ---------- */
  const menuBtn = document.getElementById('menuBtn'), sheet = document.getElementById('navSheet');
  menuBtn.addEventListener('click', () => { const open = sheet.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(open)); });
  sheet.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { sheet.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

  const subject = document.getElementById('cf-subject'), other = document.getElementById('otherField');
  const syncOther = () => { other.hidden = subject.value !== 'Other'; };
  subject.addEventListener('change', syncOther);
  document.querySelectorAll('[data-subject]').forEach(el => el.addEventListener('click', () => {
    subject.value = el.dataset.subject; syncOther();
    if (el.tagName === 'BUTTON') document.getElementById('cf-name').focus({ preventScroll: true });
  }));
  document.getElementById('copyMail').addEventListener('click', async (e) => {
    const btn = e.currentTarget, txt = document.getElementById('mail').textContent;
    try { await navigator.clipboard.writeText(txt); btn.textContent = 'Copied'; }
    catch { const r = document.createRange(); r.selectNodeContents(document.getElementById('mail')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); btn.textContent = 'Selected'; }
    setTimeout(() => btn.textContent = 'Copy', 1800);
  });
  /* ---------- contact form ----------
     Netlify Forms, like the old site: the form is POSTed url-encoded to "/" and
     Netlify stores it under the form named "contact" (form-name field). If the post
     fails, the visitor is pointed to the address in #mail. */
  const form = document.getElementById('contactForm'), status = document.getElementById('formStatus');
  const submit = form.querySelector('button[type="submit"]');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = new FormData(form);
    if (data.get('bot-field')) return;                       // spam bot filled the hidden field
    const name = (data.get('name') || '').trim(), email = (data.get('email') || '').trim(), msg = (data.get('message') || '').trim();
    if (!name || !email || !msg || !form.querySelector('#cf-email').checkValidity()) {
      status.textContent = 'Please fill in your name, a valid email address and a message.'; return;
    }
    if (!data.get('subject')) data.set('subject', 'Website contact');
    status.textContent = 'Sending…'; submit.disabled = true;
    try {
      const r = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(data).toString(),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); syncOther();
      status.textContent = 'Thank you, your message has been sent. We will get back to you soon.';
    } catch {
      status.textContent = 'The message could not be sent. Please try again, or write to us at ' + document.getElementById('mail').textContent.trim() + '.';
    } finally {
      submit.disabled = false;
    }
  });
})();

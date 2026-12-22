(() => {
  const self = document.currentScript, root = new URL('../', self.src), $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const addScript = (src, fail) => { const s = document.createElement('script'); s.src = src; s.async = true; if (fail) s.onerror = fail; document.head.append(s); };

  // Google tag: production host only, so previews don't pollute reporting.
  if (location.hostname === self.dataset.host) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date()); gtag('config', self.dataset.gtag);
    addScript('https://www.googletagmanager.com/gtag/js?id=' + self.dataset.gtag);
  }

  // HubSpot form: load once, when a form is about to be visible.
  const forms = $$('.hs-form-frame');
  if (forms.length) {
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); addScript(self.dataset.hubspot); } }, { rootMargin: '600px' });
    forms.forEach(f => io.observe(f));
  }

  // Navigation
  const burger = $('.burger'), nav = $('#nav'), drops = $$('.has-drop');
  const setDrop = (li, on) => { li.classList.toggle('open', on); $('button', li).setAttribute('aria-expanded', on); };
  const closeDrops = keep => drops.forEach(d => d !== keep && setDrop(d, false));
  burger.addEventListener('click', () => burger.setAttribute('aria-expanded', nav.classList.toggle('open')));
  drops.forEach(d => $('button', d).addEventListener('click', () => { closeDrops(d); setDrop(d, !d.classList.contains('open')); }));
  document.addEventListener('click', e => { if (!e.target.closest('.has-drop')) closeDrops(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { const o = drops.find(d => d.classList.contains('open')); if (o) { setDrop(o, false); $('button', o).focus(); } }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPal(); }
  });

  // Ask Zellus: search across every page and post
  const pal = $('.pal'), q = $('#q'), list = $('.pal-list'), none = $('.pal-none'), initial = list.innerHTML;
  let idx;
  const openPal = async () => { if (!pal.open) pal.showModal(); q.focus(); idx ??= await fetch(new URL('search.json', root)).then(r => r.json()).catch(() => []); };
  $$('[data-ask]').forEach(b => b.addEventListener('click', openPal));
  pal.addEventListener('click', e => { if (e.target === pal) pal.close(); });
  q.addEventListener('input', () => {
    const w = q.value.toLowerCase().split(/\s+/).filter(x => x.length > 1);
    if (!w.length || !idx) { list.innerHTML = initial; none.hidden = true; return; }
    const hits = idx.map(p => { const t = p.t.toLowerCase(), d = p.d.toLowerCase(); return [w.reduce((n, x) => n + (t.includes(x) ? 4 : 0) + (d.includes(x) ? 1 : 0), 0) - p.b * .5, p]; }).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 8);
    list.replaceChildren(...hits.map(([, p]) => { const li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('span'); a.href = new URL('.' + p.u, root); a.textContent = p.t; s.textContent = p.d; a.append(s); li.append(a); return li; }));
    none.hidden = hits.length > 0;
  });
  $('form', pal).addEventListener('submit', e => { if (e.submitter && q.value === '') return; const a = $('a', list); if (q.value && a && document.activeElement === q) { e.preventDefault(); location.href = a.href; } });

  // Tabs (arrow keys supported)
  $$('[data-tabs]').forEach(t => {
    const tabs = $$('[role=tab]', t);
    const pick = (b, f) => { tabs.forEach(x => { const on = x === b; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; }); if (f) b.focus(); };
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); } });
    });
  });

  // Before/after map
  $$('.mapcmp-stage').forEach(s => $('input', s).addEventListener('input', e => s.style.setProperty('--p', e.target.value + '%')));

  // Reviews
  $$('.reviews').forEach(r => { const t = $('.reviews-track', r); $$('button', r).forEach(b => b.addEventListener('click', () => t.scrollBy({ left: b.dataset.dir * (t.firstElementChild.offsetWidth + 16), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }))); });

  // Scorecards
  $$('form.score').forEach(f => {
    const guide = JSON.parse(f.dataset.guide), n = $$('fieldset', f).length;
    const draw = () => {
      const v = $$('input:checked', f).map(i => +i.value), sum = v.reduce((a, b) => a + b, 0), avg = v.length ? sum / v.length : 0;
      $('[data-total]', f).textContent = sum; $('[data-avg]', f).textContent = avg.toFixed(1);
      const g = guide[avg < 2.5 ? 0 : avg < 4 ? 1 : 2], left = n - v.length;
      $('[data-mt]', f).textContent = left ? 'Pick a score for each area' : g.t;
      $('[data-mp]', f).textContent = left ? `${left} ${left === 1 ? 'area' : 'areas'} to go.` : g.p;
    };
    f.addEventListener('change', draw); f.addEventListener('reset', () => setTimeout(draw)); f.addEventListener('submit', e => e.preventDefault());
  });

  // Hulu estimator: 3 cents per ad, $150/month management
  $$('form.est').forEach(f => {
    const b = $('#eb'), m = $('#em'), err = $('.est-err', f), usd = n => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    const draw = () => {
      const B = +b.value, M = +m.value, bad = !(M >= 3) ? 'Campaigns run for at least 3 months.' : !(B * M >= 500 && B > 0) ? 'The minimum total ad spend is $500.' : '';
      err.hidden = !bad; err.textContent = bad;
      const o = bad ? {} : { spend: usd(B * M), fee: usd(150 * M), total: usd((B + 150) * M), imp: Math.round(B * M / .03).toLocaleString('en-US') };
      $$('[data-o]', f).forEach(e => { e.textContent = o[e.dataset.o] ?? '-'; });
    };
    f.addEventListener('input', draw); f.addEventListener('submit', e => e.preventDefault()); draw();
  });

  // The 3D sign: the logo glyph extruded on a 2D canvas, turning toward the pointer.
  const sign = $('[data-sign]');
  if (sign) {
    const cv = $('canvas', sign), cx = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const Z = [[.4, 10], [.4, 6.7], [3.2, 6.7], [0, 0], [13.7, 0], [13.7, 10], [10.4, 10], [10.4, 3.3], [5.2, 3.3], [8.3, 10]];
    const shapes = [Z.map(([x, y]) => [x - 14.3, y - 5]), Z.map(([x, y]) => [14.3 - x, y - 5]).reverse()];
    const D = 1.7, CAM = 46; let w, h, k, ry = still ? -.22 : -.6, rx = .1, ty = -.22, tx = .1, raf = 0;
    const size = () => { const r = Math.min(devicePixelRatio || 1, 2); w = sign.clientWidth; h = sign.clientHeight; cv.width = w * r; cv.height = h * r; cx.setTransform(r, 0, 0, r, 0, 0); k = w / 35; draw(); };
    const P = (x, y, z) => { const c = Math.cos(ry), s = Math.sin(ry), X = x * c + z * s, Z1 = -x * s + z * c, a = Math.cos(rx), b = Math.sin(rx), Y = y * a - Z1 * b, Zz = y * b + Z1 * a, f = CAM / (CAM - Zz); return [w / 2 + X * f * k, h * .47 - Y * f * k, Zz]; };
    const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
    const poly = (p, c) => { cx.beginPath(); p.forEach((a, i) => cx[i ? 'lineTo' : 'moveTo'](a[0], a[1])); cx.closePath(); cx.fillStyle = cx.strokeStyle = c; cx.lineWidth = .75; cx.lineJoin = 'round'; cx.fill(); cx.stroke(); };
    const draw = () => {
      cx.clearRect(0, 0, w, h);
      const sides = [];
      shapes.forEach(s => s.forEach((a, i) => {
        const b = s[(i + 1) % s.length], qd = [P(a[0], a[1], D), P(b[0], b[1], D), P(b[0], b[1], -D), P(a[0], a[1], -D)];
        if (area(qd) <= 0) return;
        const nx = b[1] - a[1], ny = a[0] - b[0], l = Math.hypot(nx, ny), t = Math.max(0, -ny / l) * .5 + Math.abs(nx / l) * .25;
        sides.push([qd.reduce((z, p) => z + p[2], 0), qd, `rgb(${38 + t * 60 | 0} ${40 + t * 58 | 0} ${38 + t * 56 | 0})`]);
      }));
      sides.sort((a, b) => a[0] - b[0]).forEach(s => poly(s[1], s[2]));
      shapes.forEach(s => poly(s.map(p => P(p[0], p[1], D)), '#fff'));
    };
    const tick = () => { ry += (ty - ry) * .07; rx += (tx - rx) * .07; draw(); raf = Math.abs(ty - ry) + Math.abs(tx - rx) > .001 ? requestAnimationFrame(tick) : 0; };
    const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
    size(); sign.classList.add('on'); new ResizeObserver(size).observe(sign);
    if (!still) { go(); $('.hero').addEventListener('pointermove', e => { ty = (e.clientX / innerWidth - .5) * .6; tx = .05 + (e.clientY / innerHeight - .5) * .2; go(); }); }
  }
})();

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

  // Navigation: panels unfold inside the island on desktop, accordions in the full-height menu below 1081px
  const head = $('.head'), island = $('.island'), stage = $('.stage'), burger = $('.burger'), nav = $('#nav'), ask = $('.strip-ask'), q = $('#q');
  const wide = matchMedia('(min-width:1081px)'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const panels = $$('.panel', head), trigger = p => $(`[aria-controls="${p.id}"]`, head);
  let open = null, pinned = false, back = null, timer;

  // Fit the island to the open panel, and scroll the panel itself if the window is too short for it.
  const fit = () => {
    if (!open || !wide.matches) return;
    const room = innerHeight - open.offsetTop - 34;
    open.style.setProperty('--room', room + 'px');
    stage.style.height = Math.min(open.firstElementChild.offsetHeight + 2, room) + 'px';
  };
  const grow = new ResizeObserver(fit);
  panels.forEach(p => grow.observe(p.firstElementChild));
  addEventListener('resize', fit);

  const show = (p, pin) => {
    clearTimeout(timer);
    if (p === open) { pinned ||= pin; return; }
    if (open && wide.matches && !calm) p.firstElementChild.animate([{ translate: panels.indexOf(p) > panels.indexOf(open) ? '32px 0' : '-32px 0' }, { translate: '0 0' }], { duration: 350, easing: 'cubic-bezier(.2,.8,.2,1)' });
    panels.forEach(x => { x.classList.toggle('show', x === p); trigger(x).setAttribute('aria-expanded', x === p); });
    open = p; pinned = !!pin;
    head.classList.toggle('open', wide.matches); fit();
  };
  const hide = refocus => {
    clearTimeout(timer);
    if (!open) return;
    const t = trigger(open);
    open.classList.remove('show'); t.setAttribute('aria-expanded', false);
    if (refocus) (open.id === 'p-ask' && back?.isConnected ? back : t).focus();
    open = back = null; pinned = false; stage.style.height = ''; head.classList.remove('open');
  };
  const menu = on => {
    if (!on) hide();
    head.classList.toggle('menu', on); burger.setAttribute('aria-expanded', on);
    $$('main,.foot').forEach(e => { e.inert = on; });
  };
  const openAsk = () => {
    if (!wide.matches) menu(true);
    else { const from = document.activeElement; show($('#p-ask'), true); if (from && !island.contains(from)) back = from; }
    q.focus(); q.select(); loadIndex();
  };

  $$('[data-panel]', nav).forEach(b => {
    const p = $('#' + b.getAttribute('aria-controls'));
    // A click keeps a hovered panel open; only a second click closes it.
    b.addEventListener('click', () => { if (open === p && (pinned || !wide.matches)) hide(); else show(p, true); });
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && wide.matches && open?.id !== 'p-ask') { clearTimeout(timer); timer = setTimeout(show, open ? 140 : 80, p); } });
    b.addEventListener('pointerleave', () => clearTimeout(timer));
  });
  island.addEventListener('pointerleave', e => { clearTimeout(timer); if (e.pointerType === 'mouse' && wide.matches && !pinned) timer = setTimeout(hide, 300); });
  island.addEventListener('pointerenter', () => clearTimeout(timer));
  $$('[data-ask]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); open?.id === 'p-ask' && b === ask ? hide() : openAsk(); }));
  burger.addEventListener('click', () => menu(!head.classList.contains('menu')));
  wide.addEventListener('change', () => menu(false));
  document.addEventListener('click', e => { if (wide.matches && !island.contains(e.target)) hide(); });
  document.addEventListener('focusin', e => { if (open && wide.matches && !open.contains(e.target) && e.target !== trigger(open) && e.target.matches(':focus-visible')) hide(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (open) hide(true);
      else if (head.classList.contains('menu')) { menu(false); burger.focus(); }
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openAsk(); }
  });

  // Fold the top strip away while reading down; bring it back on the way up.
  let lastY = scrollY;
  const onScroll = () => {
    const y = Math.max(0, scrollY);
    head.classList.toggle('scrolled', y > 8);
    if (Math.abs(y - lastY) < 8 && y > 8) return;
    if (!open && !ask.matches(':focus-visible')) head.classList.toggle('compact', y > lastY && y > 160);
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Ask Zellus: search across every page and post
  const hints = ['I want to rank #1 on Google…', 'I want to show up in ChatGPT…', 'I need a new website…', 'I want more phone calls…', 'I want to advertise on streaming TV…'];
  const tick = $('.tick'), hits = $('.hits'), chips = $('.chips'), none = $('.ask-none'), status = $('[role=status]', nav);
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $('kbd', ask).textContent = '⌘ K';
  // The prompt runs through its examples once, then rests.
  let hint = 0;
  const cycle = calm ? 0 : setInterval(() => {
    if (document.hidden || open || !wide.matches || ask.matches(':hover,:focus-visible')) return;
    tick.classList.add('fade');
    setTimeout(() => { hint = (hint + 1) % hints.length; tick.textContent = q.placeholder = hints[hint]; tick.classList.remove('fade'); if (!hint) clearInterval(cycle); }, 250);
  }, 3200);

  const filler = new Set('i a an the to in on of for and or my me we our us it is be can do how what with want need would like help get more show up at from'.split(' '));
  const words = s => s.toLowerCase().replace(/a\.i\./g, 'ai').split(/[^a-z0-9]+/).filter(Boolean);
  let idx, loading;
  const loadIndex = () => loading ??= fetch(new URL('search.json', root)).then(r => r.json()).then(l => { idx = l.map(p => ({ ...p, T: words(p.t), K: words(p.k || ''), D: words(p.d) })); find(); }).catch(() => { loading = null; });
  const has = (list, w) => list.includes(w) ? 1 : w.length > 2 && list.some(x => x.startsWith(w)) ? .7 : 0;
  const find = () => {
    const all = words(q.value), key = all.filter(w => w.length > 1 && !filler.has(w)), w = key.length ? key : all.filter(x => x.length > 2), on = q.value.trim().length > 1 && !!idx;
    const found = on ? idx.map(p => [w.reduce((n, x) => n + Math.max(has(p.T, x) * 5, has(p.K, x) * 5) + has(p.D, x), 0) - p.b + (p.g === 'Service' ? .5 : 0), p]).filter(x => x[0] > .6).sort((a, b) => b[0] - a[0]).slice(0, 8) : [];
    hits.replaceChildren(...found.map(([, p]) => { const li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('span'); a.href = new URL('.' + p.u, root); a.textContent = p.t; s.textContent = p.g; a.append(s); li.append(a); return li; }));
    hits.hidden = !found.length; none.hidden = !on || !!found.length; chips.hidden = on; nav.classList.toggle('searching', on);
    status.textContent = on ? `${found.length || 'No'} ${found.length === 1 ? 'result' : 'results'}` : '';
  };
  q.addEventListener('focus', loadIndex);
  q.addEventListener('input', find);
  $('.ask').addEventListener('submit', e => { e.preventDefault(); const a = $('a', hits); if (a) location.href = a.href; });
  $('#p-ask').addEventListener('keydown', e => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], l = [q, ...$$(hits.hidden ? '.chips a' : '.hits a', nav)], i = l.indexOf(document.activeElement);
    if (d && i > -1) { e.preventDefault(); l[(i + d + l.length) % l.length].focus(); }
  });

  // Map of Alabama: point anywhere near a city to pick it. The list beside it holds the real links.
  const almap = $('.almap'), tip = $('.almap-tip'), dots = $$('circle', almap), cityLink = n => $(`a[data-city="${n}"]`, nav);
  const home = $('a[data-city][aria-current]', nav)?.dataset.city || 'Huntsville';
  let city;
  const pick = n => {
    const c = dots.find(x => x.dataset.city === n), v = $('svg', almap).viewBox.baseVal;
    if (!c) return; // a city with no dot in map.json yet
    if (n !== city) {
      cityLink(city)?.classList.remove('hot'); city = n;
      dots.forEach(c => c.classList.toggle('hot', c.dataset.city === n));
    }
    tip.textContent = cityLink(n).textContent;
    tip.style.left = (c.cx.baseVal.value - v.x) / v.width * 100 + '%'; tip.style.top = (c.cy.baseVal.value - v.y) / v.height * 100 + '%';
  };
  pick(home);
  almap.addEventListener('pointermove', e => {
    const near = dots.map(c => { const r = c.getBoundingClientRect(); return [Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY), c.dataset.city]; }).sort((a, b) => a[0] - b[0])[0][1];
    pick(near); cityLink(near).classList.add('hot');
  });
  almap.addEventListener('pointerleave', () => pick(home));
  almap.addEventListener('click', () => cityLink(city).click());
  $$('a[data-city]', nav).forEach(a => {
    ['pointerenter', 'focus'].forEach(t => a.addEventListener(t, () => pick(a.dataset.city)));
    ['pointerleave', 'blur'].forEach(t => a.addEventListener(t, () => pick(home)));
  });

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

  // Client logos: the row becomes a strip that rolls by on its own. It stops under the pointer, and the button holds it stopped.
  if (!calm) $$('[data-roll]').forEach(r => { const b = $('button', r); r.classList.add('on'); b.hidden = false; b.addEventListener('click', () => b.setAttribute('aria-pressed', r.classList.toggle('paused'))); });

  // Case studies: the first time a row scrolls into view, its number counts up and its pips light in step with it (22ms each, as in the CSS).
  // Rows that arrive together start a beat apart. The hover panel grows out from where the pointer came in.
  if (!calm) {
    const seen = new IntersectionObserver(list => list.filter(e => e.isIntersecting).forEach((e, i) => {
      const row = e.target, o = $('[data-count]', row), n = +o.dataset.count;
      seen.unobserve(row);
      setTimeout(() => {
        const t0 = performance.now(), step = t => { const v = Math.min(n, (t - t0) / 22 | 0); o.textContent = v; if (v < n) requestAnimationFrame(step); else row.classList.remove('go'); };
        row.classList.replace('wait', 'go'); requestAnimationFrame(step);
      }, i * 160);
    }), { threshold: .2 });
    $$('.cases li').forEach(r => { r.classList.add('wait'); $('[data-count]', r).textContent = 0; seen.observe(r); });
  }
  $$('.cases a').forEach(a => a.addEventListener('pointerenter', e => a.style.setProperty('--x', e.clientX - a.getBoundingClientRect().left + 'px')));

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

  // Streaming TV estimator: 3 cents per ad, $150/month management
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

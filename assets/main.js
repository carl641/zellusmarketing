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

  // Tabs (arrow keys supported). A set's `steer`, when it has one, decides what choosing a tab does: the stacked panels on the home page scroll to it.
  const tabsets = new Map($$('[data-tabs]').map(t => {
    const tabs = $$('[role=tab]', t), panels = tabs.map(x => document.getElementById(x.getAttribute('aria-controls'))), set = { tabs, panels, steer: null };
    set.show = i => tabs.forEach((x, j) => { const on = j === i; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; panels[j].hidden = panels[j].inert = !on; });
    const pick = (i, f) => { (set.steer || set.show)(i); if (f) tabs[i].focus(); };
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => pick(i));
      b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); pick((i + d + tabs.length) % tabs.length, true); } });
    });
    return [t, set];
  }));

  // Before/after map
  $$('.mapcmp-stage').forEach(s => $('input', s).addEventListener('input', e => s.style.setProperty('--p', e.target.value + '%')));

  // Home page: four things that follow the scroll and the pointer. Each mover measures, then hands back what to change, so a frame
  // reads the whole page before it writes to any of it. A mover still easing toward its place asks for another frame.
  if (document.body.classList.contains('p-home') && !calm) {
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), box = e => e.getBoundingClientRect();
    const movers = []; let raf = 0, ptr = null;
    const frame = () => { raf = 0; if (movers.map(read => read()).map(write => write && write()).some(Boolean)) kick(); };
    const kick = () => { raf ||= requestAnimationFrame(frame); };

    // The before/after map plays itself: the divider crosses from nearly all "before" to nearly all "after" as the map climbs the screen.
    // Moving the slider by hand stops that for the rest of the visit.
    $$('.mapcmp-stage').forEach(s => {
      const inp = $('input', s); let auto = true, p = null;
      inp.addEventListener('input', () => { auto = false; });
      movers.push(() => {
        if (!auto) return;
        const r = box(s), to = 94 - 88 * clamp((innerHeight * .85 - r.top - r.height / 2) / (innerHeight * .45));
        return () => {
          if (p === to) return;
          p = p === null || Math.abs(to - p) < .05 ? to : p + (to - p) * .16;
          inp.value = Math.round(p); s.style.setProperty('--p', p.toFixed(2) + '%');
          return p !== to;
        };
      });
    });

    // The slanted edges swing. Each is drawn as in the logo while it is low on the screen and tips the other way as it climbs, turning
    // about its middle (--kt for a top edge, --kb for a bottom one). An edge that cannot make the whole climb, like the hero's, which
    // starts part-way up, or the footer's, which stops short of the top, swings over the distance it has.
    const edges = [['.hero', '--kb', 1], ['.iqs', '--kt', 0], ['.iqs', '--kb', 1], ['.foot', '--kt', 0]].map(([s, name, low]) => ({ el: $(s), name, low, k: 0 }));
    movers.push(() => {
      const vh = innerHeight, max = document.documentElement.scrollHeight - vh;
      const ks = edges.map(e => {
        const r = box(e.el), y = e.low ? r.bottom : r.top, doc = y + scrollY, from = Math.min(vh * .85, doc), to = Math.max(vh * .15, doc - max);
        return from - to > 120 ? ease(clamp((from - y) / (from - to))) : 0;
      });
      return () => edges.forEach((e, i) => { if (ks[i] !== e.k) e.el.style.setProperty(e.name, (e.k = ks[i]).toFixed(3)); });
    });

    // 6 Types of Visibility, on a screen wide and tall enough for it: the section holds still while the page scrolls on, and the six
    // panels stack up, each sliding over the last and leaving its top edge showing. Choosing a tab scrolls to its panel.
    const vis = $('.vis'), deck = $('[data-tabs]', vis), set = tabsets.get(deck), wrap = $('.wrap', vis), desk = matchMedia('(min-width:901px)'), last = set.tabs.length - 1;
    let on = false, run = 0, pad = 0, g = null, drawn = null, at = 0;
    set.panels.forEach((p, i) => p.style.setProperty('--n', i));
    const lay = () => {
      deck.classList.add('stack');                                             // measured as stacked: the stepped panels make the box a little taller
      const top = Math.min(150, innerHeight - wrap.offsetHeight - 24);         // under the header if it all fits, otherwise with its foot just inside the screen
      on = desk.matches && top + box(deck).top - box(wrap).top >= 140;         // and only if that leaves the tabs clear of the header
      run = last * clamp(innerHeight * .34, 220, 340); pad = parseFloat(getComputedStyle(vis).paddingTop);
      deck.classList.toggle('stack', on); vis.classList.toggle('pin', on);
      vis.style.setProperty('--top', top + 'px'); vis.style.setProperty('--run', run + 'px');
      set.steer = on ? i => scrollTo({ top: box(vis).top + scrollY + pad - top + run * i / last }) : null;
      if (on) set.show(at);
      else { set.panels.forEach(p => { p.style.removeProperty('--s'); p.style.removeProperty('--c'); }); set.tabs.forEach(t => t.classList.remove('done')); }
      g = drawn = null; kick();
    };
    movers.push(() => {
      if (!on) return;
      const f = clamp((box(wrap).top - box(vis).top - pad) / run) * last;      // how many panels the page has scrolled past, 0 to 5
      return () => {
        g = g === null || Math.abs(f - g) < .002 ? f : g + (f - g) * .2;
        if (g !== drawn) {
          drawn = g;
          // A panel waits, slides in over the middle of its stretch of scrolling, then rests, so the page can stop on any one of them.
          const s = set.panels.map((_, i) => i ? ease(clamp((g - i + .85) / .7)) : 1), front = s.filter(v => v >= .5).length - 1;
          set.panels.forEach((p, i) => { p.style.setProperty('--s', s[i].toFixed(4)); p.style.setProperty('--c', (s[i + 1] || 0).toFixed(3)); });
          if (front !== at) { set.show(at = front); set.tabs.forEach((t, i) => t.classList.toggle('done', i < at)); }
        }
        return g !== f;
      };
    });

    // The pointer is the light: every hard shadow falls away from it, and a lifted button leans toward it (--lx and --ly in the CSS).
    // The light sits a little up and left of the pointer's tip, so whatever is pointed at keeps the shadow it was drawn with.
    const casts = $$('.ico,.btn,.why-photo img'); let lit = false;
    movers.push(() => {
      if (!ptr && !lit) return;
      const v = ptr && casts.map(el => {
        const r = box(el); if (!r.width || r.bottom < -80 || r.top > innerHeight + 80) return;
        const x = r.left + r.width / 2 - ptr[0] + 36, y = r.top + r.height / 2 - ptr[1] + 36, d = Math.hypot(x, y) || 1, m = Math.SQRT2 * Math.min(1, d / 48) / d;
        return [x * m, y * m];
      });
      return () => {
        lit = !!v;
        casts.forEach((el, i) => {
          if (!v) { el.style.removeProperty('--lx'); el.style.removeProperty('--ly'); }
          else if (v[i]) { el.style.setProperty('--lx', v[i][0].toFixed(3)); el.style.setProperty('--ly', v[i][1].toFixed(3)); }
        });
      };
    });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { ptr = [e.clientX, e.clientY]; kick(); } });
    document.documentElement.addEventListener('pointerleave', () => { ptr = null; kick(); });

    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', lay); document.fonts?.ready.then(lay);
    lay();
  }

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

  // The 3D sign: the logo glyph extruded on a 2D canvas. Beside the text, with a mouse, it turns toward the pointer.
  // On a phone, and on any screen without hover, it spins about its upright instead. It sits a little crooked on that
  // upright, so it wobbles as it goes round. A drag spins or tips it by hand: let go and it coasts, loses that momentum
  // and settles back into its own spin.
  const sign = $('[data-sign]');
  if (sign) {
    const cv = $('canvas', sign), cx = cv.getContext('2d'), loose = matchMedia('(max-width:900px),(hover:none)');
    const Z = [[.4, 10], [.4, 6.7], [3.2, 6.7], [0, 0], [13.7, 0], [13.7, 10], [10.4, 10], [10.4, 3.3], [5.2, 3.3], [8.3, 10]];
    const shapes = [Z.map(([x, y]) => [x - 14.3, y - 5]), Z.map(([x, y]) => [14.3 - x, y - 5]).reverse()];
    const D = 1.7, CAM = 46, TAU = Math.PI * 2, SPIN = .6, LEAN = .2, lim = (v, n) => Math.min(n, Math.max(-n, v));   // SPIN: radians a second. LEAN: how crooked it sits.
    let w, h, k, oy, m, spin = false, raf = 0, seen = true, last = 0;
    let ry = calm ? -.22 : -.6, rx = .1, rz = 0, lean = 0, ty = -.22, tx = .1;           // the pose, and the pose the pointer asks for
    let vy = 0, tip = 0, vt = 0, sway = 0, held = null, lx = 0, ly = 0, lt = 0, v0 = 0;  // spinning: its speed, how far it is tipped and how fast, and the drag
    // As sharp as the screen, up to 3 dots to the pixel; past 2 the canvas keeps to a budget of pixels. Spinning, the canvas is a square.
    const size = () => {
      w = cv.clientWidth; h = cv.clientHeight; k = sign.clientWidth / 35; oy = spin ? h / 2 : h * .47;
      const r = Math.min(devicePixelRatio || 1, Math.min(3, Math.max(2, Math.sqrt(12e5 / (w * h || 1)))));
      cv.width = w * r; cv.height = h * r; cx.setTransform(r, 0, 0, r, 0, 0); draw();
    };
    // A point of the sign as the camera sees it: leant on its upright, turned about it, tipped, then rolled.
    const R = (x, y, z) => {
      const [cl, sl, c, s, a, b, cr, sr] = m, y1 = y * cl - z * sl, z1 = y * sl + z * cl, X = x * c + z1 * s, Z1 = -x * s + z1 * c, Y = y1 * a - Z1 * b;
      return [X * cr - Y * sr, X * sr + Y * cr, y1 * b + Z1 * a];
    };
    const P = (x, y, z) => { const p = R(x, y, z), f = CAM / (CAM - p[2]); return [w / 2 + p[0] * f * k, oy - p[1] * f * k, p[2]]; };
    const poly = (p, c) => { cx.beginPath(); p.forEach((a, i) => cx[i ? 'lineTo' : 'moveTo'](a[0], a[1])); cx.closePath(); cx.fillStyle = cx.strokeStyle = c; cx.lineWidth = .75; cx.lineJoin = 'round'; cx.fill(); cx.stroke(); };
    const off = (p, q) => (q[0] - p.a[0]) * p.nx + (q[1] - p.a[1]) * p.ny;               // how far q stands out from the wall p, on its outer side
    const draw = () => {
      m = [lean, ry, rx, rz].flatMap(a => [Math.cos(a), Math.sin(a)]);
      cx.clearRect(0, 0, w, h);
      const eye = [R(1, 0, 0)[2] * CAM, R(0, 1, 0)[2] * CAM, R(0, 0, 1)[2] * CAM];       // where the camera is, as the sign sees it
      const front = shapes.map(s => s.map(p => P(p[0], p[1], D))), back = shapes.map(s => s.map(p => P(p[0], p[1], -D)));
      let walls = [];
      shapes.forEach((s, j) => s.forEach((a, i) => {
        const n = (i + 1) % s.length, b = s[n], l = Math.hypot(b[1] - a[1], a[0] - b[0]), p = { a, b, nx: (b[1] - a[1]) / l, ny: (a[0] - b[0]) / l };
        if (off(p, eye) <= 0) return;                                                    // it faces away
        p.q = [front[j][i], front[j][n], back[j][n], back[j][i]]; p.z = p.q.reduce((z, v) => z + v[2], 0);
        // Light: turning toward the pointer, the walls keep the tones they were drawn with. Spinning, it comes from above, in front and to the left.
        const v = R(p.nx, p.ny, 0), t = spin ? Math.min(1, Math.max(0, .12 + v[1] * .55 + v[2] * .38 - v[0] * .2)) : Math.max(0, -p.ny) * .5 + Math.abs(p.nx) * .25;
        p.c = `rgb(${38 + t * 60 | 0} ${40 + t * 58 | 0} ${38 + t * 56 | 0})`;
        walls.push(p);
      }));
      // Walls go down back to front. One can go down when it hides none of those still waiting: seen from above, it lies wholly
      // beyond each of them, or each of them lies wholly on the camera's side of it. Then the face that looks at the camera goes on top.
      walls.sort((p, q) => p.z - q.z);
      const hides = (p, q) => !(off(q, p.a) <= 1e-6 && off(q, p.b) <= 1e-6) && !(off(p, q.a) >= -1e-6 && off(p, q.b) >= -1e-6);
      while (walls.length) {
        const i = Math.max(0, walls.findIndex(p => walls.every(q => q === p || !hides(p, q))));
        poly(walls[i].q, walls[i].c); walls.splice(i, 1);
      }
      if (Math.abs(eye[2]) > D) (eye[2] > 0 ? front : back).forEach(f => poly(f, '#fff'));
    };
    const tick = now => {
      raf = 0;
      if (!spin) {
        ry += (ty - ry) * .07; rx += (tx - rx) * .07; draw();
        if (Math.abs(ty - ry) + Math.abs(tx - rx) > .001) raf = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
      if (held === null) {
        vy += (SPIN - vy) * (1 - Math.exp(-dt / 1.5)); ry += vy * dt;                    // a push drains away, back to its own spin
        vt -= (9 * tip + 1.9 * vt) * dt; tip += vt * dt;                                 // tipped over, it springs back upright
        if (Math.abs(tip) > Math.PI) tip -= Math.sign(tip) * TAU;
      }
      sway += dt; rx = tip + .035 * Math.sin(sway * .43); rz = .03 * Math.sin(sway * .31 + 1);
      draw(); if (seen) raf = requestAnimationFrame(tick);
    };
    const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    // Spinning or turning toward the pointer: this changes when the window is resized across the breakpoint.
    const mode = () => {
      spin = !calm && loose.matches; sign.classList.toggle('spin', spin); sign.classList.remove('held'); held = null;
      if (spin) { lean = LEAN; vy = SPIN * 4; tip = rx; vt = 0; }
      else { lean = rz = 0; ry -= TAU * Math.round(ry / TAU); }
      size(); if (!calm) go();
    };
    mode(); sign.classList.add('on'); new ResizeObserver(size).observe(sign);
    if (!calm) {
      loose.addEventListener('change', mode);
      new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (seen && spin) go(); }).observe(sign);
      $('.hero').addEventListener('pointermove', e => { if (spin) return; ty = (e.clientX / innerWidth - .5) * .6; tx = .05 + (e.clientY / innerHeight - .5) * .2; go(); });
      // The drag. Across the sign is about half a turn. The speed it is let go at is the speed of the last few moves.
      sign.addEventListener('pointerdown', e => {
        if (!spin || held !== null || e.button) return;
        held = e.pointerId; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; v0 = vy; vy = vt = 0;
        sign.setPointerCapture(held); sign.classList.add('held'); e.preventDefault();
      });
      sign.addEventListener('pointermove', e => {
        if (e.pointerId !== held) return;
        const g = 3 / sign.clientWidth, dt = Math.max(.004, (e.timeStamp - lt) / 1000);
        const dy = (e.clientX - lx) * g * (Math.cos(tip) < 0 ? -1 : 1), dx = (e.clientY - ly) * g;   // upside down, the near side is its back
        ry += dy; tip += dx; vy += (lim(dy / dt, 18) - vy) * .5; vt += (lim(dx / dt, 18) - vt) * .5;
        lx = e.clientX; ly = e.clientY; lt = e.timeStamp;
      });
      // Held still before letting go, there is no push. A touch that turns out to be the page scrolling leaves the spin as it was.
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => sign.addEventListener(t, e => {
        if (e.pointerId !== held) return;
        held = null; sign.classList.remove('held');
        if (t !== 'pointerup') { vy = v0; vt = 0; } else if (e.timeStamp - lt > 90) vy = vt = 0;
      }));
    }
  }
})();

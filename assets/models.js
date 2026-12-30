// The 3D service models: the tiles on the home page, the one beside each service page's heading, and the
// Services list. Like the hero sign, each one is a handful of flat shapes extruded and drawn on a 2D canvas:
// no library, no WebGL. A model turns as the page scrolls, turns toward the pointer, and plays a short
// action while it is hovered or focused.
(() => {
  const els = [...document.querySelectorAll('[data-m3]')];
  if (!els.length) return;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, fine = matchMedia('(hover:hover)').matches;
  const TAU = Math.PI * 2, CAM = 64, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t), frac = v => v - Math.floor(v);

  /* ---------- colours (the site palette) ---------- */
  const W = [255, 255, 255], K = [38, 40, 38], K2 = [77, 80, 78], O = [248, 152, 30], OL = [253, 235, 210], OD = [196, 106, 4];
  const G = [56, 180, 74], GL = [214, 240, 218], GD = [27, 111, 46], M = [226, 230, 226], LN = [196, 201, 196];
  const blend = (a, b, t) => a.map((v, i) => mix(v, b[i] ?? 1, t));
  const dark = c => [c[0] * .66, c[1] * .66, c[2] * .66];

  /* ---------- shapes ---------- */
  // A part is a list of faces. A face is {p: 3D points, c: colour, top: 1 for caps and the flat details drawn on them}.
  const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
  const ccw = p => area(p) < 0 ? p.slice().reverse() : p;
  const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const ngon = (x, y, r, n = 18, a = 0) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(a + i / n * TAU), y + r * Math.sin(a + i / n * TAU)]);
  const at = (p, z) => p.map(a => [a[0], a[1], z]);
  const wall = (p, z0, z1, c) => p.map((a, i) => { const b = p[(i + 1) % p.length]; return { p: [[a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1]], c }; });
  // Extrude a flat outline from z0 to z1. `hole` cuts an opening through it.
  const solid = (p, z0, z1, c, side = dark(c), hole) => {
    p = ccw(p);
    const f = wall(p, z0, z1, side), h = hole && ccw(hole);
    if (h) f.push(...wall(h.slice().reverse(), z0, z1, side));
    f.push({ p: at(p, z0).reverse(), h: h && at(h, z0), c: side, top: 1 }, { p: at(p, z1), h: h && at(h, z1), c, top: 1 });
    return f;
  };
  const flat = (p, z, c, hole) => ({ p: at(ccw(p), z), h: hole && at(ccw(hole), z), c, top: 1 });
  const each = (part, fn) => { part.forEach(f => { f.p = f.p.map(fn); if (f.h) f.h = f.h.map(fn); }); return part; };
  const move = (part, x, y, z = 0) => each(part, p => [p[0] + x, p[1] + y, p[2] + z]);
  const grow = (part, s, x = 0, y = 0) => each(part, p => [x + (p[0] - x) * s, y + (p[1] - y) * s, p[2]]);
  const spin = (part, a, x = 0, y = 0) => { const c = Math.cos(a), s = Math.sin(a); return each(part, p => [x + (p[0] - x) * c - (p[1] - y) * s, y + (p[0] - x) * s + (p[1] - y) * c, p[2]]); };
  const lay = part => each(part, p => [p[0], p[2], -p[1]]);                 // lie flat: the drawing becomes the ground, z becomes height
  const turn = (part, a, b) => { const c = Math.cos(a), s = Math.sin(a), d = Math.cos(b), e = Math.sin(b); return each(part, p => { const z = p[2] * c - p[0] * s; return [p[0] * c + p[2] * s, p[1] * d - z * e, p[1] * e + z * d]; }); };   // lean over: a turns it about the upright, b tips it down
  const cone = (p, z, tip, c) => ccw(p).map((a, i, l) => ({ p: [[a[0], a[1], z], tip, [...l[(i + 1) % l.length], z]], c }));   // an outline at z drawn in to a point below it
  const set = (part, o) => Object.assign(part, o);

  const heart = (x, y, s) => Array.from({ length: 26 }, (_, i) => { const t = i / 26 * TAU; return [x + s * Math.sin(t) ** 3, y + s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]; });
  const put = (p, x, y, s = 1) => p.map(a => [x + a[0] * s, y + a[1] * s]);
  const one = (x, y, s) => put([[.4, -1], [.4, 1], [-.1, 1], [-.8, .45], [-.52, .1], [-.3, .28], [-.3, -1]], x, y, s);
  const tick = (x, y, s) => put([[-1, -.05], [-.32, -.72], [1, .62], [.72, .9], [-.32, -.14], [-.72, .23]], x, y, s);
  // A four-point sparkle: each side curves in toward the middle.
  const star = (x, y, r, n = 6) => Array.from({ length: n * 4 }, (_, i) => { const u = i % n / n, a = (1 - u) ** 2 + .3 * u * (1 - u), b = u * u + .3 * u * (1 - u); return put([[[a, b], [-b, a], [-a, -b], [b, -a]][i / n | 0]], x, y, r)[0]; });
  const LETTER = [[-.78, -1], [-.18, 1], [.18, 1], [.78, -1], [.42, -1], [.3, -.55], [-.3, -.55], [-.42, -1]], COUNTER = [[-.2, -.22], [0, .5], [.2, -.22]];   // a capital A and the opening in it
  const FLIGHT = [[0, 0, 6.1], [1.5, 0, 7.5], [1.5, 0, 9.5], [0, 0, 8.8]];   // one blade of a dart's flights, standing out from the dart's own line
  const NIB = [[0, 0], [.75, 1.1], [1.55, 2.4], [1.95, 3.6], [1.7, 4.9], [1.25, 5.7], [1.25, 6.9], [-1.25, 6.9], [-1.25, 5.7], [-1.7, 4.9], [-1.95, 3.6], [-1.55, 2.4], [-.75, 1.1]];
  const arc = (x, y, r0, r1, a0, a1, n = 9) => [...Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n); return [x + r1 * Math.cos(a), y + r1 * Math.sin(a)]; }), ...Array.from({ length: n + 1 }, (_, i) => { const a = mix(a1, a0, i / n); return [x + r0 * Math.cos(a), y + r0 * Math.sin(a)]; })];
  const lines = (part, z, c, rows) => rows.forEach(([x, y, w, h = .45]) => part.push(flat(rect(x, y, w, h), z, c)));

  /* ---------- the models ---------- */
  // Each takes h (0 at rest, 1 when active) and t (seconds since it became active) and returns its parts.
  // span is the width and height a model needs in its own units, and mid is how far down the tile its centre sits.
  // Both are measured from every pose the model can reach, so nothing is cut off as it turns.
  // Parts are painted by level, then back to front: 0 is the base, 1 sits on it, and so on up to whatever floats in front.
  const lv = (part, n) => set(part, { lv: n });
  const MODELS = {
    // A browser window whose page lifts apart into layers, with a cursor that comes in to press the button.
    web: { ry: -.46, rx: .17, span: [24, 23], mid: .44, floor: [9.6, 9], make(h, t) {
      const z = n => .5 + n * (.85 + h * 1.5);
      const win = solid(rect(-10.5, -7.5, 21, 15), -.5, .5, W, K);
      win.push(flat(rect(-10.5, 5.2, 21, 2.3), .5, K), flat(rect(-4.4, 5.75, 13.6, 1.2), .5, K2));
      [[-9.2, O], [-7.9, G], [-6.6, W]].forEach(([x, c]) => win.push(flat(ngon(x, 6.35, .4, 12), .5, c)));
      const hero = solid(rect(-9.1, -1.5, 11.2, 5.6), .5, z(.9), O, OD);
      lines(hero, z(.9), K, [[-8.1, 2.3, 7, 1], [-8.1, 1.1, 4.6, .55]]);
      const bz = z(.9) + .35 + h * .55, btn = solid(rect(-8.1, -.8, 4.4, 1.3), z(.9), bz, G, GD); lines(btn, bz, W, [[-7.3, -.37, 2.8, .44]]);
      const side = solid(rect(3, -1.5, 6.1, 5.6), .5, z(.55), K, K2);
      lines(side, z(.55), W, [[3.8, 2.7, 4.5, .5], [3.8, 1.7, 3.4, .5]]); lines(side, z(.55), O, [[3.8, -.6, 2.6, 1.1]]);
      const cards = [-9.1, -3.05, 3].map((x, i) => {
        const c = solid(rect(x, -6.5, 6.1, 4.1), .5, z(.3 + i * .2), [GL, M, OL][i], [GD, K2, OD][i]);
        c.push(flat(rect(x + .7, -4.6, 1.7, 1.5), z(.3 + i * .2), [G, K, O][i])); lines(c, z(.3 + i * .2), K, [[x + 2.9, -3.6, 2.4, .5], [x + 2.9, -4.5, 1.7, .4], [x + .7, -5.7, 4.6, .4]]);
        return lv(c, 1);
      });
      // the cursor glides to the button and presses it
      const go = ease(clamp(h * 1.25, 0, 1)), press = h > .9 ? Math.max(0, Math.sin(clamp((t - .7) / .3, 0, 1) * Math.PI)) : 0;
      const cur = move(solid([[0, 0], [0, -4.3], [1.05, -3.3], [1.85, -5], [2.75, -4.6], [1.95, -2.95], [3.3, -2.9]], 0, .5, K, W), mix(6.4, -5.4, go), mix(-3.4, .2, go), mix(3.4, bz + 2.2, go) - press * 1.7);
      return [win, lv(hero, 1), lv(side, 1), ...cards, lv(btn, 2), lv(cur, 3)];
    } },

    // A results page: the first result stands proud of the rest, and the lens travels up to it.
    seo: { ry: -.48, rx: .15, span: [24.5, 26.5], mid: .45, floor: [10.6, 8], make(h, t) {
      const page = solid(rect(-9.5, -9.5, 19, 19), -.45, .45, W, K);
      const edge = (x, y, w, hh) => page.push(flat(rect(x - .16, y - .16, w + .32, hh + .32), .45, LN));
      edge(-8, 6.1, 16, 2.3); [-2.3, -5.6, -8.9].forEach(y => edge(-8, y, 16, 2.75));
      const bz = 1 + h * .3, bar = solid(rect(-8, 6.1, 16, 2.3), .45, bz, W, LN);
      lines(bar, bz, K2, [[-7.2, 7, 7, .55]]); bar.push(flat(ngon(6.6, 7.25, .55, 12), bz, K));
      const top = 1.7 + h * 2.5, first = solid(rect(-8.7, 1.7, 17.4, 3.7), .45, top, O, OD);
      first.push(flat(rect(-8, 2.4, 2.3, 2.3), top, W), flat(one(-6.85, 3.55, .78), top, K));
      lines(first, top, K, [[-5, 3.75, 9, .85]]); lines(first, top, W, [[-5, 2.6, 6, .5]]);
      const rest = [-2.3, -5.6, -8.9].map((y, i) => {
        const zz = .45 + (.6 - i * .13) * (1 - h * .6), r = solid(rect(-8, y, 16, 2.75), .45, zz, [240, 242, 240], LN);
        r.push(flat(rect(-7.4, y + .55, 1.65, 1.65), zz, LN)); lines(r, zz, K2, [[-5.1, y + 1.5, 7.4 - i, .6]]); lines(r, zz, LN, [[-5.1, y + .6, 5, .45]]);
        return lv(r, 1);
      });
      // magnifying glass
      const go = ease(h), x = mix(4.3, 3.2, go), y = mix(-3.6, 2.9, go), zz = mix(2.7, top + 1.6, go);
      const glass = solid(ngon(0, 0, 4, 30), 0, .8, K, K2, ngon(0, 0, 3.1, 30));
      glass.push(flat(ngon(0, 0, 3.1, 30), .3, [255, 255, 255, .3]), flat(arc(0, 0, 2.05, 2.5, 1.9, 2.9), .32, [255, 255, 255, .85]));
      const grip = spin(solid(rect(3.7, -.8, 4.3, 1.6), .05, .75, O, OD), -.82);
      return [page, lv(bar, 1), ...rest, lv(first, 1), lv(move(grip, x, y, zz), 3), lv(move(glass, x, y, zz), 4)];
    } },

    // A map with a rank at every point. Active, the low ranks turn green outward from the pin.
    map: { ry: -.42, rx: .64, span: [29.5, 24.5], mid: .46, make(h, t) {
      const land = solid(rect(-11, -8, 22, 16), -1.2, 0, [221, 235, 223], K);
      land.push(flat(rect(-11, -8, 7.2, 5.4), 0, [196, 230, 202]), flat(rect(3.2, 2.2, 7.8, 5.8), 0, [196, 230, 202]), flat([[-11, 3.4], [-4.6, 8], [-11, 8]], 0, [203, 212, 204]));
      [[-11, -1.9, 22, 1.1], [-11, 3.5, 22, .8], [-4.6, -8, 1.1, 16], [2.2, -8, .8, 16]].forEach(r => land.push(flat(rect(...r), 0, W)));
      land.push(flat([[2.9, -8], [4.4, -8], [11, -3.4], [11, -1.9]], 0, W));
      const hop = Math.abs(Math.sin(t * 5.2)) * Math.exp(-t * 2.1) * 3.2 * h, wave = frac(t / 1.7);
      if (h > .02) land.push(flat(ngon(0, 0, 1.7 + wave * 6.2, 26), 0, [248, 152, 30, (1 - wave) * h * .9], ngon(0, 0, 1.2 + wave * 6.2, 26)));
      land.push(flat(ngon(0, 0, 1.5 - hop * .2, 14), 0, [38, 40, 38, .26]));
      const dots = [];
      for (let gx = -2; gx <= 2; gx++) for (let gy = -1; gy <= 1; gy++) {
        if (!gx && !gy) continue;
        const d = Math.hypot(gx, gy * 1.3), bad = (gx * 7 + gy * 13 + 40) % 5, on = clamp(h * 4.2 - d * .95, 0, 1);
        const c = blend(d < 1.4 ? G : bad < 2 ? [214, 76, 52] : bad < 4 ? O : G, G, on), up = .5 + Math.sin(on * Math.PI) * 1.1;
        dots.push(lv(lay(solid(ngon(gx * 4.25, gy * 5.1, 1.12, 14), 0, up, c)), 1));
      }
      const head = arc(0, 0, 0, 2.9, -.62, Math.PI + .62, 16).slice(0, 17), pin = solid([[0, -5.6], ...head], -.7, .7, O, OD);
      pin.push(flat(ngon(0, 0, 1.2, 16), .7, W));
      return [lay(land), ...dots, lv(move(pin, 0, 5.9 + hop, 0), 1)];
    } },

    // An AI answer to a question. Active, the answer is written out again and the source it quotes comes forward.
    ai: { ry: -.46, rx: .15, span: [27.2, 24.3], mid: .52, floor: [9.6, 10], make(h, t) {
      const on = clamp(h * 1.6, 0, 1), up = h * 1.5, typed = i => mix(1, ease(clamp((t - .3 - i * .16) / .3, 0, 1)), on);
      const az = -1.8 - up * .5, ask = solid([[.6, 5.2], [9.4, 5.2], [11.4, 3.3], [11.4, 9.6], [.6, 9.6]], az - .8, az, K, K2);
      lines(ask, az, W, [[1.8, 8, 7.2, .6], [1.8, 6.9, 4.6, .5]]);
      const say = solid([[-9, -6.4], [-7.2, -6.4], [-7.6, -8.9], [-4.4, -6.4], [9.8, -6.4], [9.8, 6.4], [-9, 6.4]], -.5, .5, W, K);
      [[-2.6, 4.2, 10.6, .7, K], [-2.6, 3, 7.4, .5, LN], [-7.4, 1.2, 15.6, .5, LN], [-7.4, 0, 12.2, .5, LN]].forEach(([x, y, w, hh, c], i) => lines(say, .5, c, [[x, y, w * typed(i), hh]]));
      // the quoted source, and a plainer one beside it
      const cz = 1.2 + h * 2.3, src = solid(rect(-7.4, -5.2, 10.4, 3.9), .5, cz, O, OD);
      [-6.2, -4.7].forEach(x => src.push(flat(ngon(x, -2.6, .55, 10), cz, W), flat([[x + .55, -2.5], [x + .55, -3], [x - .3, -3.9], [x + .05, -3.05]], cz, W)));
      lines(src, cz, K, [[-3.3, -2.9, 5.4, .75]]); lines(src, cz, W, [[-3.3, -4.2, 3.8, .5]]);
      const oz = .9 + h * .25, other = solid(rect(3.8, -5.2, 4.9, 3.9), .5, oz, M, LN);
      other.push(flat(rect(4.5, -3.2, 1.3, 1.3), oz, LN)); lines(other, oz, K2, [[6.3, -2.8, 1.7, .5]]); lines(other, oz, LN, [[4.5, -4.4, 3.5, .45]]);
      const pop = mix(1, ease(clamp((t - 1.05) / .18, 0, 1)) * (1 + .3 * Math.sin(clamp((t - 1.05) / .4, 0, 1) * Math.PI)), on);
      const seal = solid(ngon(3, -1.3, 1.45, 18), cz, cz + .6, G, GD); seal.push(flat(tick(3, -1.35, .82), cz + .6, W));
      // the sparkle that stands for the assistant, and two smaller ones
      const bz = 1.5 + up, big = spin(grow(solid(star(-7.2, 6.6, 3.6), bz, bz + 1, O, OD), 1 + .1 * Math.sin(t * 5) * h, -7.2, 6.6), ease(clamp(t / .9, 0, 1)) * TAU / 4 * on, -7.2, 6.6);
      const small = [[-2.9, 9.3, 1.2, G, GD, 1], [-10.9, 1.5, .85, K, K2, 3]].map(([x, y, r, c, c2, ph]) => lv(solid(star(x, y, r * (1 + .3 * Math.sin(t * 6 + ph) * h)), 1 + up * .6, 1.5 + up * .6, c, c2), 3));
      return [lv(ask, -1), say, lv(other, 1), lv(src, 1), pop > .05 && lv(grow(seal, pop, 3, -1.3), 2), lv(big, 3), ...small].filter(Boolean);
    } },

    // A target with a dart in the bullseye. Active, a second dart flies in from outside the picture and lands beside it,
    // the rings jump forward and the money comes out.
    ads: { ry: -.46, rx: .15, span: [28.5, 24.1], mid: .49, floor: [8.8, 10.7], make(h, t) {
      const hit = .32, on = h * clamp((t - hit) / .14, 0, 1), jolt = t > hit ? h * Math.exp((hit - t) * 5) * Math.sin((t - hit) * 26) : 0;
      const step = .32 + on * .5 + jolt * .3, top = .5 + 5 * step;
      const board = solid(ngon(0, 0, 9.6, 40), -.7, .5, K, K2);
      const rings = [0, 1, 2, 3, 4].map(i => lv(solid(ngon(0, 0, 9 - i * 1.85, 40 - i * 6), .5 + i * step, .5 + (i + 1) * step, i % 2 ? W : i < 4 ? O : blend(O, G, on), i % 2 ? LN : i < 4 ? OD : blend(OD, GD, on)), i + 1));
      // A dart is built point down, then leaned over and set with its point at x, y on the bullseye, or `back` along its own line from there.
      // Its four flights are separate blades, each a sheet with a face on either side. Two plates crossed through each other
      // would have no steady order to be painted in, and would flicker as the model turned.
      const dart = (x, y, a, b, s, back, body, wing) => {
        const blade = i => spin([FLIGHT, FLIGHT.slice().reverse()].map(p => ({ p, c: wing })), i * TAU / 4);
        return [cone(ngon(0, 0, .3, 6), 1.3, [0, 0, 0], LN), solid(ngon(0, 0, .5, 8), 1.3, 4.3, K2, body), solid(ngon(0, 0, .26, 6), 4.3, 6.3, K2, K), ...[0, 1, 2, 3].map(blade)]
          .map(part => lv(move(turn(each(part, p => [p[0] * s, p[1] * s, p[2] * s + back]), a, b), x, y, top), 6));
      };
      const u = clamp((t - .06) / (hit - .06), 0, 1), show = clamp(h * 4, 0, 1);
      const coins = [0, 1, 2, 3].map(i => {
        const q = (t - hit) * .55 - i * .25, p = frac(q), s = q < 0 ? 0 : clamp(Math.sin(p * Math.PI) * 2.6, 0, 1) * h * 1.25;   // each grows, flies out and up, then shrinks away
        if (s < .3) return 0;
        const a = [.5, 1.9, 1.15, 2.35][i], d = 2.6 + 6 * (1 - (1 - p) ** 2), x = Math.cos(a) * d, y = Math.sin(a) * d, z = top + .8 + p * 2.6, zz = z + s * .4;
        const c = solid(ngon(x, y, s, 16), z, zz, G, GD);
        c.push(flat(ngon(x, y, s * .8, 16), zz, GD, ngon(x, y, s * .7, 16)), flat(arc(x, y + .26 * s, .1 * s, .34 * s, .2, 4.4, 8), zz, W), flat(arc(x, y - .26 * s, .1 * s, .34 * s, -2.94, 1.26, 8), zz, W), flat(rect(x - .06 * s, y - .66 * s, .12 * s, 1.32 * s), zz, W));
        return lv(c, 7);
      }).filter(Boolean);
      return [board, ...rings, ...dart(-.25, .1, -.55 + jolt * .05, .35, .9, 0, K, G), ...(show > .05 ? dart(.5, -.35, -.3, .62, .9 * show, 20 * (1 - u) ** 1.2, G, K) : []), ...coins];
    } },

    // A phone with a post on screen. Active, the likes float up out of it.
    social: { ry: -.46, rx: .14, span: [28.5, 24.2], mid: .52, floor: [10.4, 7], make(h, t) {
      const body = solid([[-5.6, -9.2], [5.6, -9.2], [6.4, -8.4], [6.4, 8.4], [5.6, 9.2], [-5.6, 9.2], [-6.4, 8.4], [-6.4, -8.4]], -.6, .6, K, K2);
      body.push(flat(rect(-5.5, -8.1, 11, 16.2), .6, W), flat(ngon(-4, 6.4, .85, 14), .6, G));
      lines(body, .6, K, [[-2.6, 6.5, 4.2, .55]]); lines(body, .6, LN, [[-2.6, 5.7, 2.6, .4], [-4.8, -5.6, 8.4, .45], [-4.8, -6.5, 5.6, .45]]);
      body.push(flat(heart(-4.1, -4, .75), .6, O), flat(rect(-2.7, -4.45, 1.2, .9), .6, K), flat(rect(-1, -4.45, 1.2, .9), .6, K));
      const zz = 1.1 + h * 1.5, post = solid(rect(-4.8, -2.9, 9.6, 7.6), .6, zz, OL, O);
      post.push(flat([[-4.8, -2.9], [-1.2, 1.4], [1.1, -1], [2.6, .5], [4.8, -1.6], [4.8, -2.9]], zz, O), flat(ngon(2.5, 2.7, 1.05, 14), zz, W));
      const pop = 1 + Math.sin(clamp(t / .45, 0, 1) * Math.PI) * .22 * h, fz = h * 1.8;
      const big = grow(solid(heart(7.9, 3.4, 2.6), 2.3 + fz, 3.3 + fz, O, OD), pop, 7.9, 3.4);
      const talk = solid([[-12, 1.2], [-4.6, 1.2], [-4.6, 5.8], [-12, 5.8]], 1.6 + fz, 2.4 + fz, W, K);
      talk.push(...solid([[-6.6, 1.25], [-5.1, 1.25], [-5.1, -.7]], 1.6 + fz, 2.4 + fz, W, K));
      [-10.2, -8.3, -6.4].forEach(x => talk.push(flat(ngon(x, 3.5, .5, 10), 2.4 + fz, K)));
      const bz = 1.5 + h * .9, badge = solid(ngon(5.6, 8.7, 1.75, 18), .6, bz, G, GD); badge.push(flat(one(5.65, 8.7, .95), bz, W));
      const up = [0, 1, 2, 3].map(i => {
        const p = frac(t * .42 + i / 4), s = clamp(Math.sin(p * Math.PI) * 2.4, 0, 1) * h * (.75 + i % 2 * .35), z = 2.2 + p * 3 + i * .5;
        return s > .2 && lv(solid(heart(-3.2 + Math.sin(p * 5 + i * 2) * 2.4 + i * 1.5, -3.5 + p * 13.5, s), z, z + s * .5, i % 2 ? W : O, OD), 4);   // each grows quickly, drifts up, then shrinks away
      }).filter(Boolean);
      return [body, lv(post, 1), lv(badge, 1), lv(talk, 3), lv(big, 3), ...up];
    } },

    // A clapperboard. Active, the stick claps shut and the play button comes forward.
    video: { ry: -.46, rx: .16, span: [25, 31.3], mid: .6, floor: [10.2, 9.4], make(h, t) {
      const board = solid(rect(-10, -8, 20, 11.6), -.6, .6, W, K);
      [[-10, .4, 20, .4], [-10, -3.2, 20, .4], [-3.2, .4, .4, 3.2], [3.6, .4, .4, 3.2]].forEach(r => board.push(flat(rect(...r), .6, K)));
      lines(board, .6, K2, [[-9.1, 2.4, 2.4], [-9.1, 1.4, 4.4, .7], [-2.2, 2.4, 2.4], [-2.2, 1.4, 4.2, .7], [4.6, 2.4, 2.4], [4.6, 1.4, 3.6, .7], [-9.1, -1.1, 3], [-9.1, -2.2, 6.2, .7], [-9.1, -4.4, 2.6], [-9.1, -5.6, 5, .7]]);
      const bar = () => { const s = solid(rect(-10, 3.6, 20, 2.4), -.6, .9, K, K2); [0, 1, 2, 3, 4, 5].forEach(i => s.push(flat([[-10 + i * 3.6, 3.6], [-8.2 + i * 3.6, 3.6], [-6.6 + i * 3.6, 6], [-8.4 + i * 3.6, 6]].map(p => [clamp(p[0], -10, 10), p[1]]), .9, O))); return s; };
      const open = .4 * (1 - clamp(h * 3.2, 0, 1)) + (h > .5 ? Math.max(0, Math.sin(clamp(t / .5, 0, 1) * TAU)) * .05 : 0);
      const stick = spin(move(bar(), 0, 2.5, 0), open, -10, 6.1), hinge = solid(ngon(-9.2, 6.1, .95, 12), .9, 1.5, O, OD);
      const zz = 1 + h * 2.3, play = solid(ngon(2.6, -4.3, 3.1, 26), .6, zz, O, OD); play.push(flat([[1.5, -6], [4.6, -4.3], [1.5, -2.6]], zz, W));
      return [board, bar(), lv(stick, 1), lv(hinge, 2), lv(play, 1)];
    } },

    // A television on its stand. Active, the featured show comes forward and the ad plays through.
    tv: { ry: -.46, rx: .15, span: [29.5, 27.2], mid: .59, floor: [8.6, 9.4], make(h, t) {
      const box = solid(rect(-11.5, -5.2, 23, 13.2), -.55, .55, K, K2);
      box.push(flat(rect(-10.8, -4.5, 21.6, 11.8), .55, [58, 62, 59]));
      const neck = solid(rect(-1.6, -7.6, 3.2, 2.6), -.4, .3, K2, K), foot = solid(rect(-5.6, -8.3, 11.2, .8), -2.4, 2.4, K, K2);
      const zz = 1.05 + h * 1.9, feat = solid(rect(-9.9, .6, 12.9, 5.9), .55, zz, O, OD);
      feat.push(flat([[-5, 2.4], [-1.9, 3.95], [-5, 5.5]], zz, W), flat(rect(-9.1, 1.3, 11.3, .5), zz, OD), flat(rect(-9.1, 1.3, 11.3 * (h > .02 ? frac(t / 4.5) : .3), .5), zz, W));
      const sz = .85 + h * .5, more = solid(rect(3.8, .6, 6.2, 5.9), .55, sz, [96, 101, 97], K);
      lines(more, sz, W, [[4.6, 5, 4.2, .6], [4.6, 3.9, 3, .45]]); lines(more, sz, G, [[4.6, 1.5, 2.6, 1.05]]);
      const row = [-9.9, -4.83, .24, 5.3].map((x, i) => lv(solid(rect(x, -3.7, 4.65, 3.4), .55, .8 + h * (.35 + i % 2 * .5), [W, G, OL, [122, 128, 123]][i]), 1));
      const fz = 1 + h * 1.4, waves = [0, 1, 2].map(i => {
        const s = 1 + Math.sin(t * 5 - i * 1.1) * .09 * h;
        return lv(solid(arc(8.3, 8.4, (1.3 + i * 1.15) * s, (1.9 + i * 1.15) * s, .4, Math.PI - .4, 10), fz, fz + .55, i < 1 + Math.round(h * 2) ? O : LN), 3);
      });
      return [lv(foot, -1), lv(neck, -1), box, lv(more, 1), ...row, lv(feat, 1), ...waves, lv(solid(ngon(8.3, 8.4, .7, 14), fz, fz + .55, O, OD), 3)];
    } },

    // A letter, a set square and a circle, with the pen that draws them. Active, the layers come apart and the pen goes round the circle again.
    // The layers at the back sit to the right: a model mostly turns that way, and turning then uncovers them.
    design: { ry: -.46, rx: .15, span: [27.8, 26.2], mid: .5, floor: [9.4, 10.6], make(h, t) {
      const far = -1 - h * 1.5, near = 1.9 + h * 1.5, cx = -1.5, cy = .1, r = 4.78, a0 = 2.52;
      const sq = solid(rect(1.7, -1.7, 9.6, 9.6), far - 1, far, K, K2);
      sq.push(flat(put(LETTER, 7.3, 3.6, 2.8), far, W, put(COUNTER, 7.3, 3.6, 2.8)));
      const tri = solid([[-1.7, -9.1], [9.1, -9.1], [3.7, .25]], -.5, .5, G, GD, [[1.5, -7.2], [5.9, -7.2], [3.7, -3.4]]);
      for (let i = 0; i < 11; i++) tri.push(flat(rect(-.57 + i * .8, -9.1, .16, i % 5 ? .5 : .9), .5, W));
      // the path round the circle: its line, then an anchor at each quarter as the pen passes (top, right, bottom, left), with handles on the first
      const done = mix(1, ease(clamp((t - .15) / 1.05, 0, 1)), clamp(h * 8, 0, 1)), a = a0 - done * TAU;
      const disc = solid(ngon(cx, cy, 5.4, 40), near - 1, near, O, OD);
      if (done > .01) disc.push(flat(arc(cx, cy, r - .22, r + .22, a, a0, Math.ceil(done * 40)), near, K));
      [1, 0, -1, -2].forEach(q => {
        const s = clamp((done - (a0 - q * TAU / 4) / TAU) * 14, 0, 1), x = cx + r * Math.cos(q * TAU / 4), y = cy + r * Math.sin(q * TAU / 4);
        if (!s) return;
        if (q > 0) disc.push(flat(rect(x - 3.3 * s, y - .12, 6.6 * s, .24), near, G), flat(ngon(x - 3.3 * s, y, .46, 10), near, G), flat(ngon(x + 3.3 * s, y, .46, 10), near, G));
        disc.push(flat(rect(x - .62 * s, y - .62 * s, 1.24 * s, 1.24 * s), near, K), flat(rect(x - .38 * s, y - .38 * s, .76 * s, .76 * s), near, W));
      });
      const nz = near + 1.3, nib = solid(NIB, near + .5, nz, K, K2);
      nib.push(flat(rect(-.09, .5, .18, 2.7), nz, W), flat(ngon(0, 3.5, .48, 10), nz, W), flat(rect(-1.25, 5.7, 2.5, .42), nz, O));
      return [sq, lv(tri, 1), lv(disc, 2), lv(move(spin(nib, .7), cx + r * Math.cos(a), cy + r * Math.sin(a)), 3)];
    } },

    // Two links of a chain. Active, they slide apart until the chain is taut, and a tick seals the join.
    // The far link is in two halves, one painted behind the near link and one in front of it, so that each passes through the other.
    link: { ry: -.42, rx: .2, span: [27, 23], mid: .47, floor: [9.4, 9.2], make(h, t) {
      const a = .5, gap = 3.35 + ease(h) * .95 - Math.exp(-t * 5) * Math.sin(t * 24) * .22 * h, R = 4.1, r = 2.1, L = 3.1;
      const pill = q => [...arc(L, 0, 0, q, -Math.PI / 2, Math.PI / 2, 14).slice(0, 15), ...arc(-L, 0, 0, q, Math.PI / 2, Math.PI * 1.5, 14).slice(0, 15)];
      const c = (q, cx, a0, a1) => Array.from({ length: 13 }, (_, i) => { const w = mix(a0, a1, i / 12); return [cx + q * Math.cos(w), q * Math.sin(w)]; });
      const H = Math.PI / 2, top = [...c(R, L, 0, H), ...c(R, -L, H, 2 * H), ...c(r, -L, 2 * H, H), ...c(r, L, H, 0)];
      const pose = (p, x) => spin(move(p, x, 0), a);
      const near = solid(pill(R), -1, 1, O, OD, pill(r));
      const cut = p => solid(p, -1, 1, K, K2).filter(f => f.p.some(q => Math.abs(q[1]) > .001)), back = cut(top), front = cut(top.map(p => [p[0], -p[1]]));   // without the faces where the halves meet
      const s = clamp(h * 1.4 - .2, 0, 1), z = 1.6 + h * 1.6, seal = solid(ngon(7.6, -5.6, 2.3 + s * .5, 22), z, z + .9, G, GD);
      seal.push(flat(tick(7.6, -5.7, 1.3 + s * .3), z + .9, W));
      return [pose(back, gap), lv(pose(near, -gap), 1), lv(pose(front, gap), 2), lv(seal, 3)];
    } },
  };

  /* ---------- drawing ---------- */
  // Light comes from in front and above left, so faces toward the viewer keep their true colour and the rest fall off.
  const L = [-.26, .42, .87];
  const tone = (c, l) => { const m = .56 + .44 * ease(clamp(l / .7, 0, 1)); return `rgb${c.length > 3 ? 'a' : ''}(${c[0] * m | 0},${c[1] * m | 0},${c[2] * m | 0}${c.length > 3 ? ',' + c[3] : ''})`; };
  const render = (s, t) => {
    const { cx, w, hh, def } = s, [sx, sy] = def.span, k = Math.min(w / sx, hh / sy), my = hh * (def.mid || .5);
    const c = Math.cos(s.ry), sn = Math.sin(s.ry), a = Math.cos(s.rx), b = Math.sin(s.rx);
    const V = p => { const X = p[0] * c + p[2] * sn, Z = -p[0] * sn + p[2] * c; return [X, p[1] * a - Z * b, p[1] * b + Z * a]; };
    const S = v => { const f = CAM / (CAM - v[2]); return [w / 2 + v[0] * f * k, my - v[1] * f * k]; };
    const parts = def.make(s.h, t).map(part => {
      let zs = 0, n = 0; const faces = [];
      for (const f of part) {
        const v = f.p.map(V); let nx = 0, ny = 0, nz = 0, fz = 0;
        v.forEach((p, i) => { const q = v[(i + 1) % v.length]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); fz += p[2]; });
        zs += fz; n += v.length;
        if (nx * -v[0][0] + ny * -v[0][1] + nz * (CAM - v[0][2]) <= 0) continue;          // facing away
        faces.push({ q: v.map(S), hq: f.h && f.h.map(V).map(S), z: fz / v.length, top: f.top, col: tone(f.c, (nx * L[0] + ny * L[1] + nz * L[2]) / (Math.hypot(nx, ny, nz) || 1)), clear: f.c.length > 3 });
      }
      return { z: zs / n, lv: part.lv || 0, faces };
    }).sort((A, B) => A.lv - B.lv || A.z - B.z);
    const trace = q => { q.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); cx.closePath(); };
    const paint = f => { cx.beginPath(); trace(f.q); if (f.hq) trace(f.hq); cx.fillStyle = cx.strokeStyle = f.col; cx.fill('evenodd'); if (!f.clear) cx.stroke(); };
    cx.clearRect(0, 0, w, hh); cx.lineWidth = .8; cx.lineJoin = 'round';
    if (def.floor) {                                                          // a soft shadow for the models that stand in mid-air
      const [r, y] = def.floor, g = cx.createRadialGradient(0, 0, 0, 0, 0, r * k);
      g.addColorStop(0, 'rgba(38,40,38,.2)'); g.addColorStop(1, 'rgba(38,40,38,0)');
      cx.save(); cx.translate(w / 2 - sn * 2 * k, my + y * k); cx.scale(1, .13); cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, r * k, 0, TAU); cx.fill(); cx.restore();
    }
    for (const part of parts) { part.faces.filter(f => !f.top).sort((A, B) => A.z - B.z).forEach(paint); part.faces.filter(f => f.top).forEach(paint); }
  };

  /* ---------- behaviour ---------- */
  // Models that share a list, or the band a single one stands in, turn to the pointer together. ptr: where the mouse is, while it is over the group.
  const groups = new Map(), group = el => { const n = el.closest('ul,.band,.items') || el.parentNode; return groups.get(n) || groups.set(n, { ptr: null }).get(n); };
  let raf = 0, moved = true;
  const items = els.map(el => {
    const def = MODELS[el.dataset.m3], cv = el.querySelector('canvas'), host = el.closest('a') || el;
    // solo: a model that stands by itself rather than inside a link. It is its own thing to hover or tap.
    const s = { el, def, host, g: group(el), solo: host === el, cx: cv.getContext('2d'), ry: def.ry, rx: def.rx, ty: def.ry, tx: def.rx, h: 0, th: 0, t0: 0, until: 0, vis: false, hot: false, near: false, met: false, w: 0, hh: 0 };
    // As sharp as the screen, up to 3 dots to the pixel. Past 2, a canvas keeps to a budget of pixels, so phone tiles are drawn in full and the big desktop ones stay cheap to redraw.
    const size = () => {
      s.w = el.clientWidth; s.hh = el.clientHeight; s.rw = host.clientWidth || s.w;                    // rw: the width of the link it is in, or its own
      const r = Math.min(devicePixelRatio || 1, clamp(Math.sqrt(650000 / (s.w * s.hh || 1)), 2, 3));
      cv.width = s.w * r; cv.height = s.hh * r; s.cx.setTransform(r, 0, 0, r, 0, 0); render(s, (performance.now() - s.t0) / 1000);
    };
    new ResizeObserver(size).observe(el); el.classList.add('on');
    return s;
  });
  if (still) return;                                                         // one still frame each, and nothing moves

  const kick = () => { raf ||= requestAnimationFrame(frame); };
  const start = (s, ms) => { if (!s.th) s.t0 = performance.now(); s.th = 1; s.until = ms ? performance.now() + ms : 0; kick(); };
  const stop = s => { s.th = 0; s.until = 0; kick(); };
  const aim = s => {
    const r = s.el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    // Every model turns to face the pointer while it is over the group, by how far away the pointer is in widths of the model's link:
    // a small model in a wide row turns no faster than a tile does. One that stands alone has a whole band to follow the pointer across, so it turns less.
    const ptr = s.g.ptr, dx = ptr && (ptr[0] - x) / s.rw;
    if (ptr) { s.ty = s.solo ? s.def.ry + clamp(dx / 1.5, -1, 1) * .34 : clamp(s.def.ry + dx * .8, -.95, .3); s.tx = s.def.rx + clamp((ptr[1] - y) / r.height, -1.2, 1.2) * .16; return; }
    // Otherwise it turns with its place on the screen, so scrolling the page turns it. It faces front in the middle of the screen,
    // or where it sits before any scrolling if that is higher up, as it is beside a page's heading.
    const u = clamp((y - Math.min(y + scrollY, innerHeight / 2)) / innerHeight * 2, -1, 1);
    s.ty = s.def.ry + u * .42; s.tx = s.def.rx + u * .1;
    // Without hover, a model plays once as it reaches the middle of the screen.
    const mid = Math.abs(u) < .34; if (!fine && mid && !s.near) start(s, 3600); s.near = mid;
  };
  const frame = now => {
    raf = 0; let busy = false;
    for (const s of items) {
      if (!s.vis) continue;
      if (moved) aim(s);
      if (s.until && now > s.until) { s.th = 0; s.until = 0; }
      const d = [s.ty - s.ry, s.tx - s.rx, s.th - s.h];
      s.ry += d[0] * .085; s.rx += d[1] * .085; s.h += d[2] * .11;
      render(s, (now - s.t0) / 1000);
      if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) > .0015 || s.th) busy = true;
    }
    moved = false; if (busy) raf = requestAnimationFrame(frame);
  };
  const io = new IntersectionObserver(list => list.forEach(e => {
    const s = items.find(x => x.el === e.target); s.vis = e.isIntersecting;
    // First time on screen: swing round into place and, where there is a pointer to repeat it, play the action once.
    if (s.vis && !s.met) { s.met = true; s.ry = s.def.ry - 1.25; if (fine) setTimeout(() => { if (!s.hot) start(s, 1500); }, 250 + items.indexOf(s) % 3 * 160); }
    moved = true; kick();
  }), { rootMargin: '60px' });
  items.forEach(s => {
    io.observe(s.el);
    s.host.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; s.hot = true; s.th = 0; start(s); });
    s.host.addEventListener('pointerleave', () => { if (!s.hot) return; s.hot = false; stop(s); });
    s.host.addEventListener('focus', () => { if (s.host.matches(':focus-visible')) start(s); });
    s.host.addEventListener('blur', () => { if (!s.hot) stop(s); });
    if (s.solo) s.el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') start(s, 3600); });   // a tap plays it again
  });
  groups.forEach((g, n) => {
    n.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; g.ptr = [e.clientX, e.clientY]; moved = true; kick(); });
    n.addEventListener('pointerleave', () => { g.ptr = null; moved = true; kick(); });
  });
  ['scroll', 'resize'].forEach(t => addEventListener(t, () => { moved = true; kick(); }, { passive: true }));
})();

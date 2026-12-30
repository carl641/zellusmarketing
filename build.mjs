// Zero-dependency static build: content/*.html + templates -> <page>/index.html in the repo root,
// where GitHub Pages serves it
// Usage: node build.mjs            build everything
//        node build.mjs --serve    build, then serve it at http://localhost:4173
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const OUT = ROOT;
const C = JSON.parse(fs.readFileSync(`${ROOT}/content/site.json`));
const data = f => JSON.parse(fs.readFileSync(`${ROOT}/content/data/${f}.json`));
const icons = data('icons');

/* ---------- helpers ---------- */
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = h => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const icon = n => { if (!icons[n]) throw new Error(`Unknown icon "${n}"`); return `<svg class="i" viewBox="0 0 256 256" aria-hidden="true"><path d="${icons[n]}"/></svg>`; };
const clip = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…';
const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const load = dir => fs.readdirSync(`${ROOT}/content/${dir}`).filter(f => f.endsWith('.html')).map(f => {
  const raw = fs.readFileSync(`${ROOT}/content/${dir}/${f}`, 'utf8');
  const m = raw.match(/^<!--(\{[\s\S]*?\n\})-->\n?/);
  if (!m) throw new Error(`Missing front matter: ${dir}/${f}`);
  return { slug: f.slice(0, -5), ...JSON.parse(m[1]), body: raw.slice(m[0].length) };
});

const pages = load('pages');
const posts = load('posts').sort((a, b) => b.date.localeCompare(a.date));
const cats = data('categories');

/* ---------- components ---------- */
// The Zellus glyph, from the corner coordinates used by the original 3D logo.
const Z = [[.4, 0], [.4, 3.3], [3.2, 3.3], [0, 10], [13.7, 10], [13.7, 0], [10.4, 0], [10.4, 6.7], [5.2, 6.7], [8.3, 0]];
const mark = (cls = '') => `<svg class="mark ${cls}" viewBox="0 0 28.6 10" aria-hidden="true"><path d="M${Z.map(p => p.join(' ')).join('L')}ZM${Z.map(p => [+(28.6 - p[0]).toFixed(2), p[1]].join(' ')).join('L')}Z"/></svg>`;
const btn = (t, h, c = '') => `<a class="btn ${c}" href="${h}">${t}</a>`;

// The 3D service models, and the icon that stands in for each.
const MODELS = { web: 'browser', seo: 'magnifying-glass', map: 'map-pin', ai: 'sparkle', ads: 'target', social: 'chats-circle', video: 'film-slate', tv: 'monitor-play', design: 'pen-nib', link: 'link' };
const partial = {
  form: () => `<div class="hs" data-hubspot><div class="hs-form-frame" data-region="${C.hubspot.region}" data-form-id="${C.hubspot.form}" data-portal-id="${C.hubspot.portal}"></div>
<p class="hs-wait">Loading the form. If it doesn't appear, call <a href="${C.phoneHref}">${C.phone}</a> or email <a href="mailto:${C.email}">${C.email}</a>.</p></div>`,
  // The Trustindex widget. Its loader draws the reviews where the script tag sits, so the tag stays inside the div.
  reviews: () => `<div class="reviews"><script defer async src="https://cdn.trustindex.io/loader.js?${C.trustindex}"></script></div>`,
  // Each row's number is also drawn as pips, one per ranking or position. "goal" adds a last green pip for reaching #1.
  cases: () => `<ul class="cases">${data('cases').map(c => `<li><a href="${c.href}"><b><span class="sr">${c.n}</span><span aria-hidden="true" data-count="${c.n}">${c.n}</span></b><span class="cases-k">${esc(c.k)}</span><div><h3>${esc(c.name)}</h3><p>${esc(c.text)}</p></div><span class="pips" aria-hidden="true">${Array.from({ length: c.n + (c.goal ? 1 : 0) }, (_, i) => `<i style="--i:${i}"${i === c.n ? ' class="goal"' : ''}></i>`).join('')}</span><span class="cases-go">${icon('arrow-right')}</span></a></li>`).join('\n')}</ul>`,
  mapslider: () => `<figure class="mapcmp"><div class="mapcmp-key" aria-hidden="true"><span>Before</span><span>After</span></div><div class="mapcmp-stage" style="--p:50%"><img src="/images/2024-08-copy-of-local-seo.webp" alt="After: the same map grid, nearly every point now ranks in the top 3" width="1080" height="1080"><img class="mapcmp-top" src="/images/2024-08-local-seo-1.webp" alt="Before: Google Maps ranking grid, most points outside the top 3" width="1080" height="1080"><span class="mapcmp-bar" aria-hidden="true"></span><input type="range" min="0" max="100" value="50" aria-label="Compare before and after map rankings"></div>
<figcaption>One client's Google Business Profile for "car detailing near me." Each dot is their rank when searched from that spot. Drag to compare.</figcaption></figure>`,
  posts: n => postList(posts.slice(0, +n || 5)),
  press: () => `<ul class="press">${data('press').map(p => `<li><a href="${p.href}" target="_blank" rel="noopener"><img src="/images/${p.img}" alt="${esc(p.name)}" loading="lazy" width="${p.w}" height="${p.h}"></a></li>`).join('')}</ul>`,
  // {{logos}} is a grid. {{logos roll}} is a strip that rolls by: the list is written twice so the loop has no seam, and the copy is hidden from screen readers.
  // In the strip each logo gets a height that gives it about the same area as the others, so a wide wordmark and a square badge look the same size.
  logos: mode => {
    const size = p => mode === 'roll' ? ` style="height:${Math.min(5.25, Math.max(2.5, Math.sqrt(33.6 * p.h / p.w))).toFixed(2)}em"` : '';
    const set = copy => data('logos').map(p => `<li${copy ? ' aria-hidden="true"' : ''}><img src="/images/${p.img}" alt="${copy ? '' : esc(p.name)}" loading="lazy" width="${p.w}" height="${p.h}"${size(p)}></li>`).join('');
    return mode === 'roll' ? `<div class="roll" data-roll><button type="button" class="roll-pause" aria-pressed="false" hidden>${icon('pause')}${icon('play')}<span class="sr">Pause the client logos</span></button><div class="roll-view"><ul class="roll-track">${set()}${set(true)}</ul></div></div>` : `<ul class="logos">${set()}</ul>`;
  },
  videos: () => `<div class="videos">${data('videos').map(v => `<div class="video"><iframe src="${esc(v.src)}" title="${esc(v.title)}" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen></iframe></div>`).join('')}</div>`,
  areas: () => C.locations.map(([r, l]) => `<section class="area"><h2>${r}</h2><ul>${l.map(([n, h]) => `<li><a href="${h}">${n}${icon('arrow-right')}</a></li>`).join('')}</ul></section>`).join(''),
  icon: n => icon(n),
  // A 3D service model, drawn by assets/models.js. The icon shows until the script has drawn it, or if it never does.
  model: n => { if (!MODELS[n]) throw new Error(`Unknown model "${n}"`); return `<span class="m3" data-m3="${n}">${icon(MODELS[n])}<canvas aria-hidden="true"></canvas></span>`; },
  mark: c => mark(c),
  facts: () => `<ul class="facts"><li>${icon('star')}${C.reviewCount} Google reviews</li><li>${icon('certificate')}Google Partner</li><li>${icon('calendar-check')}Since 2012</li></ul>`,
};
const expand = h => h.replace(/\{\{(\w+)(?: ([\w-]+))?\}\}/g, (m, k, a) => { if (!partial[k]) throw new Error('Unknown partial ' + m); return partial[k](a); });

function postList(list) {
  const [a, ...rest] = list;
  return `<div class="postlist"><article class="post-lead"><a href="/${a.slug}/">${a.image ? `<img src="${a.image.src}" alt="" width="${a.image.w}" height="${a.image.h}" loading="lazy">` : ''}<h3>${esc(a.title)}</h3></a><p>${esc(a.excerpt)}</p><time datetime="${a.date}">${day(a.date)}</time></article>
<ul class="post-rest">${rest.map(p => `<li><a href="/${p.slug}/">${p.image ? `<img src="${p.image.src}" alt="" width="${p.image.w}" height="${p.image.h}" loading="lazy">` : `<span class="ph">${mark()}</span>`}<div><h3>${esc(p.title)}</h3><time datetime="${p.date}">${day(p.date)}</time></div></a></li>`).join('')}</ul></div>`;
}

/* ---------- shell ---------- */
// One nav, two layouts: panels unfold inside the bar on desktop and become accordions on small screens.
const map = data('map');
const header = (cur, isPost) => {
  const at = h => cur === h ? ' aria-current="page"' : '';
  const link = (t, h, here) => `<li><a class="nav-top" href="${h}"${at(h) || (here ? ' aria-current="true"' : '')}>${t}</a></li>`;
  const col = (id, t, items, cls = '') => `<div class="col ${cls}"><p class="col-h" id="${id}">${t}</p><ul aria-labelledby="${id}">${items}</ul>`;
  const svc = C.services.map(([g, l], i) => col(`svc-${i}`, `${g}<i>.</i>`, l.map(([n, h, d]) => `<li><a href="${h}"${at(h)}><b>${esc(n)}</b><span>${esc(d)}</span></a></li>`).join('')) + '</div>').join('');
  const loc = C.locations.map(([g, l], i, all) => col(`loc-${i}`, g, l.map(([n, h]) => `<li><a href="${h}" data-city="${n}"${at(h)}>${n}, AL</a></li>`).join(''), 'col-loc') + (i === all.length - 1 ? `<div class="hubs"><a href="/areas/"${at('/areas/')}>All Areas</a><a href="/alabama-seo-company/"${at('/alabama-seo-company/')}>Alabama SEO Company</a></div>` : '') + '</div>').join('');
  const dots = Object.entries(map.cities).map(([n, [x, y]]) => `<circle data-city="${n}" cx="${x}" cy="${y}" r="4.5"/>`).join('');
  const drop = (id, t, links, inner) => `<li><button type="button" class="nav-top${links.some(x => x[1].some(y => y[1] === cur)) ? ' here' : ''}" data-panel="${id}" aria-expanded="false" aria-controls="p-${id}">${t}${icon('caret-down')}</button><div class="panel" id="p-${id}"><div class="panel-in">${inner}</div></div></li>`;
  return `<a class="skip" href="#main">Skip to content</a>
<header class="head"><div class="island">
<div class="strip"><button type="button" class="strip-ask" data-ask aria-expanded="false" aria-controls="p-ask"><b>Ask Zellus</b><span class="tick" aria-hidden="true">I want to rank #1 on Google…</span><kbd aria-hidden="true">Ctrl K</kbd></button><a class="strip-call" href="${C.phoneHref}">${icon('phone')}${C.phone}</a></div>
<div class="bar">
<a class="brand" href="/" aria-label="Zellus Marketing, home"><img src="/images/2025-12-zellus2026.webp" alt="Zellus Marketing" width="347" height="223"></a>
<a class="bar-tel" href="${C.phoneHref}">${icon('phone')}${C.phone}</a>
<button type="button" class="burger" aria-expanded="false" aria-controls="nav" aria-label="Menu"><i></i><i></i><i></i></button>
<nav id="nav" aria-label="Main">
<div class="panel panel-ask" id="p-ask"><div class="panel-in"><form class="ask" role="search"><label for="q">What do you need help with?</label><div class="ask-box">${icon('magnifying-glass')}<input id="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="I want to rank #1 on Google…"></div></form>
<ul class="chips" aria-label="Popular requests"><li><a href="/huntsville-seo-agency/">Rank #1 on Google</a></li><li><a href="/huntsville-ai-marketing/">Show up in ChatGPT</a></li><li><a href="/huntsville-web-design/">Get a new website</a></li><li><a href="/local-seo/">Get more phone calls</a></li><li><a href="/streaming-advertising/">Advertise on streaming TV</a></li><li><a href="/social-team/">Grow on social</a></li></ul>
<ul class="hits" aria-label="Results" hidden></ul><p class="ask-none" hidden>No page matches that. Try a service or a city, or <a href="/contact/">contact us</a> and we'll point you the right way.</p><p class="sr" role="status"></p></div></div>
<ul class="nav-list">
${link('Home', '/')}${link('About', '/about-us/')}
${drop('svc', 'Services', C.services, `<div class="cols">${svc}</div><div class="iq-strip"><p>Not sure where to start? Score your marketing across the 4 IQs.</p><ul>${iqs.map(([n, s]) => `<li><a href="/${s}/"${at(`/${s}/`)}>${n.replace(' Quotient', '')}</a></li>`).join('')}</ul></div>`)}
${link('A.I.', '/huntsville-ai-marketing/')}${link('SEO', '/huntsville-seo-agency/')}${link('Blog', '/marketing-blog/', isPost)}
${drop('loc', 'Locations', C.locations, `<div class="cols cols-loc"><div class="almap" aria-hidden="true"><svg viewBox="${map.viewBox}"><path d="${map.path}"/>${dots}</svg><span class="almap-tip"></span></div>${loc}</div>`)}
</ul></nav>
<a class="bar-cta" href="/contact/"${at('/contact/')}>Contact Us</a>
</div>
<div class="stage"></div>
</div></header>`;
};
const footer = slug => `<footer class="foot"><div class="wrap">
${/^(contact|thank-you-confirmation)$/.test(slug) ? '' : `<div class="foot-cta"><h2>Ready to be found online?</h2>${btn('Contact Us', '/contact/', 'ink big')}</div>`}
<div class="foot-grid">
<div class="foot-brand">${mark()}<p><a href="mailto:${C.email}">${C.email}</a><br><a href="${C.phoneHref}">${C.phone}</a></p>
<ul class="social">${C.social.map(([i, n, h]) => `<li><a href="${h}" aria-label="${n}" target="_blank" rel="noopener">${icon(i)}</a></li>`).join('')}</ul>
<p><a href="https://www.google.com/partners/agency?id=2800382998" target="_blank" rel="noopener">Google Partner</a></p></div>
<div><h3>Company</h3><ul><li><a href="/about-us/">About</a></li><li><a href="/services/">Services</a></li><li><a href="/huntsville-ai-marketing/">AI</a></li><li><a href="/marketing-blog/">Blog</a></li><li><a href="/contact/">Contact</a></li><li><a href="/work-samples/">Work Samples</a></li></ul></div>
<div class="foot-loc"><h3>Locations we serve</h3><ul>${C.locations.flatMap(x => x[1]).map(([n, h]) => `<li><a href="${h}">${n}, AL</a></li>`).join('')}</ul></div>
</div>
<p class="legal">© ${new Date().getFullYear()} Zellus Digital Marketing. All rights reserved. <a href="/privacy-policy/">Privacy Policy</a> <a href="/terms-and-conditions/">Terms and Conditions</a></p>
</div></footer>`;

const org = { '@type': 'ProfessionalService', '@id': C.url + '/#organization', name: C.name, url: C.url + '/', telephone: '+1-256-777-8848', email: C.email, foundingDate: '2012', logo: C.url + '/images/2025-12-zellus2026.webp', image: C.url + '/images/2024-10-huntsville-seo.webp', areaServed: 'Alabama', sameAs: C.social.map(s => s[2]) };

// Marks generated pages, so a rebuild only ever deletes its own output.
const MARK = '<meta name="generator" content="build.mjs">';

function shell(p, main) {
  const url = p.slug === 'home' ? '/' : `/${p.path || p.slug}/`;
  const title = p.seoTitle || `${p.title} | Zellus Marketing`;
  const desc = p.description || p.excerpt || clip(text(main), 155);
  const img = C.url + (p.image?.src || '/images/2024-10-huntsville-seo.webp');
  const graph = [org, { '@type': 'WebPage', '@id': C.url + url, url: C.url + url, name: title, description: desc, isPartOf: { '@type': 'WebSite', name: C.name, url: C.url + '/' } }];
  if (p.date) graph.push({ '@type': 'BlogPosting', headline: p.title, datePublished: p.date, dateModified: p.modified, image: img, mainEntityOfPage: C.url + url, author: { '@id': C.url + '/#organization' }, publisher: { '@id': C.url + '/#organization' } });
  if (url !== '/') graph.push({ '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], ...(p.date ? [['Blog', '/marketing-blog/']] : []), [p.title, url]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: C.url + u })) });
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${MARK}
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${p.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${C.url}${url}">`}
<meta property="og:type" content="${p.date ? 'article' : 'website'}">
<meta property="og:site_name" content="${C.name}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${C.url}${url}">
<meta property="og:image" content="${img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f8981e">
<link rel="icon" href="/images/2026-01-cropped-zellus-192x192.webp">
<link rel="preload" href="/assets/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/styles.css">${p.layout === 'landing' ? '\n<link rel="stylesheet" href="/assets/landing.css">' : ''}${p.css ? `\n<link rel="stylesheet" href="${p.css}">` : ''}
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>
<script src="/assets/main.js" defer data-gtag="${C.gtag}" data-host="${new URL(C.url).host}" data-hubspot="https://js.hsforms.net/forms/embed/${C.hubspot.portal}.js"></script>${[p.js, main.includes('data-m3=') && '/assets/models.js'].filter(Boolean).map(f => `\n<script src="${f}" defer></script>`).join('')}
</head>
<body class="p-${p.slug} l-${p.layout || 'post'}">
${header(url, !!p.date || url.startsWith('/category/'))}
<main id="main">
${main}
</main>
${footer(p.slug)}
</body>
</html>
`;
}

/* ---------- layouts ---------- */
// The orange band at the top of a page. A graphic always stands beside the heading: the page's 3D model ("model" in its details), or the Zellus mark.
const band = (h, sub = '', m) => `<section class="band band-m"><div class="wrap"><div><h1>${h}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${m ? partial.model(m) : mark('band-mark')}</div></section>`;

// One entry of such a grid. A heading that opens with {{icon name}} or {{model name}} gets that graphic beside its copy, in place of the orange line on top.
const item = x => {
  const m = x.match(/^<h[34]>(\{\{(icon|model) [\w-]+\}\})/);
  return m ? `<div class="has-${m[2]}">${m[2] === 'icon' ? `<span class="ico">${m[1]}</span>` : m[1]}<div>${x.replace(m[1], '')}</div></div>` : `<div>${x}</div>`;
};
// Group consecutive "h3/h4 + copy" runs (min or more) into a grid, and pair before/after style image runs. Returns a list of blocks.
function compose(html, min = 3) {
  const blocks = html.replace(/<p>\s*<a href="\/contact\/">([^<]{3,40})<\/a>\s*<\/p>/g, '<p><a class="btn" href="/contact/">$1</a></p>').split(/\n(?=<|\{\{)/).filter(b => b.trim());
  const out = []; let i = 0;
  while (i < blocks.length) {
    if (/^<h[34]/.test(blocks[i])) {
      const tag = blocks[i].slice(1, 3), items = []; let j = i;
      while (j < blocks.length && blocks[j].startsWith('<' + tag)) {
        let k = j + 1; while (k < blocks.length && !/^(<(h\d|figure|details|div|section)|\{\{)/.test(blocks[k])) k++;
        if (k === j + 1) break;
        items.push(blocks.slice(j, k).join('\n')); j = k;
      }
      if (items.length >= min && Math.max(...items.map(x => text(x).length)) < 900) { out.push(`<div class="items${items.length === 2 || items.length % 3 === 1 ? ' two' : ''}">${items.map(item).join('')}</div>`); i = j; continue; }
    }
    if (blocks[i].startsWith('<figure')) {
      let j = i; while (j < blocks.length && blocks[j].startsWith('<figure')) j++;
      out.push(j - i > 1 ? `<div class="figs n${Math.min(j - i, 4)}">${blocks.slice(i, j).join('')}</div>` : blocks[i]); i = j; continue;
    }
    if (blocks[i].startsWith('<div class="video"')) {
      let j = i; while (j < blocks.length && blocks[j].startsWith('<div class="video"')) j++;
      out.push(j - i > 1 ? `<div class="videos">${blocks.slice(i, j).join('')}</div>` : blocks[i]); i = j; continue;
    }
    if (blocks[i].startsWith('<details')) {
      let j = i; while (j < blocks.length && blocks[j].startsWith('<details')) j++;
      out.push(`<div class="faq">${blocks.slice(i, j).join('')}</div>`); i = j; continue;
    }
    out.push(blocks[i++]);
  }
  return out;
}

// Lays out a full-width page so that no section leaves its right side empty. Copy beside a lone picture shares the row with it,
// two neighbouring sections of short copy stand side by side, a short section puts its heading beside its copy, and longer copy runs in two columns.
function fill(blocks, pairs = true) {
  const kind = b => /^<figure|^<div class="video"/.test(b) ? 'media' : /^<(p|h[34]|ul|ol|blockquote)>/.test(b) ? 'copy' : 'wide';
  const short = s => s?.h && s.parts[0]?.k === 'copy' && s.parts[1]?.k !== 'media' && size(s.parts[0]) <= 1000;
  const secs = [{ h: '', parts: [] }];
  for (const b of blocks) {
    if (b.startsWith('<h2')) { secs.push({ h: b, parts: [] }); continue; }
    const s = secs.at(-1), k = kind(b), last = s.parts.at(-1);
    if (k === 'copy' && last?.k === 'copy') last.b.push(b);
    // Copy that follows a picture joins the copy before it.
    else if (k === 'copy' && last?.k === 'media' && s.parts.at(-2)?.k === 'copy' && size(s.parts.at(-2)) + text(b).length < 1800) s.parts.at(-2).b.push(b);
    else s.parts.push({ k, b: [b] });
  }
  // A picture with no copy of its own goes with the section after it.
  secs.forEach((s, i) => {
    const at = s.parts.length - 1, next = secs[i + 1];
    if (s.parts[at]?.k === 'media' && s.parts[at - 1]?.k !== 'copy' && next?.parts[0]?.k === 'copy' && next.parts[1]?.k !== 'media') next.parts.splice(1, 0, s.parts.pop());
  });
  // A quote that closes a section stands beside the next section, when that one is short.
  secs.forEach((s, i) => {
    const p = s.parts.at(-1), next = secs[i + 1];
    if (p?.k === 'copy' && p.b.length > 1 && p.b.at(-1).startsWith('<blockquote') && next && short(next)) next.quote = p.b.pop();
  });
  const out = [];
  const render = (h, parts) => {
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], next = parts[i + 1], html = p.b.join('\n'), head = i ? '' : h;
      if (p.k === 'copy' && next?.k === 'media') { out.push(`<div class="media"><div>${head}${html}</div>${next.b[0]}</div>`); i++; continue; }
      if (p.k === 'media' && next?.k === 'copy') { out.push(`<div class="media"><div>${head}${next.b.join('\n')}</div>${html}</div>`); i++; continue; }
      if (p.k !== 'copy') { out.push(head + html); continue; }
      const n = size(p);
      if (head && n <= 520) out.push(`<div class="row">${head}<div>${html}</div></div>`);
      else out.push(`${head}<div class="${n > (p.b.length > 1 ? 200 : 420) ? 'two' : 'one'}">${html}</div>`);
    }
    if (h && !parts.length) out.push(h);
  };
  for (let i = 0; i < secs.length; i++) {
    const a = secs[i], b = secs[i + 1];
    if (a.quote) {
      out.push(`<div class="pair quoted">${a.quote}<div>${a.h}${a.parts[0].b.join('\n')}</div></div>`);
      render('', a.parts.slice(1));
    } else if (pairs && short(a) && !b?.quote && a.parts.length === 1 && short(b) && even(a, b)) {
      out.push(`<div class="pair">${[a, b].map(s => `<div>${s.h}${s.parts[0].b.join('\n')}</div>`).join('')}</div>`);
      render('', b.parts.slice(1)); i++;
    } else render(a.h, a.parts);
  }
  return out.join('\n');
}
// Whether two sections come out near enough the same height to stand side by side. Counts lines of about 62 characters.
const lines = s => (s.parts[0].b.join('').match(/<(p|li|h[34])\b[\s\S]*?<\/\1>/g) || []).reduce((n, x) => n + Math.ceil(text(x).length / 62) + (x.startsWith('<li') ? 0 : .8), 0);
const even = (a, b) => { const [x, y] = [lines(a), lines(b)]; return Math.max(x, y) - Math.min(x, y) < 5 || Math.max(x, y) / Math.min(x, y) < 1.9; };
const size = p => p.b.reduce((n, b) => n + text(b).length, 0);

const layouts = {
  bespoke: p => expand(p.body),
  landing: p => expand(p.body),
  raw: p => `<div class="wrap raw">${p.body}</div>`,
  page: p => {
    const legal = /privacy|terms-and/.test(p.slug);
    return band(esc(p.heading || p.title), p.sub || '', p.model) + `<div class="wrap prose wide${legal ? ' legalese' : ''}">${expand(fill(compose(p.body, 2), !legal))}</div>`;
  },
  service: p => band(esc(p.heading), p.sub ? esc(p.sub) : '', p.model) + `<div class="wrap service"><div class="prose">${expand(compose(p.body).join('\n'))}</div><aside class="card-form"><h2>${esc(p.formTitle || 'Contact our team')}</h2>${partial.form()}</aside></div>`,
  scorecard: p => {
    const d = data(p.slug);
    return `<section class="band band-m band-iq"><div class="wrap"><div><p class="iq-sub">${esc(d.sub)}</p><h1>${esc(d.name)}</h1><p>${esc(d.intro)}</p></div>${mark('band-mark')}</div></section>
<section class="wrap iq"><h2>The 1-5 maturity scale</h2><ol class="scale">${d.scale.map(s => `<li><b>${s.n}</b><h3>${esc(s.t)}</h3><p>${esc(s.p)}</p></li>`).join('')}</ol>
<h2 id="scorecard">${esc(d.name)} scorecard</h2><p class="iq-how">Score each area honestly. Your total and average update as you go, and nothing you enter leaves your browser.</p>
<form class="score" data-guide="${esc(JSON.stringify(d.guide))}">${d.areas.map((a, i) => `<fieldset><legend>${esc(a.t)}</legend><p>${esc(a.q)}</p><div class="score-opts">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="a${i}" value="${n}"><span>${n}</span></label>`).join('')}</div><p class="next">Next step: ${esc(a.n)}</p></fieldset>`).join('')}
<output class="score-out" aria-live="polite"><p class="score-num"><b data-total>0</b> / 50</p><p class="score-avg">Average <b data-avg>0.0</b> / 5</p><div class="score-msg"><h3 data-mt>Pick a score for each area</h3><p data-mp>${d.areas.length} areas to go.</p></div><button type="reset" class="btn ghost">Start over</button></output></form>
<h2>Interpretation guide</h2><div class="items">${d.guide.map(g => `<div><h3>${esc(g.n)}: ${esc(g.t)}</h3><p>${esc(g.p)}</p></div>`).join('')}</div>
<div class="iq-al"><h2>For Alabama businesses</h2><p>${esc(d.al)}</p>${btn('Contact Us', '/contact/')}</div>
<nav class="iq-nav" aria-label="Other scorecards">${iqs.filter(x => x[1] !== p.slug).map(x => `<a href="/${x[1]}/">${x[0]}${icon('arrow-right')}</a>`).join('')}</nav></section>`;
  },
  post: p => {
    const i = posts.indexOf(p), cat = cats.filter(c => p.categories.includes(c.slug) && c.slug !== 'uncategorized');
    const rel = posts.filter(x => x !== p && x.categories.some(c => c !== 'uncategorized' && p.categories.includes(c))).slice(0, 3);
    const more = rel.length === 3 ? rel : posts.filter(x => x !== p).slice(i % 5, i % 5 + 3);
    const mins = Math.max(1, Math.round(text(p.body).split(' ').length / 230));
    const toc = [];
    const body = p.body.replace(/<h2>([\s\S]*?)<\/h2>/g, (m, t) => {
      const id = `s${toc.length + 1}`; toc.push([id, text(t)]); return `<h2 id="${id}">${t}</h2>`;
    });
    return `<article class="article"><header class="wrap article-head${p.image && p.image.w >= 500 ? ' has-img' : ''}"><div><p class="crumb"><a href="/marketing-blog/">Blog</a>${cat.map(c => `<a href="/category/${c.slug}/">${esc(c.name)}</a>`).join('')}</p><h1>${esc(p.title)}</h1><p class="meta"><time datetime="${p.date}">${day(p.date)}</time> ${mins} min read</p></div>${p.image && p.image.w >= 500 ? `<img src="${p.image.src}" alt="" width="${p.image.w}" height="${p.image.h}" fetchpriority="high">` : ''}</header>
<div class="wrap article-body"><aside class="post-side">${toc.length > 2 ? `<nav class="toc" aria-label="In this article"><h2>In this article</h2><ol>${toc.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ol></nav>` : ''}<div class="side-cta">${mark()}<h2>Want a hand with your marketing?</h2><p>Tell us what you need and we’ll point you the right way.</p>${btn('Contact Us', '/contact/', 'ink')}</div></aside><div class="prose">${body}</div></div></article>
<section class="wrap related"><h2>Keep reading</h2><ul class="post-grid">${more.map(card).join('')}</ul></section>`;
  },
};
const iqs = [['Information Quotient', 'information-quotient-data-intelligence'], ['Intent Quotient', 'intent-quotient-search-intelligence'], ['Influence Quotient', 'influence-quotient-social-intelligence'], ['Identity Quotient', 'identity-quotient-cultural-intelligence']];
const card = p => `<li><a href="/${p.slug}/">${p.image ? `<img src="${p.image.src}" alt="" width="${p.image.w}" height="${p.image.h}" loading="lazy">` : `<span class="ph">${mark()}</span>`}<h3>${esc(p.title)}</h3><time datetime="${p.date}">${day(p.date)}</time></a></li>`;

/* ---------- write ---------- */
const urls = [];
// Templates and content use root links (/contact/). Written pages get relative ones, so the site works
// both at a domain root and under a subfolder such as carl641.github.io/zellusmarketing/.
const relative = (html, dir) => {
  const up = '../'.repeat(dir.split('/').filter(Boolean).length) || './';
  return html.replace(/(\s(?:href|src)="|content="0;url=)\/(?!\/)/g, `$1${up}`);
};
const RESERVED = ['content', 'assets', 'images', 'node_modules'];
const put = (dir, html) => { if (RESERVED.includes(dir.split('/').filter(Boolean)[0])) throw new Error(`"${dir}" is a source folder, pick another page name`); html = relative(html, dir); const d = path.join(OUT, dir); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'index.html'), html); };
const index = [];

// Remove previously generated pages. Everything without the generator mark is left alone.
const clean = dir => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && !e.name.startsWith('.') && !(dir === OUT && RESERVED.includes(e.name))) clean(path.join(dir, e.name));
  const f = path.join(dir, 'index.html');
  if (fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes(MARK)) fs.rmSync(f);
  if (dir !== OUT && !fs.readdirSync(dir).length) fs.rmdirSync(dir);
};
clean(OUT);

for (const p of [...pages, ...posts]) {
  const main = layouts[p.layout || 'post'](p);
  const dir = p.slug === 'home' ? '' : p.slug;
  put(dir, shell(p, main));
  if (!p.noindex) { urls.push([dir ? `/${dir}/` : '/', p.modified]); index.push({ t: p.title, u: dir ? `/${dir}/` : '/', d: clip(p.description || p.excerpt || '', 110), b: p.date ? 1 : 0 }); }
}
const catNav = cur => `<nav class="cats" aria-label="Blog categories"><a href="/marketing-blog/"${cur ? '' : ' aria-current="page"'}>All</a>${cats.filter(c => c.slug !== 'uncategorized' && posts.some(p => p.categories.includes(c.slug))).map(c => `<a href="/category/${c.slug}/"${cur === c.slug ? ' aria-current="page"' : ''}>${esc(c.name)}</a>`).join('')}</nav>`;
{
  const byYear = Object.entries(Object.groupBy(posts.slice(11), p => p.date.slice(0, 4))).sort((a, b) => b[0] - a[0]);
  const p = { slug: 'marketing-blog', title: 'Marketing Blog', layout: 'blog', seoTitle: 'Marketing Blog | Zellus Marketing', description: 'SEO, AI search, web design, social media and advertising advice for Alabama businesses from the Zellus Marketing team.' };
  put(p.slug, shell(p, band('Marketing Blog') + `<div class="wrap blog">${catNav()}${postList(posts.slice(0, 5))}<ul class="post-grid">${posts.slice(5, 11).map(card).join('')}</ul><h2>Archive</h2>${byYear.map(([y, l], i) => `<details class="year"${i ? '' : ' open'}><summary>${y} <span>${l.length} posts</span></summary><ul>${l.map(x => `<li><a href="/${x.slug}/">${esc(x.title)}</a><time datetime="${x.date}">${day(x.date).replace(/, \d+$/, '')}</time></li>`).join('')}</ul></details>`).join('')}</div>`));
  urls.push(['/marketing-blog/']); index.push({ t: p.title, u: '/marketing-blog/', d: p.description, b: 0 });
}
for (const c of cats) {
  const l = posts.filter(p => p.categories.includes(c.slug)); if (!l.length) continue;
  const p = { slug: `category-${c.slug}`, path: `category/${c.slug}`, title: c.name, layout: 'blog', seoTitle: `${c.name} Articles | Zellus Marketing`, description: `Zellus Marketing articles about ${c.name}.` };
  put(p.path, shell(p, band(esc(c.name)) + `<div class="wrap blog">${catNav(c.slug)}<ul class="post-grid">${l.map(card).join('')}</ul></div>`)); urls.push([`/${p.path}/`]);
}
for (const [f, t] of Object.entries(C.redirects)) put(f, `<!doctype html><html lang="en"><meta charset="utf-8">${MARK}<title>Redirecting</title><link rel="canonical" href="${C.url}${t}"><meta http-equiv="refresh" content="0;url=${t}"><a href="${t}">Continue</a></html>`);
fs.writeFileSync(`${OUT}/_redirects`, Object.entries(C.redirects).concat(Object.entries(data('old-images')).map(([f, t]) => [f, `/images/${t}`])).map(([f, t]) => `${f} ${t} 301`).join('\n') + '\n');
// GitHub Pages shows 404.html at whatever address was asked for, so its links need a fixed base.
const base = `<base href="/"><script>if (location.hostname.endsWith('.github.io')) document.querySelector('base').href = '/' + location.pathname.split('/')[1] + '/';</script>`;
fs.writeFileSync(`${OUT}/404.html`, relative(shell({ slug: '404', title: 'Page not found', layout: 'page', noindex: true }, band("We can't find that page", "It may have moved. Search the site or head back to the home page.") + `<div class="wrap prose"><p><button type="button" class="btn" data-ask>Search the site</button> <a class="btn ghost" href="/">Home</a></p></div>`), '')
  .replace('<meta charset="utf-8">', m => `${m}\n${base}`)
  .replace('href="#main"', m => `${m} onclick="document.getElementById('main').scrollIntoView();return false"`));
// Search results use the menu's own names, plus the everyday words people ask with (askWords in site.json).
const named = new Map([...C.services.flatMap(x => x[1]).map(([n, h]) => [h, [n, 'Service']]), ...C.locations.flatMap(x => x[1]).map(([n, h]) => [h, [`${n}, AL`, 'Location']])]);
fs.writeFileSync(`${OUT}/search.json`, JSON.stringify(index.map(p => {
  const [t, g] = named.get(p.u) || [p.t, p.b ? 'Article' : 'Page'];
  return { ...p, t, g, k: [t === p.t ? '' : p.t, C.askWords[p.u]].filter(Boolean).join(' ') || undefined };
})));
fs.writeFileSync(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, m]) => `<url><loc>${C.url}${u}</loc>${m ? `<lastmod>${m}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(`${OUT}/robots.txt`, `User-agent: *\nDisallow: /content/\n\nSitemap: ${C.url}/sitemap.xml\n`);
console.log(`Built ${urls.length} pages, ${Object.keys(C.redirects).length} redirects.`);

if (process.argv.includes('--serve')) {
  const T = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/json', webp: 'image/webp', gif: 'image/gif', png: 'image/png', jpg: 'image/jpeg', pdf: 'application/pdf', woff2: 'font/woff2', xml: 'application/xml', txt: 'text/plain' };
  http.createServer((q, r) => {
    let f = path.join(OUT, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    const ok = f.startsWith(OUT) && !path.relative(OUT, f).startsWith('.') && fs.existsSync(f); if (!ok) f = `${OUT}/404.html`;
    r.writeHead(ok ? 200 : 404, { 'content-type': T[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(process.env.PORT || 4173, () => console.log(`http://localhost:${process.env.PORT || 4173}`));
}

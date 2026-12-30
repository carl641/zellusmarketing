# zellusmarketing.com

A static rebuild of the Zellus Marketing site in plain HTML, CSS and JavaScript. No WordPress, no framework, no npm packages.

The finished website sits in the root of this repo, so GitHub Pages serves it directly (Settings > Pages > Deploy from a branch > `main`, `/ (root)`). Links are relative, so it works at a `github.io/zellusmarketing/` address and on its own domain.

## Editing

| To change | Edit |
|---|---|
| A page or post | `content/pages/*.html`, `content/posts/*.html` |
| Phone, email, nav lists, tracking IDs, redirects, Google review count, Trustindex widget ID | `content/site.json` |
| Reviews | The Trustindex widget, managed in the Trustindex dashboard; write `{{reviews}}` in a page |
| Client logos, case-study list, press, videos, scorecards | `content/data/*.json` |
| Icons | `content/data/icons.json` holds [Phosphor](https://phosphoricons.com) bold paths; write `{{icon name}}` in a page. Start an `<h3>` or `<h4>` in a run of them with `{{icon name}}` or `{{model name}}` to show that graphic instead of the orange line on top |
| Words people type into Ask Zellus, per page | `askWords` in `content/site.json` |
| Menu map: city dots and Alabama outline | `content/data/map.json` (a new city in `site.json` needs a dot here) |
| Header, footer, layouts | `build.mjs` |
| Styles | `assets/styles.css` (city and industry pages also use `landing.css`) |
| Behaviour | `assets/main.js` |
| 3D service models | `assets/models.js`. Write `{{model name}}` in a page, or add `"model": "name"` to a page's details to stand one beside its heading. Names: `web`, `seo`, `map`, `ai`, `ads`, `social`, `video`, `tv`, `design`, `link` |
| Images | add to `images/` |
| Web design portfolio pictures | `images/site-*.webp`, 960 × 720 screenshots. Most client sites refuse to load inside another page, so they can't be live previews; retake one when a client's site changes |

The page folders in the root (`about-us/`, `contact/` and so on), `index.html`, `404.html`, `search.json`, `sitemap.xml`, `robots.txt` and `_redirects` are generated, so edit `content/`, rebuild and commit the result. In `content/`, write links from the root (`/contact/`); the build makes them relative. Needs Node 21 or newer.

```bash
npm run build   # write the pages
npm run dev     # build, then serve http://localhost:4173
npm run check   # find broken links, missing images, missing alt text
```

Pages with the `page` layout are laid out by `fill()` in `build.mjs`, so no section leaves its right side empty: short sections stand side by side, longer copy runs in two columns, and a lone picture shares a row with the copy next to it.

## New post

Copy a file in `content/posts/`. The filename becomes the URL. Update the details in the comment at the top, then build. The blog index, category pages, search, sitemap and related posts update themselves.

## Hosting notes

- `_redirects` holds 301s for old page URLs and old `/wp-content/uploads/` image addresses. Netlify and Cloudflare Pages read it as is. GitHub Pages ignores it: old page URLs still redirect there through small generated pages, but old image addresses don't. Other hosts need the rules copied to their own format.
- Contact forms are the existing HubSpot form. Google's tag only loads on the live domain, so previews don't count as traffic.

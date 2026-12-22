# zellusmarketing.com

A static rebuild of the Zellus Marketing site in plain HTML, CSS and JavaScript. No WordPress, no framework, no npm packages.

`site/` is the finished website. Upload that folder to any static host and it runs.

## Editing

| To change | Edit |
|---|---|
| A page or post | `content/pages/*.html`, `content/posts/*.html` |
| Phone, email, nav lists, tracking IDs, redirects | `content/site.json` |
| Reviews, client logos, press, videos, scorecards | `content/data/*.json` |
| Header, footer, layouts | `build.mjs` |
| Styles | `site/assets/styles.css` (city and industry pages also use `landing.css`) |
| Behaviour | `site/assets/main.js` |
| Images | add to `site/images/` |

Everything in `site/` outside `assets/` and `images/` is generated, so edit `content/` and rebuild. Needs Node 21 or newer.

```bash
npm run build   # write site/
npm run dev     # build, then serve http://localhost:4173
npm run check   # find broken links, missing images, missing alt text
```

## New post

Copy a file in `content/posts/`. The filename becomes the URL. Update the details in the comment at the top, then build. The blog index, category pages, search, sitemap and related posts update themselves.

## Hosting notes

- `site/_redirects` holds 301s for old page URLs and old `/wp-content/uploads/` image addresses. Netlify and Cloudflare Pages read it as is. Other hosts need the rules copied to their own format.
- Contact forms are the existing HubSpot form. Google's tag only loads on the live domain, so previews don't count as traffic.

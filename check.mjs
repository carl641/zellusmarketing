// Fails if any internal link, image, script or anchor in site/ points at nothing. Run after a build.
import fs from 'node:fs'; import path from 'node:path';
const root = path.join(import.meta.dirname, 'site'), bad = new Map(); let n = 0;
const redirects = new Set(fs.readFileSync(`${root}/_redirects`, 'utf8').split('\n').map(l => l.split(/\s+/)[0]));
const files = fs.readdirSync(root, { recursive: true }).filter(f => f.endsWith('.html'));
const ids = f => new Set([...fs.readFileSync(f, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
for (const f of files) {
  const h = fs.readFileSync(`${root}/${f}`, 'utf8');
  for (const [, u] of h.matchAll(/\s(?:href|src)="([/#][^"]*|)"/g)) {
    if (u.includes("#:~:") || u.startsWith('//')) continue; n++;
    const [p, hash] = u.split('#'), q = decodeURIComponent(p.split('?')[0]);
    const t = !q ? `${root}/${f}` : q.endsWith('/') ? `${root}${q}index.html` : root + q;
    if (!(fs.existsSync(t) || redirects.has(q)) || (hash && fs.existsSync(t) && !ids(t).has(hash))) bad.set(u, f);
  }
  const issues = [];
  if ((h.match(/<h1[\s>]/g) || []).length !== 1 && !/http-equiv="refresh"/.test(h)) issues.push('needs exactly one h1');
  if (/<img(?![^>]*\salt=)/.test(h)) issues.push('image without alt');
  if (/\{\{\w/.test(h)) issues.push('unexpanded {{partial}}');
  if (issues.length) bad.set(f, issues.join(', '));
}
for (const [k, v] of bad) console.log(`${k}  (${v})`);
console.log(`${files.length} pages, ${n} links, ${bad.size} problems`);
process.exit(bad.size ? 1 : 0);

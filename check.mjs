// Fails if any internal link, image, script or anchor points at nothing. Run after a build.
import fs from 'node:fs'; import path from 'node:path';
const root = import.meta.dirname, bad = new Map(); let n = 0;
const redirects = new Set(fs.readFileSync(`${root}/_redirects`, 'utf8').split('\n').map(l => l.split(/\s+/)[0]));
const files = fs.readdirSync(root, { recursive: true }).filter(f => f.endsWith('.html') && !/^(content|node_modules|\.git)[\\/]/.test(f));
const ids = f => new Set([...fs.readFileSync(f, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
for (const f of files) {
  const h = fs.readFileSync(`${root}/${f}`, 'utf8');
  for (const [, u] of h.matchAll(/\s(?:href|src)="((?![a-z]+:)[^"]*)"/gi)) {
    if (u.includes("#:~:") || u.startsWith('//')) continue; n++;
    if (u.startsWith('/') && f !== '404.html') { bad.set(u, `${f}: root link, breaks under a subfolder`); continue; }
    const [p, hash] = u.split('#'), raw = p.split('?')[0], q = raw && decodeURIComponent(new URL(raw, `http://x/${f}`).pathname);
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

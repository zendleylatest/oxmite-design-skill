#!/usr/bin/env node
/**
 * validate — check a landing page against Oxmite's rules (data/rules.json).
 *   node scripts/validate.js page.html [--allow-placeholders]
 * Exit code 1 if a critical rule fails.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const file = process.argv[2];
if (!file) { console.error('Usage: node scripts/validate.js page.html [--allow-placeholders]'); process.exit(1); }
const allowPh = process.argv.includes('--allow-placeholders');
const html = readFileSync(resolve(file), 'utf8');
const body = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
const results = [];
const check = (id, severity, ok, detail) => results.push({ id, severity, ok, detail });

const h1s = (body.match(/<h1\b/gi) || []).length;
check('one-h1', 'critical', h1s === 1, `${h1s} <h1> found`);

const levels = [...body.matchAll(/<h([1-6])\b/gi)].map((m) => +m[1]);
const skip = levels.findIndex((l, i) => i > 0 && l > levels[i - 1] + 1);
check('heading-order', 'high', skip < 0, skip < 0 ? 'no skipped levels' : `h${levels[skip - 1]} → h${levels[skip]} at heading #${skip + 1}`);

const imgsNoAlt = [...body.matchAll(/<img\b(?![^>]*\balt=)[^>]*>/gi)].length;
check('img-alt', 'critical', imgsNoAlt === 0, `${imgsNoAlt} <img> without alt`);

const iconButtons = [...body.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)]
  .filter(([, attrs, inner]) => !/aria-label=/.test(attrs) && !inner.replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim());
check('icon-labels', 'high', iconButtons.length === 0, `${iconButtons.length} icon-only <button> without aria-label`);

const clickDivs = (body.match(/<(div|span)\b[^>]*\bonclick=/gi) || []).length;
check('real-elements', 'critical', clickDivs === 0, `${clickDivs} clickable div/span`);

const emoji = (body.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).filter((e) => !'✓☐★'.includes(e)).length;
check('no-emoji-icons', 'medium', emoji === 0, `${emoji} emoji characters`);

check('seo-meta', 'high', /<meta name="description" content="[^"]{20,}/.test(html) && /og:title/.test(html) && /application\/ld\+json/.test(html), 'description + Open Graph + JSON-LD');
check('viewport', 'critical', /name="viewport"/.test(html), 'viewport meta');

const ph = (body.match(/\[[^\]\n<>]{2,80}\]/g) || []).filter((p) => !/^\[(?:\d|&)/.test(p));
check('no-fake-proof', allowPh ? 'medium' : 'high', ph.length === 0, `${ph.length} [placeholders] still in the page${ph.length ? ' e.g. ' + ph.slice(0, 3).join(', ') : ''}`);

const thirdParty = /google sans|product sans|gstatic\.com\/images\/branding|googlelogo/i.test(html);
check('no-third-party-brand', 'critical', !thirdParty, thirdParty ? 'third-party brand asset/font referenced' : 'none found');

const ctas = [...body.matchAll(/class="[^"]*bg-brand-600[^"]*"[^>]*>([^<]{2,40})</g)].map((m) => m[1].trim());
const distinct = [...new Set(ctas)].filter((c) => c && !c.startsWith('['));
check('one-primary-cta', 'medium', distinct.length <= 3, `primary-styled labels: ${distinct.join(' | ') || '(none)'}`);

check('production-css', 'medium', !/cdn\.tailwindcss\.com/.test(html), 'Tailwind CDN in use (fine for preview; compile for production)');

let failCritical = false;
for (const r of results) {
  const mark = r.ok ? '✓' : r.severity === 'critical' ? '✗' : '!';
  if (!r.ok && r.severity === 'critical') failCritical = true;
  console.log(`${mark} ${r.id.padEnd(22)} ${r.severity.padEnd(9)} ${r.detail}`);
}
console.log(failCritical ? '\nCritical issues found.' : '\nNo critical issues.');
process.exit(failCritical ? 1 : 0);

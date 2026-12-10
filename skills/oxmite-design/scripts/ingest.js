#!/usr/bin/env node
/**
 * ingest — add sections from one of YOUR finished landing pages to the library.
 *
 *   node scripts/ingest.js <page.html> --prefix bizTools [--tags "saas,builder"] [--dry]
 *
 * Two ways to mark sections in your page:
 *   1. Explicit markers (best):  <!-- oxd:section id=hero-builder type=hero tags=split|mockup -->
 *      Everything until the next marker (or </body>) becomes one section.
 *   2. Auto mode (no markers):   every top-level <header>, <section> and <footer> becomes a
 *      section; the type is guessed from its id/class/heading text. Review the result!
 *
 * Also prints the colors and font families it finds, so you can add a palette/typography
 * entry for this design in data/palettes.json and data/typography.json.
 *
 * Only ingest pages YOU own. Never ingest another company's code.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SECTIONS = join(ROOT, 'data', 'sections');
const INDEX = join(SECTIONS, 'index.json');

const argv = process.argv.slice(2);
const file = argv.find((a) => !a.startsWith('--') && !argv[argv.indexOf(a) - 1]?.startsWith('--'));
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true) : d; };
if (!file) { console.error('Usage: node scripts/ingest.js <page.html> --prefix name [--tags a,b] [--dry]'); process.exit(1); }

const html = readFileSync(resolve(file), 'utf8');
const prefix = String(opt('prefix', basename(file).replace(/\.[^.]+$/, ''))).toLowerCase().replace(/[^a-z0-9]+/g, '-');
const extraTags = String(opt('tags', '')).split(',').map((s) => s.trim()).filter(Boolean);
const dry = !!opt('dry', false);

const TYPE_HINTS = [
  ['hero', /<h1\b/i],
  ['faq', /\bfaq\b|frequently asked|<details/i],
  ['compare', /<table\b|\bcompar|\bvs\.?\s/i],
  ['testimonials', /testimonial|customer stories|reviews|<blockquote/i],
  ['tabs', /role="tablist"/i],
  ['logos', /\blogos?\b|integrations?|partners|made for businesses like/i],
  ['steps', /how it works|\bsteps?\b/i],
  ['cards', /use cases|lg:grid-cols-3|md:grid-cols-3|grid-cols-3/i],
  ['feature', /feature|benefit|capabilit|<ul\b/i],
];
function guessType(chunk) {
  const open = chunk.trimStart().slice(0, 12).toLowerCase();
  if (open.startsWith('<footer')) return 'footer';
  if (open.startsWith('<header')) return 'nav';
  const headings = (chunk.match(/<h[1-3][\s\S]*?<\/h[1-3]>/gi) || []);
  // Closing CTA: one heading, no cards, a couple of buttons/links
  if (headings.length === 1 && !/<h1/i.test(chunk) && (chunk.match(/<a\b/gi) || []).length <= 3 && !/<(ul|ol|table|details)\b/i.test(chunk)) return 'cta';
  return (TYPE_HINTS.find(([, re]) => re.test(chunk.slice(0, 2500))) || ['feature'])[0];
}

// ---- split ----
let parts = [];
const markerRe = /<!--\s*oxd:section\s+([^>]*?)-->/g;
const markers = [...html.matchAll(markerRe)];
if (markers.length) {
  markers.forEach((m, i) => {
    const attrs = Object.fromEntries([...m[1].matchAll(/(\w+)=([^\s]+)/g)].map((a) => [a[1], a[2]]));
    const end = i + 1 < markers.length ? markers[i + 1].index : html.search(/<script[^>]*>\s*\/\*\s*oxmite-design runtime|<\/body>/i);
    parts.push({ attrs, body: html.slice(m.index + m[0].length, end > 0 ? end : undefined).trim() });
  });
} else {
  // auto: top-level header/section/footer inside <body>
  const bodyStart = html.search(/<body[^>]*>/i);
  const src = bodyStart >= 0 ? html.slice(bodyStart) : html;
  const tagRe = /<(\/?)(header|section|footer)\b[^>]*>/gi;
  let depth = 0, start = -1, m;
  while ((m = tagRe.exec(src))) {
    const closing = m[1] === '/';
    if (!closing) { if (depth === 0) start = m.index; depth++; }
    else { depth--; if (depth === 0 && start >= 0) { parts.push({ attrs: {}, body: src.slice(start, m.index + m[0].length) }); start = -1; } }
  }
}
if (!parts.length) { console.error('No sections found. Add <!-- oxd:section id=... type=... --> markers.'); process.exit(1); }

// ---- write ----
const index = JSON.parse(readFileSync(INDEX, 'utf8'));
const added = [];
parts.forEach((p, i) => {
  const type = p.attrs.type || guessType(p.body);
  let id = `${prefix}-${p.attrs.id || type}`.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  let n = 2; while (index.some((s) => s.id === id) || added.some((s) => s.id === id)) id = `${prefix}-${p.attrs.id || type}-${n++}`;
  const heading = (p.body.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i)?.[1] || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const entry = {
    id, type, file: `${id}.html`,
    tags: [...new Set([...(p.attrs.tags ? p.attrs.tags.split('|') : []), ...extraTags, prefix])],
    notes: heading ? `From ${basename(file)}: "${heading.slice(0, 70)}"` : `From ${basename(file)} (section ${i + 1})`,
    source: 'oxmite-ingested',
  };
  added.push(entry);
  if (!dry) writeFileSync(join(SECTIONS, entry.file), p.body + '\n');
});
if (!dry) writeFileSync(INDEX, JSON.stringify([...index, ...added], null, 2) + '\n');

console.log(`${dry ? '[dry run] would add' : '✓ Added'} ${added.length} sections from ${file}:`);
added.forEach((e) => console.log(`  ${e.id.padEnd(32)} ${e.type.padEnd(13)} ${e.notes}`));

// ---- design tokens found ----
const hexes = [...html.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toUpperCase());
const counts = Object.entries(hexes.reduce((a, h) => ((a[h] = (a[h] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]).slice(0, 10);
const fonts = [...new Set([...html.matchAll(/family=([A-Za-z0-9+]+)/g)].map((m) => m[1].replace(/\+/g, ' ')))];
console.log('\nColors used most:', counts.map(([h, c]) => `${h}×${c}`).join('  ') || '(none as hex — check your Tailwind config)');
console.log('Fonts:', fonts.join(', ') || '(none from Google Fonts)');
console.log('\nNext: review the new files in data/sections/, fix any wrong "type", replace real copy with [placeholders],');
console.log('and add this design\'s palette/fonts to data/palettes.json + data/typography.json if they are new.');
if (!existsSync(INDEX)) process.exit(1);

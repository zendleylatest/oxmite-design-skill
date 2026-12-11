#!/usr/bin/env node
/**
 * oxmite-design — search Oxmite's landing-page design library and assemble pages.
 *
 *   oxmite-design search "<query>" [--type hero] [-n 5] [--json]
 *   oxmite-design system "<query>" [--json]
 *   oxmite-design build  "<query>" --brand "Name" [--out page.html] [--sections a,b,c]
 *                        [--palette id | --primary "#hex" [--accent "#hex"]]
 *                        [--fonts id] [--title "..."] [--description "..."]
 *   oxmite-design list   [sections|palettes|fonts|industries|patterns]
 *
 * No dependencies. Node >= 18.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');
const load = (f) => JSON.parse(readFileSync(join(DATA, f), 'utf8'));

const db = {
  sections: load('sections/index.json'),
  palettes: load('palettes.json'),
  fonts: load('typography.json'),
  industries: load('industries.json'),
  patterns: load('patterns.json'),
  rules: load('rules.json'),
};

// ---------- args ----------
function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const v = argv[i + 1] && !argv[i + 1].startsWith('-') ? argv[++i] : true;
      out[k] = v;
    } else if (a === '-n') out.n = Number(argv[++i]);
    else out._.push(a);
  }
  return out;
}

// ---------- tiny BM25-ish scorer ----------
// Generic words that say nothing about the industry ("bakery landing page" must match bakery, not builder).
const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'of', 'in', 'my', 'our', 'with', 'landing', 'page', 'pages', 'site', 'web', 'website', 'design', 'style', 'like', 'new']);
const tokenize = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/[\s-]+/).filter(Boolean);
function textOf(item) {
  return [item.id, item.name, item.type, item.notes, (item.tags || []).join(' '), (item.keywords || []).join(' '), (item.principles || []).join(' ')].filter(Boolean).join(' ');
}
function rank(items, query, k1 = 1.2, b = 0.75) {
  const q = tokenize(query).filter((t) => !STOP.has(t));
  if (!q.length) return items.map((item) => ({ item, score: 0 }));
  const docs = items.map((it) => tokenize(textOf(it)));
  const avg = docs.reduce((s, d) => s + d.length, 0) / (docs.length || 1);
  const df = new Map();
  docs.forEach((d) => new Set(d).forEach((t) => df.set(t, (df.get(t) || 0) + 1)));
  return items.map((item, i) => {
    const d = docs[i];
    let score = 0;
    for (const t of q) {
      const tf = d.filter((x) => x === t || (t.length > 3 && x.startsWith(t))).length;
      if (!tf) continue;
      const idf = Math.log(1 + (docs.length - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.length) / avg)));
    }
    // phrase bonus for multi-word keywords like "online store"
    for (const kw of item.keywords || []) {
      const kwTokens = tokenize(kw);
      if (kw.includes(' ') && kwTokens.some((t) => !STOP.has(t)) && String(query).toLowerCase().includes(kw.toLowerCase())) score += 2;
      else if (!kw.includes(' ') && !STOP.has(kw) && q.includes(kw.toLowerCase())) score += 1.5; // exact industry noun
    }
    return { item, score };
  }).sort((a, b2) => b2.score - a.score);
}
const byId = (list, id) => list.find((x) => x.id === id);

// ---------- custom colors ----------
const MAX_SECTIONS = 7; // content sections the user picks; nav, sub-nav and footer don't count

function hexToRgb(value, flag) {
  const m = String(value).trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) { console.error(`${flag} needs a 6-digit hex color, e.g. ${flag} "#1C5A42"`); process.exit(1); }
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
}
const rgbToHex = (rgb) => '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase();
const mix = (rgb, target, amount) => rgb.map((c) => c + (target - c) * amount);
function contrastOnWhite(rgb) {
  const [r, g, b] = rgb.map((c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}
function customPalette(primary, accent) {
  let base = hexToRgb(primary, '--primary');
  // brand-600 carries white button text, so darken light colors until it is readable (4.5:1)
  while (contrastOnWhite(base) < 4.5) base = mix(base, 0, 0.05);
  const tint = (a) => rgbToHex(mix(base, 255, a));
  const shade = (a) => rgbToHex(mix(base, 0, a));
  return {
    id: 'custom',
    name: 'Custom colors',
    brand: { 50: tint(0.93), 100: tint(0.86), 200: tint(0.72), 300: tint(0.52), 400: tint(0.3), 500: tint(0.12), 600: rgbToHex(base), 700: shade(0.18), 800: shade(0.34), 900: shade(0.48), 950: shade(0.68) },
    accent: accent && accent !== true ? rgbToHex(hexToRgb(accent, '--accent')) : shade(0.18),
    surface: tint(0.96),
    ink: '#111827',
  };
}

// ---------- design system ----------
function designSystem(query, opts = {}) {
  const industryHit = rank(db.industries, query)[0];
  const industry = industryHit.score > 0 ? industryHit.item : byId(db.industries, 'saas-platform');
  const pattern = byId(db.patterns, industry.pattern);
  const palette = opts.primary
    ? customPalette(opts.primary, opts.accent)
    : byId(db.palettes, opts.palette || industry.palette) || db.palettes[0];
  const fonts = byId(db.fonts, opts.fonts || industry.typography) || db.fonts[0];
  // "--sections all" = catalog preview of every section, so the 7-section limit does not apply
  const showAll = opts.sections === 'all';
  const everything = ['header', ...db.sections.filter((s) => !['nav', 'footer'].includes(s.type)).map((s) => s.id), 'footer'];
  const sections = (showAll ? everything : opts.sections ? String(opts.sections).split(',') : industry.sections)
    .map((id) => byId(db.sections, id.trim()))
    .filter(Boolean);
  const picked = sections.filter((s) => !['nav', 'subnav', 'footer'].includes(s.type));
  if (opts.sections && !showAll && picked.length > MAX_SECTIONS) {
    console.error(`Too many sections: ${picked.length} chosen, the maximum is ${MAX_SECTIONS} (nav and footer not counted).`);
    process.exit(1);
  }
  return {
    query,
    matched: industryHit.score > 0 ? industry.id : `${industry.id} (default — no strong match)`,
    industry: industry.name,
    pattern: { id: pattern.id, name: pattern.name, principles: pattern.principles },
    palette,
    typography: fonts,
    cta: { primary: industry.ctaPrimary, secondary: industry.ctaSecondary },
    sections: sections.map((s) => ({ id: s.id, type: s.type, notes: s.notes })),
    checklist: db.rules.checklist.filter((r) => r.severity !== 'medium').map((r) => r.rule),
  };
}

function printSystem(ds) {
  const line = (s = '') => console.log(s);
  line(`\n  DESIGN SYSTEM  ·  "${ds.query}"  →  ${ds.matched}`);
  line(`  ${'─'.repeat(64)}`);
  line(`  Industry   : ${ds.industry}`);
  line(`  Pattern    : ${ds.pattern.name}`);
  line(`  Palette    : ${ds.palette.name}  (brand-600 ${ds.palette.brand['600']}, accent ${ds.palette.accent}, surface ${ds.palette.surface})`);
  line(`  Typography : ${ds.typography.heading} / ${ds.typography.body}`);
  line(`  CTAs       : "${ds.cta.primary}"  +  "${ds.cta.secondary}"`);
  line(`\n  Section order:`);
  ds.sections.forEach((s, i) => line(`    ${String(i + 1).padStart(2)}. ${s.id.padEnd(24)} ${s.notes}`));
  line(`\n  Principles:`);
  ds.pattern.principles.forEach((p) => line(`    • ${p}`));
  line(`\n  Must pass:`);
  ds.checklist.forEach((p) => line(`    ☐ ${p}`));
  line('');
}

// ---------- build ----------
function tailwindConfig(palette, fonts) {
  return JSON.stringify({
    theme: {
      extend: {
        fontFamily: { sans: [fonts.body, 'system-ui', 'sans-serif'], display: [fonts.heading, 'system-ui', 'sans-serif'] },
        colors: { brand: palette.brand, accent: palette.accent, surface: palette.surface, ink: palette.ink },
      },
    },
  }, null, 2);
}
function fontLink(fonts) {
  const fam = [...new Set([fonts.heading, fonts.body])]
    .map((f) => `family=${f.replace(/ /g, '+')}:wght@${fonts.weights}`)
    .join('&');
  return `<link href="https://fonts.googleapis.com/css2?${fam}&display=swap" rel="stylesheet">`;
}
// The section library is styled by data/sections/_landing.css; one palette drives every colour on the page.
function landingStyle(palette) {
  const p = palette.brand['600'];
  const a = palette.accent;
  const m = (hex, t) => rgbToHex(mix(hexToRgb(hex, 'color'), 255, t));
  const vars = `--p:${p};--pd:${palette.brand['700']};--pt:${palette.brand['50']};--a:${a};--onp:#ffffff;--c1:${m(p, 0.7)};--c2:${m(a, 0.62)};--c3:${m(p, 0.75)}`;
  return `:root{${vars}}\n` + readFileSync(join(DATA, 'sections', '_landing.css'), 'utf8');
}
function build(query, args) {
  const ds = designSystem(query, args);
  const brand = args.brand && args.brand !== true ? String(args.brand) : '[Brand]';
  const ids = ds.sections.map((s) => s.id);
  if (ids[0] !== 'header') console.warn('! First section should be header.');
  if (ids[ids.length - 1] !== 'footer') console.warn('! Last section should be footer.');

  const body = ds.sections
    .map((s) => {
      const html = `<!-- oxd:section id=${s.id} type=${s.type} -->\n` + readFileSync(join(DATA, 'sections', byId(db.sections, s.id).file), 'utf8').trim();
      if (args.sections !== 'all' || ['nav', 'footer'].includes(s.type)) return html;
      return `<p style="background:#111827;color:#fff;font:600 14px monospace;padding:10px 20px">${s.id}</p>\n${html}`;
    })
    .join('\n\n');
  const vars = {
    TITLE: args.title && args.title !== true ? args.title : `[Page title with primary keyword] | ${brand}`,
    DESCRIPTION: args.description && args.description !== true ? args.description : '[150-character meta description with the primary keyword]',
    BRAND: brand,
    BRAND_INITIAL: brand.replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || 'B',
    CTA_PRIMARY: ds.cta.primary,
    CTA_SECONDARY: ds.cta.secondary,
    YEAR: String(new Date().getFullYear()),
    FONT_LINK: fontLink(ds.typography),
    HEADING_FONT: `"${ds.typography.heading}", system-ui, sans-serif`,
    TAILWIND_CONFIG: tailwindConfig(ds.palette, ds.typography),
  };
  let html = readFileSync(join(ROOT, 'templates', 'base.html'), 'utf8').replace('{{BODY}}', body);
  html = html.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
  html = html.replace('</head>', `<style>${landingStyle(ds.palette)}</style>\n</head>`);
  html = html.replace('--oxd-ring, #3369EE', `--oxd-ring, ${ds.palette.brand['400']}`);

  const out = args.out && args.out !== true ? resolve(String(args.out)) : null;
  if (out) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, html);
    const placeholders = (html.match(/\[[^\]\n]{2,80}\]/g) || []).length;
    console.log(`✓ Built ${out}`);
    console.log(`  ${ds.sections.length} sections · palette ${ds.palette.id} · fonts ${ds.typography.id}`);
    console.log(`  ${placeholders} [placeholders] left to fill with real content.`);
  } else {
    process.stdout.write(html);
  }
}

// ---------- main ----------
const args = parseArgs(process.argv.slice(2));
const [cmd, ...rest] = args._;
const query = rest.join(' ');

switch (cmd) {
  case 'search': {
    let pool = [
      ...db.sections.map((x) => ({ ...x, kind: 'section' })),
      ...db.patterns.map((x) => ({ ...x, kind: 'pattern' })),
      ...db.palettes.map((x) => ({ ...x, kind: 'palette' })),
      ...db.fonts.map((x) => ({ ...x, kind: 'typography' })),
      ...db.industries.map((x) => ({ ...x, kind: 'industry' })),
    ];
    if (args.type) pool = pool.filter((x) => x.type === args.type || x.kind === args.type);
    const hits = rank(pool, query).filter((h) => h.score > 0).slice(0, args.n || 8);
    if (args.json) { console.log(JSON.stringify(hits.map((h) => ({ score: +h.score.toFixed(2), ...h.item })), null, 2)); break; }
    if (!hits.length) { console.log(`No match for "${query}". Try fewer words, or: oxmite-design list sections`); process.exitCode = 1; break; }
    hits.forEach((h) => console.log(`${h.score.toFixed(2).padStart(5)}  ${h.item.kind.padEnd(10)} ${h.item.id.padEnd(26)} ${h.item.notes || h.item.name || ''}`));
    break;
  }
  case 'system': {
    const ds = designSystem(query, args);
    args.json ? console.log(JSON.stringify(ds, null, 2)) : printSystem(ds);
    break;
  }
  case 'build':
    build(query, args);
    break;
  case 'list': {
    const what = rest[0] || 'sections';
    const list = { sections: db.sections, palettes: db.palettes, fonts: db.fonts, industries: db.industries, patterns: db.patterns }[what];
    if (!list) { console.error('list: sections | palettes | fonts | industries | patterns'); process.exitCode = 1; break; }
    list.forEach((x) => console.log(`${x.id.padEnd(26)} ${x.type ? x.type.padEnd(13) : ''}${x.notes || x.name || ''}`));
    break;
  }
  default:
    console.log(`oxmite-design — Oxmite landing-page design library

  search "<query>" [--type hero] [-n 5] [--json]   find sections, patterns, palettes, fonts
  system "<query>" [--json]                         recommended design system + section order
  build  "<query>" --brand "Name" --out page.html   assemble a Tailwind page from your sections
         [--sections a,b,c] (max 7 + nav/footer) [--palette id]
         [--primary "#hex" --accent "#hex"] [--fonts id] [--title ".."] [--description ".."]
  list   sections|palettes|fonts|industries|patterns

Examples:
  oxmite-design system "bakery landing page lahore"
  oxmite-design build "salon booking page" --brand "Glow Studio" --out out/glow.html`);
}

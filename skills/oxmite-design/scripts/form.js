#!/usr/bin/env node
/**
 * form — collect colors, sections and business info in a browser form.
 *
 *   node scripts/form.js [--out brief.json] [--no-open] [--minutes 9]
 *
 * Serves the form on 127.0.0.1 only, opens the browser, waits for Submit,
 * prints the answers as JSON (and writes --out), then exits.
 * No dependencies. Node >= 18.
 */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const out = opt('out', null);
const minutes = Number(opt('minutes', 9));

const palettes = JSON.parse(readFileSync(join(ROOT, 'data', 'palettes.json'), 'utf8'));

const MAX = 7;
const HEROES = [
  ['hero-photo-mosaic', 'Photo mosaic'],
  ['hero-slideshow', 'Photo slideshow (animated)'],
  ['hero-orbit', 'Photos orbiting a headline (animated)'],
  ['hero-kinetic', 'Big changing words on a photo (animated)'],
  ['hero-photo-strip', 'Moving photo strip, dark (animated)'],
  ['hero-centered-media', 'Centered with large media'],
  ['hero-split-mockup', 'Split: text and product mockup'],
  ['hero-search', 'Search bar (directories)'],
];
// In page order. The hero is always first; the form or banner is always last.
const SECTIONS = [
  ['cards-3up', 'Services or products'],
  ['cards-bento', 'Features grid'],
  ['feature-accordion-media', 'Feature showcase (auto-rotating)'],
  ['cards-values', 'Why choose us'],
  ['feature-scroll-scene', 'Scroll story (animated)'],
  ['steps-numbered', 'How it works'],
  ['gallery-filter', 'Gallery or portfolio'],
  ['stats-band', 'Key numbers (count-up)'],
  ['logos-marquee', 'Client logos (scrolling)'],
  ['pricing-tiers', 'Pricing plans'],
  ['offers-picker', 'Special offers'],
  ['testimonials-carousel', 'Customer testimonials'],
  ['resources-updates', 'Latest news'],
  ['faq-accordion', 'FAQ'],
];
const ENDINGS = [['lead-form', 'Contact or booking form'], ['cta-final', 'Closing call-to-action banner']];
const FIELDS = [
  ['name', 'Business name', 'input', true],
  ['about', 'What you do, and your city', 'input', true],
  ['goal', 'Main goal of the page (calls, bookings, orders, sign-ups)', 'input', true],
  ['services', 'Services or products, with prices if you want them shown', 'textarea', false],
  ['phone', 'Phone', 'input', false],
  ['whatsapp', 'WhatsApp', 'input', false],
  ['email', 'Email', 'input', false],
  ['address', 'Address', 'input', false],
  ['proof', 'Real reviews, numbers or client names (leave empty if none)', 'textarea', false],
  ['notes', 'Anything else (page language, reference links, photos)', 'textarea', false],
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function page(token) {
  const swatches = palettes.map((p, i) => `
    <label class="color"><input type="radio" name="color" value="${esc(p.id)}"${i === 0 ? ' checked' : ''}>
      <span><i style="background:${p.brand['600']}"></i><i style="background:${p.accent}"></i><i style="background:${p.brand['100']}"></i>
      <b>${esc(p.name)}</b></span></label>`).join('');
  const checks = SECTIONS.map(([id, label]) => `<label class="check"><input type="checkbox" name="section" value="${id}"><span>${esc(label)}</span></label>`).join('');
  const fields = FIELDS.map(([id, label, tag, req]) => `<label class="field">${esc(label)}${req ? ' *' : ''}
    ${tag === 'textarea' ? `<textarea name="${id}" rows="3"></textarea>` : `<input name="${id}"${req ? ' required' : ''}>`}</label>`).join('');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Build your landing page</title>
<style>
  * { box-sizing: border-box; } [hidden] { display: none !important; } body { margin: 0; font: 16px/1.5 system-ui, sans-serif; background: #F6F8FB; color: #111827; }
  main { max-width: 760px; margin: 0 auto; padding: 32px 20px 80px; }
  h1 { font-size: 30px; margin: 0 0 6px; } h2 { font-size: 19px; margin: 0 0 4px; } p { color: #4B5563; margin: 0 0 16px; }
  fieldset { border: 0; background: #fff; border-radius: 20px; padding: 24px; margin: 20px 0 0; }
  legend { float: left; width: 100%; font-weight: 700; font-size: 19px; margin-bottom: 6px; } legend + * { clear: both; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
  .color span, .check span { display: flex; align-items: center; gap: 6px; border: 2px solid #E5E7EB; border-radius: 14px; padding: 12px; cursor: pointer; height: 100%; }
  .color input, .check input { position: absolute; opacity: 0; }
  .color input:checked + span, .check input:checked + span { border-color: #1A6EE0; background: #EEF4FE; }
  .color input:focus-visible + span, .check input:focus-visible + span { outline: 3px solid #5E97F6; }
  .check input:disabled + span { opacity: .45; cursor: not-allowed; }
  .color i { width: 22px; height: 22px; border-radius: 50%; border: 1px solid rgba(0,0,0,.1); } .color b { font-size: 14px; margin-left: 4px; }
  .custom { display: flex; gap: 20px; flex-wrap: wrap; margin-top: 14px; } .custom label { display: flex; align-items: center; gap: 8px; }
  input[type=color] { width: 56px; height: 40px; padding: 0; border: 0; background: none; }
  .field { display: block; margin-top: 14px; font-weight: 600; font-size: 14px; }
  .field input, .field textarea, select { display: block; width: 100%; margin-top: 6px; padding: 11px 12px; border: 1px solid #D1D5DB; border-radius: 10px; font: inherit; font-weight: 400; background: #fff; }
  #count { font-weight: 700; color: #1A6EE0; }
  button { margin-top: 24px; width: 100%; height: 52px; border: 0; border-radius: 999px; background: #1A6EE0; color: #fff; font: 600 17px system-ui; cursor: pointer; }
  button:disabled { opacity: .5; }
  #status { margin-top: 14px; font-weight: 600; } textarea#result { width: 100%; margin-top: 10px; }
</style></head><body><main>
<h1>Build your landing page</h1>
<p>Pick your colors and sections, tell us about your business, then press Submit.</p>
<form id="f">
  <fieldset><legend>1. Color scheme</legend>
    <p>We recommend one of these ready-made schemes: they are tested for readability and give the best-looking page.</p>
    <div class="grid">${swatches}
      <label class="color"><input type="radio" name="color" value="custom"><span><b>Custom colors</b></span></label>
    </div>
    <div class="custom" id="custom" hidden>
      <label>Main color <input type="color" name="primary" value="#1C5A42"></label>
      <label>Accent color <input type="color" name="accent" value="#C9A24B"></label>
    </div>
  </fieldset>
  <fieldset><legend>2. Sections</legend>
    <p>Choose up to ${MAX}, including the top banner and the ending. Navigation and footer are added automatically. Selected: <span id="count"></span></p>
    <label class="field">Top banner style
      <select name="hero">${HEROES.map(([id, l]) => `<option value="${id}">${esc(l)}</option>`).join('')}</select></label>
    <label class="field">Page ending
      <select name="ending">${ENDINGS.map(([id, l]) => `<option value="${id}">${esc(l)}</option>`).join('')}</select></label>
    <div class="grid" style="margin-top:16px">${checks}</div>
  </fieldset>
  <fieldset><legend>3. Your business</legend><p>Fields marked * are required. Add at least one way to contact you.</p>${fields}</fieldset>
  <button type="submit">Submit</button>
  <div id="status" role="status" aria-live="polite"></div>
</form>
</main>
<script>
const MAX = ${MAX}, form = document.getElementById('f'), status = document.getElementById('status');
const boxes = [...form.querySelectorAll('[name=section]')];
function sync() {
  const used = 2 + boxes.filter(b => b.checked).length; // top banner + ending
  document.getElementById('count').textContent = used + ' of ' + MAX;
  boxes.forEach(b => b.disabled = !b.checked && used >= MAX);
  document.getElementById('custom').hidden = form.color.value !== 'custom';
}
form.addEventListener('change', sync); sync();
form.addEventListener('submit', async e => {
  e.preventDefault();
  const d = new FormData(form), v = k => String(d.get(k) || '').trim();
  if (!v('phone') && !v('whatsapp') && !v('email')) { status.textContent = 'Please add a phone, WhatsApp number or email.'; form.phone.focus(); return; }
  const body = {
    color: v('color') === 'custom' ? { primary: v('primary'), accent: v('accent') } : { palette: v('color') },
    sections: [v('hero'), ...d.getAll('section'), v('ending')],
    business: Object.fromEntries(${JSON.stringify(FIELDS.map((f) => f[0]))}.map(k => [k, v(k)]))
  };
  try {
    const r = await fetch('/submit?t=${token}', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(await r.text());
    form.querySelector('button').disabled = true;
    status.textContent = 'Submitted. Go back to Claude, your page is being built.';
  } catch (err) {
    status.textContent = 'Could not send. Copy the text below and paste it into Claude.';
    let box = document.getElementById('result');
    if (!box) { box = document.createElement('textarea'); box.id = 'result'; box.rows = 12; status.after(box); }
    box.value = JSON.stringify(body, null, 2);
  }
});
</script>
</body></html>`;
}

// Turn the raw answers into the build options, rejecting anything the CLI would not accept.
function toBrief(a) {
  const allowed = new Set([...HEROES, ...SECTIONS, ...ENDINGS].map((s) => s[0]));
  const picked = Array.isArray(a.sections) ? [...new Set(a.sections)] : [];
  if (!picked.length || picked.length > MAX || !picked.every((id) => allowed.has(id))) throw new Error(`Choose between 1 and ${MAX} sections.`);
  const hex = /^#[0-9a-f]{6}$/i;
  let colorArgs;
  if (a.color?.primary) {
    if (!hex.test(a.color.primary) || !hex.test(a.color.accent)) throw new Error('Invalid color.');
    colorArgs = `--primary "${a.color.primary}" --accent "${a.color.accent}"`;
  } else {
    if (!palettes.some((p) => p.id === a.color?.palette)) throw new Error('Unknown color scheme.');
    colorArgs = `--palette ${a.color.palette}`;
  }
  const business = Object.fromEntries(FIELDS.map(([id]) => [id, String(a.business?.[id] || '').slice(0, 4000)]));
  return { colorArgs, sections: ['nav-sticky-tabs', ...picked, 'footer-columns'].join(','), business };
}

const token = randomBytes(16).toString('hex');
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const send = (code, type, text) => { res.writeHead(code, { 'content-type': `${type}; charset=utf-8` }); res.end(text); };
  if (url.searchParams.get('t') !== token) return send(403, 'text/plain', 'Open the link printed in the terminal.');
  if (req.method === 'GET' && url.pathname === '/') return send(200, 'text/html', page(token));
  if (req.method !== 'POST' || url.pathname !== '/submit') return send(404, 'text/plain', 'Not found');
  let raw = '';
  req.setEncoding('utf8');
  req.on('data', (c) => { raw += c; if (raw.length > 100_000) req.destroy(); });
  req.on('end', () => {
    let brief;
    try { brief = toBrief(JSON.parse(raw)); } catch (e) { return send(400, 'text/plain', e.message); }
    const json = JSON.stringify(brief, null, 2);
    if (out) { mkdirSync(dirname(resolve(out)), { recursive: true }); writeFileSync(resolve(out), json); }
    send(200, 'text/plain', 'ok');
    console.log('FORM SUBMITTED\n' + json);
    setTimeout(() => process.exit(0), 300);
  });
});

server.listen(Number(opt('port', 0)), '127.0.0.1', () => {
  const link = `http://127.0.0.1:${server.address().port}/?t=${token}`;
  console.log(`Form ready: ${link}`);
  if (argv.includes('--no-open')) return;
  const [cmd, args] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', link]]
    : process.platform === 'darwin' ? ['open', [link]] : ['xdg-open', [link]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => console.log('Could not open a browser. Open the link above.')).unref();
});

setTimeout(() => { console.log('Form was not submitted in time.'); process.exit(2); }, minutes * 60_000);

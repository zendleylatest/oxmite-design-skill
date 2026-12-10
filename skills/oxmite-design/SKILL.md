---
name: oxmite-design
description: Oxmite's own landing-page design library. Use when designing, building or redesigning a landing page, business website or marketing page for Oxmite or an Oxmite client — it picks the palette, fonts and section order from Oxmite's patterns and assembles a Tailwind index.html from Oxmite's section templates.
---

# Oxmite Design — landing pages in Oxmite's house style

This skill is a searchable library of Oxmite's landing-page patterns, palettes, font pairings and
ready Tailwind section templates, plus a Node CLI (no dependencies, Node ≥ 18) that assembles them.
Always build from this library instead of designing from scratch, so every page looks like Oxmite.

All commands below run from this skill's folder. If your shell is elsewhere, use the absolute path
to `bin/oxmite-design.js`.

## Workflow

### 1. Understand the brief
Extract: the business / product, industry, city or market, the page's ONE goal (orders, bookings,
sign-ups, calls), the primary SEO keyword, and any real content the user gave (services, prices,
phone, testimonials). Never invent proof: no fake stats, reviews, client logos or prices.

### 2. Get the design system
```bash
node bin/oxmite-design.js system "<industry> <product> <goal>"
```
Example: `node bin/oxmite-design.js system "dental clinic appointments karachi"`.
It returns the matched industry, pattern principles, palette, fonts, CTA labels, section order
and the must-pass checklist. Read the principles: they are the rules for this page.
If the match says "(default — no strong match)", re-run with a clearer industry word, or pick
with `--palette`, `--fonts` and `--sections`.

### 3. (Optional) Swap sections
```bash
node bin/oxmite-design.js search "<what you need>" --type hero      # or tabs, feature, cards, faq…
node bin/oxmite-design.js list sections
```
Sections whose id starts with a project prefix (e.g. `biztools-…`) are complete sections from
finished Oxmite pages, with real styling. The generic ones contain `[placeholders]`.

### 4. Build the page
```bash
node bin/oxmite-design.js build "<same query>" --brand "Business Name" \
  --title "<Primary keyword> | Brand" --description "<150-char meta description>" \
  --out <project>/index.html [--sections nav-sticky-tabs,hero-split-mockup,...,footer-columns]
```
Rules: `nav-sticky-tabs` (or another nav) first, a `footer` last. All primary CTAs link to `#start`
(the final CTA section).

### 5. Fill in the content (this is the real work)
Open the built file and replace EVERY `[placeholder]` with real, specific copy for this business:
- H1 = the primary keyword in sentence case + the benefit. One H1 only.
- Body copy: short, benefit-first, plain words. Use the user's facts.
- Replace `data-oxd-media` boxes with real screenshots/video, or hand-build a small UI mockup
  in Tailwind (like the BizTools hero) — product UI beats stock illustration.
- If proof does not exist yet (testimonials, stats, logos), REMOVE that section or keep a clearly
  marked placeholder and tell the user. Never fabricate.
- Keep one primary CTA label everywhere.

### 6. Validate
```bash
node scripts/validate.js <project>/index.html
```
Fix every ✗ (critical) and every `!` you can. `--allow-placeholders` only for drafts.
Then read `data/rules.json` once more for anything the script can't check (contrast, 44px targets,
works at 360px wide).

### 7. Feed the library
When the user approves a finished page, add its sections back so future pages learn from it:
```bash
node scripts/ingest.js <project>/index.html --prefix <projectname> --tags "industry,style"
```
Review the generated entries in `data/sections/index.json` (fix wrong `type`s) and add any new
palette or font pairing to `data/palettes.json` / `data/typography.json`.

## Page types and the extra sections
`system` picks these automatically from the query; use `--sections` to mix them into any page.

| Query words | Page type | Signature sections |
|---|---|---|
| enterprise, b2b, cybersecurity, cloud | enterprise-it | `subnav-anchor`, `feature-accordion-media`, `lead-form` |
| school, university, academy, courses | education | `hero-photo-mosaic`, `cards-audience-split`, `cards-values` |
| directory, listing, claim, marketplace | directory-listing | `hero-search`, `stats-band` |
| publisher, monetize, earnings, creator | publisher-monetize | `calculator-estimate` |
| team, collaboration, subscription, pricing | team-software | `pricing-tiers`, `cards-bento`, `logos-marquee` |
| advertising, ad platform, campaigns | ads-campaign | `gallery-filter`, `offers-picker` |

Also available: `testimonials-tabs-stats`, `resources-updates`.

- `lead-form` has `id="start"`: use it instead of `cta-final`, never both.
- `subnav-anchor` goes right after the nav; delete links whose section is not on the page.
- `calculator-estimate`: put the client's real rates in the `<option value>`s, or remove the section.
- `lead-form`: set the form `action` to a real endpoint before publishing.

## Design language (summary — full rules in data/patterns.json and data/rules.json)
- Clean white canvas, one brand color, a very light `surface` band to alternate sections.
- Big sentence-case headings, `font-semibold`, tight tracking; lots of whitespace (`py-20 lg:py-28`).
- Pill buttons (`rounded-full`): filled brand = primary; outlined or arrow text link = secondary.
- Show the product: UI mockups and short looping videos with a play/pause control.
- Let visitors self-segment with accessible tabs (by goal, industry or channel).
- Testimonials: photo + concrete result + name, business, city + disclaimer.
- FAQ: native `<details>` with Expand all / Collapse all.
- Inline stroke SVG icons only, never emoji.

## Hard rules
- Reference websites (including big-brand pages) inform PATTERNS only. Never copy another
  company's code, copy, logos, illustrations or proprietary fonts.
- No invented stats, testimonials, client logos or prices.
- Tailwind CDN is for previews; for production, compile Tailwind (see README.md).

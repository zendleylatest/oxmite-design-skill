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


> **Section library (current).** `data/sections/` holds only the 17 numbered sections (`section-1` … `section-17`) plus
> `header` and `footer`, rebuilt from the first five reference pages (Google Business Profile, Google Ads, Merchant
> Center, Workspace, Bing Places). Header and footer are always included; every other section is the user's choice.
> The BizPulse landing builder (`BizPlus/backend/modules/landingBuilder`) uses the same definitions. Older sections
> and their ids mentioned below live in `_archive/sections-old/` and are no longer built.

## Workflow

### 1. Ask the user first (required)
When the user asks for a new landing page, do NOT run `build` or write any HTML yet. Collect the
answers first, with the form.

#### 1a. Open the form (default)
Run this in the background (it waits up to 9 minutes for the user):
```bash
node scripts/form.js --out <project>/brief.json
```
It opens a form in the user's browser with color swatches (or custom colors), a section picker
(max 7) and business fields. Tell the user in English: "I opened a form in your browser. Fill it in
and press Submit." and give them the link the command printed. When the command finishes, it prints
the answers: `colorArgs` and `sections` go straight into `build`, `business` is the content.
Then go to step 2.

#### 1b. Ask in chat (only if the form cannot work)
Use this when you are not running on the user's own computer (claude.ai, a cloud sandbox), the
command fails, or the user did not submit in time. Send the questions below as ONE message, then
stop and wait for the reply.

- Always ask in **English**, even if the user wrote in another language. (The language of the page
  itself is whatever the user asks for; default English.)
- Skip anything the user already answered in their prompt, and briefly confirm what you took from it.
- Send it as a normal chat message, so all color schemes and sections are visible at once.
- Mark your recommendation for this business with "(Recommended)" next to one color scheme and
  list the section numbers you would pick.
- If the user says "you decide", use your recommendations and continue.

Message to send:

> Before I build your landing page, I need three things.
>
> **1. Color scheme**
> I recommend choosing one of these ready-made schemes. They are tested for readability and will
> give you the best-looking page.
>
> | # | Color scheme | Main color | Accent | Works well for |
> |---|---|---|---|---|
> | 1 | Clean Blue | `#1A6EE0` | `#0F9D58` | software, agencies, corporate |
> | 2 | Builder Violet | `#7C3AED` | `#DB2777` | startups, creative, apps |
> | 3 | Local Green | `#039855` | `#F79009` | restaurants, shops, local business |
> | 4 | Commerce Teal | `#158884` | `#EA580C` | online stores |
> | 5 | Care Indigo | `#4F46E5` | `#E11D48` | clinics, education |
> | 6 | Beauty Rose | `#E11D53` | `#7C3AED` | salons, spas, fashion |
> | 7 | **Custom** | your color | your color | send your brand colors (hex codes or color names) |
>
> **2. Sections (choose up to 7)**
> The navigation bar and footer are added automatically.
>
> 1. Hero (headline and photos)
> 2. Services or products
> 3. Features grid
> 4. Why choose us
> 5. How it works
> 6. Gallery or portfolio
> 7. Pricing plans
> 8. Customer testimonials
> 9. Key numbers
> 10. Client logos
> 11. Special offers
> 12. FAQ
> 13. Contact or booking form
> 14. Closing call-to-action banner
> 15. Latest news
>
> **3. Your business**
> - Business name
> - What you do, and your city
> - Main goal of the page (calls, bookings, orders, sign-ups)
> - Services or products, with prices if you want them shown
> - Phone, WhatsApp, email, address
> - Real reviews, numbers or client names (skip if you have none)
>
> Reply like this: *"Color 3, sections 1, 2, 6, 8, 12, 13"* followed by your business details.

After the reply:
- More than 7 sections: say the limit is 7 and ask which to drop (suggest which). Never add extra
  content sections on your own.
- Neither 13 nor 14 chosen: the page buttons need a target, so ask to swap one section for it.
- Business name, what they do, or a contact method missing: ask once for just those. For anything
  else missing, leave that content out.
- Never invent proof: no fake stats, reviews, client logos or prices. If a chosen section needs
  proof the user does not have, say so and suggest another section.

Turn the answers into build options:

| Color choice | Option |
|---|---|
| 1 to 6 | `--palette clean-blue` / `builder-violet` / `local-green` / `commerce-teal` / `care-indigo` / `beauty-rose` |
| 7 custom | `--primary "#1C5A42" --accent "#C9A24B"` (turn color names into hex yourself; a very light main color is darkened so button text stays readable, so tell the user if that happens) |

| Section choice | Section id |
|---|---|
| 1 Hero | `hero-photo-mosaic` (places, people), `hero-slideshow` (hotels, travel, animated), `hero-orbit` (creative, animated), `hero-kinetic` (campaigns, bold), `hero-photo-strip` (hotels, premium, dark), `hero-split-mockup` (software), `hero-centered-media` (shops, food), `hero-search` (directories) |
| 2 Services or products | `cards-3up` |
| 3 Features grid | `cards-bento` |
| 4 Why choose us | `cards-values` |
| 5 How it works | `steps-numbered`, or `feature-scroll-scene` if they want it animated |
| 6 Gallery | `gallery-filter` |
| 7 Pricing | `pricing-tiers` |
| 8 Testimonials | `testimonials-carousel` |
| 9 Key numbers | `stats-band` |
| 10 Client logos | `logos-marquee` |
| 11 Special offers | `offers-picker` |
| 12 FAQ | `faq-accordion` |
| 13 Contact form | `lead-form` |
| 14 Closing banner | `cta-final` |
| 15 Latest news | `resources-updates` |

`--sections` is always `nav-sticky-tabs,<chosen ids, hero first, form or banner last>,footer-columns`.
If both 13 and 14 are chosen, use only `lead-form` and offer one other section instead.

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
  --out <project>/index.html \
  --palette <id> \
  --sections nav-sticky-tabs,<the user's chosen sections>,footer-columns
```
Always pass the user's color choice and sections from step 1. For custom colors, replace
`--palette <id>` with `--primary "#hex" --accent "#hex"`. The CLI rejects more than 7 sections
(nav, sub-nav and footer not counted).
Rules: `nav-sticky-tabs` (or another nav) first, a `footer` last. All primary CTAs link to `#start`
(the final CTA section).

### 5. Fill in the content (this is the real work)

**Use the templates exactly as built.** The page the user gets must look and move like the section
templates they picked:
- Change ONLY text, links, images/video inside `data-oxd-media` boxes, and form fields the user needs.
- Do NOT change a section's layout, grid, classes, order or animations, and do not replace it with
  your own design. Repeating or deleting one card/row to match the content is fine.
- Do NOT hand-write the page or rewrite the `<script>` and `<style>` from the template: they power
  the animations. Colors come only from `--palette` / `--primary` / `--accent`; never add new ones.
- Always start from `build`. If no template fits a request, say so instead of improvising.
- Before finishing, compare each section with its file in `data/sections/` and undo any layout drift.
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

## Motion
Built into `templates/base.html`, all disabled under prefers-reduced-motion:
- Scroll reveal and card hover lift on every page (automatic).
- `data-oxd-count` on a number makes it count up (used in `stats-band`).
- `data-oxd-autoplay="5000"` + a Pause button auto-advances `hero-slideshow` and `feature-accordion-media`.
- `hero-orbit`: photos travel an ellipse around the headline; one word in the headline changes.
- `hero-kinetic`: giant words change over a full photo (`data-oxd-words="one|two|three"`).
- `hero-photo-strip`, `logos-marquee`: continuously moving strips.
- `feature-scroll-scene`: a sticky stage whose background and screen change as the visitor scrolls.
- Anything that moves by itself has a Pause button: keep it.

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

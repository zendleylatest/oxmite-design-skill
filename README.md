# oxmite-design-skill

Oxmite's own landing-page design library + Claude skill.

It works like "UI UX Pro Max", but the knowledge is **ours**: our patterns, palettes, font pairings
and Tailwind section templates. Claude (or any developer) searches it, picks a design system and
assembles a page — so every page comes out in the Oxmite house style.

No model training is involved. "Training" = adding your designs to `data/`. The more finished
pages you ingest, the better and more "Oxmite" the output gets.

## Quick start

```bash
node -v                                   # needs Node 18+
node bin/oxmite-design.js system "bakery landing page lahore"
node bin/oxmite-design.js build  "bakery landing page" --brand "Sweet Crumbs" --out out/index.html
node scripts/validate.js out/index.html --allow-placeholders
```

Optional global command: `npm link` → then just `oxmite-design system "..."`.

## Commands

| Command | What it does |
|---|---|
| `oxmite-design search "<query>" [--type hero] [-n 5] [--json]` | Search sections, patterns, palettes, fonts, industries |
| `oxmite-design system "<query>" [--json]` | Recommended design system: palette, fonts, CTAs, section order, principles, checklist |
| `oxmite-design build "<query>" --brand "Name" --out file.html` | Assemble a full Tailwind page. Override with `--sections`, `--palette`, `--fonts`, `--title`, `--description` |
| `oxmite-design list sections\|palettes\|fonts\|industries\|patterns` | List the library |
| `node scripts/ingest.js page.html --prefix name --tags "a,b"` | Add sections from a finished Oxmite page to the library |
| `node scripts/validate.js page.html` | Check a page against `data/rules.json` (exit 1 on critical issues) |

## Repo layout

```
SKILL.md                     instructions Claude follows
bin/oxmite-design.js         CLI (search / system / build / list)
scripts/ingest.js            your finished pages → library sections
scripts/validate.js          rule checks (H1, headings, alt, labels, SEO, placeholders…)
templates/base.html          page shell: meta/SEO, fonts, Tailwind config, shared JS runtime
data/
  patterns.json              page patterns + design principles (from our reference studies)
  industries.json            industry → pattern, palette, fonts, CTA labels, section order
  palettes.json              brand palettes (Tailwind 50–950 scales)
  typography.json            font pairings (Google Fonts, open-source only)
  rules.json                 quality checklist + spacing/type tokens
  sections/index.json        section catalog (id, type, tags, notes)
  sections/*.html            the Tailwind section templates
examples/                    generated demo pages
examples/screenshots/        desktop + mobile screenshots of the demos, and reference-vs-ours comparisons
examples/references/         screenshots of the 3 reference pages we studied (pattern study only)
```

## How to "train" it on more designs

### A. Your own finished pages (best source)
1. Optionally mark sections in the page: `<!-- oxd:section id=hero-builder type=hero tags=split|mockup -->`
   (without markers, every top-level `<header>`, `<section>`, `<footer>` is taken and its type guessed).
2. `node scripts/ingest.js path/to/page.html --prefix clientname --tags "salon,rose"`
3. Review `data/sections/index.json`: fix any wrong `type`, improve the `notes` and `tags`.
4. Add a new palette / font pairing if the page introduced one.
5. If it represents a new industry, add an entry to `data/industries.json` with its section order.
6. Commit. 

### B. Reference sites you admire (e.g. big product-platform pages)
Study them for **patterns**, not code:
1. Write what you notice (section order, layout, CTA style, interactions) as principles in
   `data/patterns.json`.
2. Build an **original** Tailwind section that follows the pattern in `data/sections/`, add it to
   `index.json` with `"source": "pattern-study"`.
3. Never copy their HTML/CSS, text, logos, images or proprietary fonts. That keeps every client
   page legally yours.

## Using it as a Claude skill

- **Claude Code:** put this folder at `.claude/skills/oxmite-design/` in a project (or `~/.claude/skills/`
  for all projects). Claude reads `SKILL.md` and runs the CLI itself.
- **claude.ai:** zip the folder (SKILL.md at the top level) and add it as a skill, if your plan /
  organization allows custom skills.
- **Team:** keep it in a private GitHub repo; everyone pulls the same library.

## Production CSS

The built pages load Tailwind from the CDN for quick previews. For a live site, compile it:

```bash
npm i -D tailwindcss@3
npx tailwindcss init
# tailwind.config.js → content: ["./index.html"], and copy the theme.extend block from the page
echo '@tailwind base; @tailwind components; @tailwind utilities;' > input.css
npx tailwindcss -i input.css -o styles.css --minify
```
Then replace the CDN `<script>` + inline config with `<link rel="stylesheet" href="styles.css">`.

## Roadmap ideas
- `--variant` flag to pick between multiple templates of the same type automatically.
- Screenshot thumbnails per section (Playwright) for a visual catalog page.
- A Next.js export (`--format next`) that writes each section as a React component.

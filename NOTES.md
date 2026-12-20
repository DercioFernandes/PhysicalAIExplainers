# NOTES — Dercio's Explanation

## Goal
Portfolio-grade, Distill-style explainer series on robotics and robot learning by Dercio Fernandes.
This phase: base site only (structure, design, navigation, placeholder topic pages). No explainer content or demos yet.

## Audience
Robotics/ML engineers, recruiters and students. Reads long-form; values clarity and playable figures.

## Pages
- `/`: intro (placeholder), tag filter, topic cards (title, subtitle, difficulty, status, reading time).
- `/path/`: learning path, an SVG prerequisite graph plus an ordered list, both generated from frontmatter.
- `/topics/<id>/`: topic template (progress bar, sticky TOC, prerequisites box, sections, references, prev/next).
- `/about/`: placeholder, plus a link slot to the separate robot sim demo.
- `/topics/kitchen-sink/`: every component; `hidden: true`, `noindex`, not linked from anywhere.

## Visual direction
"Lab notebook": warm paper (#f7f4ee), near-black ink, a signal orange-red accent (#b8400e), and a deep teal secondary.
Dark mode uses warm graphite (#191714). Newsreader (variable serif, optical sizing) for prose, IBM Plex Sans for UI,
IBM Plex Mono for code and labels. Single text column of about 40rem, a right margin column for notes at 1200px and up,
wide figures that span text plus margin, and full-bleed figures.

## Stack decisions
- **Astro 7.3.8 + MDX + React islands.** Pinned to 7.3.8 because Astro ≥7.4.2 requires Node ≥22.23.4 and this
  machine has Node 22.14. CI uses Node 22 (latest). To upgrade: install a newer Node 22 LTS and bump astro,
  @astrojs/mdx and @astrojs/react together.
- **Markdown processor: `unified()`** (from `@astrojs/markdown-remark`) instead of Astro 7's default Sätteri,
  so remark-math and rehype-katex work. KaTeX renders at build time; there is no math JS on the client.
- **Plain CSS + tokens, not Tailwind** (a deliberate deviation from the workspace default). The editorial layout
  (break-out widths, floated margin notes, serif prose) is clearer as real CSS than as utility classes.
- **KaTeX pinned to 0.16.47**, the same version rehype-katex 7 bundles. KaTeX 0.19 renamed `.sizing` to
  `.katex-sizing`, so mixing versions made `$…$` subscripts render full size. Upgrade katex only together with rehype-katex.
- **`$$…$$` display math** is made keyboard-scrollable by a small inline rehype step in astro.config.mjs, and gets
  scroll-shadow edge hints in global.css.
- **Shiki dual themes** (github-light-high-contrast / github-dark-dimmed) through CSS variables (`defaultColor: false`).
  Comment-token colours are nudged in global.css to pass AA on the paper backgrounds.
- **Citations:** each topic's frontmatter lists `references`. The topic page puts them in `Astro.locals.references`
  before rendering the MDX; `<Ref id>` reads them to number citations. Numbers follow list order.
- **Hosting:** GitHub Pages through GitHub Actions (`withastro/action`), with base `/<repo name>` (currently `/PhysicalAIExplainers`), derived from the repo in the workflow.
  MuJoCo WASM runs single-threaded on Pages. Threaded builds need COOP/COEP; on Pages use `coi-serviceworker`,
  or move to Cloudflare Pages and use a `_headers` file.

## Verification log (2026-12-20)
- `npm run build` exits 0 (14 pages, 404 included). The only build warning is the intentional unknown `<Ref id="does-not-exist">` in the kitchen sink.
- Playwright over 13 routes × 360/768/1440 × light/dark: no horizontal overflow, no console errors or warnings, no failed requests.
- An independent QA pass (web-qa agent) reported 17 defects; all were fixed and re-verified (math sizing, header blur, Shiki contrast,
  tooltip Escape, figure legibility on mobile, equation scroll hints, card alignment, a11y names, 404 page, OG meta and more).

## Open questions / next steps
- Replace placeholder intro, about text and the sim demo URL (`src/site.config.ts`).
- Write explainers topic by topic.
- Add a default og:image / twitter:image (1200×630) and per-topic images later (a TODO is in BaseLayout).
- Optional: @astrojs/sitemap (needs a version that works with Astro 7.3).
- Author/title text in the Ref tooltip is static. If a topic ever has dozens of refs, consider a single shared tooltip element.

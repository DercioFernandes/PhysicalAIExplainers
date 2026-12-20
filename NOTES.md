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
- **Shiki dual themes** (github-light / github-dark-dimmed) through CSS variables (`defaultColor: false`).
- **Citations:** each topic's frontmatter lists `references`. The topic page puts them in `Astro.locals.references`
  before rendering the MDX; `<Ref id>` reads them to number citations. Numbers follow list order.
- **Hosting:** GitHub Pages through GitHub Actions (`withastro/action`), with base `/physical-ai-explainers`.
  MuJoCo WASM runs single-threaded on Pages. Threaded builds need COOP/COEP; on Pages use `coi-serviceworker`,
  or move to Cloudflare Pages and use a `_headers` file.

## Open questions / next steps
- Replace placeholder intro, about text and the sim demo URL (`src/site.config.ts`).
- Write explainers topic by topic.
- Add an OG image per topic later.

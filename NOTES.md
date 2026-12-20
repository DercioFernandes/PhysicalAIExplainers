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
"Calm studio" (redesign, 2026-12-20; full rules in `DESIGN.md`): Ciechanowski-like. Figtree Variable for everything,
JetBrains Mono for numbers in widgets and code. Big soft rounded canvases (`--surface-canvas`), almost no chrome: no
hairline rules, no bordered or dashed boxes, no uppercase mono eyebrows, no serif. Motion is spring-based and gentle
(view transitions between card and topic page, scroll reveal, gliding nav/TOC pills); everything respects
`prefers-reduced-motion`. Palette: navy #022B3A, teal #1F7A8C, sky #BFDBF7, mist #E1E5F2, white; dark uses #0A0A0A and
#221B1B. Note: the `--teal` token is actually a blue (#235c95 / #91c2f3); prose calls it "blue" and `--accent` "teal".
(The original "lab notebook" direction with Newsreader serif was replaced.)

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

## Math foundations track (added 2026-12-20)
- New `track` frontmatter field (`math` | `main`). The landing page groups cards into Stage 1 / Stage 2; the path graph tints math nodes.
- Four explainers written in full by agents and marked `status: draft` for the owner to review:
  Linear Algebra, Calculus & Gradients, Probability & Statistics, Optimization. Each has an interactive island in
  `src/components/islands/math/`. Worked numbers were recomputed by the writers.
- Claims the writers flagged for a human check: tf2 internals (quaternion storage), the CLIP cosine-similarity training
  description, PyTorch's ReLU'(0) = 0, the RT-2-style "256 action bins", CHOMP/TrajOpt smoothness costs, and the uncited
  robot-learning one-liners in Probability (TRPO KL, SAC max-entropy, DDPM ELBO). All are phrased cautiously.
- Known: on narrow screens a line can break between inline math and the punctuation after it.

## Theme (2026-12-20)
Owner palette. Light: #022B3A, #1F7A8C, #BFDBF7, #E1E5F2, #FFFFFF. Dark: #0A0A0A, #221B1B, #022B3A, #1F7A8C, #FFFFFF.
In-between shades are mixes, and every text pair was checked for AA. `--teal` (the secondary figure colour) is the sky hue
darkened (#235c95) or lightened (#91c2f3 in dark), so it stays distinct from the teal accent and the navy ink.

## Interactive redesign (2026-12-20)
- Widget kit: `src/components/islands/kit/` (springs, Stage, Handle, shapes, controls, Playground + live Explain
  sentence). Read its README before writing a playground. Every playground keeps the real value in state and draws from
  a spring twin.
- Math lessons rewritten kid-simple with 43 playgrounds (LA 11, Calculus 11, Probability 11, Optimization 10), each in
  `src/components/islands/math/<topic>/`. Every number quoted in prose was checked against the widget.
- QA pass (web-qa) found 18 items, no blockers, no math errors; all fixed except the ones listed below.
- Verified: build 0, 18 routes × 375/768/1440 × light/dark = 108 loads with zero overflow and zero console errors;
  playground screenshots reviewed per lesson.

## Open questions / next steps
- Owner review of the math lessons (all `status: draft`). Optimization's difficulty was set to beginner by its writer.
- Sim demo link is hidden while `links.simDemo` is empty in `src/site.config.ts`; set it to show the link everywhere.
- Section headings in lessons are still the template (Intro / Core idea / Interactive / Going deeper). Kept because the
  brief specified that scaffold; "Interactive" could get a real name per lesson.
- Tag list is long (23 tags, most used once); consider trimming.
- Kit candidates seen in several lessons: Poly, warped grid, seeded RNG, bars, clipping, compact (phone) ranges, a
  playback hook. Bold numbers inside Explain sentences render in sans (kit.css), by choice.
- Real touch dragging tested only via emulated touch in Chromium; Firefox/Safari untested.
- Replace placeholder intro, about text and the sim demo URL (`src/site.config.ts`).
- Write explainers topic by topic.
- Add a default og:image / twitter:image (1200×630) and per-topic images later (a TODO is in BaseLayout).
- Optional: @astrojs/sitemap (needs a version that works with Astro 7.3).
- Author/title text in the Ref tooltip is static. If a topic ever has dozens of refs, consider a single shared tooltip element.

# Dercio's Explanation

Interactive, Distill-style explainers on robotics and robot learning, by Dercio Fernandes.
Long-form pages that mix prose, math, code and live figures you can play with.

- **Stack:** [Astro](https://astro.build) 7 (static output) · MDX · React 19 islands · plain CSS with design tokens ·
  KaTeX at build time (remark-math + rehype-katex) · Shiki syntax highlighting (light and dark themes).
- **Hosting:** any static host. A GitHub Actions workflow deploys to GitHub Pages; Cloudflare Pages also works.
- **No backend.** Everything is pre-rendered HTML; interactive figures hydrate on demand.

## Requirements

- Node **>= 22.12** and npm.
- Astro is pinned to **7.3.8** because Astro >= 7.4.2 needs Node >= 22.23.4 (this machine has 22.14).
  To upgrade, install a newer Node 22 LTS, then bump `astro`, `@astrojs/mdx` and `@astrojs/react` together.
  See `NOTES.md` for this and other decisions.

## Run locally

```sh
npm install
npm run dev        # http://localhost:4321/PhysicalAIExplainers/
npm run build      # static site -> dist/
npm run preview    # serve dist/ locally
```

The site lives under the base path `/PhysicalAIExplainers/` (the GitHub Pages project URL), in dev too.
Set `BASE_PATH=/` to serve it from the root (see [Deploy](#deploy)).

## Project structure

```text
.github/workflows/deploy.yml   GitHub Pages deploy (build + publish on push to main)
astro.config.mjs               site/base URL, MDX, React, KaTeX, Shiki themes
public/                        static files served as-is (favicon, later .wasm / .onnx assets)
src/
  site.config.ts               site title, author, landing intro copy, external links
  content.config.ts            the topic frontmatter schema (Zod)
  content/topics/*.mdx         one file per explainer  <- you write here
  lib/topics.ts                helpers: getTopics(), labels, url() for base-aware links
  layouts/
    BaseLayout.astro           <html>, header, footer, theme bootstrap
    TopicLayout.astro          topic page: progress bar, TOC, prereqs, references, prev/next
  pages/
    index.astro                landing: intro, tag filter, topic cards
    path.astro                 learning path (graph + ordered list)
    about.astro                about page
    topics/[...slug].astro     renders every topic file
  components/
    content/                   Figure, Aside, Callout, InteractiveSlot, Math, Ref, References
    topic/                     topic-page parts: Toc, ProgressBar, PrereqBox, PrevNext, TopicHeader, ComingSoon
    site/                      header, footer, cards, badges, tag filter, learning-path graph
    islands/                   React components that run in the browser (DemoSlider, HeavyDemo, ...)
  styles/
    tokens.css                 colors, type scale, layout widths (light + dark)
    global.css                 base styles, .prose column, wide/full figures, margin notes
```

## Add a new topic

1. Copy an existing file in `src/content/topics/`, e.g. `ros2.mdx` → `world-models.mdx`.
   **The file name is the URL id**: `world-models.mdx` → `/topics/world-models/`.
2. Edit the frontmatter (reference below). Pick an `order`.
3. Run `npm run dev`. The topic appears on the landing page, in the learning path and in prev/next automatically.

Files whose name starts with `_` (e.g. `_scratch.mdx`) are ignored: use them for notes you don't want built.

### Frontmatter reference

| Field | Type | Default | What it does |
|---|---|---|---|
| `title` | string | **required** | Page `<h1>`, card title, graph label. |
| `subtitle` | string | `''` | One-liner under the title and on the card. Empty shows "Subtitle coming soon". |
| `status` | `planned` \| `draft` \| `published` | `planned` | Status badge. Anything but `published` shows the "coming soon / in draft" banner on the page. |
| `difficulty` | `beginner` \| `intermediate` \| `advanced` | `beginner` | Difficulty pips on cards, page header and prerequisite boxes. |
| `readingTime` | positive integer (minutes) | `10` | "25 min read" in the header and on cards. |
| `tags` | string[] | `[]` | Tag chips; drive the landing-page tag filter. Header tags link to `/?tag=<tag>`. |
| `prerequisites` | topic ids (file names, no extension) | `[]` | "Before you read" box and the edges of the learning-path graph. Each id must match an existing topic file. |
| `order` | number | **required** | Position in the suggested learning order (1 = first). Sorts cards, the path and prev/next. |
| `references` | list of `{ id, authors, title, venue?, year?, url?, note? }` | `[]` | Bibliography for `<Ref id>` and the References section. |
| `hidden` | boolean | `false` | Built and reachable by URL, but left out of cards, learning path, prev/next; gets `noindex`. |
| `updated` | date (`2026-12-20`) | none | Shows "Updated 20 Dec 2026" in the header. |

```yaml
---
title: Diffusion Policies
subtitle: 'Denoising your way to a robot action.'
status: draft
difficulty: advanced
readingTime: 30
tags: [robot-learning, generative-models]
prerequisites: [neural-networks, imitation-learning]
order: 5
updated: 2026-12-20
references:
  - id: chi2023diffusion
    authors: Chi, C. et al.
    title: 'Diffusion Policy: Visuomotor Policy Learning via Action Diffusion'
    venue: RSS
    year: 2023
    url: https://arxiv.org/abs/2303.04137
---
```

## How frontmatter drives the site

Everything below is generated from the frontmatter at build time. There is no second list to keep in sync.

- **Topic cards** (landing page): every non-hidden topic, sorted by `order`, showing title, subtitle, difficulty, status, reading time and tags.
- **Tag filter** (landing page): the union of all `tags`. Selecting a tag filters the cards and syncs `?tag=` in the URL, so filtered views are linkable.
- **Learning path** (`/path/`): nodes are topics in `order`; arrows go from each prerequisite to the topic that needs it. The ordered list below the graph shows the same data.
- **Prev / next** (bottom of each topic): the neighbours in `order` among non-hidden topics. Hidden topics get a single "Start the series" link instead.
- **Topic header and banner**: `status`, `difficulty`, `readingTime`, `tags`, `updated`.
- **"Before you read"** box: `prerequisites`, resolved to title + difficulty.

## Write an explainer page

Topic files are [MDX](https://mdxjs.com): Markdown plus JSX components. Write normal Markdown; drop in components where you need them.

### Section convention

Every page is scaffolded with the same sections. Keep them as `##` headings so they show in the table of contents:

```md
## Intro          what problem this solves and why a robot builder should care
## Core idea      the one idea to leave with, built up step by step
## Interactive    the main playable figure
## Going deeper   details, variants, failure modes, open problems
```

**References** is added automatically at the bottom from the frontmatter: don't write it as a section.
The sticky table of contents (left column on wide screens, a collapsible "Contents" box on smaller ones) lists
every `##` and `###` heading and highlights the one you're reading.

### Components (no imports needed)

The topic page passes these into every MDX file, so you can use them directly.

**`<Figure>`**: a captioned figure that can break out of the text column.

| Prop | Type | Default | |
|---|---|---|---|
| `width` | `text` \| `wide` \| `full` | `text` | `wide` spans text + margin column (>= 1200px); `full` spans the viewport. |
| `caption` | string | | Caption text (or use a `slot="caption"` element for rich captions). |
| `label` | string | | Lead-in such as "Figure 1". |
| `id` | string | | Anchor for linking (`#fig-loop`). |
| `minWidth` | CSS length | | Diagrams with small text: below this width the figure scrolls sideways inside itself instead of shrinking (e.g. `minWidth="740px"`). |

```mdx
<Figure width="wide" label="Figure 1" caption="The perception-action loop." id="fig-loop">
  <img src={import.meta.env.BASE_URL + 'figures/loop.svg'} alt="Sensors feed a policy that drives motors." />
</Figure>
```

**`<Aside>`**: a margin note. Put it *before* the paragraph it annotates. On wide screens it floats into the right margin; on small screens it sits inline as a subtle boxed note.

| Prop | Type | |
|---|---|---|
| `label` | string | Optional bold lead-in ("Why 1 kHz?"). |

```mdx
<Aside label="Why 1 kHz?">Torque loops run fast so the arm feels stiff.</Aside>
A position controller compares where the joint is with where it should be...
```

**`<Callout>`**: a highlighted block.

| Prop | Type | Default |
|---|---|---|
| `type` | `info` \| `warning` \| `key-idea` | `info` |
| `title` | string | "Note" / "Careful" / "Key idea" |

```mdx
<Callout type="key-idea">A policy is just a function from observations to actions.</Callout>
```

**`<InteractiveSlot>`**: the frame for a live figure: header, lazy-loading state and a mobile fallback. See [Interactive components](#build-and-embed-an-interactive-component).

| Prop | Type | Default | |
|---|---|---|---|
| `title` | string | **required** | Shown in the frame header and used as its accessible name. |
| `width` | `text` \| `wide` \| `full` | `wide` | Same as Figure. |
| `height` | number (px) \| CSS length | `420` | Minimum stage height, reserves space so the page doesn't jump. |
| `caption` | string | | Caption under the frame. |
| `fallbackSrc` / `fallbackAlt` | string | | Static image shown instead of the live figure on small screens (< 48em), with a "Load interactive anyway" button. Or pass a `slot="fallback"` element. |
| `id` | string | | Anchor. |

With no children it shows an "Interactive figure coming soon" placeholder.

**`<Math>`**: KaTeX, rendered at build time (no math JavaScript in the browser).

| Prop | Type | Default |
|---|---|---|
| `tex` | string | **required** |
| `display` | boolean | `false` |

Usually you'll just write math inline: `$\dot{x} = f(x, u)$` and display math with `$$ ... $$` on their own lines.
Use `<Math>` when you need math inside another component's props or JSX. For backslash-heavy TeX in an attribute,
use a raw string: `<Math tex={String.raw`\frac{a}{b}`} display />`.

**`<Ref>`**: a numbered citation.

| Prop | Type | |
|---|---|---|
| `id` | string | Must match an `id` in the frontmatter `references`. |

```mdx
Diffusion models can represent multimodal action distributions <Ref id="chi2023diffusion" />.
```

The number is the entry's position in the frontmatter list. Hovering or focusing it shows the reference; it links to the
entry in the References section, which links back. Unknown ids render `[?]` and log a warning at build time.

### Code

Fenced code blocks are highlighted by Shiki and follow light/dark mode:

````md
```python
action = policy(observation)
```
````

### The living style guide

`/topics/kitchen-sink/` (`src/content/topics/kitchen-sink.mdx`) uses every component and every Markdown element.
It's `hidden: true`, so it's built but not linked anywhere and not indexed. Check it after changing styles.

## Build and embed an interactive component

Interactive figures are React components ("islands"). The page ships as plain HTML; an island's JavaScript only
downloads when it is needed.

**Use the widget kit** in `src/components/islands/kit/` (read its `README.md`): springs, a `Stage` with world
coordinates, draggable `Handle`s (mouse, touch, keyboard), shapes, sliders/toggles, and `Playground` with a live
Explain sentence. The math lessons in `src/components/islands/math/<topic>/` are worked examples, and `DESIGN.md`
holds the visual rules.

1. Create the component in `src/components/islands/`, e.g. `Pendulum.tsx`. Read colors from CSS variables
   (`var(--accent)`, `var(--ink)`, ...) so it follows light and dark mode for free. See `DemoSlider.tsx`.
2. Import it in the topic file (imports go right after the frontmatter) and wrap it in `<InteractiveSlot>`:

```mdx
import Pendulum from '../../components/islands/Pendulum.tsx';

## Interactive

<InteractiveSlot title="A damped pendulum" height={360} caption="Drag the bob, then let go."
                 fallbackSrc={import.meta.env.BASE_URL + 'figures/pendulum.png'} fallbackAlt="A pendulum swinging.">
  <Pendulum client:visible damping={0.1} />
</InteractiveSlot>
```

**Pick the client directive deliberately:**

- `client:visible` (default choice): hydrates when the figure scrolls near the viewport. Text above it stays fast.
- `client:only="react"`: skip server rendering. Use for code that touches `window`, WebGL or WASM at import time.
- Never use `client:load` for a heavy figure.

On phones, if you give a fallback, the live stage stays `display: none` until the reader taps "Load interactive anyway",
so `client:visible` islands there download nothing.

### Heavy dependencies (three.js, MuJoCo, ONNX)

Keep heavy libraries **out of the island's static imports**. The island itself is a small shell; the heavy code
is loaded with a dynamic `import()` when the reader clicks "Start". Vite splits it into its own chunk.
`src/components/islands/HeavyDemo.tsx` is the template:

```tsx
async function start() {
  setPhase('loading');
  const { startSim } = await import('./heavy/mySim');   // separate chunk, fetched on click
  stopRef.current = startSim(canvasRef.current!, { reducedMotion });
  setPhase('running');
}
```

Copy it, replace `./heavy/fakeSim` with your module, and keep the `startSim(canvas, opts) -> stop()` contract so the
island can clean up on unmount. Respect `prefers-reduced-motion` (draw a still frame instead of animating).

### three.js

```sh
npm i three @react-three/fiber @react-three/drei
npm i -D @types/three
```

Put the `<Canvas>` scene in its own component (e.g. `islands/heavy/ArmScene.tsx`) and load it lazily from the
island (`React.lazy(() => import('./heavy/ArmScene'))` behind a Start button), or embed it with
`client:only="react"` when it should start on its own. Pin the versions after installing.

### MuJoCo WASM and ONNX Runtime Web

- **Assets:** put `.wasm`, `.onnx` and MJCF/XML model files in `public/` (e.g. `public/sim/`, `public/models/`).
  They are served as-is. Always build their URLs with the base path, because the site lives under
  `/PhysicalAIExplainers/` on GitHub Pages:

  ```ts
  const modelUrl = `${import.meta.env.BASE_URL}models/policy.onnx`;
  ```

- **MuJoCo:** use a WebAssembly build of MuJoCo (the official bindings or a community build such as
  `mujoco_wasm`), loaded with dynamic `import()` from the heavy module. Fetch the MJCF and write it into the
  module's virtual filesystem before creating the model.

- **ONNX Runtime Web** (`npm i onnxruntime-web`):

  ```ts
  const ort = await import('onnxruntime-web/webgpu');      // WebGPU build; plain 'onnxruntime-web' for wasm only
  ort.env.wasm.wasmPaths = `${import.meta.env.BASE_URL}ort/`; // if you self-host the ort .wasm files in public/ort/
  const session = await ort.InferenceSession.create(modelUrl, {
    executionProviders: ['webgpu', 'wasm'],               // try the GPU, fall back to CPU
  });
  ```

  Small policies (an MLP on a few dozen observations) are usually fastest on the `wasm` provider; WebGPU pays off for
  bigger models (vision encoders).

- **Threads.** Multi-threaded WASM (MuJoCo threaded builds, ORT `env.wasm.numThreads > 1`) needs
  `SharedArrayBuffer`, which needs the page to be *cross-origin isolated* (COOP/COEP headers).
  Single-threaded builds work everywhere, including GitHub Pages, with no setup.
  - **GitHub Pages** can't set response headers. Add [`coi-serviceworker`](https://github.com/gzuidhof/coi-serviceworker):
    copy `coi-serviceworker.min.js` into `public/` and load it first in the page head
    (`<script is:inline src={url('/coi-serviceworker.min.js')}></script>` via BaseLayout's `head` slot). It reloads the
    page once on the first visit to turn isolation on.
  - **Cloudflare Pages:** add `public/_headers`:

    ```text
    /*
      Cross-Origin-Opener-Policy: same-origin
      Cross-Origin-Embedder-Policy: require-corp
    ```

  Check `self.crossOriginIsolated` in the browser to confirm, and fall back to one thread when it's `false`.
  Note that COEP blocks cross-origin images/scripts that don't send CORS or CORP headers, so self-host assets.

## Deploy

### GitHub Pages (configured)

1. Create a GitHub repo (any name; the workflow derives the base path from it, currently `PhysicalAIExplainers`) and push this project to its `main` branch.
2. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml` (or run it by hand from the Actions tab). The site goes live
   at `https://derciofernandes.github.io/PhysicalAIExplainers/`.

The workflow sets `SITE_URL` and `BASE_PATH`, which `astro.config.mjs` reads:

- Different repo name → `BASE_PATH: /<repo-name>`.
- Custom domain or a `<user>.github.io` repo → `SITE_URL: https://your-domain`, `BASE_PATH: /`,
  plus `public/CNAME` with the domain for a custom domain.

Commit `package-lock.json`: the Astro action uses it to pick npm.

### Cloudflare Pages (alternative)

Connect the repo in the Cloudflare dashboard (Workers & Pages → Create → Pages → Connect to Git):
build command `npm run build`, output directory `dist`, environment variables `NODE_VERSION=22`,
`BASE_PATH=/`, `SITE_URL=https://<project>.pages.dev`. Then delete the GitHub workflow. Cloudflare reads
`public/_headers`, which you need for threaded WASM (see above).

## Theming and site copy

- **Colors, fonts, type scale, column widths:** `src/styles/tokens.css`. Light values are on `:root`, dark values on
  `[data-theme='dark']`. Components only use these variables, so changing a token restyles both modes.
  Layout widths (`--measure`, `--margin-col`, `--toc-col`, `--col-gap`) are tokens too.
- **Theme toggle:** follows the OS preference until the reader picks one; the choice is saved in `localStorage`.
- **Site title, author, landing intro, GitHub, portfolio and sim demo links:** `src/site.config.ts`. While
  `links.simDemo` is an empty string, every sim demo link (header, footer, about card) is hidden.
- **About page:** `src/pages/about.astro`.

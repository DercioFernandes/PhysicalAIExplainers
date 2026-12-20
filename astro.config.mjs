// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// Deploy target. For a GitHub Pages project site the base is "/<repo-name>".
// Override in CI with SITE_URL / BASE_PATH (see .github/workflows/deploy.yml).
const site = process.env.SITE_URL ?? 'https://derciofernandes.github.io';
const base = process.env.BASE_PATH ?? '/physical-ai-explainers';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  integrations: [mdx(), react()],
  markdown: {
    // unified (remark/rehype) pipeline instead of the default Sätteri, so we can use
    // remark-math + rehype-katex for build-time KaTeX.
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, { strict: false }]],
    }),
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark-dimmed' },
      defaultColor: false,
      wrap: false,
    },
  },
});

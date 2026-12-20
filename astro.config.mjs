// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// Deploy target. For a GitHub Pages project site the base is "/<repo-name>".
// Override in CI with SITE_URL / BASE_PATH (see .github/workflows/deploy.yml).
/** Make KaTeX display blocks keyboard-scrollable (long equations overflow on phones). */
function rehypeScrollableMath() {
  const walk = (node) => {
    const cls = node.properties?.className;
    if (node.tagName === 'span' && Array.isArray(cls) && cls.includes('katex-display')) {
      Object.assign(node.properties, { tabIndex: 0, role: 'group', ariaLabel: 'Scrollable equation' });
    }
    node.children?.forEach(walk);
  };
  return (tree) => walk(tree);
}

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
      rehypePlugins: [[rehypeKatex, { strict: false }], rehypeScrollableMath],
    }),
    shikiConfig: {
      themes: { light: 'github-light-high-contrast', dark: 'github-dark-dimmed' },
      defaultColor: false,
      wrap: false,
    },
  },
});

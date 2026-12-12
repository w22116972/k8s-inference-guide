// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

// BASE_PATH lets the static build live under a sub-path (GitHub Pages project site:
// /k8s-inference-guide/). Defaults to root for local dev.
const base = process.env.BASE_PATH || '/';
const site = process.env.SITE_URL || undefined;

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  integrations: [mdx()],
  // Mermaid is one large lazy-loaded chunk (only fetched on pages with diagrams).
  vite: { build: { chunkSizeWarningLimit: 4096 } },
  markdown: {
    // Mermaid code fences stay as plain <pre><code class="language-mermaid"> and are rendered in the browser.
    syntaxHighlight: { type: 'shiki', excludeLangs: ['mermaid'] },
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false },
  },
});

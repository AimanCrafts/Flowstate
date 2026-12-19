import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages cannot send custom headers, so production builds also carry the policy from
// vercel.json in a <meta> tag. Browsers ignore frame-ancestors there, so it is left out.
function cspMetaTag() {
  return {
    name: 'csp-meta-tag',
    apply: 'build',
    transformIndexHtml() {
      const { headers } = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url)));
      const policy = headers
        .flatMap((rule) => rule.headers)
        .find((header) => header.key === 'Content-Security-Policy').value;
      const content = policy
        .split('; ')
        .filter((directive) => !directive.startsWith('frame-ancestors'))
        .join('; ');
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), cspMetaTag()],
  test: {
    include: ['tests/**/*.test.js'],
    // The default pool fails on Windows when the terminal's path has a lower-case drive letter.
    pool: 'vmThreads',
  },
});

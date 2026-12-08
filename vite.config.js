/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * Versão 4.1: o cache do service worker troca sozinho a cada build. A marca sai dos nomes dos
 * arquivos gerados (que já levam o hash do conteúdo): build igual, cache igual; build novo, o
 * aparelho baixa a versão nova e limpa a antiga, sem depender de lembrar de trocar à mão.
 */
function swCacheStamp() {
  let names = [];
  return {
    name: 'buxaria-sw-cache-stamp',
    apply: 'build',
    generateBundle(_options, bundle) {
      names = Object.keys(bundle).sort();
    },
    writeBundle(options) {
      const file = join(options.dir ?? 'dist', 'sw.js');
      if (!existsSync(file)) return;
      const stamp = createHash('sha1').update(names.join('\n')).digest('hex').slice(0, 10);
      const src = readFileSync(file, 'utf8');
      writeFileSync(file, src.replace(/const CACHE_VERSION = '([^']+)';/, (_m, v) => `const CACHE_VERSION = '${v}-${stamp}';`));
    },
  };
}

// base relativa: o build funciona na raiz de um domínio ou numa subpasta (ex.: GitHub Pages)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), swCacheStamp()],
  server: { host: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{js,jsx}'],
  },
});

/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

/**
 * GitHub Pages 用の SPA 対策。
 * 画面遷移は Hash ルーティング(/#/measure など)なので通常は 404 にならないが、
 * 直接 /measure のような URL を開かれた場合に備え、404.html から
 * `<base>#/measure` へリダイレクトする。
 */
function spaFallback(base: string): Plugin {
  return {
    name: 'voice-match:spa-404-fallback',
    apply: 'build',
    generateBundle() {
      const html = `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Voice Match</title>
    <script>
      (function () {
        var base = ${JSON.stringify(base)};
        var path = location.pathname;
        var rest = path.indexOf(base) === 0 ? path.slice(base.length) : '';
        var target = base + '#/' + rest.replace(/^\\/+|\\/+$/g, '') + location.search;
        location.replace(target);
      })();
    </script>
  </head>
  <body>リダイレクトしています…</body>
</html>
`
      this.emitFile({ type: 'asset', fileName: '404.html', source: html })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(() => {
  // GitHub Pages(プロジェクトサイト)では `/<リポジトリ名>/` になる。
  // CI では VITE_BASE を渡す。ローカル開発や独自ドメインでは '/'。
  const rawBase = process.env.VITE_BASE ?? '/'
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`

  return {
    base,
    plugins: [react(), tailwindcss(), spaFallback(base)],
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})

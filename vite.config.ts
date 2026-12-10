import tailwindcss from '@tailwindcss/vite';
import legacy from '@vitejs/plugin-legacy';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const BUILD_VERSION = `kmu-${Date.now()}`;

/**
 * Unwraps modern CSS at-rules (@layer, @property, @supports color-mix / @supports hyphens)
 * and rewrites oklab gradients + 4/8-digit alpha hex colors to universal rgba() + px breakpoints
 * so the UI looks identical across ALL mobile browsers (Chrome, Opera Mini, Phoenix, UC,
 * Samsung Internet, Safari, Firefox, and built-in Android WebViews).
 */
function transformCssForAllBrowsers(rawCss: string): string {
  // Helper: transform balanced block occurrences for a matching at-rule header regex
  const transformAtRule = (
    input: string,
    headerRegex: RegExp,
    mode: 'unwrap' | 'strip'
  ): string => {
    let out = '';
    let i = 0;
    while (i < input.length) {
      headerRegex.lastIndex = i;
      const m = headerRegex.exec(input);
      if (!m) {
        out += input.slice(i);
        break;
      }
      out += input.slice(i, m.index);
      const braceStart = m.index + m[0].length - 1; // points to '{'
      let depth = 1;
      let j = braceStart + 1;
      while (j < input.length && depth > 0) {
        const ch = input[j];
        if (ch === '"' || ch === "'") {
          const quote = ch;
          j++;
          while (j < input.length && input[j] !== quote) {
            if (input[j] === '\\') j++;
            j++;
          }
        } else if (ch === '{') {
          depth++;
        } else if (ch === '}') {
          depth--;
        }
        j++;
      }
      const inner = input.slice(braceStart + 1, j - 1);
      if (mode === 'unwrap') {
        out += inner;
      }
      i = j;
    }
    return out;
  };

  let css = rawCss;

  // 1. Strip @property blocks & @supports (color:color-mix(...)) blocks
  css = transformAtRule(css, /@property\s+--[A-Za-z0-9_-]+\s*\{/g, 'strip');
  css = transformAtRule(css, /@supports\s*\(color:\s*color-mix\([^)]*\)\)\s*\{/g, 'strip');
  // Fallback in case nested parens in color-mix
  css = transformAtRule(css, /@supports\s*\(color:\s*color-mix\([\s\S]*?\)\)\s*\{/g, 'strip');

  // 2. Unwrap the @supports (((-webkit-hyphens:none))...) property fallback so --tw-* vars work everywhere
  css = transformAtRule(
    css,
    /@supports\s*\(\(\(-webkit-hyphens:\s*none\)\)[\s\S]*?\{/g,
    'unwrap'
  );

  // 3. Remove bare `@layer a, b, c;` declarations and unwrap `@layer name { ... }` cleanly
  css = css.replace(/@layer\s+[A-Za-z0-9_,\s-]+;/g, '');
  let prevLen = -1;
  while (prevLen !== css.length) {
    prevLen = css.length;
    css = transformAtRule(css, /@layer\s+[A-Za-z0-9_-]+\s*\{/g, 'unwrap');
  }

  // 4. Convert gradient color-interpolation hints (`in oklab`, `in oklch`) to standard sRGB
  css = css.replace(/\s+in\s+(?:oklab|oklch)\b/g, '');

  // 5. Convert 8-digit (#RRGGBBAA) & 4-digit (#RGBA) alpha hex colors to universal rgba()
  css = css.replace(/#([0-9a-fA-F]{8})\b/g, (_, hex: string) => {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const a = +(parseInt(hex.slice(6, 8), 16) / 255).toFixed(3);
    return `rgba(${r},${g},${b},${a})`;
  });
  css = css.replace(/#([0-9a-fA-F]{4})\b/g, (_, hex: string) => {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    const a = +(parseInt(hex[3] + hex[3], 16) / 255).toFixed(3);
    return `rgba(${r},${g},${b},${a})`;
  });

  // 6. Standardize rem breakpoints -> px so custom browser font scaling never breaks mobile layout
  const remToPx: Record<string, string> = {
    '24rem': '384px',
    '40rem': '640px',
    '48rem': '768px',
    '64rem': '1024px',
    '80rem': '1280px',
    '96rem': '1536px',
  };
  css = css.replace(/@media\s*\(min-width:\s*(24rem|40rem|48rem|64rem|80rem|96rem)\)/g, (_, rem: string) => {
    return `@media (min-width:${remToPx[rem] || rem})`;
  });

  // 7. Unwrap :where() on Tailwind space-y/space-x helpers for Chrome <88 / Opera Mini / Safari <14
  css = css.replace(/:where\((\.space-[xy]-[^)]+)\)/g, '$1');

  // 8. Vendor prefix backdrop-filter & provide overflow-x:hidden fallback before clip
  css = css.replace(/backdrop-filter:\s*([^;}{]+)/g, '-webkit-backdrop-filter:$1;backdrop-filter:$1');
  css = css.replace(/overflow-x:\s*clip/g, 'overflow-x:hidden;overflow-x:clip');

  return css;
}

function universalCssCompatPlugin() {
  return {
    name: 'kmu-universal-css-compat',
    enforce: 'post' as const,
    transform(code: string, id: string) {
      if (id.split('?')[0].endsWith('.css')) {
        const prefix = 'const __vite__css = ';
        const idx = code.indexOf(prefix);
        if (idx !== -1) {
          const lineEnd = code.indexOf('\n', idx);
          const rawJson = (lineEnd === -1 ? code.slice(idx + prefix.length) : code.slice(idx + prefix.length, lineEnd)).trim();
          try {
            const parsed = JSON.parse(rawJson.replace(/;$/, ''));
            if (typeof parsed === 'string') {
              const compat = transformCssForAllBrowsers(parsed);
              const suffix = rawJson.endsWith(';') ? ';' : '';
              const next = code.slice(0, idx + prefix.length) + JSON.stringify(compat) + suffix + (lineEnd === -1 ? '' : code.slice(lineEnd));
              return { code: next, map: null };
            }
          } catch {
            // fallback untouched
          }
        }
      }
      return null;
    },
    generateBundle(_options: unknown, bundle: Record<string, { type: string; source?: string | Uint8Array }>) {
      for (const fileName of Object.keys(bundle)) {
        const chunk = bundle[fileName];
        if (fileName.endsWith('.css') && chunk.type === 'asset' && typeof chunk.source === 'string') {
          chunk.source = transformCssForAllBrowsers(chunk.source);
        }
      }
    },
  };
}

function emitBuildVersionPlugin() {
  return {
    name: 'emit-build-version',
    closeBundle() {
      let apkSizeBytes = 525700;
      try {
        const apkPath = path.resolve(process.cwd(), 'public', 'KumpiMarketUganda.apk');
        if (fs.existsSync(apkPath)) {
          apkSizeBytes = fs.statSync(apkPath).size;
        }
      } catch {
        // fallback
      }
      const payload = JSON.stringify({
        version: BUILD_VERSION,
        apkVersion: '3.4.4',
        apkVersionCode: 19,
        apkGoogleAuth: true,
        apkUrl: '/KumpiMarketUganda.apk',
        apkSizeBytes,
        builtAt: new Date().toISOString(),
      });
      try {
        const distDir = path.resolve(process.cwd(), 'dist');
        if (fs.existsSync(distDir)) {
          fs.writeFileSync(path.join(distDir, 'version.json'), payload, 'utf8');
        }
        fs.writeFileSync(path.resolve(process.cwd(), 'public', 'version.json'), payload, 'utf8');
      } catch {
        // non-fatal during build
      }
    },
  };
}

export default defineConfig(() => {
  return {
    define: {
      __APP_BUILD_VERSION__: JSON.stringify(BUILD_VERSION),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'patch-modern-browser-check',
        transformIndexHtml(html: string) {
          return html.replace(
            /import\s*['"]data:text\/javascript[^'"]*import\.meta\.resolve[^'"]*['"]/g,
            "import'data:text/javascript,window.__vite_is_modern_browser=true'"
          );
        }
      },
      universalCssCompatPlugin(),
      ...(process.env.BUILD_LEGACY === 'true'
        ? [
            legacy({
              targets: ['defaults', 'chrome >= 60', 'android >= 6', 'ios >= 12', 'safari >= 12'],
              renderModernChunks: false,
            }),
          ]
        : []),
      emitBuildVersionPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        devOptions: {
          enabled: false,
        },
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          id: '/',
          name: 'Kumpi Market Uganda',
          short_name: 'Kumpi Market',
          description: 'Kumpi Market Uganda - Buy & Sell across Uganda. Connect buyers directly with sellers.',
          theme_color: '#ea580c',
          background_color: '#e9eef4',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          categories: ['shopping', 'business'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 1.5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,ico,woff,woff2}', 'brand-emblem.png', 'pwa-*.png', 'apple-touch-icon.png'],
          globIgnores: ['**/KumpiMarketUganda.apk', '**/kumpi-market.apk', '**/*.apk', '**/assets/aistudio/**', '**/assets/images/**'],
          navigateFallback: undefined,
          runtimeCaching: [
            {
              urlPattern: ({ request }: { request: Request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'html-pages-cache',
                networkTimeoutSeconds: 3,
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /\.(?:png|jpg|jpeg|svg|webp|gif|ico)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'app-images-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 30 * 24 * 60 * 60,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      target: ['es2020', 'chrome67', 'safari14', 'firefox68', 'edge79'],
      cssTarget: ['chrome60', 'safari12', 'firefox60', 'edge79'],
      sourcemap: false,
      minify: 'esbuild' as const,
      cssMinify: true,
      assetsInlineLimit: 4096,
      chunkSizeWarningLimit: 800,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('firebase')) {
                return 'vendor-firebase';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-lucide';
              }
              if (
                id.includes('/react/') ||
                id.includes('/react-dom/') ||
                id.includes('/scheduler/') ||
                id.endsWith('/react') ||
                id.endsWith('/react-dom')
              ) {
                return 'vendor-react';
              }
              return 'vendor-libs';
            }
          },
        },
      },
    },
  };
});

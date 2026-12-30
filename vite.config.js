import path from 'node:path';
import preact from '@preact/preset-vite';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { ViteMinifyPlugin } from 'vite-plugin-minify';
import { VitePWA } from 'vite-plugin-pwa';
import svgr from 'vite-plugin-svgr';
import { pageStructuredData, serializeStructuredData } from './src/lib/pageStructuredData.ts';

const cloudflareConfigFiles = ['**/_redirects', '**/_headers', '**/_routes.json'];

const onlineOnlyFiles = [
  '**/ableton.jpg',
  '**/bitwig.jpg',
  '**/reaper.jpg',
  '**/shadowbox.png',
  '**/ms-icon-*.png',
  '**/browserconfig.xml',
  '**/robots.txt',
  '**/sitemap.xml',
  '**/404.html',
];

const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [
    {
      name: 'page-structured-data',
      transformIndexHtml() {
        return [
          {
            tag: 'script',
            attrs: { id: 'page-structured-data', type: 'application/ld+json' },
            children: serializeStructuredData(pageStructuredData['/']),
            injectTo: 'head',
          },
        ];
      },
    },
    {
      name: 'strip-analytics-without-id',
      transformIndexHtml: {
        order: 'pre',
        handler: (html, { server }) =>
          server || process.env.VITE_GA_ID || base === '/'
            ? html
            : html.replace(
                /<script async src="https:\/\/www\.googletagmanager[\s\S]*?<\/script>\s*<script>[\s\S]*?<\/script>/,
                '',
              ),
      },
    },
    tailwindcss(),
    preact(),
    svgr(),
    ViteMinifyPlugin({}),
    VitePWA({
      registerType: 'prompt',
      // devOptions: {
      //   enabled: true,
      // },
      workbox: {
        globPatterns: ['**/*'],
        globIgnores: ['**/node_modules/**/*', ...cloudflareConfigFiles, ...onlineOnlyFiles],
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 1024 * 1024 * 10,
      },
      includeAssets: [],
      includeManifestIcons: false,
      manifest: {
        name: 'Shadowbox',
        short_name: 'Shadowbox',
        id: base,
        description: 'Edit and export your EP-133 projects',
        theme_color: '#ffffff',
        background_color: '#f1f2f2',
        categories: ['music'],
        scope: base,
        start_url: base,
        display: 'standalone',
        icons: [
          {
            src: 'android-icon-36x36.png',
            sizes: '36x36',
            type: 'image/png',
          },
          {
            src: 'android-icon-48x48.png',
            sizes: '48x48',
            type: 'image/png',
          },
          {
            src: 'android-icon-72x72.png',
            sizes: '72x72',
            type: 'image/png',
          },
          {
            src: 'android-icon-96x96.png',
            sizes: '96x96',
            type: 'image/png',
          },
          {
            src: 'android-icon-144x144.png',
            sizes: '144x144',
            type: 'image/png',
          },
          {
            src: 'android-icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icon-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        screenshots: [
          {
            src: 'shadowbox.png',
            sizes: '1280x850',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Pad editor',
          },
        ],
      },
    }),
    sentryVitePlugin({
      org: 'private-developer-d9',
      project: 'ep133-to-daw',
      telemetry: false,
    }),
  ],
  build: {
    outDir: 'dist',
    sourcemap: true,
    rolldownOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('xmlbuilder2')) {
            return 'xmlbuilder2';
          }
        },
      },
    },
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.jsx', '.js'],
    alias: {
      '~': path.resolve('./src'),

      react: 'preact/compat',
      'react-dom': 'preact/compat',
      'react/jsx-runtime': 'preact/jsx-runtime',
    },
  },
});

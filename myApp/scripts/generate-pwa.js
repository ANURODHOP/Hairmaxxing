const fs = require('fs');
const path = require('path');
const { generateSW } = require('workbox-build');

async function buildPwa() {
  const appRoot = path.resolve(__dirname, '..');
  const distDir = path.join(appRoot, 'dist');
  const iconSrc = path.join(appRoot, 'assets', 'images', 'icon.png');

  if (!fs.existsSync(distDir)) {
    throw new Error(`dist directory not found at ${distDir}. Run "expo export --platform web" first.`);
  }

  if (fs.existsSync(iconSrc)) {
    fs.copyFileSync(iconSrc, path.join(distDir, 'icon-192.png'));
    fs.copyFileSync(iconSrc, path.join(distDir, 'icon-512.png'));
  }

  const manifest = {
    name: 'HairMaxxing',
    short_name: 'HairMaxxing',
    description: 'AI-powered hair analysis, daily routine tracking, and 90-day transformation roadmap.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#000000',
    theme_color: '#0a0a0f',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      },
    ],
  };

  fs.writeFileSync(
    path.join(distDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf-8',
  );

  const { count, size } = await generateSW({
    globDirectory: distDir,
    globPatterns: ['**/*.{html,js,css,png,jpg,jpeg,svg,ttf,woff,woff2,json,ico}'],
    maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
    swDest: path.join(distDir, 'sw.js'),
    clientsClaim: true,
    skipWaiting: true,
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/_expo\//],
  });

  console.log(`PWA generated: manifest.json + sw.js (${count} precached files, ${(size / 1024 / 1024).toFixed(2)} MB)`);
}

buildPwa().catch((err) => {
  console.error('PWA build failed:', err);
  process.exit(1);
});

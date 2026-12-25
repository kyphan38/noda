// noda service worker: settings for the shared core (public/sw-core.js, from
// _shared/modules/pwa). Change `version` when caching rules change.
//
// HTML is stale-while-revalidate: the cached page opens at once, the new build
// shows on the next open. sw-core also caches the JS/CSS each page needs, so an
// old page never asks for a file a newer build removed.
//
// BASE comes from where sw.js is served, so a basePath works too
// (next.config.ts reads BASE_PATH): '/sw.js' -> '', '/foo/sw.js' -> '/foo'.

const BASE = new URL('./', self.location.href).pathname.replace(/\/$/, '');

self.SW = {
  version: 'noda-v4',
  pages: ['/', '/today/', '/talk/', '/write/', '/mistakes/', '/phrases/', '/progress/', '/speaking/', '/review/', '/guide/'].map((p) => BASE + p),
  assets: ['/favicon.svg', '/branding/noda-icon.svg', '/manifest.webmanifest'].map((p) => BASE + p),
  staticPrefixes: ['/_next/static/', '/icons/'].map((p) => BASE + p),
  skipPrefixes: ['/api/', '/__/'].map((p) => BASE + p),
  stripSlash: false,
  fallback: `${BASE}/`,
};

importScripts('sw-core.js');

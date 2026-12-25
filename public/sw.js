'use strict';

const CACHE_NAME = 'tahaddi-mufradat-v54';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/sound.js',
  '/vendor/three.min.js',
  '/vendor/GLTFLoader.js',
  '/neon3d.js',
  '/app.js',
  '/fonts/cairo.css',
  '/fonts/cairo-arabic.woff2',
  '/fonts/cairo-latin-ext.woff2',
  '/fonts/cairo-latin.woff2',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/img/logo-fajr.webp', '/img/bot-gold-emerald.webp', '/img/star-easy-green.webp', '/img/star-medium-gold.webp', '/img/star-legend-purple.webp', '/img/badge-check-gold.webp', '/img/reward-tiles-coins.webp', '/img/icon-coin-gold.webp', '/img/avatar-faris.webp',
  '/img/bg-main-menu.webp', '/img/bg-tanks-theme.webp',
  '/img/banner-words.webp', '/img/banner-fruits.webp', '/img/banner-cards.webp', '/img/banner-tanks.webp',
  '/img/menu-robot.webp', '/img/menu-room.webp', '/img/menu-door.webp',
  '/img/tank-blue.webp', '/img/tank-red.webp', '/img/tank-orange.webp', '/img/tank-green.webp', '/img/tank-purple.webp', '/img/tank-cyan.webp',
  '/img/map-random.webp', '/img/map-meadow.webp', '/img/map-desert.webp', '/img/map-city.webp', '/img/map-ice.webp', '/img/map-volcano.webp',
  '/assets/ui/solo-menu/banner_tank_desert.jpg',
  '/assets/ui/solo-menu/bg_camo_dark.jpg',
  '/assets/ui/solo-menu/icon_free_battle_medal.png',
  '/assets/ui/solo-menu/icon_capture_flag.png',
  '/assets/ui/solo-menu/btn_gold_play.png',
  '/assets/models/obstacles/broken_mudbrick_wall_01.glb',
  '/assets/models/obstacles/desert_bunker_corner.glb',
  '/assets/models/obstacles/sandbag_cluster.glb',
  '/assets/models/obstacles/desert_rock_cluster.glb',
  '/assets/models/obstacles/concrete_barrier.glb',
  '/assets/models/tiles/tile_sand_flat.glb',
  '/assets/models/tiles/tile_sand_road_straight.glb',
  '/assets/models/tiles/tile_sandstone_paved.glb',
  '/assets/models/tiles/tile_sand_platform.glb',
  '/assets/models/tiles/tile_sand_edge_curb.glb',
  '/icons/icon-512.jpg',
  '/icons/home-bg.jpg',
  '/sfx/shot-pistol-1.mp3',
  '/sfx/shot-smg-1.mp3',
  '/sfx/shot-smg-2.mp3',
  '/sfx/shot-shotgun-1.mp3',
  '/sfx/shot-rpg-1.mp3',
  '/sfx/shot-sniper-1.mp3',
  '/sfx/shot-cannon-1.mp3',
  '/sfx/impact-metal-1.mp3',
  '/sfx/impact-brick-1.mp3',
  '/sfx/impact-water-1.mp3',
  '/sfx/reload-rifle.mp3'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(STATIC_ASSETS.map((u) => cache.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never cache live API endpoints
  if (url.pathname.startsWith('/api/')) return;

  // Network-first for HTML/JS/CSS so LAN updates take effect immediately, cache-first for fonts/icons/sfx/assets
  const isImmutable = url.pathname.startsWith('/fonts/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/sfx/') || url.pathname.startsWith('/img/') || url.pathname.startsWith('/assets/') || url.pathname.startsWith('/models/') || url.pathname.startsWith('/textures/');
  if (isImmutable) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

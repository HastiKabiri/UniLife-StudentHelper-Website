const cacheName = 'unilife-shell-development';
const shell = ['/unilife.html', '/Codes/style.css', '/Codes/script.js', '/Codes/model.js', '/Codes/locale.js', '/icon.svg', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell.map(path=>new Request(path,{cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('unilife-shell-')&&key!==cacheName).map(key=>caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method!=='GET' || url.origin!==self.location.origin) return;
  const path=url.pathname==='/'?'/unilife.html':url.pathname;
  if (!shell.includes(path)) return;
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(path)) || fetch(event.request)));
});

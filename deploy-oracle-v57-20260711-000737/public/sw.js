// ── VERSIÓN — cambia este número cada vez que subas cambios ──
const VERSION = 'nike-v57';
const CACHE   = VERSION;

const STATIC = [
  '/',
  '/index.html',
  '/bodega.html',
  '/jefatura.html',
  '/admin.html',
  '/login.html',
  '/auth.js',
  '/img/nike-logo.png'
];

// ── Install: cachea archivos y activa de inmediato ────────────
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(STATIC))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: borra cachés de versiones anteriores ───────────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => clients.claim())
  );
});

// ── Fetch con timeout — evita que iOS se quede colgado ───────
// Si la red no responde en `ms` milisegundos, rechaza la promesa
// para caer al fallback de caché en lugar de quedarse en blanco.
function fetchWithTimeout(request, ms = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('sw-timeout')), ms);
    fetch(request.clone ? request.clone() : request).then(
      res => { clearTimeout(timer); resolve(res); },
      err => { clearTimeout(timer); reject(err); }
    );
  });
}

// ── IndexedDB para cola offline ───────────────────────────────
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('nikeOffline', 1);
    req.onupgradeneeded = e => {
      e.target.result.createObjectStore('queue', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = e => resolve(e.target.result);
    req.onerror   = e => reject(e.target.error);
  });
}

async function enqueue(request) {
  const db   = await openDB();
  const body = await request.text();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('queue', 'readwrite');
    tx.objectStore('queue').add({
      url: request.url, method: request.method,
      headers: Object.fromEntries(request.headers.entries()), body
    });
    tx.oncomplete = resolve;
    tx.onerror    = reject;
  });
}

async function flushQueue() {
  const db    = await openDB();
  const tx    = db.transaction('queue', 'readwrite');
  const store = tx.objectStore('queue');
  const all   = await new Promise((res, rej) => {
    const r = store.getAll();
    r.onsuccess = () => res(r.result);
    r.onerror   = rej;
  });
  for (const item of all) {
    try {
      await fetch(item.url, { method: item.method, headers: item.headers, body: item.body });
      store.delete(item.id);
    } catch(e) { break; }
  }
}

// ── Fetch handler ─────────────────────────────────────────────
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Socket.io — nunca interceptar
  if (url.pathname.startsWith('/socket.io/')) return;

  // API POST — intentar en red, si falla encolar
  if (url.pathname.startsWith('/api/') && e.request.method === 'POST') {
    e.respondWith(
      fetch(e.request.clone()).catch(async () => {
        await enqueue(e.request.clone());
        return new Response(JSON.stringify({ ok: true, offline: true, queued: true }), {
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  // API GET — red directa, sin caché, sin timeout
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(
      fetch(e.request).catch(() =>
        new Response('{"error":"offline"}', { headers: { 'Content-Type': 'application/json' } })
      )
    );
    return;
  }

  // ── Navegación HTML (modo navigate) ──────────────────────────
  // ESTRATEGIA: cache-first + actualización en background (stale-while-revalidate)
  // 1. Sirve INMEDIATAMENTE desde caché si existe → nunca pantalla en blanco
  // 2. En paralelo intenta red con timeout → actualiza caché para la próxima vez
  // 3. Si no hay caché, espera la red (primera visita)
  if (e.request.mode === 'navigate') {
    e.respondWith(
      caches.match(e.request).then(cached => {
        // Intenta actualizar caché en background (sin bloquear la respuesta)
        const networkUpdate = fetchWithTimeout(e.request, 5000)
          .then(res => {
            if (res && res.status === 200) {
              caches.open(CACHE).then(c => c.put(e.request, res.clone()));
            }
            return res;
          })
          .catch(() => null);

        // Si tenemos caché, la sirve YA y actualiza en background
        if (cached) return cached;

        // Primera visita: espera la red
        return networkUpdate.then(res => res || new Response('Sin conexión. Recarga cuando tengas red.', {
          status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        }));
      })
    );
    return;
  }

  // Archivos estáticos (.js, .css, imágenes) — stale-while-revalidate también
  if (
    STATIC.some(s => url.pathname === s) ||
    url.pathname.startsWith('/img/') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css')
  ) {
    e.respondWith(
      caches.match(e.request).then(cached => {
        const networkFetch = fetchWithTimeout(e.request, 5000)
          .then(res => {
            if (res && res.status === 200) {
              caches.open(CACHE).then(c => c.put(e.request, res.clone()));
            }
            return res;
          })
          .catch(() => cached || new Response('', { status: 503 }));

        return cached || networkFetch;
      })
    );
    return;
  }

  // Todo lo demás — red primero con fallback caché
  e.respondWith(
    fetchWithTimeout(e.request, 6000)
      .catch(() => caches.match(e.request))
  );
});

// ── Sync background ───────────────────────────────────────────
self.addEventListener('sync', e => {
  if (e.tag === 'sync-queue') e.waitUntil(flushQueue());
});

self.addEventListener('message', e => {
  if (e.data === 'flush') flushQueue();
});

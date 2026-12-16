// Planet Express #889 — UX Boost: Mobile Dock, Prefetch, API Progress Bar, Touch Preview & SW
(function () {
  if (window.__peUxBoostLoaded) return;
  window.__peUxBoostLoaded = true;

  const isEmbed = location.search.includes('embed=1');
  const currentFile = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

  // 0. Auto-complete Telegram Bot login when returning via #tg_nonce=...
  (function handleTgNonceReturn() {
    const m = location.hash.match(/tg_nonce=([A-Za-z0-9_-]+)/);
    if (!m) return;
    const nonce = m[1];
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    fetch('https://api.tramfius.ru:8444/api/forum/auth/tg-bot/poll?nonce=' + encodeURIComponent(nonce))
      .then((r) => r.json())
      .then((d) => {
        if (d && d.status === 'confirmed' && d.token) {
          localStorage.setItem('pe_forum_token', d.token);
          location.reload();
        }
      })
      .catch(() => {});
  })();

  // 1. Register Service Worker
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  // 2. Link Prefetch on hover / touchstart
  const prefetched = new Set();
  function prefetchUrl(href) {
    if (!href) return;
    try {
      const u = new URL(href, location.href);
      if (u.origin !== location.origin) return;
      const targetFile = (u.pathname.split('/').pop() || 'index.html').toLowerCase();
      if (!targetFile.endsWith('.html') || targetFile === currentFile || prefetched.has(u.pathname)) return;
      prefetched.add(u.pathname);
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = u.pathname;
      document.head.appendChild(link);
    } catch (e) {}
  }
  document.addEventListener('mouseover', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a) prefetchUrl(a.getAttribute('href'));
  }, { passive: true });
  document.addEventListener('touchstart', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a) prefetchUrl(a.getAttribute('href'));
  }, { passive: true });

  // 3. Top API Progress Bar & Debounced Error Toast
  let activeFetches = 0;
  let barTimer = null;
  let hideTimer = null;
  let barEl = null;
  let lastToastTs = 0;

  function ensureBar() {
    if (barEl) return barEl;
    barEl = document.createElement('div');
    barEl.id = 'pe-api-progress';
    barEl.style.cssText = 'position:fixed;top:0;left:0;height:2px;width:0;background:linear-gradient(90deg,#10b981,#00ff66,#38bdf8);z-index:99999;transition:width .25s ease,opacity .2s ease;opacity:0;pointer-events:none;box-shadow:0 0 8px rgba(0,255,102,.7);';
    (document.body || document.documentElement).appendChild(barEl);
    return barEl;
  }

  function showToast(msg) {
    const now = Date.now();
    if (now - lastToastTs < 5000) return;
    lastToastTs = now;
    let t = document.getElementById('pe-api-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'pe-api-toast';
      t.style.cssText = 'position:fixed;bottom:76px;left:50%;transform:translateX(-50%);background:#0f172a;border:1px solid rgba(239,68,68,.5);color:#fca5a5;padding:8px 14px;border-radius:10px;font:600 12px/1.4 monospace;z-index:99998;box-shadow:0 8px 24px rgba(0,0,0,.6);max-width:90vw;text-align:center;';
      (document.body || document.documentElement).appendChild(t);
    }
    t.textContent = msg;
    t.style.display = 'block';
    clearTimeout(t._hideTimer);
    t._hideTimer = setTimeout(() => { t.style.display = 'none'; }, 4000);
  }

  const origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function (input) {
      const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      const isApi = url.includes('api.tramfius.ru');
      if (!isApi) return origFetch.apply(this, arguments);

      activeFetches++;
      clearTimeout(hideTimer);
      if (activeFetches === 1) {
        clearTimeout(barTimer);
        barTimer = setTimeout(() => {
          if (activeFetches > 0) {
            const b = ensureBar();
            b.style.opacity = '1';
            b.style.width = '68%';
          }
        }, 250);
      }

      let p;
      try {
        p = origFetch.apply(this, arguments);
      } catch (syncErr) {
        activeFetches = Math.max(0, activeFetches - 1);
        clearTimeout(barTimer);
        throw syncErr;
      }

      return p.then(
        (res) => {
          activeFetches = Math.max(0, activeFetches - 1);
          if (activeFetches === 0) {
            clearTimeout(barTimer);
            if (barEl) {
              barEl.style.width = '100%';
              hideTimer = setTimeout(() => {
                if (activeFetches === 0 && barEl) { barEl.style.opacity = '0'; barEl.style.width = '0'; }
              }, 220);
            }
          }
          return res;
        },
        (err) => {
          activeFetches = Math.max(0, activeFetches - 1);
          if (activeFetches === 0) {
            clearTimeout(barTimer);
            if (barEl) { barEl.style.opacity = '0'; barEl.style.width = '0'; }
          }
          if (!err || err.name !== 'AbortError') {
            showToast('API временно недоступен — проверьте соединение');
          }
          throw err;
        }
      );
    };
  }

  // 4. Mobile Sticky Bottom Dock (< 768px, hidden in ?embed=1)
  function mountMobileDock() {
    if (isEmbed || document.getElementById('pe-mobile-dock')) return;
    if (!document.getElementById('pe-mobile-dock-style')) {
      const style = document.createElement('style');
      style.id = 'pe-mobile-dock-style';
      style.textContent = `
        @media (min-width: 768px) { #pe-mobile-dock { display: none !important; } }
        @media (max-width: 767px) {
          html, body { max-width: 100%; overflow-x: hidden; -webkit-text-size-adjust: 100%; }
          body { padding-bottom: calc(68px + env(safe-area-inset-bottom)) !important; }
          input, select, textarea { font-size: 16px !important; }
          button, a { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
          .tbl-wrap, .overflow-x-auto { -webkit-overflow-scrolling: touch; }
        }
        #pe-mobile-dock {
          position: fixed; bottom: 0; left: 0; right: 0; z-index: 9990;
          background: rgba(7, 9, 19, 0.94); backdrop-filter: blur(12px);
          border-top: 1px solid rgba(30, 41, 59, 0.9);
          display: flex; justify-content: space-around; align-items: center;
          padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
          font-family: 'Outfit', sans-serif;
        }
        #pe-mobile-dock a {
          display: flex; flex-direction: column; align-items: center; gap: 2px;
          padding: 4px 8px; border-radius: 10px; text-decoration: none;
          color: #94a3b8; font-size: 10px; font-weight: 700; transition: color .15s, background .15s;
        }
        #pe-mobile-dock a.active {
          color: #00ff66; background: rgba(16, 185, 129, 0.12);
        }
        #pe-mobile-dock a span.ico { font-size: 16px; line-height: 1; }
      `;
      document.head.appendChild(style);
    }

    const nav = document.createElement('nav');
    nav.id = 'pe-mobile-dock';
    nav.setAttribute('aria-label', 'Мобильная навигация');
    const links = [
      { href: 'index.html', ico: '🏠', label: 'Главная' },
      { href: 'secret-room.html', ico: '🧪', label: 'Тайная' },
      { href: 'scanner.html', ico: '📡', label: 'Сканер' },
      { href: 'war-stats.html', ico: '⚔️', label: 'Бои' },
      { href: 'market-stats.html', ico: '📊', label: 'Рынок' }
    ];
    nav.innerHTML = links.map(l => {
      const act = currentFile === l.href || (currentFile === '' && l.href === 'index.html') ? ' class="active"' : '';
      return `<a href="${l.href}"${act}><span class="ico">${l.ico}</span><span>${l.label}</span></a>`;
    }).join('');
    document.body.appendChild(nav);
  }

  // 5. Touch preview for museum calendar cards on touch devices
  if (window.matchMedia && window.matchMedia('(hover: none)').matches) {
    document.addEventListener('click', (e) => {
      const card = e.target && e.target.closest ? e.target.closest('[data-anim-src]') : null;
      if (!card) return;
      const img = card.querySelector('img[data-thumb]');
      if (!img) return;
      const anim = card.getAttribute('data-anim-src');
      const thumb = img.getAttribute('data-thumb');
      img.src = (img.getAttribute('src') === anim) ? thumb : anim;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountMobileDock);
  } else {
    mountMobileDock();
  }
})();

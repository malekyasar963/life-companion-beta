// Starts the web app, keeps it for use without internet, and looks for newer
// versions. The version and the engine come from tool/web_app.py.
'use strict';
(() => {
  const get = (id) => document.getElementById(id);
  let started = false;
  const stop = (words) => {
    if (started || !get('wait')) return;
    get('say').textContent = words;
    get('bar').hidden = true;
    get('again').hidden = false;
  };

  // Inside another page, somebody could trick a person into tapping.
  if (window.top !== window.self) return stop('Life Companion doesn’t open inside another page.');
  get('again').addEventListener('click', () => location.reload());

  const missing = !('indexedDB' in window) || !window.crypto?.subtle || !navigator.locks || typeof WebAssembly !== 'object';
  if (missing) return stop('This browser is too old for Life Companion. On an iPhone or iPad, update to iOS 16.4 or newer.');

  addEventListener('flutter-first-frame', () => {
    started = true;
    get('wait')?.remove();
  });
  const failed = () => stop('Life Companion couldn’t start. Check your internet connection, then try again.');
  addEventListener('error', failed, true);
  addEventListener('unhandledrejection', failed);

  // ---- newer versions ----
  // A new version is loaded completely beside the present one. It takes over
  // when the owner says so, or when the app was closed.
  let page, looked = Date.now(), going = false;
  const ready = () => {
    window.lcUpdate = true;
    dispatchEvent(new Event('lc-update'));
  };
  const watch = (worker) => {
    // The very first one isn't an update. Safari may tell of its arrival only
    // after it took charge.
    if (!page.active) return;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') ready();
    });
  };
  const keep = async () => {
    page = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    if (page.waiting && navigator.serviceWorker.controller) ready();
    watch(page.installing);
    page.addEventListener('updatefound', () => watch(page.installing));
  };
  if ('serviceWorker' in navigator) {
    keep().catch(() => console.warn('Not kept for use without internet'));
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (going) location.reload();
    });
  }
  addEventListener('lc-look', () => {
    if (!page || Date.now() - looked < 30 * 60 * 1000) return;
    looked = Date.now();
    page.update().catch(() => {});
  });
  addEventListener('lc-start-update', () => {
    going = true;
    page?.waiting ? page.waiting.postMessage('take over') : location.reload();
  });

  // ---- the app ----
  const engine = document.createElement('script');
  engine.src = 'engine.js';
  document.body.append(engine);
})();

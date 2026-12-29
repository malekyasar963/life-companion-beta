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

  // ---- text boxes, with accessibility on ----
  // The app takes over a box only some pictures after the focus came. Until
  // then it knows nothing of what is typed, and what stands in the box it
  // overwrites. So what comes too early is kept here in its order, a Tab or a
  // tap on a button too, and handed over when the app is there. However long
  // that takes: a slow device must not cost a word. It is kept nowhere but in
  // `early`, and dropped when the box is left in another way.
  const boxes = '[data-semantics-role="text-field"]';
  let into = null, early = [], turn = 0, moving = false;
  // Written each time the app takes over a box, after its text.
  const over = new MutationObserver((all) => { if (all.some((m) => m.target === into)) hand(); });
  over.observe(document, { subtree: true, attributeFilter: ['autocorrect'] });
  const wait = (box, keys = []) => {
    // The app put the cursor there itself: it has the box already.
    const own = over.takeRecords().some((m) => m.target === box);
    into = box;
    early = keys;
    const mine = ++turn;
    if (!box) return;
    if (own) return void queueMicrotask(() => { if (mine === turn) hand(); });
    // A box that only changed its place stays with the app, which then says
    // nothing. Whether it is that or a slow device is told by its pictures: in
    // so many it would have come. Time alone says nothing.
    const since = performance.now();
    let pictures = 0;
    const look = () => {
      if (mine !== turn) return;
      if (++pictures > 20 && performance.now() - since > 1000) hand();
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  };
  const hand = () => {
    const keys = document.activeElement === into ? early : [];
    wait(null);
    while (keys.length) {
      const key = keys.shift();
      // As if typed: the app hears of it, and it replaces what is selected.
      if (typeof key === 'string') document.execCommand('insertText', false, key);
      else if (key.erase) document.execCommand('delete');
      else if (key.enter && document.activeElement.tagName === 'TEXTAREA') document.execCommand('insertText', false, '\n');
      else if (key.enter) {
        // Sent on by the app once it has heard of the words. A browser gives a
        // made-up key no number, and the app goes by that.
        const box = document.activeElement;
        return void setTimeout(() => {
          if (document.activeElement !== box) return;
          for (const kind of ['keydown', 'keyup']) {
            const e = new KeyboardEvent(kind, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true });
            Object.defineProperty(e, 'keyCode', { value: 13 });
            box.dispatchEvent(e);
          }
        });
      } else if (key.tap) {
        const to = key.tap;
        if (to.matches(boxes)) {
          move(to);
          return wait(to, keys);
        }
        // After the app has heard of the words. What was typed after a tap on
        // a button was meant for no box.
        return void setTimeout(() => to.isConnected && to.click());
      } else {
        // Nothing goes to a box it wasn't meant for.
        const to = next(key.back);
        if (to) move(to);
        return to?.matches(boxes) ? wait(to, keys) : undefined;
      }
    }
  };
  // What Tab leads to, in the reading order.
  const next = (back) => {
    const from = document.activeElement, stops = [...from.closest('flt-semantics-host')?.querySelectorAll(`${boxes}, [tabindex="0"]`) ?? []].filter((x) => !x.disabled);
    return stops[stops.indexOf(from) + (back ? -1 : 1)];
  };
  const move = (to) => {
    moving = true;
    to.focus({ preventScroll: true });
    moving = false;
  };
  addEventListener('focusin', (e) => {
    if (!moving) wait(e.target.matches?.(boxes) ? e.target : null);
  }, true);
  addEventListener('focusout', () => {
    if (!moving) wait(null);
  }, true);
  addEventListener('beforeinput', (e) => {
    if (e.target !== into || e.isComposing || !e.cancelable) return;
    const what = {
      insertText: e.data,
      insertFromPaste: e.data,
      insertLineBreak: '\n',
      deleteContentBackward: { erase: true },
    }[e.inputType];
    if (!what) return;
    e.preventDefault();
    early.push(what);
  }, true);
  // Enter sends what is in a box with one line, and is a new line in others.
  // Which one it is meant for shows only when its turn comes.
  addEventListener('keydown', (e) => {
    if (!e.isTrusted || e.key !== 'Enter' || e.isComposing || !into || !early.length) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    early.push({ enter: true });
  }, true);
  addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    if (!document.activeElement?.matches(boxes)) return;
    const held = into && early.length > 0, to = next(e.shiftKey);
    // Only from one box to the next. Everything else stays with the app.
    if (!held && !to?.matches(boxes)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (held) return early.push({ back: e.shiftKey });
    move(to);
    wait(to);
  }, true);
  // A tap elsewhere while words are kept would leave the box, and they would be
  // gone. It waits behind them.
  let held = false;
  for (const kind of ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'click']) {
    addEventListener(kind, (e) => {
      if (!e.isTrusted) return;
      if (kind === 'pointerdown') held = into !== null && early.length > 0;
      if (!held) return;
      e.stopImmediatePropagation();
      // Without it the browser would move the cursor.
      if (kind === 'mousedown') e.preventDefault();
      if (kind !== 'click') return;
      held = false;
      const to = e.target.closest?.(`${boxes}, [flt-tappable]`);
      if (!to || to === into) return;
      if (into && early.length) early.push({ tap: to });
      // Handed over between the press and the release.
      else if (to.isConnected) to.matches(boxes) ? to.focus({ preventScroll: true }) : setTimeout(() => to.click());
    }, { capture: true, passive: kind.startsWith('touch') });
  }

  // ---- the app ----
  const engine = document.createElement('script');
  engine.src = 'engine.js';
  document.body.append(engine);
})();

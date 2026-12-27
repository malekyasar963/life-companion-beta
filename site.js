// Puts the download for this device first. Everything works without it too.
(() => {
  const ua = navigator.userAgent, get = (id) => document.getElementById(id);
  // An iPad says it is a Mac, but has a touch screen.
  const apple = /iPhone|iPad|iPod|Macintosh/.test(ua);
  const kind = /Android/.test(ua) ? "android" : /Windows/.test(ua) ? "windows" : apple ? "apple" : null;
  const android = get("android"), windows = get("windows");
  if (kind === "windows") {
    windows.classList.add("main");
    android.classList.remove("main");
    windows.after(android);
  } else if (kind !== "android") {
    android.classList.remove("main");
    // Apple devices and the rest use the web app.
    const web = get("web");
    web.hidden = false;
    web.classList.add("main");
    web.parentElement.prepend(web);
  }
  const card = get(kind === "android" || kind === "windows" ? `how-${kind}` : "how-other");
  if (card) {
    card.classList.add("yours");
    card.parentElement.prepend(card);
  }
})();

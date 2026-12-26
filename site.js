// Puts the download for this device first. Everything works without it too.
(() => {
  const ua = navigator.userAgent, get = (id) => document.getElementById(id);
  // An iPad says it is a Mac, but has a touch screen.
  const apple = /iPhone|iPad|iPod|Macintosh/.test(ua);
  const kind = /Android/.test(ua) ? "android" : /Windows/.test(ua) ? "windows" : apple ? "apple" : null;
  const android = get("android"), windows = get("windows"), note = get("note");
  if (kind === "windows") {
    windows.classList.add("main");
    android.classList.remove("main");
    windows.after(android);
  } else if (kind !== "android") {
    android.classList.remove("main");
    note.textContent = (apple ? "There is no version for Apple devices yet. " : "There is no version for this device yet. ") +
      "You can open this page on an Android phone or a Windows computer.";
  }
  const card = get(kind === "apple" ? "how-other" : `how-${kind}`);
  if (card) {
    card.classList.add("yours");
    card.parentElement.prepend(card);
  }
})();

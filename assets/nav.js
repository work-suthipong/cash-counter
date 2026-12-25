/* Moving between the launcher and the mini apps. Load in <head> right after
   theme.js. A tile grows to fill the screen, the mini app fades in under the
   same color, and going back shrinks it into its tile again.
   Mini apps open in a frame on top of the launcher so the theme music never
   stops. Inside Claude they open as normal pages, because saving files there
   only works from the top page. */
(function () {
  "use strict";
  var root = document.documentElement, app = root.getAttribute("data-app");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var EASE = "cubic-bezier(.3,.8,.25,1)";
  var cover = null, leaving = false, fallback = 0;

  function get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  function clear() { if (cover) { cover.remove(); cover = null; } }
  function makeCover(name) {
    clear();
    cover = document.createElement("div");
    cover.setAttribute("aria-hidden", "true");
    cover.style.cssText = "position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:var(--tile-" + name + ")";
    cover.innerHTML = '<div style="width:112px">' + N661.icon(name, true).replace("<svg ", '<svg style="display:block;width:100%;height:auto" ') + "</div>";
    root.appendChild(cover);
    return cover;
  }

  // Where the tile sits: the clip that matches it, and how far its icon is from screen center.
  function tileFrames(name) {
    var tile = document.querySelector('[data-go="' + name + '"]');
    if (!tile) return null;
    var r = tile.getBoundingClientRect(), i = tile.querySelector("[data-icon]").getBoundingClientRect();
    var w = root.clientWidth, h = window.innerHeight;
    return {
      clip: "inset(" + r.top + "px " + (w - r.right) + "px " + (h - r.bottom) + "px " + r.left + "px round 28px)",
      icon: "translate(" + (i.left + i.width / 2 - w / 2) + "px," + (i.top + i.height / 2 - h / 2) + "px) scale(" + i.width / 112 + ")"
    };
  }
  var FULL = "inset(0px 0px 0px 0px round 0px)", CENTER = "translate(0px,0px) scale(1)";
  function run(el, frames, ms) { return el.animate(frames, { duration: ms, easing: EASE, fill: "both" }).finished; }

  function grow(name) {
    var f = tileFrames(name), c = makeCover(name);
    run(c.firstChild, [{ transform: f.icon }, { transform: CENTER }], 340);
    return run(c, [{ clipPath: f.clip }, { clipPath: FULL }], 340);
  }
  function shrink(name) {
    var f = tileFrames(name);
    if (!f || calm.matches) return clear();
    var c = makeCover(name);
    run(c.firstChild, [{ transform: CENTER }, { transform: f.icon }], 360);
    run(c, [{ clipPath: FULL }, { clipPath: f.clip }], 360).then(clear, clear);
  }
  function reveal() {
    if (!cover) return;
    run(cover.firstChild, [{ transform: CENTER }, { transform: "scale(1.25)" }], 280);
    run(cover, [{ opacity: 1 }, { opacity: 0 }], 280).then(clear, clear);
  }

  /* ---------- mini apps in a frame over the launcher ---------- */
  var frame = null, shown = false, bar = null, barColor = "";
  function lock(on) {
    document.querySelectorAll("header,main").forEach(function (el) { el.inert = on; });
    root.style.overflow = on ? "hidden" : "";
  }
  function openFrame(name, animate) {
    var tile = document.querySelector('[data-go="' + name + '"]');
    if (!tile || frame) return;
    leaving = true; shown = false;
    var ready = animate && !calm.matches ? grow(name) : (makeCover(name), Promise.resolve());
    ready.then(function () {
      if (!leaving) return;
      frame = document.createElement("iframe");
      frame.title = tile.querySelector("b").textContent;
      frame.name = name;
      frame.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0;z-index:40;background:var(--sheet)";
      frame.addEventListener("load", showFrame);
      frame.src = tile.href;
      document.body.appendChild(frame);
      N661.cover(true); lock(true);
    });
  }
  function showFrame() {
    if (!frame || shown) return;
    shown = true; leaving = false;
    bar = document.querySelector('meta[name="theme-color"]'); barColor = bar.content;
    try { bar.content = frame.contentDocument.querySelector('meta[name="theme-color"]').content; } catch (e) { /* ignore */ }
    if (calm.matches) clear(); else reveal();
    frame.focus();
  }
  function closeFrame() {
    leaving = false;
    if (!frame) return clear();
    var name = frame.name;
    var done = function () {
      frame.remove(); frame = null; lock(false); N661.cover(false);
      if (bar) bar.content = barColor;
      shrink(name);
    };
    if (calm.matches) return done();
    var c = makeCover(name);
    run(c.firstChild, [{ transform: "scale(1.25)" }, { transform: CENTER }], 180);
    run(c, [{ opacity: 0 }, { opacity: 1 }], 180).then(done, done);
  }
  if (app === "hub") {
    window.N661Shell = { ready: showFrame, back: function () { history.back(); } };
    window.addEventListener("popstate", function (e) {
      var name = e.state && e.state.mini;
      if (name) openFrame(name, true); else closeFrame();
    });
  }
  /* ---------- the main website (opens in its own window) ---------- */
  // The tile fills the screen, the site opens over it, and the color waits
  // here so it can shrink back into the tile when the person returns.
  var away = false, wasHidden = false;
  function openSite(a) {
    leaving = true;
    grow("main").then(function () {
      away = true; wasHidden = false;
      a.click();
      // Nothing opened (blocked or cancelled): do not leave the cover up.
      setTimeout(function () { if (away && !wasHidden) comeBack(); }, 1800);
    });
  }
  function comeBack() {
    if (!away) return;
    away = false; leaving = false;
    setTimeout(function () { shrink("main"); }, 180);
  }
  document.addEventListener("visibilitychange", function () {
    if (!away) return;
    if (document.hidden) wasHidden = true; else comeBack();
  });

  var shell = N661.host && window.parent.N661Shell;

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest("a[data-go], a[href='../']");
    if (!a) return;
    if (leaving && !away) { e.preventDefault(); return; }
    var name = a.getAttribute("data-go");
    if (shell) { e.preventDefault(); shell.back(); return; }
    if (name === "main") {
      // Already animated (this is our own click), or no animation wanted: follow the link.
      if (away || calm.matches || window.claude) { leaving = false; return; }
      e.preventDefault(); openSite(a);
      return;
    }
    if (name && !window.claude) {
      e.preventDefault();
      history.pushState({ mini: name }, "");
      openFrame(name, true);
      return;
    }
    if (name) {
      put("n661-from", name); put("n661-in", name);
      if (calm.matches) return;
      e.preventDefault(); leaving = true;
      grow(name).then(function () { location.href = a.href; });
      return;
    }
    // Back to the launcher: step back in history when it is right behind us,
    // so the phone's own back button does not bounce between the two pages.
    e.preventDefault(); leaving = true;
    var go = function () {
      if (get("n661-from") !== app) { location.href = a.href; return; }
      history.back();
      fallback = setTimeout(function () { location.href = a.href; }, 600);
    };
    if (calm.matches) return go();
    var c = makeCover(app);
    run(c.firstChild, [{ transform: "scale(1.25)" }, { transform: CENTER }], 200);
    run(c, [{ opacity: 0 }, { opacity: 1 }], 200).then(go);
  });

  function arrive() {
    if (shell) return shell.ready();
    // Reloaded while a mini app was open: open it again.
    var open = app === "hub" && !window.claude && history.state && history.state.mini;
    if (open) { put("n661-from", null); return openFrame(open, false); }
    leaving = false;
    if (app !== "hub") return reveal();
    var from = get("n661-from"); put("n661-from", null);
    if (from) shrink(from); else clear();
  }
  window.addEventListener("pagehide", function () { clearTimeout(fallback); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { if (away) comeBack(); else arrive(); } });

  // Hold the color from the previous page until this one is ready.
  if (app === "hub" ? get("n661-from") : get("n661-in") === app) {
    if (!calm.matches) makeCover(app === "hub" ? get("n661-from") : app);
  }
  put("n661-in", null);
  document.addEventListener("DOMContentLoaded", function () { requestAnimationFrame(function () { requestAnimationFrame(arrive); }); });
})();

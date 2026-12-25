/* Page transitions between the launcher and the mini apps. Load in <head>
   right after theme.js. A tile grows to fill the screen, the mini app fades in
   under the same color, and going back shrinks it into its tile again. */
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

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest("a[data-go], a[href='../']");
    if (!a) return;
    if (leaving) { e.preventDefault(); return; }
    var name = a.getAttribute("data-go");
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
    leaving = false;
    if (app !== "hub") return reveal();
    var from = get("n661-from"); put("n661-from", null);
    if (from) shrink(from); else clear();
  }
  window.addEventListener("pagehide", function () { clearTimeout(fallback); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) arrive(); });

  // Hold the color from the previous page until this one is ready.
  if (app === "hub" ? get("n661-from") : get("n661-in") === app) {
    if (!calm.matches) makeCover(app === "hub" ? get("n661-from") : app);
  }
  put("n661-in", null);
  document.addEventListener("DOMContentLoaded", function () { requestAnimationFrame(function () { requestAnimationFrame(arrive); }); });
})();

/* Shared settings + theming for the launcher and every mini app.
   Load in <head> (blocking) so colors are right on first paint.
   The page says which palette it wants with <html data-app="hub|cash|deposit">. */
(function () {
  "use strict";
  var ROOT = new URL("..", document.currentScript.src).href;
  var root = document.documentElement;
  var app = root.getAttribute("data-app") || "hub";

  // Set when this page is open inside the launcher, which then owns the music.
  var host = null;
  try { if (window.parent !== window && window.parent.N661) host = window.parent.N661; } catch (e) { /* other origin */ }
  var covered = false;

  /* ---------- saved settings (same keys the cash counter always used) ---------- */
  var KEYS = {
    mode: "cash-counter-theme", sound: "cash-counter-sound", music: "cash-counter-music-on",
    pick: "cash-counter-effects-mode", manual: "cash-counter-effects-manual"
  };
  var state = {};
  function read(k) { try { return localStorage.getItem(KEYS[k]); } catch (e) { return null; } }
  function load() {
    var m = read("mode"), p = read("pick"), id = read("manual");
    state.mode = m === "light" || m === "dark" ? m : "system";
    state.sound = read("sound") !== "0";
    state.music = read("music") !== "0";
    state.pick = p === "manual" ? "manual" : "auto";
    state.manual = colorThemeById(id).id;
  }

  /* ---------- themes ---------- */
  // Chinese New Year's day follows the lunar calendar — there's no simple
  // month/day rule for it, so a short lookup table stands in. Years not
  // listed just fall through to whatever the Gregorian rule below picks.
  var CNY_DATES = {
    2024: "02-10", 2025: "01-29", 2026: "02-17", 2027: "02-06",
    2028: "01-26", 2029: "02-13", 2030: "02-03"
  };
  function isNearChineseNewYear(d) {
    var raw = CNY_DATES[d.getFullYear()];
    if (!raw) return false;
    var parts = raw.split("-");
    var cny = new Date(d.getFullYear(), parseInt(parts[0], 10) - 1, parseInt(parts[1], 10));
    var diffDays = Math.round((d.setHours(0, 0, 0, 0) - cny.setHours(0, 0, 0, 0)) / 86400000);
    return diffDays >= -1 && diffDays <= 3;
  }
  // Loy Krathong and Yi Peng (lantern) also follow the lunar calendar;
  // rather than compute the exact full-moon date, "sometime in November"
  // stands in, same as before.
  function isLoyKrathongSeason(d) { return d.getMonth() + 1 === 11; }

  // ---------------------------------------------------------------------
  // Color themes: one shop-wide recolor + matching background/particle
  // effect per theme, so picking a theme is the only choice the cashier
  // has to make (no separate effect picker). "md" is the auto-detect
  // window [startMonth, startDay, endMonth, endDay]; themes that follow
  // the lunar calendar use "lunar" (checked with the helpers above)
  // instead. "effect" names the key already used by FESTIVE_BAND_SRC /
  // the particle engine below — "none" means plain recolor, no artwork.
  // hb/ha are the hue (0-360) the theme's brown/gold are shifted to;
  // sb/sa scale how saturated each lands. "clean" switches to a separate
  // neutral gray/silver formula instead of a hue shift.
  var COLOR_THEMES = [
    { id: "classic", name: "คลาสสิก", group: "base", effect: "none" },
    { id: "clean", name: "คลีนไวท์", group: "base", hb: 215, ha: 215, sb: .3, sa: .8, clean: 1, effect: "none", icon: "⚪" },
    { id: "graphite", name: "เกรย์ไฟต์", group: "base", hb: 215, ha: 210, sb: .12, sa: .25, effect: "none", icon: "⬛" },
    { id: "mint", name: "มิ้นต์", group: "base", hb: 172, ha: 165, sb: .9, sa: .9, effect: "mint", icon: "🌿" },
    { id: "lavender", name: "ลาเวนเดอร์", group: "base", hb: 262, ha: 275, sb: .8, sa: .9, effect: "lavender", icon: "💜" },
    { id: "ocean", name: "ทะเล", group: "base", hb: 208, ha: 195, sb: .95, sa: .95, effect: "ocean", icon: "🌊" },
    { id: "forest", name: "ป่าเขียว", group: "base", hb: 150, ha: 135, sb: .85, sa: .85, effect: "forest", icon: "🌲" },
    { id: "sakura", name: "ซากุระ", group: "base", hb: 336, ha: 345, sb: .85, sa: 1, effect: "sakura", icon: "🌸" },
    { id: "sunset", name: "พระอาทิตย์ตก", group: "base", hb: 12, ha: 22, sb: 1, sa: 1.15, effect: "sunset", icon: "🌇" },
    { id: "snow", name: "เกล็ดหิมะ", group: "base", hb: 205, ha: 200, sb: .5, sa: .6, effect: "snow", icon: "❄️" },
    { id: "rain", name: "ฝนตก", group: "base", hb: 205, ha: 200, sb: .3, sa: .35, effect: "rain", icon: "🌧️" },
    { id: "newyear", name: "ปีใหม่", group: "festival", hb: 42, ha: 46, sb: .4, sa: 1.15, effect: "newyear", md: [12, 28, 1, 3], icon: "🎉" },
    { id: "valentine", name: "วาเลนไทน์", group: "festival", hb: 345, ha: 350, sb: .95, sa: 1.1, effect: "valentine", md: [2, 12, 2, 15], icon: "💘" },
    { id: "songkran", name: "สงกรานต์", group: "festival", hb: 200, ha: 186, sb: .95, sa: 1, effect: "songkran", md: [4, 11, 4, 16], icon: "💦" },
    { id: "mother", name: "วันแม่", group: "festival", hb: 214, ha: 200, sb: .9, sa: .9, effect: "mother", md: [8, 10, 8, 13], icon: "🤍" },
    { id: "halloween", name: "ฮาโลวีน", group: "festival", hb: 275, ha: 24, sb: .8, sa: 1.5, effect: "halloween", md: [10, 28, 10, 31], icon: "🎃" },
    { id: "loikrathong", name: "ลอยกระทง", group: "festival", hb: 245, ha: 38, sb: .75, sa: 1.25, effect: "loikrathong", lunar: "loy", icon: "🪷" },
    { id: "lantern", name: "ลอยโคม", group: "festival", hb: 265, ha: 35, sb: .8, sa: 1.1, effect: "lantern", lunar: "loy", icon: "🏮" },
    { id: "chinesenewyear", name: "ตรุษจีน", group: "festival", hb: 4, ha: 42, sb: 1.1, sa: 1.2, effect: "chinesenewyear", lunar: "cny", icon: "🧧" },
    { id: "father", name: "วันพ่อ", group: "festival", hb: 46, ha: 50, sb: .9, sa: 1.2, effect: "father", md: [12, 3, 12, 6], icon: "👔" },
    { id: "christmas", name: "คริสต์มาส", group: "festival", hb: 145, ha: 4, sb: .8, sa: 1.5, effect: "christmas", md: [12, 20, 12, 26], icon: "🎄", music: "cash-counter/assets/audio/christmas.mp3" }
  ];
  function colorThemeById(id) {
    for (var i = 0; i < COLOR_THEMES.length; i++) if (COLOR_THEMES[i].id === id) return COLOR_THEMES[i];
    return COLOR_THEMES[0];
  }
  function effectKeyForTheme(id) { return colorThemeById(id).effect || "none"; }
  function inMonthDayRange(md, d) {
    var v = (d.getMonth() + 1) * 100 + d.getDate(), a = md[0] * 100 + md[1], b = md[2] * 100 + md[3];
    return a <= b ? (v >= a && v <= b) : (v >= a || v <= b);
  }
  // Auto mode: first festival theme whose window covers today wins;
  // otherwise fall back to the plain classic look (a shop can still pick
  // any base theme by hand in manual mode).
  function autoThemeForDate(d) {
    if (isNearChineseNewYear(new Date(d.getTime()))) return "chinesenewyear";
    for (var i = 0; i < COLOR_THEMES.length; i++) {
      var t = COLOR_THEMES[i];
      if (t.group !== "festival" || t.lunar) continue;
      if (t.md && inMonthDayRange(t.md, d)) return t.id;
    }
    if (isLoyKrathongSeason(d)) return "loikrathong";
    return "classic";
  }

  function hex2(n) { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? "0" : "") + n.toString(16); }
  function hexToRgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function rgbToHex(rgb) { return "#" + hex2(rgb[0]) + hex2(rgb[1]) + hex2(rgb[2]); }
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2, d = mx - mn;
    if (d) {
      s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    if (!s) { var v = l * 255; return [v, v, v]; }
    var q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    function f(t) { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }
  function txColor(hexColor, th) {
    if (!th.hb && th.hb !== 0) return hexColor; // classic: unchanged
    var rgb = hexToRgb(hexColor), c = rgb2hsl(rgb[0], rgb[1], rgb[2]);
    if (th.clean) {
      var L = c[2];
      if (L > .8) return rgbToHex(hsl2rgb(32, L >= .96 ? .5 : Math.min(.1, c[1] * .2), L >= .96 ? L + (1 - L) * .9 : L + (1 - L) * .55));
      if (c[1] >= .35 && L >= .45) return rgbToHex(hsl2rgb(215, .07, Math.min(.78, L * .97)));
      return rgbToHex(hsl2rgb(215, Math.min(.08, c[1] * .15), L * .92));
    }
    var isAccentish = c[1] >= .35 && c[2] >= .45 && c[2] < .9, tgt = isAccentish ? th.ha : th.hb;
    var h = tgt + (c[0] - 28) * .35, s = Math.min(1, c[1] * (isAccentish ? th.sa : th.sb));
    return rgbToHex(hsl2rgb(h, s, c[2]));
  }

  var BASE_PALETTE = {
    light: {
      "bg": "#f8f5f3",
      "surface": "#ffffff",
      "surface-sunken": "#f1eae6",
      "ink": "#2a0f08",
      "ink-soft": "#75605a",
      "line": "#e6dbd6",
      "accent": "#3a140b",
      "accent-soft": "#fdebd0",
      "accent-ink": "#3a140b",
      "gold": "#f2a33a",
      "gold-soft": "#fdebd0",
      "gold-ink": "#7a4708",
      "accent-2": "#5c2413"
    },
    dark: {
      "bg": "#1a0a06",
      "surface": "#2a130c",
      "surface-sunken": "#35190f",
      "ink": "#fbf3ec",
      "ink-soft": "#c4aaa0",
      "line": "#4a2a1f",
      "accent": "#94492a",
      "accent-soft": "#4a2415",
      "accent-ink": "#f8c987",
      "gold": "#f2a33a",
      "gold-soft": "#4a2f12",
      "gold-ink": "#f8c987",
      "accent-2": "#5c2413"
    }
  };
  var BRASS = {
    light: { "brass-bg": "#ffffff", "brass-ink": "#3a140b", "brass-border": "#dcc9c1", "brass-plus-bg": "#fdebd0", "brass-press-bg": "#fad9a6" },
    dark: { "brass-bg": "#35190f", "brass-ink": "#ffffff", "brass-border": "#5a3324", "brass-plus-bg": "#5a3018", "brass-press-bg": "#6b3a1e" }
  };

  var darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  var calmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  function shade() { return state.mode === "system" ? (darkQuery.matches ? "dark" : "light") : state.mode; }
  function theme() { return colorThemeById(state.pick === "manual" ? state.manual : autoThemeForDate(new Date())); }

  function lum(hex) {
    var c = hexToRgb(hex).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  function tone(h, s, l) { return rgbToHex(hsl2rgb(h, Math.max(0, Math.min(1, s)), l)); }

  // Icon + accent colors for a theme. "classic" is the brand set; every other
  // theme builds the same set from its own two hues.
  function brand(th) {
    if (th.id === "classic") return {
      hero: "#f2a33a", mark: "#3a140b", steam: "#ffffff", heroInk: "#3a140b",
      cash: "#12543a", deposit: "#17406d", main: "#3a140b", tileSteam: "#f2a33a", acc: "#f2a33a", onAcc: "#3a140b"
    };
    if (th.clean) return {
      hero: "#eceef1", mark: "#2f363f", steam: "#8c96a3", heroInk: "#2f363f",
      cash: "#39424d", deposit: "#566270", main: "#20262d", tileSteam: "#cfd6de", acc: "#39424d", onAcc: "#ffffff"
    };
    // A fill dark enough for white text, whatever the hue.
    function fill(h, s, l) { var c = tone(h, s, l); while (contrast(c, "#ffffff") < 5.5) c = tone(h, s, l -= .01); return c; }
    var acc = txColor("#f2a33a", th), hsl = rgb2hsl.apply(null, hexToRgb(acc)), onAcc = "#ffffff";
    if (contrast(acc, "#ffffff") >= 2.9) while (contrast(acc, "#ffffff") < 4.6) acc = tone(hsl[0], hsl[1], hsl[2] -= .01);
    else onAcc = txColor("#2a0f08", th);
    var glow = tone(th.ha, .85 * th.sa, .7);
    return {
      hero: fill(th.hb, .62 * th.sb, .32), mark: "#ffffff", steam: glow, heroInk: "#ffffff",
      cash: fill(th.hb, .6 * th.sb, .23), deposit: fill(th.ha, .62 * th.sa, .38), main: fill(th.hb, .5 * th.sb, .15), tileSteam: tone(th.ha, .85 * th.sa, .78),
      acc: acc, onAcc: onAcc
    };
  }

  function tokens(th) {
    var m = shade(), b = brand(th), out = {}, k, src = [BASE_PALETTE[m], BRASS[m]];
    src.forEach(function (p) { for (k in p) out[k] = txColor(p[k], th); });
    if (app === "cash") {
      out.gold = b.acc; out["brass-on-bg"] = b.acc; out["brass-on-ink"] = b.onAcc;
      out["brass-on-border"] = out["brass-plus-border"] = b.acc;
      return out;
    }
    var o = { acc: b.acc, "on-acc": b.onAcc };
    if (app === "deposit" && th.id === "classic") {
      var d = m === "dark";
      o.bg = d ? "#08131f" : "#f3f7fb"; o.ink = d ? "#eef4fa" : "#0d2640"; o.mute = d ? "#a5b8ca" : "#54687c";
      o.line = d ? "#284663" : "#d0dce8"; o.field = d ? "#16304b" : "#ffffff"; o.card = d ? "#10243a" : "#f3f7fb";
      o["on-acc"] = "#0d2640";
    } else {
      o.bg = out.bg; o.ink = out.ink; o.mute = out["ink-soft"]; o.line = out.line;
      o.field = m === "dark" ? out["surface-sunken"] : out.surface; o.card = m === "dark" ? out.surface : out.bg;
    }
    o.brand = b.deposit; o.focus = m === "dark" ? b.acc : o.ink;
    o.sheet = m === "dark" ? out.bg : "#ffffff";
    o.hero = b.hero; o["hero-ink"] = b.heroInk;
    return o;
  }

  /* ---------- icons ---------- */
  var ART = { main: "<g fill=\"{a}\"><rect x=\"345\" y=\"204\" width=\"44\" height=\"64\" rx=\"22\"></rect><rect x=\"425\" y=\"154\" width=\"44\" height=\"114\" rx=\"22\"></rect><rect x=\"505\" y=\"204\" width=\"44\" height=\"64\" rx=\"22\"></rect></g><path d=\"M655 408H700A91 91 0 0 1 700 590H640\" fill=\"none\" stroke=\"{w}\" stroke-width=\"58\"></path><path d=\"M263 320H631A36 36 0 0 1 667 356V560A180 180 0 0 1 487 740H376L262 829Q227 854 227 812V356A36 36 0 0 1 263 320Z\" fill=\"{w}\"></path>", hub: "<g transform=\"translate(-78 0)\" fill=\"{a}\"><rect x=\"410\" y=\"204\" width=\"44\" height=\"64\" rx=\"22\"></rect><rect x=\"490\" y=\"154\" width=\"44\" height=\"114\" rx=\"22\"></rect><rect x=\"570\" y=\"204\" width=\"44\" height=\"64\" rx=\"22\"></rect></g><g transform=\"translate(-13 0)\"><g fill=\"none\"><path d=\"M655 408H700A91 91 0 0 1 700 590H640\" stroke=\"{w}\" stroke-width=\"58\"></path></g><path d=\"M263 320H631A36 36 0 0 1 667 356V560A180 180 0 0 1 487 740H376L262 829Q227 854 227 812V356A36 36 0 0 1 263 320Z\" fill=\"{w}\"></path><path d=\"M447 300V760M207 530H684\" fill=\"none\" stroke=\"{g}\" stroke-width=\"40\"></path></g>", cash: "<g fill=\"{a}\"><rect x=\"410\" y=\"204\" width=\"44\" height=\"64\" rx=\"22\"></rect><rect x=\"490\" y=\"154\" width=\"44\" height=\"114\" rx=\"22\"></rect><rect x=\"570\" y=\"204\" width=\"44\" height=\"64\" rx=\"22\"></rect></g><path d=\"M268 326H756A36 36 0 0 1 792 362V590A36 36 0 0 1 756 626H268A36 36 0 0 1 232 590V362A36 36 0 0 1 268 326Z\" fill=\"{w}\"></path><circle cx=\"512\" cy=\"476\" r=\"84\" fill=\"{g}\"></circle><circle cx=\"322\" cy=\"476\" r=\"24\" fill=\"{g}\"></circle><circle cx=\"702\" cy=\"476\" r=\"24\" fill=\"{g}\"></circle><path d=\"M259 656H765A27 27 0 0 1 792 683V683A27 27 0 0 1 765 710H259A27 27 0 0 1 232 683V683A27 27 0 0 1 259 656Z\" fill=\"{w}\"></path><path d=\"M259 740H765A27 27 0 0 1 792 767V767A27 27 0 0 1 765 794H259A27 27 0 0 1 232 767V767A27 27 0 0 1 259 740Z\" fill=\"{w}\"></path>", deposit: "<g fill=\"{a}\"><rect x=\"410\" y=\"204\" width=\"44\" height=\"64\" rx=\"22\"></rect><rect x=\"490\" y=\"154\" width=\"44\" height=\"114\" rx=\"22\"></rect><rect x=\"570\" y=\"204\" width=\"44\" height=\"64\" rx=\"22\"></rect></g><path d=\"M302 362A36 36 0 0 1 338 326H686A36 36 0 0 1 722 362V806L652 750L582 806L512 750L442 806L372 750L302 806Z\" fill=\"{w}\" stroke=\"{w}\" stroke-width=\"16\" stroke-linejoin=\"round\"></path><path d=\"M512 408V640M416 552L512 648L608 552\" fill=\"none\" stroke=\"{g}\" stroke-width=\"56\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>" };
  function icon(name, bare) {
    var b = brand(theme()), hub = name === "hub";
    var c = { g: hub ? b.hero : b[name], w: hub ? b.mark : "#ffffff", a: hub ? b.steam : b.tileSteam };
    var art = ART[name].replace(/\{([gwa])\}/g, function (_, k) { return c[k]; });
    if (bare) return '<svg viewBox="' + (hub ? "214 130 600 720" : name === "main" ? "214 140 620 710" : "224 150 576 672") + '" aria-hidden="true">' + art + "</svg>";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100%" height="100%" style="display:block" aria-hidden="true"><rect width="1024" height="1024" rx="230" fill="' + c.g + '"/><g transform="' +
      (hub ? "translate(41 41) scale(.92)" : "translate(51 82) scale(.9)") + '">' + art + "</g></svg>";
  }

  /* ---------- theme music ---------- */
  // Browsers only start sound from a real tap (finger up, not down), so taps
  // retry until it is playing. Opened on its own, a mini app plays the song
  // itself, from where the last page left it.
  var audio = null, startAt = 0;
  function wanted() { return state.music && theme().music && !document.hidden; }
  function savedTime() { try { return +sessionStorage.getItem("n661-music-at") || 0; } catch (e) { return 0; } }
  function saveTime() { try { if (audio && audio.currentTime) sessionStorage.setItem("n661-music-at", audio.currentTime); } catch (e) { /* ignore */ } }
  function play() { if (audio && wanted() && audio.paused) audio.play().catch(function () { /* next tap retries */ }); }
  if (host) ["pointerup", "click", "keydown"].forEach(function (e) { document.addEventListener(e, function () { host.play(); }, { capture: true, passive: true }); });
  function syncMusic() {
    if (host) return;
    var file = theme().music;
    if (!wanted()) { if (audio && !audio.paused) { audio.pause(); saveTime(); } return; }
    var src = ROOT + file;
    if (!audio) {
      audio = new Audio(); audio.loop = true; audio.volume = .45; audio.preload = "auto";
      audio.addEventListener("playing", function () {
        if (startAt && startAt < audio.duration - 1) try { audio.currentTime = startAt; } catch (e) { /* ignore */ }
        startAt = 0;
      });
      ["pointerup", "touchend", "click", "keydown"].forEach(function (e) { document.addEventListener(e, play, { capture: true, passive: true }); });
    }
    if (audio.src !== src) { startAt = savedTime(); audio.src = src; }
    play();
  }
  window.addEventListener("pagehide", function () { if (audio) { saveTime(); audio.pause(); } });
  document.addEventListener("visibilitychange", syncMusic);

  /* ---------- apply ---------- */
  var listeners = [];
  function paintIcons() {
    document.querySelectorAll("[data-icon]").forEach(function (el) { el.innerHTML = icon(el.getAttribute("data-icon"), el.hasAttribute("data-bare")); });
  }
  function apply() {
    var th = theme(), t = tokens(th), b = brand(th);
    if (state.mode === "system") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", state.mode);
    root.style.colorScheme = shade();
    for (var k in t) root.style.setProperty("--" + k, t[k]);
    root.style.setProperty("--tile-cash", b.cash); root.style.setProperty("--tile-deposit", b.deposit); root.style.setProperty("--tile-main", b.main);
    var bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.content = app === "hub" ? b.hero : app === "deposit" ? b.deposit : t.bg;
    var fav = document.querySelector('link[rel="icon"]');
    if (fav) fav.href = "data:image/svg+xml," + encodeURIComponent(icon(app));
    paintIcons();
    if (document.body) syncMusic();
    listeners.forEach(function (f) { f(); });
  }
  function refresh() { load(); apply(); }

  window.N661 = {
    get: function (k) { return state[k]; },
    set: function (k, v) {
      state[k] = v;
      try { localStorage.setItem(KEYS[k], typeof v === "boolean" ? (v ? "1" : "0") : v); } catch (e) { /* ignore */ }
      apply();
    },
    themes: COLOR_THEMES,
    theme: theme,
    icon: icon,
    host: host,
    play: play,
    cover: function (on) { covered = on; listeners.forEach(function (f) { f(); }); },
    today: function () { return colorThemeById(autoThemeForDate(new Date())); },
    effect: function () { return covered || calmQuery.matches ? "none" : theme().effect || "none"; },
    swatch: function (th) { var b = brand(th); return "linear-gradient(135deg," + b.hero + " 50%," + (th.id === "classic" ? b.mark : th.clean ? b.mark : b.steam) + " 50%)"; },
    onChange: function (f) { listeners.push(f); }
  };

  load();
  apply();
  document.addEventListener("DOMContentLoaded", apply);
  window.addEventListener("storage", refresh);
  window.addEventListener("pageshow", function (e) { if (e.persisted) { startAt = savedTime(); refresh(); } });
  darkQuery.addEventListener("change", apply);
})();

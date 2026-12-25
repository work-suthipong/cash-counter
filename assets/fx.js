/* Festival particle effects, shared by every page. Needs theme.js. */
(function () {
  "use strict";
  var EFFECT_LABELS = {
    none: "ไม่มี", snow: "เกล็ดหิมะ", rain: "ฝนตก", songkran: "สงกรานต์",
    loikrathong: "ลอยกระทง", lantern: "ลอยโคม", christmas: "คริสต์มาส",
    newyear: "ปีใหม่", valentine: "วาเลนไทน์", chinesenewyear: "ตรุษจีน",
    father: "วันพ่อ", mother: "วันแม่", forest: "ป่าเขียว",
    halloween: "ฮาโลวีน", ocean: "ทะเล", sakura: "ซากุระ",
    sunset: "พระอาทิตย์ตก", mint: "มิ้นต์", lavender: "ลาเวนเดอร์"
  };

  
  var fx = (function () {
    var canvas = document.createElement("canvas");
    canvas.id = "effectsCanvas"; canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5;display:none";
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var particles = [];
    var splashes = [];
    var rafId = null;
    var currentKey = "none";
    var W = 0, H = 0;
    var oceanPhase = 0;

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener("resize", function () {
      if (currentKey !== "none") resize();
    });

    function rand(a, b) { return a + Math.random() * (b - a); }
    function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

    /* ---- shared vector-drawn shapes (crisp + recolorable at any scale,
       unlike relying on how each OS's font renders a text glyph) ---- */

    // Classic 6-arm ice crystal: a line + a small "V" branch per arm.
    function drawSnowflake(x, y, r, rot, alpha, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color || "#ffffff";
      ctx.lineWidth = Math.max(0.6, r * 0.16);
      ctx.lineCap = "round";
      for (var i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((Math.PI * 2 / 6) * i);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.moveTo(0, -r * 0.55);
        ctx.lineTo(-r * 0.24, -r * 0.78);
        ctx.moveTo(0, -r * 0.55);
        ctx.lineTo(r * 0.24, -r * 0.78);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 4-point twinkle star — also doubles as a firework spark.
    function drawSpark(x, y, r, alpha, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
      ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
      ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
      ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
      ctx.fill();
      ctx.restore();
    }

    function drawHeart(x, y, r, rot, alpha, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.32);
      ctx.bezierCurveTo(r * 1.05, -r * 0.6, r * 1.55, r * 0.42, 0, r * 1.3);
      ctx.bezierCurveTo(-r * 1.55, r * 0.42, -r * 1.05, -r * 0.6, 0, r * 0.32);
      ctx.fill();
      ctx.restore();
    }

    // A falling sakura petal: a soft teardrop with a shallow notch at the
    // tip, the way a real cherry-blossom petal splits at its outer edge.
    function drawPetal(x, y, r, rot, alpha, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.72, -r * 0.3, r * 0.2, r * 0.68);
      ctx.quadraticCurveTo(0, r, -r * 0.2, r * 0.68);
      ctx.quadraticCurveTo(-r * 0.72, -r * 0.3, 0, -r);
      ctx.fill();
      ctx.restore();
    }

    // A drifting leaf: pointed oval + a center vein, so it reads as an
    // actual leaf rather than a plain dot once it's tumbling in the wind.
    function drawLeaf(x, y, r, rot, alpha, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.58, -r * 0.15, 0, r);
      ctx.quadraticCurveTo(-r * 0.58, -r * 0.15, 0, -r);
      ctx.fill();
      ctx.strokeStyle = "rgba(40,30,10,0.22)";
      ctx.lineWidth = Math.max(0.5, r * 0.09);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.82);
      ctx.lineTo(0, r * 0.82);
      ctx.stroke();
      ctx.restore();
    }

    // A small flying bat: a body plus two wings that squash vertically to
    // fake a flap, so it reads as flying rather than just gliding flat.
    function drawBat(x, y, r, wingPhase, alpha, color) {
      var flap = Math.max(0.18, Math.abs(Math.sin(wingPhase)));
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color || "#2a2436";
      ctx.save();
      ctx.scale(1, flap);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-r * 0.7, -r * 0.55, -r * 1.15, -r * 0.1);
      ctx.quadraticCurveTo(-r * 0.6, r * 0.12, 0, 0.01);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r * 0.7, -r * 0.55, r * 1.15, -r * 0.1);
      ctx.quadraticCurveTo(r * 0.6, r * 0.12, 0, 0.01);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.22, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawCoin(x, y, r, spin, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      var squash = Math.max(0.16, Math.abs(Math.cos(spin)));
      var grad = ctx.createLinearGradient(x - r, y, x + r, y);
      grad.addColorStop(0, "#c89230");
      grad.addColorStop(0.45, "#ffe9a8");
      grad.addColorStop(0.55, "#ffe9a8");
      grad.addColorStop(1, "#c89230");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y, Math.max(1.6, r * squash), r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#9a6e22";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // Warm paper sky lantern (Yi Peng) — reused with a red/gold palette
    // for Chinese New Year lanterns too.
    function drawSkyLantern(x, y, r, flicker, palette) {
      var pal = palette || { top: "#fff2cf", bottom: "#e8a23f", glow: "255,210,130" };
      var glowAlpha = 0.6 + Math.sin(flicker) * 0.12;
      ctx.save();
      ctx.globalAlpha = glowAlpha;
      var grad = ctx.createRadialGradient(x, y + r * 0.3, 0, x, y + r * 0.3, r * 2.6);
      grad.addColorStop(0, "rgba(" + pal.glow + ",0.85)");
      grad.addColorStop(1, "rgba(" + pal.glow + ",0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y + r * 0.3, r * 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.96;
      var bodyGrad = ctx.createLinearGradient(x, y - r, x, y + r * 1.1);
      bodyGrad.addColorStop(0, pal.top);
      bodyGrad.addColorStop(1, pal.bottom);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.72, y - r * 0.55);
      ctx.quadraticCurveTo(x - r * 0.95, y + r * 0.35, x - r * 0.42, y + r * 1.05);
      ctx.quadraticCurveTo(x, y + r * 1.3, x + r * 0.42, y + r * 1.05);
      ctx.quadraticCurveTo(x + r * 0.95, y + r * 0.35, x + r * 0.72, y - r * 0.55);
      ctx.quadraticCurveTo(x, y - r * 1.15, x - r * 0.72, y - r * 0.55);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = Math.max(0.5, r * 0.05);
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.1); ctx.lineTo(x, y + r * 1.2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "rgba(255,225,150,0.9)";
      ctx.beginPath();
      ctx.ellipse(x, y + r * 1.05, r * 0.3, r * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Lotus-flower krathong: banana-leaf base + alternating pink/cream
    // petals + a small candle flame, with a soft blue reflection below.
    // A tiny 5-petal flower (marigold/jasmine), used to ring the krathong —
    // reads as an actual flower instead of a flat dot.
    function drawTinyFlower(x, y, r, petalColor, centerColor) {
      ctx.fillStyle = petalColor;
      for (var k = 0; k < 5; k++) {
        var fa = (k / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(fa) * r * 0.55, y + Math.sin(fa) * r * 0.55 * 0.75, r * 0.5, r * 0.32, fa, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = centerColor;
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.32, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Banana-leaf cone fold ring (the "jeeb" pleats) — a zigzag ring of
    // pointed leaf tips around the float, which is what actually reads as
    // "krathong" rather than a generic flower/basket shape.
    function drawLeafRing(x, by, rOuter, rInner, sq, points, color, rotate) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (var k = 0; k <= points * 2; k++) {
        var ang = (k / (points * 2)) * Math.PI * 2 + (rotate || 0);
        var rad = (k % 2 === 0) ? rOuter : rInner;
        var px = x + Math.cos(ang) * rad;
        var py = by + Math.sin(ang) * rad * sq;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    // A krathong: tiered banana-leaf float (two pleated leaf rings), a
    // ring of marigold + jasmine flowers, a candle and three incense
    // sticks at the centre, with a soft water reflection underneath.
    function drawKrathong(x, y, r, bob) {
      var by = y + Math.sin(bob) * 3;
      var sq = 0.42;

      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = "#bfe3f5";
      ctx.beginPath(); ctx.ellipse(x, by + r * 0.58, r * 1.15, r * sq * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.98;

      // Outer pleated leaf ring (darker, banana-leaf green).
      drawLeafRing(x, by, r * 1.08, r * 0.86, sq, 16, "#27451f", 0);
      drawLeafRing(x, by, r * 1.0, r * 0.8, sq, 16, "#3c6b32", 0);
      // Inner pleated leaf ring, rotated half a step for a layered look.
      drawLeafRing(x, by, r * 0.72, r * 0.56, sq, 14, "#4f8a43", Math.PI / 14);

      // Flower ring: marigold-orange alternating with jasmine-white.
      var flowerR = r * 0.14;
      for (var pet = 0; pet < 10; pet++) {
        var ang = (pet / 10) * Math.PI * 2;
        var fx = x + Math.cos(ang) * r * 0.52;
        var fy = by + Math.sin(ang) * r * 0.52 * sq;
        if (pet % 2 === 0) {
          drawTinyFlower(fx, fy, flowerR, "#f3a73a", "#7a4a16");
        } else {
          drawTinyFlower(fx, fy, flowerR * 0.85, "#fdfaf0", "#f5c84a");
        }
      }

      // Raised cream centre platform that holds the candle + incense.
      ctx.fillStyle = "#e9d9b8";
      ctx.beginPath(); ctx.ellipse(x, by, r * 0.3, r * 0.3 * sq, 0, 0, Math.PI * 2); ctx.fill();

      // Three incense sticks, fanned slightly, with glowing tips.
      var incenseAngles = [-0.32, 0, 0.32];
      for (var ic = 0; ic < incenseAngles.length; ic++) {
        var ia = incenseAngles[ic];
        var baseX = x + Math.sin(ia) * r * 0.08, baseY = by - r * 0.03;
        var tipX = x + Math.sin(ia) * r * 0.32, tipY = by - r * 0.62;
        ctx.strokeStyle = "#8a6a4a";
        ctx.lineWidth = Math.max(0.6, r * 0.045);
        ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(tipX, tipY); ctx.stroke();
        ctx.fillStyle = "#e0623f";
        ctx.beginPath(); ctx.arc(tipX, tipY, r * 0.05, 0, Math.PI * 2); ctx.fill();
      }

      // Candle: short body + warm glow + flame.
      var cx = x, cTopY = by - r * 0.5, cBotY = by - r * 0.05;
      ctx.fillStyle = "#fbf3e2";
      ctx.fillRect(cx - r * 0.07, cTopY, r * 0.14, cBotY - cTopY);

      var flameGlow = ctx.createRadialGradient(cx, cTopY - r * 0.05, 0, cx, cTopY - r * 0.05, r * 0.95);
      flameGlow.addColorStop(0, "rgba(255,210,120,0.65)");
      flameGlow.addColorStop(1, "rgba(255,210,120,0)");
      ctx.fillStyle = flameGlow;
      ctx.beginPath(); ctx.arc(cx, cTopY - r * 0.05, r * 0.95, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffcf6b";
      ctx.beginPath(); ctx.ellipse(cx, cTopY - r * 0.12, r * 0.09, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff3cf";
      ctx.beginPath(); ctx.ellipse(cx, cTopY - r * 0.14, r * 0.04, r * 0.08, 0, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    }

    var SONGKRAN_TINTS = ["rgba(255,255,255,0.5)", "rgba(255,205,225,0.4)", "rgba(185,225,255,0.4)", "rgba(255,240,190,0.4)"];

    function buildParticles(key) {
      particles = [];
      splashes = [];
      var i, n;

      if (key === "snow" || key === "christmas") {
        n = key === "christmas" ? 24 : 28;
        for (i = 0; i < n; i++) {
          particles.push({
            type: "snow", x: rand(0, W), y: rand(-H, H), r: rand(5, 11),
            vy: rand(16, 34), drift: rand(-10, 10), sway: rand(0, Math.PI * 2),
            swaySpeed: rand(0.4, 1), rot: rand(0, Math.PI * 2), rotSpeed: rand(-0.6, 0.6),
            opacity: rand(0.55, 0.95)
          });
        }
        if (key === "christmas") {
          for (i = 0; i < 9; i++) {
            particles.push({
              type: "sparkle", x: rand(0, W), y: rand(0, H), r: rand(3, 5.5),
              phase: rand(0, Math.PI * 2), speed: rand(1.2, 2.2)
            });
          }
        }
      } else if (key === "rain") {
        for (i = 0; i < 55; i++) {
          particles.push({
            type: "rain", x: rand(0, W), y: rand(-H, H), len: rand(16, 28),
            vy: rand(540, 780), opacity: rand(0.22, 0.5)
          });
        }
      } else if (key === "songkran") {
        for (i = 0; i < 7; i++) {
          particles.push({
            type: "puff", x: rand(0, W), y: rand(0, H), r: rand(18, 34),
            vx: rand(-6, 6), vy: rand(-10, -3), color: pick(SONGKRAN_TINTS),
            life: rand(0, 1), speed: rand(0.12, 0.22)
          });
        }
        particles.burstTimer = 0;
      } else if (key === "loikrathong" || key === "lantern") {
        if (key === "loikrathong") {
          for (i = 0; i < 6; i++) {
            particles.push({
              type: "krathong", x: rand(0, W), y: H - rand(22, 75),
              vx: rand(6, 15), r: rand(15, 22), bob: rand(0, Math.PI * 2),
              bobSpeed: rand(0.6, 1.1)
            });
          }
        }
        n = key === "lantern" ? 8 : 4;
        for (i = 0; i < n; i++) {
          particles.push({
            type: "lantern", x: rand(0, W), y: rand(H * 0.3, H + 60),
            vy: rand(-24, -13), drift: rand(-6, 6), r: rand(11, 17),
            flicker: rand(0, Math.PI * 2), resetDelay: rand(0, 6)
          });
        }
      } else if (key === "newyear") {
        var confettiColors = ["#f3d9a8", "#e85d75", "#5aa9e6", "#7bc67e", "#ffd166"];
        for (i = 0; i < 22; i++) {
          particles.push({
            type: "confetti", x: rand(0, W), y: rand(-H, H), size: rand(5, 9),
            vy: rand(40, 90), drift: rand(-20, 20), rot: rand(0, Math.PI * 2),
            rotSpeed: rand(-2.5, 2.5), color: pick(confettiColors), opacity: rand(0.75, 1)
          });
        }
      } else if (key === "valentine") {
        for (i = 0; i < 15; i++) {
          particles.push({
            type: "heart", x: rand(0, W), y: rand(H * 0.2, H + 60), r: rand(6, 11),
            vy: rand(-22, -12), drift: rand(-6, 6), sway: rand(0, Math.PI * 2),
            swaySpeed: rand(0.5, 1), rot: rand(-0.2, 0.2),
            color: pick(["#e8536b", "#f08aa0", "#d63b57"]), resetDelay: rand(0, 5)
          });
        }
      } else if (key === "chinesenewyear") {
        for (i = 0; i < 8; i++) {
          particles.push({
            type: "envelope", x: rand(0, W), y: rand(-H, H), size: rand(14, 20),
            vy: rand(30, 60), drift: rand(-8, 8), rot: rand(-0.15, 0.15),
            rotSpeed: rand(-0.4, 0.4)
          });
        }
        for (i = 0; i < 9; i++) {
          particles.push({
            type: "coin", x: rand(0, W), y: rand(-H, H), r: rand(6, 10),
            vy: rand(50, 90), spin: rand(0, Math.PI * 2), spinSpeed: rand(2, 4),
            opacity: rand(0.85, 1)
          });
        }
        for (i = 0; i < 3; i++) {
          particles.push({
            type: "lanternRed", x: rand(0, W), y: rand(H * 0.3, H + 60),
            vy: rand(-18, -10), drift: rand(-5, 5), r: rand(12, 16),
            flicker: rand(0, Math.PI * 2), resetDelay: rand(0, 6)
          });
        }
      } else if (key === "sakura") {
        var petalColors = ["#ffd3e0", "#ffc0d4", "#ffe3ec"];
        for (i = 0; i < 20; i++) {
          particles.push({
            type: "petal", x: rand(0, W), y: rand(-H, H), r: rand(5, 9),
            vy: rand(12, 24), drift: rand(-14, 14), sway: rand(0, Math.PI * 2),
            swaySpeed: rand(0.5, 1.1), rot: rand(0, Math.PI * 2), rotSpeed: rand(-1.2, 1.2),
            opacity: rand(0.65, 0.95), color: pick(petalColors)
          });
        }
      } else if (key === "forest") {
        var leafColors = ["#7a9a4a", "#9bb55c", "#c9a24a", "#8a6a34"];
        for (i = 0; i < 14; i++) {
          particles.push({
            type: "leaf", x: rand(0, W), y: rand(-H, H), r: rand(6, 10),
            vy: rand(10, 20), gustPhase: rand(0, Math.PI * 2), gustSpeed: rand(0.5, 1),
            rot: rand(0, Math.PI * 2), rotSpeed: rand(-1.8, 1.8),
            opacity: rand(0.7, 1), color: pick(leafColors)
          });
        }
        particles.gustTimer = rand(2, 4);
      } else if (key === "ocean") {
        oceanPhase = 0;
      } else if (key === "father") {
        for (i = 0; i < 12; i++) {
          particles.push({
            type: "flowerDrop", x: rand(0, W), y: rand(-H, H), r: rand(7, 11),
            vy: rand(13, 24), drift: rand(-10, 10), sway: rand(0, Math.PI * 2),
            swaySpeed: rand(0.4, 0.9), rot: rand(0, Math.PI * 2), rotSpeed: rand(-0.5, 0.5),
            opacity: rand(0.7, 1), petalColor: "#f3a73a", centerColor: "#7a4a16"
          });
        }
      } else if (key === "mother") {
        for (i = 0; i < 12; i++) {
          particles.push({
            type: "flowerDrop", x: rand(0, W), y: rand(-H, H), r: rand(6, 10),
            vy: rand(13, 24), drift: rand(-10, 10), sway: rand(0, Math.PI * 2),
            swaySpeed: rand(0.4, 0.9), rot: rand(0, Math.PI * 2), rotSpeed: rand(-0.5, 0.5),
            opacity: rand(0.75, 1), petalColor: "#fdfaf0", centerColor: "#f5c84a"
          });
        }
      } else if (key === "halloween") {
        for (i = 0; i < 4; i++) {
          particles.push({
            type: "bat", x: rand(0, W), y: rand(H * 0.1, H * 0.6), r: rand(10, 16),
            vx: pick([-1, 1]) * rand(22, 38), bob: rand(0, Math.PI * 2), bobSpeed: rand(0.8, 1.4),
            wingPhase: rand(0, Math.PI * 2), wingSpeed: rand(7, 10), opacity: rand(0.75, 0.95)
          });
        }
        var fogTints = ["rgba(90,75,115,0.3)", "rgba(60,55,80,0.3)"];
        for (i = 0; i < 6; i++) {
          particles.push({
            type: "puff", x: rand(0, W), y: rand(H * 0.4, H), r: rand(26, 46),
            vx: rand(-4, 4), vy: rand(-4, 2), color: pick(fogTints),
            life: rand(0, 1), speed: rand(0.06, 0.12)
          });
        }
        for (i = 0; i < 5; i++) {
          particles.push({
            type: "sparkle", x: rand(0, W), y: rand(0, H), r: rand(2.5, 4),
            phase: rand(0, Math.PI * 2), speed: rand(1, 1.8), color: "#ff8c3b"
          });
        }
      } else if (key === "sunset") {
        for (i = 0; i < 16; i++) {
          particles.push({
            type: "ember", x: rand(0, W), y: rand(0, H), r: rand(1.6, 3.2),
            vy: rand(-18, -8), drift: rand(-6, 6), phase: rand(0, Math.PI * 2),
            speed: rand(0.8, 1.6), color: pick(["#ffb25c", "#ff8a5c", "#ffd37a"])
          });
        }
      } else if (key === "mint") {
        for (i = 0; i < 14; i++) {
          particles.push({
            type: "bubble", x: rand(0, W), y: rand(0, H + 40), r: rand(3, 7),
            vy: rand(-26, -14), wobble: rand(0, Math.PI * 2), wobbleSpeed: rand(0.8, 1.6),
            opacity: rand(0.35, 0.65)
          });
        }
      } else if (key === "lavender") {
        for (i = 0; i < 16; i++) {
          particles.push({
            type: "mote", x: rand(0, W), y: rand(0, H), r: rand(2, 3.6),
            vy: rand(-8, -2), drift: rand(-8, 8), phase: rand(0, Math.PI * 2),
            speed: rand(0.6, 1.3), color: "#caa6ef"
          });
        }
      }
    }

    function step(dt) {
      ctx.clearRect(0, 0, W, H);
      var i, p;

      for (i = 0; i < particles.length; i++) {
        p = particles[i];
        if (p.type === "snow") {
          p.sway += p.swaySpeed * dt;
          p.rot += p.rotSpeed * dt;
          p.y += p.vy * dt;
          p.x += Math.sin(p.sway) * 8 * dt + p.drift * dt * 0.2;
          if (p.y > H + 14) { p.y = -14; p.x = rand(0, W); }
          if (p.x < -14) p.x = W + 14;
          if (p.x > W + 14) p.x = -14;
          drawSnowflake(p.x, p.y, p.r, p.rot, p.opacity, "#ffffff");
        } else if (p.type === "sparkle") {
          p.phase += p.speed * dt;
          var a = (Math.sin(p.phase) + 1) / 2;
          drawSpark(p.x, p.y, p.r, 0.3 + a * 0.6, p.color || "#ffd77a");
        } else if (p.type === "rain") {
          p.y += p.vy * dt;
          if (p.y > H + 20) { p.y = -20; p.x = rand(0, W); }
          ctx.save();
          ctx.globalAlpha = p.opacity;
          var rg = ctx.createLinearGradient(p.x, p.y, p.x - 4, p.y + p.len);
          rg.addColorStop(0, "rgba(210,230,245,0.9)");
          rg.addColorStop(1, "rgba(210,230,245,0)");
          ctx.strokeStyle = rg;
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 4, p.y + p.len);
          ctx.stroke();
          ctx.restore();
        } else if (p.type === "puff") {
          p.life += p.speed * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.life > 1) p.life -= 1;
          var puffAlpha = Math.sin(p.life * Math.PI) * 0.55;
          ctx.save();
          ctx.globalAlpha = puffAlpha;
          var pg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          pg.addColorStop(0, p.color);
          pg.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (p.type === "krathong") {
          p.bob += p.bobSpeed * dt;
          p.x += p.vx * dt;
          if (p.x - p.r > W) p.x = -p.r;
          drawKrathong(p.x, p.y, p.r, p.bob);
        } else if (p.type === "lantern" || p.type === "lanternRed") {
          if (p.resetDelay > 0) { p.resetDelay -= dt; continue; }
          p.y += p.vy * dt;
          p.x += p.drift * dt;
          p.flicker += dt * 3;
          if (p.y < -30) { p.y = H + rand(0, 60); p.x = rand(0, W); }
          drawSkyLantern(p.x, p.y, p.r, p.flicker, p.type === "lanternRed"
            ? { top: "#ffb199", bottom: "#c43b3b", glow: "255,120,100" }
            : null);
        } else if (p.type === "confetti") {
          p.y += p.vy * dt;
          p.x += p.drift * dt;
          p.rot += p.rotSpeed * dt;
          if (p.y > H + 12) { p.y = -12; p.x = rand(0, W); }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.opacity;
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
          ctx.restore();
        } else if (p.type === "heart") {
          if (p.resetDelay > 0) { p.resetDelay -= dt; continue; }
          p.sway += p.swaySpeed * dt;
          p.y += p.vy * dt;
          p.x += Math.sin(p.sway) * 10 * dt;
          var heartFade = p.y < H * 0.3 ? Math.max(0, p.y / (H * 0.3)) : 1;
          if (p.y < -20) { p.y = H + rand(0, 60); p.x = rand(0, W); }
          drawHeart(p.x, p.y, p.r, p.rot, 0.55 + heartFade * 0.35, p.color);
        } else if (p.type === "envelope") {
          p.y += p.vy * dt;
          p.x += p.drift * dt;
          p.rot += p.rotSpeed * dt;
          if (p.y > H + 20) { p.y = -20; p.x = rand(0, W); }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = 0.95;
          ctx.fillStyle = "#c43b3b";
          ctx.fillRect(-p.size * 0.5, -p.size * 0.65, p.size, p.size * 1.3);
          ctx.fillStyle = "#ffd77a";
          ctx.beginPath();
          ctx.moveTo(-p.size * 0.5, -p.size * 0.65);
          ctx.lineTo(0, 0);
          ctx.lineTo(p.size * 0.5, -p.size * 0.65);
          ctx.fill();
          ctx.fillStyle = "#f6c453";
          ctx.beginPath(); ctx.arc(0, -p.size * 0.1, p.size * 0.14, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (p.type === "coin") {
          p.y += p.vy * dt;
          p.spin += p.spinSpeed * dt;
          if (p.y > H + 16) { p.y = -16; p.x = rand(0, W); }
          drawCoin(p.x, p.y, p.r, p.spin, p.opacity);
        } else if (p.type === "petal") {
          p.sway += p.swaySpeed * dt;
          p.rot += p.rotSpeed * dt;
          p.y += p.vy * dt;
          p.x += Math.sin(p.sway) * 14 * dt + p.drift * dt * 0.3;
          if (p.y > H + 14) { p.y = -14; p.x = rand(0, W); }
          if (p.x < -14) p.x = W + 14;
          if (p.x > W + 14) p.x = -14;
          drawPetal(p.x, p.y, p.r, p.rot, p.opacity, p.color);
        } else if (p.type === "leaf") {
          p.gustPhase += p.gustSpeed * dt;
          p.rot += p.rotSpeed * dt;
          var gust = Math.sin(p.gustPhase);
          p.y += p.vy * dt;
          p.x += (22 + gust * 26) * dt;
          if (p.y > H + 16) { p.y = -16; p.x = rand(-40, W * 0.3); }
          if (p.x > W + 16) { p.x = -16; p.y = rand(0, H); }
          drawLeaf(p.x, p.y, p.r, p.rot, p.opacity, p.color);
        } else if (p.type === "flowerDrop") {
          p.sway += p.swaySpeed * dt;
          p.rot += p.rotSpeed * dt;
          p.y += p.vy * dt;
          p.x += Math.sin(p.sway) * 12 * dt + p.drift * dt * 0.3;
          if (p.y > H + 14) { p.y = -14; p.x = rand(0, W); }
          if (p.x < -14) p.x = W + 14;
          if (p.x > W + 14) p.x = -14;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.opacity;
          drawTinyFlower(0, 0, p.r, p.petalColor, p.centerColor);
          ctx.restore();
        } else if (p.type === "bat") {
          p.bob += p.bobSpeed * dt;
          p.wingPhase += p.wingSpeed * dt;
          p.x += p.vx * dt;
          p.y += Math.sin(p.bob) * 18 * dt;
          if (p.vx > 0 && p.x > W + 20) { p.x = -20; p.y = rand(H * 0.1, H * 0.6); }
          if (p.vx < 0 && p.x < -20) { p.x = W + 20; p.y = rand(H * 0.1, H * 0.6); }
          drawBat(p.x, p.y, p.r, p.wingPhase, p.opacity, "#2a2436");
        } else if (p.type === "ember") {
          p.phase += p.speed * dt;
          p.y += p.vy * dt;
          p.x += Math.sin(p.phase) * 10 * dt + p.drift * dt * 0.2;
          if (p.y < -10) { p.y = H + 10; p.x = rand(0, W); }
          var emberA = 0.4 + (Math.sin(p.phase * 1.3) + 1) / 2 * 0.5;
          ctx.save();
          ctx.globalAlpha = emberA;
          var emberGrad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.4);
          emberGrad.addColorStop(0, p.color);
          emberGrad.addColorStop(1, "rgba(255,138,92,0)");
          ctx.fillStyle = emberGrad;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.4, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (p.type === "bubble") {
          p.wobble += p.wobbleSpeed * dt;
          p.y += p.vy * dt;
          p.x += Math.sin(p.wobble) * 8 * dt;
          if (p.y < -10) { p.y = H + 10; p.x = rand(0, W); }
          ctx.save();
          ctx.globalAlpha = p.opacity;
          ctx.strokeStyle = "rgba(255,255,255,0.8)";
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = "rgba(210,250,235,0.18)";
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (p.type === "mote") {
          p.phase += p.speed * dt;
          p.y += p.vy * dt;
          p.x += Math.sin(p.phase) * 6 * dt + p.drift * dt * 0.2;
          if (p.y < -10) { p.y = H + 10; p.x = rand(0, W); }
          if (p.x < -10) p.x = W + 10;
          if (p.x > W + 10) p.x = -10;
          var moteA = 0.3 + (Math.sin(p.phase * 1.4) + 1) / 2 * 0.5;
          drawSpark(p.x, p.y, p.r, moteA, p.color);
        }
      }

      // Songkran water bursts: a periodic splash of droplets thrown from a
      // random point, like being splashed rather than just rain falling.
      if (particles.burstTimer !== undefined) {
        particles.burstTimer -= dt;
        if (particles.burstTimer <= 0) {
          particles.burstTimer = rand(0.7, 1.3);
          var bx = rand(W * 0.1, W * 0.9), bpy = rand(H * 0.25, H * 0.75);
          var dropCount = 7;
          for (var bd = 0; bd < dropCount; bd++) {
            var bang = (bd / dropCount) * Math.PI * 2 + rand(-0.2, 0.2);
            splashes.push({
              kind: "drop", x: bx, y: bpy, vx: Math.cos(bang) * rand(60, 130),
              vy: Math.sin(bang) * rand(60, 130) - 40, life: 1
            });
          }
          splashes.push({ kind: "ring", x: bx, y: bpy, r: 2, max: rand(26, 40), opacity: 0.55 });
        }
      }

      if (splashes.length) {
        for (var sIdx = splashes.length - 1; sIdx >= 0; sIdx--) {
          var sp = splashes[sIdx];
          if (sp.kind === "ring") {
            sp.r += 55 * dt;
            sp.opacity -= dt * 1.3;
            if (sp.opacity <= 0 || sp.r > sp.max) { splashes.splice(sIdx, 1); continue; }
            ctx.save();
            ctx.globalAlpha = sp.opacity;
            ctx.strokeStyle = "#7ec3ec";
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(sp.x, sp.y, sp.r, sp.r * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          } else {
            sp.vy += 220 * dt;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.life -= dt * 1.4;
            if (sp.life <= 0) { splashes.splice(sIdx, 1); continue; }
            ctx.save();
            ctx.globalAlpha = Math.max(0, sp.life) * 0.85;
            ctx.fillStyle = "#5fa9e0";
            ctx.beginPath(); ctx.ellipse(sp.x, sp.y, 2.4, 3.6, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        }
      }

      // New Year fireworks: a rocket climbs with a fading trail, then
      // bursts into two layers of sparks (a bright inner ring, a dimmer
      // outer one) with a quick white flash at the pop, like a real shell.
      if (particles.rocketTimer === undefined && currentKey === "newyear") particles.rocketTimer = rand(0.3, 0.9);
      if (particles.rocketTimer !== undefined) {
        particles.rocketTimer -= dt;
        if (particles.rocketTimer <= 0) {
          particles.rocketTimer = rand(1.1, 2.1);
          var rx0 = rand(W * 0.15, W * 0.85);
          splashes.push({
            kind: "rocket", x: rx0, y: H + 10, vy: rand(-340, -280),
            targetY: rand(H * 0.14, H * 0.42), trail: [], color: pick(["#ffd166", "#e85d75", "#5aa9e6", "#7bc67e", "#ffffff"])
          });
        }
      }
      for (var rk = splashes.length - 1; rk >= 0; rk--) {
        var rocket = splashes[rk];
        if (rocket.kind !== "rocket") continue;
        rocket.trail.push({ x: rocket.x, y: rocket.y });
        if (rocket.trail.length > 7) rocket.trail.shift();
        rocket.x += rand(-6, 6) * dt;
        rocket.y += rocket.vy * dt;
        for (var rt = 0; rt < rocket.trail.length; rt++) {
          var tp = rocket.trail[rt];
          drawSpark(tp.x, tp.y, 1.6, (rt / rocket.trail.length) * 0.5, "#ffe9b0");
        }
        if (rocket.y <= rocket.targetY) {
          splashes.splice(rk, 1);
          splashes.push({ kind: "flash", x: rocket.x, y: rocket.y, life: 1 });
          var ringColors = [rocket.color, "#ffffff"];
          for (var ring = 0; ring < 2; ring++) {
            var ringCount = ring === 0 ? 20 : 14;
            var ringSpeed = ring === 0 ? [90, 160] : [40, 80];
            for (var fs = 0; fs < ringCount; fs++) {
              var fAng = (fs / ringCount) * Math.PI * 2 + rand(-0.12, 0.12);
              var fSpeed = rand(ringSpeed[0], ringSpeed[1]);
              splashes.push({
                kind: "spark", x: rocket.x, y: rocket.y,
                vx: Math.cos(fAng) * fSpeed, vy: Math.sin(fAng) * fSpeed,
                life: 1, color: ringColors[ring], r: ring === 0 ? rand(2.6, 4) : rand(1.6, 2.6),
                twinkle: rand(0, Math.PI * 2)
              });
            }
          }
        }
      }
      for (var fl = splashes.length - 1; fl >= 0; fl--) {
        var flash = splashes[fl];
        if (flash.kind !== "flash") continue;
        flash.life -= dt * 3.2;
        if (flash.life <= 0) { splashes.splice(fl, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, flash.life) * 0.5;
        var flashGrad = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, 34);
        flashGrad.addColorStop(0, "rgba(255,255,255,0.9)");
        flashGrad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = flashGrad;
        ctx.beginPath(); ctx.arc(flash.x, flash.y, 34, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      for (var sk = splashes.length - 1; sk >= 0; sk--) {
        var spark = splashes[sk];
        if (spark.kind !== "spark") continue;
        spark.vy += 70 * dt;
        spark.vx *= (1 - dt * 0.35);
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.life -= dt * 0.75;
        if (spark.life <= 0) { splashes.splice(sk, 1); continue; }
        spark.twinkle += dt * 9;
        var sparkA = Math.max(0, spark.life) * (0.65 + Math.sin(spark.twinkle) * 0.35);
        drawSpark(spark.x, spark.y, spark.r, sparkA, spark.color);
      }

      // Forest breeze: an occasional soft curved streak sweeping across,
      // just enough to read as a gust pushing the leaves along.
      if (currentKey === "forest") {
        particles.gustTimer -= dt;
        if (particles.gustTimer <= 0) {
          particles.gustTimer = rand(2.5, 4.5);
          splashes.push({ kind: "gust", x: -40, y: rand(H * 0.15, H * 0.7), life: 1 });
        }
      }
      for (var gu = splashes.length - 1; gu >= 0; gu--) {
        var gust = splashes[gu];
        if (gust.kind !== "gust") continue;
        gust.x += 260 * dt;
        gust.life -= dt * 0.7;
        if (gust.life <= 0 || gust.x > W + 60) { splashes.splice(gu, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, gust.life) * 0.18;
        ctx.strokeStyle = "#eef6df";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(gust.x - 50, gust.y + 10);
        ctx.quadraticCurveTo(gust.x, gust.y - 14, gust.x + 50, gust.y + 6);
        ctx.stroke();
        ctx.restore();
      }

      // Ocean: a couple of soft, slow wave crests scrolling along the very
      // bottom edge, with the odd glint of light on the water.
      if (currentKey === "ocean") {
        oceanPhase += dt;
        var waveBands = [
          { amp: 9, freq: 0.014, speed: 0.55, baseY: H - 28, color: "rgba(58,142,186,0.32)" },
          { amp: 13, freq: 0.009, speed: 0.35, baseY: H - 13, color: "rgba(24,96,142,0.34)" }
        ];
        for (var wb = 0; wb < waveBands.length; wb++) {
          var band = waveBands[wb];
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(0, H);
          ctx.lineTo(0, band.baseY + Math.sin(oceanPhase * band.speed) * band.amp);
          for (var wx = 0; wx <= W; wx += 20) {
            var wy = band.baseY + Math.sin(wx * band.freq + oceanPhase * band.speed) * band.amp;
            ctx.lineTo(wx, wy);
          }
          ctx.lineTo(W, H);
          ctx.closePath();
          ctx.fillStyle = band.color;
          ctx.fill();
          // A brighter foam line along the crest so the wave reads clearly
          // against light or dark backgrounds alike.
          ctx.beginPath();
          ctx.moveTo(0, band.baseY + Math.sin(oceanPhase * band.speed) * band.amp);
          for (var wfx = 0; wfx <= W; wfx += 20) {
            var wfy = band.baseY + Math.sin(wfx * band.freq + oceanPhase * band.speed) * band.amp;
            ctx.lineTo(wfx, wfy);
          }
          ctx.strokeStyle = "rgba(255,255,255,0.55)";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
        if (particles.oceanGlintTimer === undefined) particles.oceanGlintTimer = 0;
        particles.oceanGlintTimer -= dt;
        if (particles.oceanGlintTimer <= 0) {
          particles.oceanGlintTimer = rand(0.2, 0.5);
          var glintX = rand(0, W);
          var glintY = (H - 22) + Math.sin(glintX * 0.014 + oceanPhase * 0.55) * 7 - rand(0, 4);
          splashes.push({ kind: "oceanGlint", x: glintX, y: glintY, life: 1 });
        }
        for (var og = splashes.length - 1; og >= 0; og--) {
          var glint = splashes[og];
          if (glint.kind !== "oceanGlint") continue;
          glint.life -= dt * 2.4;
          if (glint.life <= 0) { splashes.splice(og, 1); continue; }
          drawSpark(glint.x, glint.y, 2, Math.max(0, glint.life) * 0.75, "#ffffff");
        }
      }

      ctx.globalAlpha = 1;
    }

    var lastT = null;
    function loop(t) {
      if (lastT === null) lastT = t;
      var dt = Math.min((t - lastT) / 1000, 0.05);
      lastT = t;
      step(dt);
      rafId = requestAnimationFrame(loop);
    }

    function stop() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }
    function start(key) {
      stop();
      currentKey = key;
      if (key === "none" || !EFFECT_LABELS.hasOwnProperty(key)) {
        canvas.style.display = "none";
        return;
      }
      resize();
      canvas.style.display = "block";
      buildParticles(key);
      lastT = null;
      rafId = requestAnimationFrame(loop);
    }

    return { start: start, stop: stop };
  })();
  function sync() { fx.start(N661.effect()); }
  N661.onChange(sync);
  sync();
})();

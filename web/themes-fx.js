window.THEMES_FX = (() => {
  function createRenderer(canvas, themeId, isPreview) {
    const ctx = canvas.getContext("2d", { alpha: false });
    let w = 0;
    let h = 0;
    let dpr = isPreview ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
    let t = Math.random() * 50;
    let items = [];
    let snowHeap = null;
    let snowCols = 0;
    let ripples = [];
    let cachedBg = null;

    function rand(a, b) {
      return a + Math.random() * (b - a);
    }

    function buildBackdropGradient() {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      if (themeId === "anim-christmas") {
        g.addColorStop(0, "#050b14");
        g.addColorStop(0.6, "#091523");
        g.addColorStop(1, "#0d1f2d");
      } else if (themeId === "anim-blizzard") {
        g.addColorStop(0, "#070c14");
        g.addColorStop(1, "#0e1a28");
      } else if (themeId === "anim-cyber") {
        g.addColorStop(0, "#0c0618");
        g.addColorStop(0.55, "#190b2c");
        g.addColorStop(1, "#090412");
      } else if (themeId === "anim-sakura") {
        g.addColorStop(0, "#120912");
        g.addColorStop(1, "#1e0e1c");
      } else if (themeId === "anim-ocean") {
        g.addColorStop(0, "#040d16");
        g.addColorStop(1, "#081c2e");
      } else if (themeId === "anim-embers") {
        g.addColorStop(0, "#0f0706");
        g.addColorStop(1, "#1d0b08");
      } else {
        return null;
      }
      return g;
    }

    function initData() {
      items = [];
      ripples = [];
      snowHeap = null;
      cachedBg = buildBackdropGradient();
      const s = isPreview ? 0.42 : 1;

      if (themeId === "anim-christmas") {
        snowCols = Math.max(24, Math.floor(w / (isPreview ? 3 : 5)));
        snowHeap = new Float32Array(snowCols);
        const capInit = Math.max(1, h * 0.06);
        for (let i = 0; i < snowCols; i++) {
          snowHeap[i] = Math.min(capInit, (isPreview ? 3 : 6) + Math.sin(i * 0.14) * (isPreview ? 1.5 : 3.5));
        }
        const count = Math.round(90 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: rand(1.1, isPreview ? 2.1 : 3.3),
            vy: rand(0.42, 1.1),
            vx: rand(-0.22, 0.22),
            phase: Math.random() * 6.28,
            alpha: rand(0.4, 0.95)
          });
        }
      } else if (themeId === "anim-blizzard") {
        const count = Math.round(120 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: rand(0.9, isPreview ? 1.8 : 2.6),
            vy: rand(1.2, 2.5),
            vx: rand(-1.6, -0.7),
            alpha: rand(0.25, 0.85)
          });
        }
      } else if (themeId === "anim-constellation") {
        const count = Math.round(46 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            vx: rand(-0.22, 0.22),
            vy: rand(-0.22, 0.22),
            r: rand(1.2, isPreview ? 1.8 : 2.4)
          });
        }
      } else if (themeId === "anim-starfield") {
        const count = Math.round(110 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: rand(-w * 0.5, w * 0.5),
            y: rand(-h * 0.5, h * 0.5),
            z: rand(1, w)
          });
        }
      } else if (themeId === "anim-nebula") {
        const count = Math.round(75 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: rand(0.7, isPreview ? 1.4 : 2.1),
            phase: Math.random() * 6.28,
            speed: rand(0.08, 0.25)
          });
        }
      } else if (themeId === "anim-embers" || themeId === "anim-golddust") {
        const count = Math.round(62 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: rand(1.2, isPreview ? 2.4 : 3.6),
            vy: -rand(0.35, 1.05),
            vx: rand(-0.25, 0.25),
            phase: Math.random() * 6.28,
            hue: themeId === "anim-golddust" ? rand(42, 54) : rand(8, 36),
            alpha: rand(0.35, 0.9)
          });
        }
      } else if (themeId === "anim-fireflies") {
        const count = Math.round(44 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: rand(1.5, isPreview ? 2.5 : 4.2),
            vx: rand(-0.35, 0.35),
            vy: rand(-0.3, 0.3),
            phase: Math.random() * 6.28
          });
        }
      } else if (themeId === "anim-rain") {
        const count = Math.round(80 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            len: rand(10, isPreview ? 16 : 24),
            vy: rand(3.5, 6.4),
            alpha: rand(0.18, 0.45)
          });
        }
      } else if (themeId === "anim-sakura") {
        const count = Math.round(42 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: rand(2.2, isPreview ? 3.5 : 5.4),
            vy: rand(0.35, 0.85),
            vx: rand(0.22, 0.58),
            rot: Math.random() * 6.28,
            vrot: rand(-0.025, 0.025),
            alpha: rand(0.4, 0.86)
          });
        }
      } else if (themeId === "anim-arctic") {
        const count = Math.round(28 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            size: rand(6, isPreview ? 10 : 18),
            vy: rand(0.15, 0.42),
            rot: Math.random() * 6.28,
            vrot: rand(-0.008, 0.008),
            alpha: rand(0.12, 0.34)
          });
        }
      } else if (themeId === "anim-emeraldwave") {
        const count = isPreview ? 4 : 8;
        for (let i = 0; i < count; i++) {
          items.push({
            x: rand(w * 0.15, w * 0.85),
            y: rand(h * 0.15, h * 0.85),
            r: rand(0, isPreview ? 30 : 160),
            maxR: isPreview ? 48 : 220,
            speed: rand(0.35, 0.7)
          });
        }
      } else if (themeId === "anim-golddust" || themeId === "anim-violet") {
        const count = Math.round(32 * s);
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: rand(isPreview ? 6 : 16, isPreview ? 16 : 48),
            vx: rand(-0.18, 0.18),
            vy: rand(-0.14, 0.14),
            phase: Math.random() * 6.28
          });
        }
      } else if (themeId === "anim-matrix") {
        const step = isPreview ? 11 : 18;
        const cols = Math.max(4, Math.floor(w / step));
        for (let i = 0; i < cols; i++) {
          items.push({
            x: i * step + step * 0.3,
            y: Math.random() * h,
            vy: rand(1.0, 2.2),
            len: Math.floor(rand(5, 13))
          });
        }
      } else if (themeId === "anim-cybergrid") {
        const count = isPreview ? 10 : 28;
        for (let i = 0; i < count; i++) {
          items.push({
            x: Math.random() * w,
            y: Math.random() * h,
            axis: i % 2,
            speed: rand(0.6, 1.5),
            len: rand(18, isPreview ? 32 : 70)
          });
        }
      } else if (themeId === "anim-equalizer") {
        const count = isPreview ? 18 : 44;
        for (let i = 0; i < count; i++) {
          items.push({ phase: i * 0.38, speed: rand(1.2, 2.5) });
        }
      }
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const rawW = rect.width > 10 ? rect.width : (isPreview ? 120 : window.innerWidth || 1153);
      const rawH = rect.height > 10 ? rect.height : (isPreview ? 58 : window.innerHeight || 640);
      w = Math.max(1, Math.floor(rawW));
      h = Math.max(1, Math.floor(rawH));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initData();
    }

    function drawPineSilhouette(px, baseY, ph, pw, col) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(px, baseY - ph);
      ctx.lineTo(px + pw * 0.32, baseY - ph * 0.52);
      ctx.lineTo(px + pw * 0.2, baseY - ph * 0.52);
      ctx.lineTo(px + pw * 0.44, baseY - ph * 0.22);
      ctx.lineTo(px + pw * 0.28, baseY - ph * 0.22);
      ctx.lineTo(px + pw * 0.54, baseY);
      ctx.lineTo(px - pw * 0.54, baseY);
      ctx.lineTo(px - pw * 0.28, baseY - ph * 0.22);
      ctx.lineTo(px - pw * 0.44, baseY - ph * 0.22);
      ctx.lineTo(px - pw * 0.2, baseY - ph * 0.52);
      ctx.lineTo(px - pw * 0.32, baseY - ph * 0.52);
      ctx.closePath();
      ctx.fill();
    }

    function drawChristmas() {
      ctx.fillStyle = cachedBg || "#07101c";
      ctx.fillRect(0, 0, w, h);

      const moonX = w * 0.82;
      const moonY = h * 0.2;
      const moonR = isPreview ? 10 : 28;
      const glow = ctx.createRadialGradient(moonX, moonY, moonR * 0.2, moonX, moonY, moonR * 3.5);
      glow.addColorStop(0, "rgba(226, 238, 255, 0.22)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(moonX - moonR * 4, moonY - moonR * 4, moonR * 8, moonR * 8);

      ctx.fillStyle = "rgba(235, 245, 255, 0.82)";
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR * 0.55, 0, Math.PI * 2);
      ctx.fill();

      const hillY = h - (isPreview ? 8 : 18);
      if (!isPreview) {
        drawPineSilhouette(w * 0.14, hillY + 6, 86, 54, "#0b1a26");
        drawPineSilhouette(w * 0.21, hillY + 8, 118, 72, "#0d212e");
        drawPineSilhouette(w * 0.78, hillY + 6, 108, 66, "#0b1a26");
        drawPineSilhouette(w * 0.86, hillY + 8, 146, 86, "#0e2431");
        const lights = [
          { x: w * 0.86, y: hillY - 96, c: "#ef4444" },
          { x: w * 0.84, y: hillY - 62, c: "#fbbf24" },
          { x: w * 0.88, y: hillY - 52, c: "#22c55e" },
          { x: w * 0.83, y: hillY - 26, c: "#38bdf8" },
          { x: w * 0.89, y: hillY - 22, c: "#ef4444" }
        ];
        lights.forEach((lg, idx) => {
          ctx.fillStyle = lg.c;
          ctx.globalAlpha = 0.5 + 0.45 * Math.sin(t * 2.2 + idx * 1.3);
          ctx.beginPath();
          ctx.arc(lg.x, lg.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
      } else {
        drawPineSilhouette(w * 0.78, hillY + 3, h * 0.56, w * 0.24, "#102836");
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(w * 0.78, hillY - h * 0.54, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      const colW = w / snowCols;
      const maxHeap = Math.min(isPreview ? 11 : 42, h * 0.16);
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < items.length; i++) {
        const f = items[i];
        f.y += f.vy;
        f.x += f.vx + Math.sin(t * 0.85 + f.phase) * 0.28;
        if (f.x < 0) f.x += w;
        if (f.x >= w) f.x -= w;
        const ci = Math.min(snowCols - 1, Math.max(0, Math.floor(f.x / colW)));
        const floorY = h - snowHeap[ci];
        if (f.y >= floorY) {
          if (snowHeap[ci] < maxHeap) {
            snowHeap[ci] += isPreview ? 0.28 : 0.75;
            if (ci > 0 && snowHeap[ci - 1] < snowHeap[ci] - 1.5) snowHeap[ci - 1] += 0.35;
            if (ci < snowCols - 1 && snowHeap[ci + 1] < snowHeap[ci] - 1.5) snowHeap[ci + 1] += 0.35;
          }
          f.y = -4;
          f.x = Math.random() * w;
        }
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 1; i < snowCols - 1; i++) {
        snowHeap[i] = snowHeap[i] * 0.98 + (snowHeap[i - 1] + snowHeap[i + 1]) * 0.01;
      }

      ctx.globalAlpha = 0.94;
      ctx.fillStyle = "#eef6ff";
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < snowCols; i++) {
        ctx.lineTo(i * colW, h - snowHeap[i]);
      }
      ctx.lineTo(w, h - snowHeap[snowCols - 1]);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    function drawRibbons(bgCol, colors) {
      ctx.fillStyle = bgCol;
      ctx.fillRect(0, 0, w, h);
      const count = colors.length;
      for (let r = 0; r < count; r++) {
        ctx.strokeStyle = colors[r];
        ctx.lineWidth = isPreview ? 10 : 42;
        ctx.lineCap = "round";
        ctx.beginPath();
        const baseY = h * (0.28 + r * 0.22);
        for (let x = -20; x <= w + 20; x += (isPreview ? 10 : 28)) {
          const y = baseY + Math.sin(x * (isPreview ? 0.025 : 0.008) + t * (0.7 + r * 0.2) + r * 1.4) * (isPreview ? 9 : 38);
          if (x === -20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    function tick() {
      t += 0.016;
      if (!w || !h) return;

      if (themeId === "anim-christmas") {
        drawChristmas();
      } else if (themeId === "anim-blizzard") {
        ctx.fillStyle = cachedBg || "#080d14";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#dff1ff";
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          p.y += p.vy;
          p.x += p.vx;
          if (p.y > h + 4) { p.y = -4; p.x = Math.random() * (w + 30); }
          if (p.x < -6) p.x = w + 4;
          ctx.globalAlpha = p.alpha;
          ctx.fillRect(p.x, p.y, p.r * 1.5, p.r);
        }
        ctx.globalAlpha = 1;
      } else if (themeId === "anim-aurora") {
        drawRibbons("#050d11", [
          isPreview ? "rgba(16,185,129,0.48)" : "rgba(16,185,129,0.22)",
          isPreview ? "rgba(56,189,248,0.42)" : "rgba(56,189,248,0.18)",
          isPreview ? "rgba(167,139,250,0.34)" : "rgba(167,139,250,0.14)"
        ]);
      } else if (themeId === "anim-plasma") {
        drawRibbons("#100616", [
          isPreview ? "rgba(236,72,153,0.52)" : "rgba(236,72,153,0.24)",
          isPreview ? "rgba(139,92,246,0.46)" : "rgba(139,92,246,0.22)",
          isPreview ? "rgba(56,189,248,0.35)" : "rgba(56,189,248,0.15)"
        ]);
      } else if (themeId === "anim-arctic") {
        ctx.fillStyle = "#061119";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(165, 243, 252, 0.35)";
        ctx.lineWidth = 1;
        for (let i = 0; i < items.length; i++) {
          const c = items[i];
          c.y += c.vy;
          c.rot += c.vrot;
          if (c.y > h + c.size) { c.y = -c.size; c.x = Math.random() * w; }
          ctx.save();
          ctx.globalAlpha = c.alpha;
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (Math.PI / 3) * k;
            const px = Math.cos(ang) * c.size;
            const py = Math.sin(ang) * c.size;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      } else if (themeId === "anim-constellation") {
        ctx.fillStyle = "#080b12";
        ctx.fillRect(0, 0, w, h);
        const maxDist = isPreview ? 34 : 115;
        const maxDist2 = maxDist * maxDist;
        for (let i = 0; i < items.length; i++) {
          const a = items[i];
          a.x += a.vx;
          a.y += a.vy;
          if (a.x < 0 || a.x > w) a.vx *= -1;
          if (a.y < 0 || a.y > h) a.vy *= -1;
        }
        ctx.lineWidth = 1;
        for (let i = 0; i < items.length; i++) {
          const a = items[i];
          for (let j = i + 1; j < items.length; j++) {
            const b = items[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < maxDist2) {
              ctx.strokeStyle = `rgba(148, 163, 184, ${(1 - Math.sqrt(d2) / maxDist) * 0.28})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
          ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (themeId === "anim-starfield") {
        ctx.fillStyle = "#05060a";
        ctx.fillRect(0, 0, w, h);
        const cx = w * 0.5;
        const cy = h * 0.5;
        ctx.fillStyle = "#f4f4f6";
        for (let i = 0; i < items.length; i++) {
          const s = items[i];
          s.z -= isPreview ? 1.8 : 2.6;
          if (s.z <= 1) {
            s.x = rand(-w * 0.5, w * 0.5);
            s.y = rand(-h * 0.5, h * 0.5);
            s.z = w;
          }
          const k = (w * 0.45) / s.z;
          const sx = cx + s.x * k;
          const sy = cy + s.y * k;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const r = Math.max(0.6, (1 - s.z / w) * (isPreview ? 1.8 : 2.6));
          ctx.globalAlpha = 0.25 + 0.7 * (1 - s.z / w);
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (themeId === "anim-nebula") {
        ctx.fillStyle = "#080614";
        ctx.fillRect(0, 0, w, h);
        const neb1 = ctx.createRadialGradient(w * 0.35 + Math.sin(t * 0.4) * (isPreview ? 6 : 20), h * 0.4, 2, w * 0.35, h * 0.4, Math.max(w, h) * 0.45);
        neb1.addColorStop(0, isPreview ? "rgba(167, 139, 250, 0.52)" : "rgba(167, 139, 250, 0.16)");
        neb1.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = neb1;
        ctx.fillRect(0, 0, w, h);
        const neb2 = ctx.createRadialGradient(w * 0.72, h * 0.62, 2, w * 0.72, h * 0.62, Math.max(w, h) * 0.4);
        neb2.addColorStop(0, isPreview ? "rgba(244, 114, 182, 0.44)" : "rgba(244, 114, 182, 0.13)");
        neb2.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = neb2;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#ffffff";
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          p.x -= p.speed;
          if (p.x < -3) p.x = w + 3;
          ctx.globalAlpha = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.5 + p.phase));
          ctx.fillRect(p.x, p.y, p.r, p.r);
        }
        ctx.globalAlpha = 1;
      } else if (themeId === "anim-violet") {
        ctx.fillStyle = "#0d0816";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < items.length; i++) {
          const b = items[i];
          b.x += b.vx;
          b.y += b.vy;
          if (b.x < -b.r) b.x = w + b.r;
          if (b.x > w + b.r) b.x = -b.r;
          if (b.y < -b.r) b.y = h + b.r;
          if (b.y > h + b.r) b.y = -b.r;
          ctx.fillStyle = `rgba(192, 132, 252, ${0.06 + 0.04 * Math.sin(t + b.phase)})`;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (themeId === "anim-ocean") {
        ctx.fillStyle = cachedBg || "#05101b";
        ctx.fillRect(0, 0, w, h);
        for (let l = 0; l < 4; l++) {
          ctx.fillStyle = `rgba(56, 189, 248, ${(isPreview ? 0.16 : 0.06) + l * (isPreview ? 0.08 : 0.025)})`;
          ctx.beginPath();
          const base = h * (0.42 + l * 0.14);
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += (isPreview ? 6 : 18)) {
            const y = base + Math.sin(x * (isPreview ? 0.04 : 0.014) + t * (0.8 + l * 0.2) + l) * (isPreview ? 5 : 16);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fill();
        }
      } else if (themeId === "anim-emeraldwave") {
        ctx.fillStyle = "#06130e";
        ctx.fillRect(0, 0, w, h);
        for (let l = 0; l < 3; l++) {
          ctx.strokeStyle = `rgba(52, 211, 153, ${isPreview ? 0.45 - l * 0.1 : 0.22 - l * 0.05})`;
          ctx.lineWidth = isPreview ? 2 : 3;
          ctx.beginPath();
          const base = h * (0.35 + l * 0.2);
          for (let x = 0; x <= w; x += (isPreview ? 6 : 16)) {
            const y = base + Math.sin(x * (isPreview ? 0.045 : 0.012) - t * (1 + l * 0.25) + l * 1.1) * (isPreview ? 6 : 22);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (themeId === "anim-embers") {
        ctx.fillStyle = cachedBg || "#100807";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          p.y += p.vy;
          p.x += p.vx + Math.sin(t * 1.4 + p.phase) * 0.3;
          if (p.y < -8) { p.y = h + 8; p.x = Math.random() * w; }
          ctx.fillStyle = `hsla(${p.hue}, 95%, 60%, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (themeId === "anim-solar") {
        ctx.fillStyle = "#120805";
        ctx.fillRect(0, 0, w, h);
        const cx = w * 0.5;
        const cy = h * 0.5;
        const baseR = Math.min(w, h) * 0.22;
        for (let k = 0; k < 4; k++) {
          const r = baseR + ((t * 18 + k * (baseR * 0.45)) % (Math.max(w, h) * 0.65));
          const a = Math.max(0, 0.26 - r / (Math.max(w, h) * 0.7));
          ctx.strokeStyle = `rgba(249, 115, 22, ${a})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (themeId === "anim-golddust") {
        ctx.fillStyle = "#100d06";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          p.y += p.vy;
          p.x += p.vx + Math.sin(t + p.phase) * 0.2;
          if (p.y < -8) { p.y = h + 8; p.x = Math.random() * w; }
          ctx.fillStyle = `rgba(250, 204, 21, ${p.alpha * 0.75})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (themeId === "anim-fireflies") {
        ctx.fillStyle = "#060e09";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          p.x += p.vx + Math.sin(t + p.phase) * 0.22;
          p.y += p.vy + Math.cos(t + p.phase) * 0.22;
          if (p.x < 0) p.x = w;
          if (p.x > w) p.x = 0;
          if (p.y < 0) p.y = h;
          if (p.y > h) p.y = 0;
          const a = 0.2 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.1 + p.phase));
          ctx.fillStyle = `rgba(190, 242, 100, ${a})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (themeId === "anim-rain") {
        ctx.fillStyle = "#080b10";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(186, 230, 253, 0.5)";
        ctx.lineWidth = 1;
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          p.y += p.vy;
          p.x -= p.vy * 0.16;
          if (p.y > h - 6) {
            if (ripples.length < 24) ripples.push({ x: p.x, y: h - rand(3, 12), r: 1 });
            p.y = -18;
            p.x = Math.random() * (w + 30);
          }
          ctx.globalAlpha = p.alpha;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.len * 0.16, p.y + p.len);
          ctx.stroke();
        }
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += 0.45;
          if (rp.r > (isPreview ? 6 : 14)) { ripples.splice(i, 1); continue; }
          ctx.globalAlpha = (1 - rp.r / (isPreview ? 6 : 14)) * 0.35;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.35, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (themeId === "anim-sakura") {
        ctx.fillStyle = cachedBg || "#120912";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#f9a8d4";
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          p.y += p.vy;
          p.x += p.vx + Math.sin(t + p.x * 0.01) * 0.25;
          p.rot += p.vrot;
          if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
          if (p.x > w + 10) p.x = -10;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (themeId === "anim-cyber") {
        ctx.fillStyle = cachedBg || "#0c0618";
        ctx.fillRect(0, 0, w, h);
        const hor = h * 0.52;
        const sunR = isPreview ? 11 : 46;
        const sunG = ctx.createLinearGradient(0, hor - sunR, 0, hor);
        sunG.addColorStop(0, "#facc15");
        sunG.addColorStop(1, "#ec4899");
        ctx.fillStyle = sunG;
        ctx.beginPath();
        ctx.arc(w * 0.5, hor, sunR, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = isPreview ? "rgba(192, 132, 252, 0.52)" : "rgba(192, 132, 252, 0.24)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, hor);
        ctx.lineTo(w, hor);
        ctx.stroke();
        for (let i = -8; i <= 8; i++) {
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + i * (w * 0.04), hor);
          ctx.lineTo(w * 0.5 + i * (w * 0.16), h);
          ctx.stroke();
        }
        for (let j = 0; j < 8; j++) {
          const p = ((t * 0.35 + j / 8) % 1);
          const y = hor + (p * p) * (h - hor);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      } else if (themeId === "anim-cybergrid") {
        ctx.fillStyle = "#070b14";
        ctx.fillRect(0, 0, w, h);
        const step = isPreview ? 16 : 36;
        ctx.strokeStyle = "rgba(34, 211, 238, 0.08)";
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += step) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        for (let y = 0; y < h; y += step) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        ctx.strokeStyle = "rgba(34, 211, 238, 0.5)";
        for (let i = 0; i < items.length; i++) {
          const ln = items[i];
          if (ln.axis === 0) {
            ln.x += ln.speed;
            if (ln.x > w + ln.len) ln.x = -ln.len;
            const gy = Math.floor(ln.y / step) * step;
            ctx.beginPath(); ctx.moveTo(ln.x, gy); ctx.lineTo(ln.x + ln.len, gy); ctx.stroke();
          } else {
            ln.y += ln.speed;
            if (ln.y > h + ln.len) ln.y = -ln.len;
            const gx = Math.floor(ln.x / step) * step;
            ctx.beginPath(); ctx.moveTo(gx, ln.y); ctx.lineTo(gx, ln.y + ln.len); ctx.stroke();
          }
        }
      } else if (themeId === "anim-matrix") {
        ctx.fillStyle = "#040b06";
        ctx.fillRect(0, 0, w, h);
        ctx.font = `${isPreview ? 9 : 12}px monospace`;
        for (let i = 0; i < items.length; i++) {
          const col = items[i];
          col.y += col.vy;
          if (col.y - col.len * 14 > h) col.y = -20;
          for (let j = 0; j < col.len; j++) {
            const cy = col.y - j * (isPreview ? 9 : 14);
            if (cy < -10 || cy > h + 10) continue;
            const alpha = (1 - j / col.len) * 0.55;
            ctx.fillStyle = j === 0 ? `rgba(187, 247, 208, ${alpha + 0.2})` : `rgba(34, 197, 94, ${alpha})`;
            const ch = ((i + j + Math.floor(t * 4)) % 2 === 0) ? "1" : "0";
            ctx.fillText(ch, col.x, cy);
          }
        }
      } else if (themeId === "anim-prism") {
        ctx.fillStyle = "#0a0a0f";
        ctx.fillRect(0, 0, w, h);
        const cols = ["rgba(244,114,182,0.12)", "rgba(96,165,250,0.12)", "rgba(52,211,153,0.10)"];
        for (let i = 0; i < 3; i++) {
          const x = w * (0.2 + 0.3 * i) + Math.sin(t * 0.5 + i) * w * 0.14;
          ctx.fillStyle = cols[i];
          ctx.beginPath();
          ctx.moveTo(x - (isPreview ? 14 : 65), 0);
          ctx.lineTo(x + (isPreview ? 14 : 65), 0);
          ctx.lineTo(x + (isPreview ? 40 : 180), h);
          ctx.lineTo(x - (isPreview ? 10 : 40), h);
          ctx.closePath();
          ctx.fill();
        }
      } else if (themeId === "anim-equalizer") {
        ctx.fillStyle = "#090a0f";
        ctx.fillRect(0, 0, w, h);
        const bw = w / items.length;
        ctx.fillStyle = isPreview ? "rgba(168, 85, 247, 0.62)" : "rgba(129, 140, 248, 0.22)";
        for (let i = 0; i < items.length; i++) {
          const b = items[i];
          const bh = (0.18 + 0.55 * (0.5 + 0.5 * Math.sin(t * b.speed + b.phase))) * h;
          ctx.fillRect(i * bw + 1, h - bh, Math.max(2, bw - 3), bh);
        }
      }
    }

    resize();
    return { resize, tick, setTheme(nextId) { themeId = nextId; initData(); } };
  }

  let mainCanvas = null;
  let mainRenderer = null;
  let mainRaf = 0;
  let activeTheme = "";
  const previewRenderers = new Map();
  let previewRaf = 0;

  let paused = false;

  function setPaused(val) {
    paused = Boolean(val);
  }

  function startMain(themeId) {
    activeTheme = themeId;
    if (!mainCanvas) mainCanvas = document.getElementById("appAnimCanvas");
    if (!mainCanvas) return;

    if (!themeId || !themeId.startsWith("anim-")) {
      if (mainRaf) { cancelAnimationFrame(mainRaf); mainRaf = 0; }
      return;
    }

    if (!mainRenderer) {
      mainRenderer = createRenderer(mainCanvas, themeId, false);
      window.addEventListener("resize", () => mainRenderer && mainRenderer.resize());
      if (typeof ResizeObserver !== "undefined") {
        new ResizeObserver(() => mainRenderer && mainRenderer.resize()).observe(mainCanvas);
      }
      requestAnimationFrame(() => mainRenderer && mainRenderer.resize());
    } else {
      mainRenderer.setTheme(themeId);
      mainRenderer.resize();
    }

    if (!mainRaf) {
      const loop = () => {
        if (!activeTheme.startsWith("anim-")) { mainRaf = 0; return; }
        if (!paused) mainRenderer.tick();
        mainRaf = requestAnimationFrame(loop);
      };
      mainRaf = requestAnimationFrame(loop);
    }
  }

  function clearPreviews() {
    if (previewRaf) { cancelAnimationFrame(previewRaf); previewRaf = 0; }
    previewRenderers.clear();
  }

  let lastPreviewTs = 0;
  function mountPreview(canvas, themeId) {
    if (!canvas) return;
    const renderer = createRenderer(canvas, themeId, true);
    previewRenderers.set(canvas, renderer);
    renderer.tick();
    if (!previewRaf) {
      const loop = (now) => {
        if (previewRenderers.size === 0) { previewRaf = 0; return; }
        if (now - lastPreviewTs >= 32) {
          lastPreviewTs = now;
          for (const [el, r] of previewRenderers.entries()) {
            if (!el.isConnected) {
              previewRenderers.delete(el);
              continue;
            }
            const rect = el.getBoundingClientRect();
            if (rect.right < 0 || rect.left > window.innerWidth) continue;
            r.tick();
          }
        }
        previewRaf = previewRenderers.size > 0 ? requestAnimationFrame(loop) : 0;
      };
      previewRaf = requestAnimationFrame(loop);
    }
  }

  return { startMain, mountPreview, clearPreviews, setPaused };
})();

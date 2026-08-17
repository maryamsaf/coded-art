/* One canvas: theme switch + whole-hand bob + looping cube. */
(function (global) {
  const JUMP = 6;

  function isBg(r, g, b, theme) {
    if (theme === "black") return r <= 2 && g <= 2 && b <= 2;
    return r >= 246 && g >= 246 && b >= 246;
  }

  function isChroma(r, g, b) {
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    return mx - mn >= 50 && mx > 48;
  }

  function isPaleSticker(r, g, b) {
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    return mx > 175 && mx - mn < 45;
  }

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function centroidSeed(hand, w, h, x0, y0, x1, y1) {
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (!hand[y * w + x]) continue;
        sx += x;
        sy += y;
        n += 1;
      }
    }
    if (!n) return -1;
    const cx = sx / n;
    const cy = sy / n;
    let best = -1;
    let bestD = 1e18;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = y * w + x;
        if (!hand[i]) continue;
        const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    return best;
  }

  function flood(label, mask, w, h, start, id) {
    const q = [start];
    label[start] = id;
    expand(label, mask, w, h, q);
  }

  function growLabels(label, mask, w, h) {
    const q = [];
    for (let i = 0; i < label.length; i++) {
      if (label[i]) q.push(i);
    }
    expand(label, mask, w, h, q);
  }

  function expand(label, mask, w, h, q) {
    let head = 0;
    while (head < q.length) {
      const i = q[head++];
      const id = label[i];
      const x = i % w;
      const y = (i / w) | 0;
      for (let dy = -JUMP; dy <= JUMP; dy++) {
        for (let dx = -JUMP; dx <= JUMP; dx++) {
          if (dx === 0 && dy === 0) continue;
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = yy * w + xx;
          if (!mask[j] || label[j]) continue;
          label[j] = id;
          q.push(j);
        }
      }
    }
  }

  function splitTheme(imageData, theme) {
    const w = imageData.width;
    const h = imageData.height;
    const src = imageData.data;
    const n = w * h;

    const chromaX = [];
    const chromaY = [];
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const r = src[o];
      const g = src[o + 1];
      const b = src[o + 2];
      if (isBg(r, g, b, theme) || !isChroma(r, g, b)) continue;
      chromaX.push(i % w);
      chromaY.push((i / w) | 0);
    }

    const sticker = new Uint8Array(n);
    let sx = 0;
    let sy = 0;
    let sc = 0;
    let bx0 = w;
    let by0 = h;
    let bx1 = 0;
    let by1 = 0;
    if (chromaX.length) {
      const xs = chromaX.slice().sort((a, b) => a - b);
      const ys = chromaY.slice().sort((a, b) => a - b);
      const medX = xs[xs.length >> 1];
      const medY = ys[ys.length >> 1];
      for (let k = 0; k < chromaX.length; k++) {
        const x = chromaX[k];
        const y = chromaY[k];
        if ((x - medX) * (x - medX) + (y - medY) * (y - medY) > 170 * 170) continue;
        const i = y * w + x;
        sticker[i] = 1;
        sx += x;
        sy += y;
        sc += 1;
        if (x < bx0) bx0 = x;
        if (y < by0) by0 = y;
        if (x > bx1) bx1 = x;
        if (y > by1) by1 = y;
      }
      for (let i = 0; i < n; i++) {
        const o = i * 4;
        const r = src[o];
        const g = src[o + 1];
        const b = src[o + 2];
        if (isBg(r, g, b, theme) || sticker[i]) continue;
        const x = i % w;
        const y = (i / w) | 0;
        if (theme === "white") {
          if ((x - medX) * (x - medX) + (y - medY) * (y - medY) > 155 * 155) continue;
          if (isPaleSticker(r, g, b)) sticker[i] = 1;
        }
      }
    }

    const cubeErase = new Uint8Array(n);
    const cubeBlock = new Uint8Array(n);
    const pad = 8;
    if (sc > 0) {
      const cx = sx / sc;
      const cy = sy / sc;
      const rx = Math.max(8, (bx1 - bx0 + 1) * 0.42);
      const ry = Math.max(8, (by1 - by0 + 1) * 0.42);
      for (let y = by0; y <= by1; y++) {
        for (let x = bx0; x <= bx1; x++) {
          const dx = (x - cx) / rx;
          const dy = (y - cy) / ry;
          if (dx * dx + dy * dy <= 1) cubeBlock[y * w + x] = 1;
        }
      }
      for (let i = 0; i < n; i++) {
        if (!sticker[i]) continue;
        const x = i % w;
        const y = (i / w) | 0;
        for (let dy = -pad; dy <= pad; dy++) {
          for (let dx = -pad; dx <= pad; dx++) {
            const xx = x + dx;
            const yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            const j = yy * w + xx;
            const o = j * 4;
            const r = src[o];
            const g = src[o + 1];
            const b = src[o + 2];
            if (isBg(r, g, b, theme)) continue;
            if (theme === "black") {
              const mx = Math.max(r, g, b);
              const mn = Math.min(r, g, b);
              const upperFinger =
                xx > cx - 8 && xx < cx + 155 && yy < cy + 32 && yy > cy - 175;
              const leftFinger =
                xx > cx - 120 && xx < cx + 12 && yy < cy - 32 && yy > cy - 190;
              // Keep the complete warm highlight range of the upper fingertips.
              // Cube colors are far more saturated, so they remain removable.
              if ((upperFinger || leftFinger) && mx - mn < 90 && mx > 70) continue;
            }
            if (theme === "white") {
              const mx = Math.max(r, g, b);
              const mn = Math.min(r, g, b);
              const upperLeftFinger =
                xx > cx - 145 &&
                yy < cy - 75 &&
                yy > cy - 305 &&
                (yy < cy - 150 ? xx < cx + 15 : xx < cx - 65);
              // Preserve the grayscale fingertip where it approaches the cube;
              // the colored cube stickers remain part of the cutout.
              if (upperLeftFinger && mx > 50 && mx - mn < 90) continue;
            }
            cubeErase[j] = 1;
            cubeBlock[j] = 1;
          }
        }
      }
      if (theme === "black") {
        for (let y = by0; y <= by1; y++) {
          for (let x = bx0; x <= bx1; x++) {
            const dx = (x - cx) / rx;
            const dy = (y - cy) / ry;
            if (dx * dx + dy * dy > 1.08) continue;
            const i = y * w + x;
            const o = i * 4;
            const r = src[o];
            const g = src[o + 1];
            const b = src[o + 2];
            if (isBg(r, g, b, theme)) continue;
            const mx = Math.max(r, g, b);
            const mn = Math.min(r, g, b);
            const upperFinger =
              x > cx - 8 && x < cx + 155 && y < cy + 32 && y > cy - 175;
            const leftFinger =
              x > cx - 120 && x < cx + 12 && y < cy - 32 && y > cy - 190;
            const leftWhiteBlock =
              x > cx - 95 && x < cx - 10 && y > cy - 40 && y < cy + 58;
            if ((upperFinger || leftFinger) && mx - mn < 90 && mx > 70) {
              cubeErase[i] = 0;
              continue;
            }
            if (leftWhiteBlock && mx - mn < 55) {
              cubeErase[i] = 1;
              continue;
            }
            if (isChroma(r, g, b) || mx < 110 || isPaleSticker(r, g, b)) cubeErase[i] = 1;
          }
        }
        const fy0 = Math.max(0, (cy - 190) | 0);
        const fy1 = Math.min(h - 1, (cy + 32) | 0);
        const fx0 = Math.max(0, (cx - 120) | 0);
        const fx1 = Math.min(w - 1, (cx + 155) | 0);
        for (let y = fy0; y <= fy1; y++) {
          for (let x = fx0; x <= fx1; x++) {
            const i = y * w + x;
            const o = i * 4;
            const r = src[o];
            const g = src[o + 1];
            const b = src[o + 2];
            if (isBg(r, g, b, theme) || isChroma(r, g, b)) continue;
            const mx = Math.max(r, g, b);
            const mn = Math.min(r, g, b);
            const upperFinger = x > cx - 8 && y > cy - 175;
            const leftFinger = x < cx + 12 && y < cy - 32;
            if ((upperFinger || leftFinger) && mx > 70 && mx - mn < 90) cubeErase[i] = 0;
          }
        }
        // Remove the original image's pale tile completely. Its bounds sit
        // left-and-below the cube center and do not overlap either hand.
        const py0 = Math.max(0, (cy - 25) | 0);
        const py1 = Math.min(h - 1, (cy + 100) | 0);
        const px0 = Math.max(0, (cx - 145) | 0);
        const px1 = Math.min(w - 1, (cx - 35) | 0);
        for (let y = py0; y <= py1; y++) {
          for (let x = px0; x <= px1; x++) {
            const i = y * w + x;
            const o = i * 4;
            const r = src[o];
            const g = src[o + 1];
            const b = src[o + 2];
            if (isBg(r, g, b, theme) || isChroma(r, g, b)) continue;
            const mx = Math.max(r, g, b);
            const mn = Math.min(r, g, b);
            if (mx > 70 && mx - mn < 90) cubeErase[i] = 1;
          }
        }

        // Sweep the full original-cube bounds for the faint chromatic fringe
        // outside the main ellipse. Only the two protected finger areas keep
        // their neutral hand pixels.
        const cleanX0 = Math.max(0, bx0 - 10);
        const cleanX1 = Math.min(w - 1, bx1 + 10);
        const cleanY0 = Math.max(0, by0 - 10);
        const cleanY1 = Math.min(h - 1, by1 + 10);
        for (let y = cleanY0; y <= cleanY1; y++) {
          for (let x = cleanX0; x <= cleanX1; x++) {
            const i = y * w + x;
            const o = i * 4;
            const r = src[o];
            const g = src[o + 1];
            const b = src[o + 2];
            const mx = Math.max(r, g, b);
            const mn = Math.min(r, g, b);
            const upperFinger = x > cx - 8 && x < cx + 155 && y < cy + 32 && y > cy - 175;
            const leftFinger = x > cx - 120 && x < cx + 12 && y < cy - 32 && y > cy - 190;
            // Colored pixels in this area are always from the original cube.
            // Only neutral hand pixels may remain in either finger region.
            if (isChroma(r, g, b)) cubeErase[i] = 1;
            if ((upperFinger || leftFinger) && mx > 70 && mx - mn < 90) cubeErase[i] = 0;
          }
        }
      }

      if (theme === "white") {
        // Clear the pale remnant beneath the upper-left cube tile. This lies
        // below the fingertip and is separate from the animated cube itself.
        const artifactX0 = Math.max(0, (cx - 210) | 0);
        const artifactX1 = Math.min(w - 1, (cx - 45) | 0);
        const artifactY0 = Math.max(0, (cy - 125) | 0);
        const artifactY1 = Math.min(h - 1, (cy + 35) | 0);
        for (let y = artifactY0; y <= artifactY1; y++) {
          for (let x = artifactX0; x <= artifactX1; x++) {
            const i = y * w + x;
            const o = i * 4;
            const r = src[o];
            const g = src[o + 1];
            const b = src[o + 2];
            if (!isBg(r, g, b, theme)) cubeErase[i] = 1;
          }
        }
      }

      if (theme === "black") {
        // Remove the colored source fragment that belongs to the upper moving
        // layer and crosses the top of the animated cube.
        const artifactX0 = Math.max(0, (cx - 110) | 0);
        const artifactX1 = Math.min(w - 1, (cx + 135) | 0);
        const artifactY0 = Math.max(0, (cy - 180) | 0);
        const artifactY1 = Math.min(h - 1, (cy - 5) | 0);
        for (let y = artifactY0; y <= artifactY1; y++) {
          for (let x = artifactX0; x <= artifactX1; x++) {
            const i = y * w + x;
            const o = i * 4;
            const r = src[o];
            const g = src[o + 1];
            const b = src[o + 2];
            const mx = Math.max(r, g, b);
            const mn = Math.min(r, g, b);
            const fingertip =
              x > cx - 120 && x < cx + 12 && y < cy - 32 && y > cy - 220;
            if (!isBg(r, g, b, theme) && !(fingertip && mx > 70 && mx - mn < 90)) {
              cubeErase[i] = 1;
            }
          }
        }
      }
    }

    const hand = new Uint8Array(n);
    const floodable = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (cubeErase[i]) continue;
      const o = i * 4;
      if (isBg(src[o], src[o + 1], src[o + 2], theme)) continue;
      hand[i] = 1;
      if (!cubeBlock[i]) floodable[i] = 1;
    }

    const label = new Uint8Array(n);
    const seedL = centroidSeed(floodable, w, h, 0, (h * 0.52) | 0, (w * 0.48) | 0, h);
    const seedU = centroidSeed(floodable, w, h, (w * 0.52) | 0, 0, w, (h * 0.48) | 0);
    if (seedL >= 0) flood(label, floodable, w, h, seedL, 1);
    if (seedU >= 0) flood(label, floodable, w, h, seedU, 2);
    growLabels(label, hand, w, h);

    for (let i = 0; i < n; i++) {
      if (!hand[i] || label[i]) continue;
      const x = i % w;
      const y = (i / w) | 0;
      const dU = (w - x) * (w - x) + y * y;
      const dL = x * x + (h - y) * (h - y);
      label[i] = dU < dL ? 2 : 1;
    }

    const lowerC = makeCanvas(w, h);
    const upperC = makeCanvas(w, h);
    const lctx = lowerC.getContext("2d");
    const uctx = upperC.getContext("2d");
    const lImg = lctx.createImageData(w, h);
    const uImg = uctx.createImageData(w, h);
    const ld = lImg.data;
    const ud = uImg.data;

    for (let i = 0; i < n; i++) {
      if (!label[i]) continue;
      const o = i * 4;
      const dest = label[i] === 2 ? ud : ld;
      dest[o] = src[o];
      dest[o + 1] = src[o + 1];
      dest[o + 2] = src[o + 2];
      dest[o + 3] = 255;
    }

    lctx.putImageData(lImg, 0, 0);
    uctx.putImageData(uImg, 0, 0);

    return {
      lowerC,
      upperC,
      cubeFit: sc
        ? { cx: sx / sc, cy: sy / sc, width: bx1 - bx0 + 1, height: by1 - by0 + 1 }
        : { cx: 841, cy: 496, width: 290, height: 310 },
    };
  }

  class Scene {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: false });
      this.theme = "black";
      this.time = 0;
      this.running = false;
      this.layers = null;
    }

    async start() {
      const blackPic = await global.ParticlePicture.fromPacked(global.PACKED_BLACK);
      const whitePic = await global.ParticlePicture.fromPacked(global.PACKED_WHITE);
      this.canvas.width = blackPic.w;
      this.canvas.height = blackPic.h;
      this.layers = {
        black: splitTheme(blackPic.imageData, "black"),
        white: splitTheme(whitePic.imageData, "white"),
      };
      this.cube = new global.RubiksCube();
      const fit =
        this.layers.white.cubeFit.width < 500
          ? this.layers.white.cubeFit
          : this.layers.black.cubeFit;
      this.cube.fit(fit.cx, fit.cy, fit.width, fit.height);
      this.setTheme(this.theme);
      this.running = true;
      this._last = performance.now();
      requestAnimationFrame((t) => this.loop(t));
    }

    setTheme(theme) {
      this.theme = theme === "white" ? "white" : "black";
      document.body.dataset.theme = this.theme;
      document.querySelectorAll("[data-theme]").forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-theme") === this.theme);
      });
    }

    loop(now) {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this._last) / 1000);
      this._last = now;
      this.time += dt;
      this.cube.update(dt);

      const wave = Math.sin(this.time * 0.7);
      const amp = 14;
      const lowerDy = 18 + Math.round(-amp * wave);
      const upperDy = -30 + Math.round(amp * wave);

      const L = this.layers[this.theme];
      const ctx = this.ctx;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = this.theme === "black" ? "#000000" : "#fcfcfc";
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      this.cube.draw(ctx, this.theme);
      ctx.drawImage(L.lowerC, 0, lowerDy);
      ctx.drawImage(L.upperC, 0, upperDy);
      requestAnimationFrame((t) => this.loop(t));
    }
  }

  global.Scene = Scene;
})(window);

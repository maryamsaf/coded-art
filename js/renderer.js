/* Pixel-particle renderer.
   1. Decode the lossless PNG payload.
   2. Paint every pixel onto the canvas (exact duplicate).
   3. Keep a particle list with layer tags for future animation.
      layer 0 = hands, layer 1 = cube
*/
(function (global) {
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to decode picture payload"));
      img.src = src;
    });
  }

  function saturation(r, g, b) {
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    return mx < 1 ? 0 : (mx - mn) / mx;
  }

  function isBackground(r, g, b, theme) {
    if (theme === "black") return r <= 0 && g <= 0 && b <= 0;
    return r >= 246 && g >= 246 && b >= 246;
  }

  class ParticlePicture {
    constructor(meta, imageData) {
      this.theme = meta.theme;
      this.w = meta.w;
      this.h = meta.h;
      this.imageData = imageData;
      this.x = null;
      this.y = null;
      this.r = null;
      this.g = null;
      this.b = null;
      this.layer = null;
      this.dx = null;
      this.dy = null;
      this.count = 0;
      this._indexParticles(imageData.data);
    }

    static async fromPacked(packed) {
      const img = await loadImage("data:image/png;base64," + packed.png);
      const off = document.createElement("canvas");
      off.width = packed.w;
      off.height = packed.h;
      const ctx = off.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, packed.w, packed.h);
      return new ParticlePicture(packed, imageData);
    }

    _indexParticles(d) {
      const { w, h, theme } = this;
      const xs = [];
      const ys = [];
      const rs = [];
      const gs = [];
      const bs = [];
      const layers = [];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const o = (y * w + x) * 4;
          const r = d[o];
          const g = d[o + 1];
          const b = d[o + 2];
          if (isBackground(r, g, b, theme)) continue;
          xs.push(x);
          ys.push(y);
          rs.push(r);
          gs.push(g);
          bs.push(b);
          const cube = saturation(r, g, b) > 0.28 && Math.max(r, g, b) > 40;
          layers.push(cube ? 1 : 0);
        }
      }
      this.count = xs.length;
      this.x = Uint16Array.from(xs);
      this.y = Uint16Array.from(ys);
      this.r = Uint8Array.from(rs);
      this.g = Uint8Array.from(gs);
      this.b = Uint8Array.from(bs);
      this.layer = Uint8Array.from(layers);
      this.dx = new Float32Array(this.count);
      this.dy = new Float32Array(this.count);
    }

    drawExact(ctx) {
      ctx.canvas.width = this.w;
      ctx.canvas.height = this.h;
      ctx.putImageData(this.imageData, 0, 0);
    }

    /** Hook for later motion. Write into dx/dy, then call drawAnimated. */
    update(_time) {}

    drawAnimated(ctx) {
      const out = ctx.createImageData(this.w, this.h);
      out.data.set(this.imageData.data);
      const d = out.data;
      const { x, y, r, g, b, dx, dy, count, w, h } = this;
      for (let i = 0; i < count; i++) {
        if (dx[i] === 0 && dy[i] === 0) continue;
        const px = (x[i] + dx[i]) | 0;
        const py = (y[i] + dy[i]) | 0;
        if (px < 0 || py < 0 || px >= w || py >= h) continue;
        const o = (py * w + px) * 4;
        d[o] = r[i];
        d[o + 1] = g[i];
        d[o + 2] = b[i];
        d[o + 3] = 255;
      }
      ctx.putImageData(out, 0, 0);
    }
  }

  global.ParticlePicture = ParticlePicture;
})(window);

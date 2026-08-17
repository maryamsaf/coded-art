/* 3×3 Rubik's cube: looping scramble → solve → scramble. */
(function (global) {
  const COLORS = {
    U: [241, 196, 15],
    D: [245, 245, 240],
    F: [0, 81, 186],
    B: [0, 158, 96],
    R: [196, 30, 58],
    L: [255, 88, 0],
  };

  const FACES = {
    R: { axis: [1, 0, 0], layer: (c) => c.x > 0.5, dir: 1 },
    L: { axis: [1, 0, 0], layer: (c) => c.x < -0.5, dir: -1 },
    U: { axis: [0, 1, 0], layer: (c) => c.y > 0.5, dir: 1 },
    D: { axis: [0, 1, 0], layer: (c) => c.y < -0.5, dir: -1 },
    F: { axis: [0, 0, 1], layer: (c) => c.z > 0.5, dir: 1 },
    B: { axis: [0, 0, 1], layer: (c) => c.z < -0.5, dir: -1 },
  };

  const SCRAMBLE = ["R", "U", "R'", "F", "R", "U'", "R'", "F'", "U", "R", "U'", "F", "R'", "U", "R"];

  function rotAround(p, axis, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const [ax, ay, az] = axis;
    const [x, y, z] = p;
    const dot = x * ax + y * ay + z * az;
    return [
      x * c + (ay * z - az * y) * s + ax * dot * (1 - c),
      y * c + (az * x - ax * z) * s + ay * dot * (1 - c),
      z * c + (ax * y - ay * x) * s + az * dot * (1 - c),
    ];
  }

  function snapAxis(n) {
    const ax = Math.abs(n[0]);
    const ay = Math.abs(n[1]);
    const az = Math.abs(n[2]);
    if (ax >= ay && ax >= az) return [Math.sign(n[0]) || 1, 0, 0];
    if (ay >= az) return [0, Math.sign(n[1]) || 1, 0];
    return [0, 0, Math.sign(n[2]) || 1];
  }

  function tangents(n) {
    const a = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const t1 = [
      n[1] * a[2] - n[2] * a[1],
      n[2] * a[0] - n[0] * a[2],
      n[0] * a[1] - n[1] * a[0],
    ];
    const l = Math.hypot(t1[0], t1[1], t1[2]) || 1;
    t1[0] /= l;
    t1[1] /= l;
    t1[2] /= l;
    const t2 = [
      n[1] * t1[2] - n[2] * t1[1],
      n[2] * t1[0] - n[0] * t1[2],
      n[0] * t1[1] - n[1] * t1[0],
    ];
    return [t1, t2];
  }

  function invertMove(m) {
    return m.endsWith("'") ? m.slice(0, -1) : m + "'";
  }

  function parseMove(token) {
    const prime = token.endsWith("'");
    return { face: prime ? token.slice(0, -1) : token, prime };
  }

  function makeCubies() {
    function makeSticker(n, color) {
      const [t1, t2] = tangents(n);
      return { n, t1, t2, color };
    }

    const cubies = [];
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (x === 0 && y === 0 && z === 0) continue;
          const stickers = [];
          if (x === 1) stickers.push(makeSticker([1, 0, 0], COLORS.R));
          if (x === -1) stickers.push(makeSticker([-1, 0, 0], COLORS.L));
          if (y === 1) stickers.push(makeSticker([0, 1, 0], COLORS.U));
          if (y === -1) stickers.push(makeSticker([0, -1, 0], COLORS.D));
          if (z === 1) stickers.push(makeSticker([0, 0, 1], COLORS.F));
          if (z === -1) stickers.push(makeSticker([0, 0, -1], COLORS.B));
          cubies.push({ x, y, z, stickers });
        }
      }
    }
    return cubies;
  }

  class RubiksCube {
    constructor() {
      this.cx = 841;
      this.cy = 496;
      this.scale = 56;
      this.cubies = makeCubies();
      this.moveDur = 1.1;
      this.pauseDur = 0.7;
      this.introPause = 0.9;
      this.t = 0;
      this.phase = "intro";
      this.forward = false;
      this.index = 0;
      this.angle = 0;
      this.queue = SCRAMBLE.slice();
      this._applySequence(this.queue);
    }

    fit(cx, cy, width, height) {
      this.cx = cx;
      this.cy = cy;
      const span = Math.max(width, height);
      this.scale = Math.max(48, Math.min(62, span / 5.15));
    }

    _applySequence(moves) {
      for (const token of moves) this._commit(token);
    }

    _commit(token) {
      const { face, prime } = parseMove(token);
      const spec = FACES[face];
      const signed = spec.dir * (prime ? -1 : 1) * (Math.PI / 2);
      for (const c of this.cubies) {
        if (!spec.layer(c)) continue;
        const p = rotAround([c.x, c.y, c.z], spec.axis, signed);
        c.x = Math.round(p[0]);
        c.y = Math.round(p[1]);
        c.z = Math.round(p[2]);
        for (const st of c.stickers) {
          st.n = snapAxis(rotAround(st.n, spec.axis, signed));
          st.t1 = snapAxis(rotAround(st.t1, spec.axis, signed));
          st.t2 = snapAxis(rotAround(st.t2, spec.axis, signed));
        }
      }
    }

    _pose(token, angle) {
      const { face, prime } = parseMove(token);
      const spec = FACES[face];
      const signed = spec.dir * (prime ? -1 : 1) * angle;
      for (const c of this.cubies) {
        if (!spec.layer(c)) continue;
        c._p = rotAround([c.x, c.y, c.z], spec.axis, signed);
        c._stickers = c.stickers.map((st) => ({
          color: st.color,
          n: rotAround(st.n, spec.axis, signed),
          t1: rotAround(st.t1, spec.axis, signed),
          t2: rotAround(st.t2, spec.axis, signed),
        }));
      }
    }

    _clearAnim() {
      for (const c of this.cubies) {
        c._p = null;
        c._stickers = null;
      }
    }

    _currentToken() {
      const list = this.forward ? this.queue : this.queue.slice().reverse().map(invertMove);
      return list[this.index];
    }

    update(dt) {
      if (this.phase === "intro") {
        this.t += dt;
        if (this.t >= this.introPause) {
          this.t = 0;
          this.phase = "turn";
        }
        return;
      }

      if (this.phase === "pause") {
        this.t += dt;
        if (this.t >= this.pauseDur) {
          this.t = 0;
          this.phase = "turn";
          this.angle = 0;
        }
        return;
      }

      this.angle += (Math.PI / 2) * (dt / this.moveDur);
      this._clearAnim();
      if (this.angle >= Math.PI / 2) {
        this._commit(this._currentToken());
        this.index += 1;
        this.angle = 0;
        if (this.index >= this.queue.length) {
          this.index = 0;
          this.forward = !this.forward;
          this.phase = "pause";
          this.t = 0;
        }
      } else {
        const u = this.angle / (Math.PI / 2);
        // Quintic easing keeps both velocity and acceleration continuous at
        // the start and end of each turn, avoiding a visible mechanical snap.
        const eased = u * u * u * (u * (u * 6 - 15) + 10);
        this._pose(this._currentToken(), eased * (Math.PI / 2));
      }
    }

    _project(p) {
      const sx = (p[0] - p[2]) * 0.866;
      const sy = (p[0] + p[2]) * 0.5 - p[1];
      return [this.cx + sx * this.scale, this.cy + sy * this.scale];
    }

    draw(ctx, theme) {
      const view = [1, 0.9, 1];
      const faces = [];

      for (const c of this.cubies) {
        const p = c._p || [c.x, c.y, c.z];
        const stickers = c._stickers || c.stickers;
        for (const st of stickers) {
          const n = st.n;
          const facing = n[0] * view[0] + n[1] * view[1] + n[2] * view[2];
          if (facing < 0.08) continue;
          const { t1, t2 } = st;
          const center = [p[0] + n[0] * 0.5, p[1] + n[1] * 0.5, p[2] + n[2] * 0.5];
          // Slight overlap prevents stickers on rear cubies from peeking
          // through the narrow seams between foreground cubies during turns.
          const shell = 0.505;
          const tile = 0.36;
          const shellQ = [
            [center[0] - t1[0] * shell - t2[0] * shell, center[1] - t1[1] * shell - t2[1] * shell, center[2] - t1[2] * shell - t2[2] * shell],
            [center[0] + t1[0] * shell - t2[0] * shell, center[1] + t1[1] * shell - t2[1] * shell, center[2] + t1[2] * shell - t2[2] * shell],
            [center[0] + t1[0] * shell + t2[0] * shell, center[1] + t1[1] * shell + t2[1] * shell, center[2] + t1[2] * shell + t2[2] * shell],
            [center[0] - t1[0] * shell + t2[0] * shell, center[1] - t1[1] * shell + t2[1] * shell, center[2] - t1[2] * shell + t2[2] * shell],
          ].map((pt) => this._project(pt));
          const tileQ = [
            [center[0] - t1[0] * tile - t2[0] * tile, center[1] - t1[1] * tile - t2[1] * tile, center[2] - t1[2] * tile - t2[2] * tile],
            [center[0] + t1[0] * tile - t2[0] * tile, center[1] + t1[1] * tile - t2[1] * tile, center[2] + t1[2] * tile - t2[2] * tile],
            [center[0] + t1[0] * tile + t2[0] * tile, center[1] + t1[1] * tile + t2[1] * tile, center[2] + t1[2] * tile + t2[2] * tile],
            [center[0] - t1[0] * tile + t2[0] * tile, center[1] - t1[1] * tile + t2[1] * tile, center[2] - t1[2] * tile + t2[2] * tile],
          ].map((pt) => this._project(pt));
          const area = Math.abs(
            (tileQ[1][0] - tileQ[0][0]) * (tileQ[3][1] - tileQ[0][1]) -
              (tileQ[3][0] - tileQ[0][0]) * (tileQ[1][1] - tileQ[0][1])
          );
          if (area < 28) continue;
          faces.push({
            shellQ,
            tileQ,
            color: st.color,
            // Sort with the same camera direction used to decide which faces
            // are visible. This keeps a turning 3×3 layer visually rigid:
            // nearer cubies cover the rest of the rotating slice.
            depth:
              center[0] * view[0] +
              center[1] * view[1] +
              center[2] * view[2],
          });
        }
      }

      faces.sort((a, b) => a.depth - b.depth);
      ctx.lineJoin = "round";
      for (const f of faces) {
        const s = f.shellQ;
        ctx.beginPath();
        ctx.moveTo(s[0][0], s[0][1]);
        ctx.lineTo(s[1][0], s[1][1]);
        ctx.lineTo(s[2][0], s[2][1]);
        ctx.lineTo(s[3][0], s[3][1]);
        ctx.closePath();
        ctx.fillStyle = "#050505";
        ctx.fill();

        // Draw this face's dots before moving to the next (nearer) face.
        // That lets the nearer shell correctly cover dots on hidden faces.
        const q = f.tileQ;
        const d1 = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]);
        const d2 = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]);
        const n = 6;
        const rad = Math.min(d1, d2) / n * 0.42;
        if (rad < 0.65) continue;
        ctx.strokeStyle = "rgb(" + f.color[0] + "," + f.color[1] + "," + f.color[2] + ")";
        ctx.lineWidth = Math.max(0.9, rad * 0.55);
        const [c0, c1, c2, c3] = q;
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n;
          for (let j = 0; j < n; j++) {
            const v = (j + 0.5) / n;
            const ax = c0[0] * (1 - u) + c1[0] * u;
            const ay = c0[1] * (1 - u) + c1[1] * u;
            const bx = c3[0] * (1 - u) + c2[0] * u;
            const by = c3[1] * (1 - u) + c2[1] * u;
            const x = ax * (1 - v) + bx * v;
            const y = ay * (1 - v) + by * v;
            ctx.beginPath();
            ctx.arc(x, y, rad, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    }
  }

  global.RubiksCube = RubiksCube;
})(window);

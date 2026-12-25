/**
 * A small two-dimensional fluid (Stam, "Stable Fluids", 1999), run on the processor and handed to
 * the shader as a texture. The grid is coarse because the shader adds the fine detail; what the
 * grid provides is motion that is really carried along: curls, wakes and settling.
 *
 * Colour lives on a grid twice as fine as the flow and is moved with an error-correcting step
 * (MacCormack), which keeps the ink's edges instead of blurring them. The free surface is a
 * separate line of small waves that pass energy to their neighbours and die away.
 *
 * Distances are in cells of the flow grid. `dye` runs from 0 to 1.
 */
export class Fluid {
  readonly size: number;
  u: Float32Array;
  v: Float32Array;
  dye: Float32Array;
  readonly dyeWidth: number;
  readonly dyeHeight: number;
  /** Height of the surface at each column of the fine grid, in the picture's units. */
  readonly surface: Float32Array;
  private lift: Float32Array;
  /** What the shader reads. */
  readonly texture: { width: number; height: number; pack: () => Uint8Array };
  /** 1 where glass stops the flow. */
  wall: Uint8Array;
  readonly texels: Uint8Array;
  private u0: Float32Array;
  private v0: Float32Array;
  private dye0: Float32Array;
  private dye1: Float32Array;
  private pressure: Float32Array;
  private divergence: Float32Array;
  private curl: Float32Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    const n = (this.size = width * height);
    const grid = () => new Float32Array(n);
    this.u = grid();
    this.v = grid();
    this.dyeWidth = width * 2;
    this.dyeHeight = height * 2;
    const fine = () => new Float32Array(n * 4);
    this.dye = fine();
    this.dye1 = fine();
    this.surface = new Float32Array(width * 2);
    this.lift = new Float32Array(width * 2);
    this.u0 = grid();
    this.v0 = grid();
    this.dye0 = fine();
    this.pressure = grid();
    this.divergence = grid();
    this.curl = grid();
    this.wall = new Uint8Array(n);
    this.texels = new Uint8Array(n * 16);
    this.texture = { width: width * 2, height: height * 2, pack: () => this.pack() };
  }

  /** Pushes the fluid, and optionally colours it, in a soft round patch. */
  stir(x: number, y: number, du: number, dv: number, radius: number, dye = 0) {
    const { width, height, wall } = this;
    const reach = Math.ceil(radius * 2.2);
    const left = Math.max(1, Math.floor(x - reach));
    const right = Math.min(width - 2, Math.ceil(x + reach));
    const top = Math.max(1, Math.floor(y - reach));
    const bottom = Math.min(height - 2, Math.ceil(y + reach));
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const k = i + j * width;
        if (wall[k]) continue;
        const near = Math.exp(-((i - x) ** 2 + (j - y) ** 2) / (radius * radius));
        this.u[k] += du * near;
        this.v[k] += dv * near;
      }
    if (!dye) return;
    const { dyeWidth } = this;
    for (let j = top * 2; j <= bottom * 2 + 1; j++)
      for (let i = left * 2; i <= right * 2 + 1; i++) {
        if (wall[(i >> 1) + (j >> 1) * width]) continue;
        const near = Math.exp(-((i / 2 - x) ** 2 + (j / 2 - y) ** 2) / (radius * radius));
        const k = i + j * dyeWidth;
        this.dye[k] = Math.min(1, this.dye[k] + dye * near);
      }
  }

  /** Knocks the surface at one place, or tips the whole of it when no place is given. */
  slosh(amount: number, at?: number, spread = 6) {
    const { lift, dyeWidth } = this;
    for (let i = 0; i < dyeWidth; i++)
      lift[i] +=
        at === undefined
          ? amount * (i / (dyeWidth - 1) - 0.5) * 2
          : amount * Math.exp(-(((i / 2 - at) / spread) ** 2));
  }

  private waves(delta: number) {
    const { surface, lift, dyeWidth } = this;
    const steps = 3;
    const t = Math.min(delta, 1 / 30) / steps;
    for (let s = 0; s < steps; s++) {
      let mean = 0;
      for (let i = 0; i < dyeWidth; i++) {
        const before = surface[i ? i - 1 : 0];
        const after = surface[i < dyeWidth - 1 ? i + 1 : i];
        lift[i] += ((before + after - 2 * surface[i]) * 5200 - surface[i] * 5) * t;
        // Short ripples die quickly, long sloshing more slowly.
        lift[i] *= 1 - 1.9 * t;
        surface[i] += (before + after - 2 * surface[i]) * 9 * t;
        mean += lift[i];
      }
      // Liquid is neither made nor lost, so what rises in one place falls in another.
      mean /= dyeWidth;
      for (let i = 0; i < dyeWidth; i++)
        surface[i] = Math.max(-7.5, Math.min(7.5, surface[i] + (lift[i] - mean) * t));
    }
  }

  /** One plain backwards step for the colour. `sign` of -1 runs it the other way in time. */
  private carry(out: Float32Array, from: Float32Array, delta: number, sign: number) {
    const { width, height, dyeWidth, dyeHeight, u, v, wall } = this;
    for (let j = 1; j < dyeHeight - 1; j++)
      for (let i = 1; i < dyeWidth - 1; i++) {
        const k = i + j * dyeWidth;
        const cx = Math.min(width - 1.01, Math.max(0, i * 0.5 - 0.25));
        const cy = Math.min(height - 1.01, Math.max(0, j * 0.5 - 0.25));
        const a = cx | 0;
        const b = cy | 0;
        const c = a + b * width;
        if (wall[c]) {
          out[k] = from[k];
          continue;
        }
        const s = cx - a;
        const t = cy - b;
        const speedX = (u[c] * (1 - s) + u[c + 1] * s) * (1 - t) + (u[c + width] * (1 - s) + u[c + width + 1] * s) * t;
        const speedY = (v[c] * (1 - s) + v[c + 1] * s) * (1 - t) + (v[c + width] * (1 - s) + v[c + width + 1] * s) * t;
        let x = i - speedX * delta * 2 * sign;
        let y = j - speedY * delta * 2 * sign;
        x = Math.min(dyeWidth - 1.51, Math.max(0.5, x));
        y = Math.min(dyeHeight - 1.51, Math.max(0.5, y));
        if (wall[(x >> 1) + (y >> 1) * width] || wall[((x + i) >> 2) + ((y + j) >> 2) * width]) {
          x = i;
          y = j;
        }
        const p = x | 0;
        const q = (y | 0) * dyeWidth + p;
        const f = x - p;
        const g = y - (y | 0);
        out[k] = (from[q] * (1 - f) + from[q + 1] * f) * (1 - g) + (from[q + dyeWidth] * (1 - f) + from[q + dyeWidth + 1] * f) * g;
      }
  }

  private moveDye(delta: number, keep: number) {
    const { dye, dye0, dye1, dyeWidth, dyeHeight } = this;
    this.carry(dye0, dye, delta, 1);
    this.carry(dye1, dye0, delta, -1);
    for (let j = 1; j < dyeHeight - 1; j++)
      for (let i = 1; i < dyeWidth - 1; i++) {
        const k = i + j * dyeWidth;
        // Add back half of what the round trip lost, but never invent a new high or low.
        const n = dye0[k - 1], e = dye0[k + 1], s = dye0[k - dyeWidth], w = dye0[k + dyeWidth];
        const low = Math.min(dye0[k], n, e, s, w);
        const high = Math.max(dye0[k], n, e, s, w);
        dye1[k] = Math.min(high, Math.max(low, dye0[k] + 0.5 * (dye[k] - dye1[k]))) * keep;
      }
    this.dye = dye1;
    this.dye1 = dye;
  }

  private advect(out: Float32Array, from: Float32Array, delta: number, keep: number) {
    const { width, height, u, v, wall } = this;
    for (let j = 1; j < height - 1; j++)
      for (let i = 1; i < width - 1; i++) {
        const k = i + j * width;
        if (wall[k]) {
          out[k] = from[k];
          continue;
        }
        let x = i - u[k] * delta;
        let y = j - v[k] * delta;
        // Never read through a glass wall: stop at the near side of it.
        const middle = Math.round((x + i) / 2) + Math.round((y + j) / 2) * width;
        const far = Math.round(x) + Math.round(y) * width;
        if (wall[middle] || wall[far]) {
          x = i;
          y = j;
        }
        x = Math.min(width - 1.51, Math.max(0.5, x));
        y = Math.min(height - 1.51, Math.max(0.5, y));
        const a = x | 0;
        const b = y | 0;
        const s = x - a;
        const t = y - b;
        const q = a + b * width;
        out[k] =
          ((from[q] * (1 - s) + from[q + 1] * s) * (1 - t) +
            (from[q + width] * (1 - s) + from[q + width + 1] * s) * t) *
          keep;
      }
  }

  private project() {
    const { width, height, u, v, wall, pressure, divergence } = this;
    for (let j = 1; j < height - 1; j++)
      for (let i = 1; i < width - 1; i++) {
        const k = i + j * width;
        divergence[k] = -0.5 * (u[k + 1] - u[k - 1] + v[k + width] - v[k - width]);
        pressure[k] *= 0.8;
      }
    for (let pass = 0; pass < 10; pass++)
      for (let j = 1; j < height - 1; j++)
        for (let i = 1; i < width - 1; i++) {
          const k = i + j * width;
          if (wall[k]) continue;
          const p = pressure[k];
          pressure[k] =
            (divergence[k] +
              (wall[k - 1] ? p : pressure[k - 1]) +
              (wall[k + 1] ? p : pressure[k + 1]) +
              (wall[k - width] ? p : pressure[k - width]) +
              (wall[k + width] ? p : pressure[k + width])) *
            0.25;
        }
    for (let j = 1; j < height - 1; j++)
      for (let i = 1; i < width - 1; i++) {
        const k = i + j * width;
        if (wall[k]) {
          u[k] = v[k] = 0;
          continue;
        }
        u[k] -= 0.5 * (pressure[k + 1] - pressure[k - 1]);
        v[k] -= 0.5 * (pressure[k + width] - pressure[k - width]);
      }
  }

  /** Puts back the small curls a coarse grid smooths away. */
  private swirl(strength: number, delta: number) {
    const { width, height, u, v, curl, wall } = this;
    for (let j = 1; j < height - 1; j++)
      for (let i = 1; i < width - 1; i++) {
        const k = i + j * width;
        curl[k] = 0.5 * (v[k + 1] - v[k - 1] - u[k + width] + u[k - width]);
      }
    for (let j = 2; j < height - 2; j++)
      for (let i = 2; i < width - 2; i++) {
        const k = i + j * width;
        if (wall[k]) continue;
        const dx = 0.5 * (Math.abs(curl[k + 1]) - Math.abs(curl[k - 1]));
        const dy = 0.5 * (Math.abs(curl[k + width]) - Math.abs(curl[k - width]));
        const length = Math.hypot(dx, dy) + 1e-4;
        u[k] += (dy / length) * curl[k] * strength * delta;
        v[k] -= (dx / length) * curl[k] * strength * delta;
      }
  }

  private cost = 0;
  private owed = 0;

  /** Moves everything on. A device that finds this heavy does it half as often, in longer steps. */
  step(delta: number, { drag = 0.35, curl = 5, fade = 0 } = {}) {
    this.owed += delta;
    if (this.cost > 6 && this.owed < 1 / 34) return;
    delta = this.owed;
    this.owed = 0;
    const start = performance.now();
    this.swirl(curl, delta);
    this.project();
    const keep = Math.exp(-drag * delta);
    this.advect(this.u0, this.u, delta, keep);
    this.advect(this.v0, this.v, delta, keep);
    [this.u, this.u0] = [this.u0, this.u];
    [this.v, this.v0] = [this.v0, this.v];
    this.moveDye(delta, Math.exp(-fade * delta));
    this.waves(delta);
    this.cost += (performance.now() - start - this.cost) * 0.1;
  }

  /** Packs colour, x and y speed, and the surface height around a middle grey. */
  private pack() {
    const { texels, dye, u, v, width, dyeWidth, dyeHeight, surface } = this;
    const byte = (value: number) => (value < 0 ? 0 : value > 255 ? 255 : value);
    for (let j = 0, q = 0; j < dyeHeight; j++)
      for (let i = 0; i < dyeWidth; i++, q += 4) {
        const c = (i >> 1) + (j >> 1) * width;
        texels[q] = dye[i + j * dyeWidth] * 255;
        texels[q + 1] = byte(128 + u[c] * 5);
        texels[q + 2] = byte(128 + v[c] * 5);
        texels[q + 3] = byte(128 + surface[i] * 16);
      }
    return texels;
  }
}

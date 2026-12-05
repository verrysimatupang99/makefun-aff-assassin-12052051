import type { Paint, RGBA } from './color.ts';

export interface Point {
  x: number;
  y: number;
}

export function pt(x: number, y: number): Point {
  return { x, y };
}

export function rotatePoint(x: number, y: number, cx: number, cy: number, degrees: number): Point {
  const r = (degrees * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  const dx = x - cx;
  const dy = y - cy;
  return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
}

export function rotatePoints(points: readonly Point[], cx: number, cy: number, degrees: number): Point[] {
  return points.map((p) => rotatePoint(p.x, p.y, cx, cy, degrees));
}

export function quadraticPoints(p0: Point, p1: Point, p2: Point, segments = 24): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    out.push({
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    });
  }
  return out;
}

export function cubicPoints(p0: Point, p1: Point, p2: Point, p3: Point, segments = 32): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    out.push({
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    });
  }
  return out;
}

export function ellipsePoints(cx: number, cy: number, rx: number, ry: number, rotationDegrees = 0, segments = 64): Point[] {
  const rot = (rotationDegrees * Math.PI) / 180;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const out: Point[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    out.push({ x: cx + x * c - y * s, y: cy + x * s + y * c });
  }
  return out;
}

export class PathBuilder {
  private points: Point[] = [];

  moveTo(x: number, y: number): this {
    this.points.push({ x, y });
    return this;
  }

  lineTo(x: number, y: number): this {
    this.points.push({ x, y });
    return this;
  }

  quadraticTo(cx: number, cy: number, x: number, y: number, segments = 20): this {
    const p0 = this.points[this.points.length - 1];
    if (p0 === undefined) throw new Error('quadraticTo before moveTo');
    const curve = quadraticPoints(p0, { x: cx, y: cy }, { x, y }, segments).slice(1);
    this.points.push(...curve);
    return this;
  }

  cubicTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number, segments = 24): this {
    const p0 = this.points[this.points.length - 1];
    if (p0 === undefined) throw new Error('cubicTo before moveTo');
    const curve = cubicPoints(p0, { x: c1x, y: c1y }, { x: c2x, y: c2y }, { x, y }, segments).slice(1);
    this.points.push(...curve);
    return this;
  }

  close(): Point[] {
    return this.points.slice();
  }
}

/**
 * A tiny deterministic software rasteriser. It paints in design pixels at 2x resolution, then
 * box-downsamples for clean edges; every primitive is antialiased by geometry, not by a fixed canvas API.
 */
export class Painter {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  private readonly sw: number;
  private readonly sh: number;
  private readonly data: Uint8ClampedArray;
  private readonly clips: Array<(x: number, y: number) => boolean> = [];

  constructor(width: number, height: number, scale = 2, background: RGBA = [255, 255, 255, 1]) {
    this.width = width;
    this.height = height;
    this.scale = scale;
    this.sw = width * scale;
    this.sh = height * scale;
    this.data = new Uint8ClampedArray(this.sw * this.sh * 4);
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i] = background[0];
      this.data[i + 1] = background[1];
      this.data[i + 2] = background[2];
      this.data[i + 3] = 255;
    }
  }

  /** Run a drawing batch inside a design-space clipping test. Nested clips intersect. */
  withClip(test: (x: number, y: number) => boolean, draw: () => void): void {
    this.clips.push(test);
    try {
      draw();
    } finally {
      this.clips.pop();
    }
  }

  private blend(ix: number, iy: number, color: RGBA): void {
    const a = color[3];
    if (a <= 0 || ix < 0 || iy < 0 || ix >= this.sw || iy >= this.sh) return;
    if (this.clips.length !== 0) {
      const x = (ix + 0.5) / this.scale;
      const y = (iy + 0.5) / this.scale;
      for (const clip of this.clips) if (!clip(x, y)) return;
    }
    const idx = (iy * this.sw + ix) * 4;
    if (a >= 1) {
      this.data[idx] = color[0];
      this.data[idx + 1] = color[1];
      this.data[idx + 2] = color[2];
      this.data[idx + 3] = 255;
      return;
    }
    const inv = 1 - a;
    this.data[idx] = color[0] * a + this.data[idx]! * inv;
    this.data[idx + 1] = color[1] * a + this.data[idx + 1]! * inv;
    this.data[idx + 2] = color[2] * a + this.data[idx + 2]! * inv;
    this.data[idx + 3] = 255;
  }

  fillRect(x: number, y: number, w: number, h: number, paint: Paint): void {
    const out: RGBA = [0, 0, 0, 1];
    const x0 = Math.max(0, Math.floor(x * this.scale));
    const y0 = Math.max(0, Math.floor(y * this.scale));
    const x1 = Math.min(this.sw, Math.ceil((x + w) * this.scale));
    const y1 = Math.min(this.sh, Math.ceil((y + h) * this.scale));
    for (let iy = y0; iy < y1; iy++) {
      const dy = (iy + 0.5) / this.scale;
      for (let ix = x0; ix < x1; ix++) {
        paint((ix + 0.5) / this.scale, dy, out);
        this.blend(ix, iy, out);
      }
    }
  }

  fillEllipse(cx: number, cy: number, rx: number, ry: number, rotationDegrees: number, paint: Paint): void {
    const rot = (rotationDegrees * Math.PI) / 180;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const ex = Math.sqrt((rx * c) ** 2 + (ry * s) ** 2);
    const ey = Math.sqrt((rx * s) ** 2 + (ry * c) ** 2);
    const x0 = Math.max(0, Math.floor((cx - ex) * this.scale));
    const x1 = Math.min(this.sw, Math.ceil((cx + ex) * this.scale));
    const y0 = Math.max(0, Math.floor((cy - ey) * this.scale));
    const y1 = Math.min(this.sh, Math.ceil((cy + ey) * this.scale));
    const out: RGBA = [0, 0, 0, 1];
    for (let iy = y0; iy < y1; iy++) {
      const py = (iy + 0.5) / this.scale;
      for (let ix = x0; ix < x1; ix++) {
        const px = (ix + 0.5) / this.scale;
        const dx = px - cx;
        const dy = py - cy;
        const lx = dx * c + dy * s;
        const ly = -dx * s + dy * c;
        if ((lx / rx) ** 2 + (ly / ry) ** 2 <= 1) {
          paint(px, py, out);
          this.blend(ix, iy, out);
        }
      }
    }
  }

  fillCircle(cx: number, cy: number, r: number, paint: Paint): void {
    this.fillEllipse(cx, cy, r, r, 0, paint);
  }

  fillRoundedRect(cx: number, cy: number, w: number, h: number, radius: number, paint: Paint): void {
    const x0 = Math.max(0, Math.floor((cx - w / 2) * this.scale));
    const x1 = Math.min(this.sw, Math.ceil((cx + w / 2) * this.scale));
    const y0 = Math.max(0, Math.floor((cy - h / 2) * this.scale));
    const y1 = Math.min(this.sh, Math.ceil((cy + h / 2) * this.scale));
    const out: RGBA = [0, 0, 0, 1];
    const halfW = w / 2;
    const halfH = h / 2;
    const innerW = Math.max(0, halfW - radius);
    const innerH = Math.max(0, halfH - radius);
    for (let iy = y0; iy < y1; iy++) {
      const py = (iy + 0.5) / this.scale;
      for (let ix = x0; ix < x1; ix++) {
        const px = (ix + 0.5) / this.scale;
        const qx = Math.abs(px - cx) - innerW;
        const qy = Math.abs(py - cy) - innerH;
        const ax = Math.max(qx, 0);
        const ay = Math.max(qy, 0);
        const dist = Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - radius;
        if (dist <= 0) {
          paint(px, py, out);
          this.blend(ix, iy, out);
        }
      }
    }
  }

  fillPolygon(points: readonly Point[], paint: Paint): void {
    if (points.length < 3) return;
    const scaled = points.map((p) => ({ x: p.x * this.scale, y: p.y * this.scale }));
    let minY = scaled[0]!.y;
    let maxY = scaled[0]!.y;
    for (const p of scaled) {
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(this.sh, Math.ceil(maxY));
    const out: RGBA = [0, 0, 0, 1];
    const intersections: number[] = [];
    for (let iy = y0; iy < y1; iy++) {
      const sy = iy + 0.5;
      intersections.length = 0;
      for (let i = 0; i < scaled.length; i++) {
        const a = scaled[i]!;
        const b = scaled[(i + 1) % scaled.length]!;
        if ((a.y <= sy && b.y > sy) || (b.y <= sy && a.y > sy)) {
          intersections.push(a.x + ((sy - a.y) / (b.y - a.y)) * (b.x - a.x));
        }
      }
      intersections.sort((a, b) => a - b);
      for (let k = 0; k + 1 < intersections.length; k += 2) {
        const xa = Math.max(0, Math.floor(intersections[k]!));
        const xb = Math.min(this.sw, Math.ceil(intersections[k + 1]!));
        for (let ix = xa; ix < xb; ix++) {
          const px = (ix + 0.5) / this.scale;
          const py = sy / this.scale;
          paint(px, py, out);
          this.blend(ix, iy, out);
        }
      }
    }
  }

  fillCapsule(x1: number, y1: number, x2: number, y2: number, radius: number, paint: Paint): void {
    const minX = Math.max(0, Math.floor((Math.min(x1, x2) - radius) * this.scale));
    const maxX = Math.min(this.sw, Math.ceil((Math.max(x1, x2) + radius) * this.scale));
    const minY = Math.max(0, Math.floor((Math.min(y1, y2) - radius) * this.scale));
    const maxY = Math.min(this.sh, Math.ceil((Math.max(y1, y2) + radius) * this.scale));
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = Math.max(1e-9, dx * dx + dy * dy);
    const out: RGBA = [0, 0, 0, 1];
    for (let iy = minY; iy < maxY; iy++) {
      const py = (iy + 0.5) / this.scale;
      for (let ix = minX; ix < maxX; ix++) {
        const px = (ix + 0.5) / this.scale;
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
        const qx = x1 + t * dx;
        const qy = y1 + t * dy;
        if (Math.hypot(px - qx, py - qy) <= radius) {
          paint(px, py, out);
          this.blend(ix, iy, out);
        }
      }
    }
  }

  strokePolyline(points: readonly Point[], width: number, paint: Paint): void {
    if (points.length < 2) return;
    const r = width / 2;
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      this.fillCapsule(a.x, a.y, b.x, b.y, r, paint);
    }
  }

  /**
   * Stroke a curve as many small capsules whose radius eases toward the ends. This is the
   * difference between a wire-like line and a soft hair or fibre in the final still image.
   */
  strokeTaperedPolyline(points: readonly Point[], width: number, paint: Paint, taper: 'both' | 'tail' | 'none' = 'both'): void {
    if (points.length < 2) return;
    const lengths: number[] = [0];
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      total += Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y);
      lengths.push(total);
    }
    if (total <= 0) return;
    const pieces = Math.max(5, Math.min(34, Math.ceil(total / 3)));
    const sampled: Array<{ p: Point; t: number }> = [];
    let segment = 1;
    for (let k = 0; k <= pieces; k++) {
      const d = (k / pieces) * total;
      while (segment < lengths.length - 1 && lengths[segment]! < d) segment++;
      const a = points[segment - 1]!;
      const b = points[segment]!;
      const span = Math.max(1e-6, lengths[segment]! - lengths[segment - 1]!);
      const u = (d - lengths[segment - 1]!) / span;
      sampled.push({ p: { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, t: k / pieces });
    }
    for (let i = 0; i + 1 < sampled.length; i++) {
      const t = (sampled[i]!.t + sampled[i + 1]!.t) / 2;
      let endEase = 1;
      if (taper === 'both') endEase = Math.sin(Math.PI * t) * 0.78 + 0.22;
      else if (taper === 'tail') endEase = (1 - t) * 0.78 + 0.22;
      const r = Math.max(0.35, (width / 2) * endEase);
      this.fillCapsule(sampled[i]!.p.x, sampled[i]!.p.y, sampled[i + 1]!.p.x, sampled[i + 1]!.p.y, r, paint);
    }
  }

  /** Downsample the internal square-pixel buffer into the final opaque RGB image. */
  toRgb(): Uint8Array {
    const out = new Uint8Array(this.width * this.height * 3);
    const scale = this.scale;
    const samples = scale * scale;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        let r = 0;
        let g = 0;
        let b = 0;
        for (let yy = 0; yy < scale; yy++) {
          for (let xx = 0; xx < scale; xx++) {
            const idx = ((y * scale + yy) * this.sw + x * scale + xx) * 4;
            r += this.data[idx]!;
            g += this.data[idx + 1]!;
            b += this.data[idx + 2]!;
          }
        }
        const at = (y * this.width + x) * 3;
        out[at] = Math.round(r / samples);
        out[at + 1] = Math.round(g / samples);
        out[at + 2] = Math.round(b / samples);
      }
    }
    return out;
  }
}

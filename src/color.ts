export type RGBA = [number, number, number, number];
export type Paint = (x: number, y: number, out: RGBA) => void;

export function rgba(r: number, g: number, b: number, a = 1): RGBA {
  return [r, g, b, a];
}

export function hex(value: string, alpha = 1): RGBA {
  const clean = value.replace('#', '');
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha];
}

export function copyColor(c: RGBA, out: RGBA, alphaScale = 1): void {
  out[0] = c[0];
  out[1] = c[1];
  out[2] = c[2];
  out[3] = c[3] * alphaScale;
}

export function mix(a: RGBA, b: RGBA, t: number): RGBA {
  const u = Math.max(0, Math.min(1, t));
  return [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u,
    a[2] + (b[2] - a[2]) * u,
    a[3] + (b[3] - a[3]) * u,
  ];
}

export function solid(c: RGBA): Paint {
  return (_x, _y, out) => copyColor(c, out);
}

export type Stop = readonly [number, RGBA];

function sampleStops(stops: readonly Stop[], t: number, out: RGBA): void {
  const tt = Math.max(0, Math.min(1, t));
  if (tt <= stops[0]![0]) {
    copyColor(stops[0]![1], out);
    return;
  }
  for (let i = 1; i < stops.length; i++) {
    const [at, color] = stops[i]!;
    const [beforeAt, beforeColor] = stops[i - 1]!;
    if (tt <= at) {
      const span = Math.max(1e-6, at - beforeAt);
      const local = (tt - beforeAt) / span;
      const c = mix(beforeColor, color, local);
      copyColor(c, out);
      return;
    }
  }
  copyColor(stops[stops.length - 1]![1], out);
}

export function linearGradient(x0: number, y0: number, x1: number, y1: number, stops: readonly Stop[]): Paint {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = Math.max(1e-6, dx * dx + dy * dy);
  return (x, y, out) => {
    const t = ((x - x0) * dx + (y - y0) * dy) / len2;
    sampleStops(stops, t, out);
  };
}

export function radialGradient(cx: number, cy: number, r0: number, r1: number, stops: readonly Stop[]): Paint {
  return (x, y, out) => {
    const d = Math.hypot(x - cx, y - cy);
    const t = (d - r0) / Math.max(1e-6, r1 - r0);
    sampleStops(stops, t, out);
  };
}

export function softEllipsePaint(c: RGBA, edgePower = 1.8): Paint {
  return (x, y, out) => {
    copyColor(c, out);
    out[3] = c[3] * edgePower;
  };
}

/** Deterministic, small and fast: enough for controlled fur placement without runtime input. */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  int(minInclusive: number, maxInclusive: number): number {
    return Math.floor(this.range(minInclusive, maxInclusive + 1));
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.min(items.length - 1, Math.floor(this.next() * items.length))]!;
  }
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

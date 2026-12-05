export interface Crop {
  x: number;
  y: number;
  width: number;
  height: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function sampleBilinear(rgb: Uint8Array, width: number, height: number, x: number, y: number, out: [number, number, number]): void {
  const xx = Math.max(0, Math.min(width - 1.001, x));
  const yy = Math.max(0, Math.min(height - 1.001, y));
  const x0 = Math.floor(xx);
  const y0 = Math.floor(yy);
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);
  const tx = xx - x0;
  const ty = yy - y0;
  for (let c = 0; c < 3; c++) {
    const a = rgb[(y0 * width + x0) * 3 + c]!;
    const b = rgb[(y0 * width + x1) * 3 + c]!;
    const d = rgb[(y1 * width + x0) * 3 + c]!;
    const e = rgb[(y1 * width + x1) * 3 + c]!;
    const top = a + (b - a) * tx;
    const bottom = d + (e - d) * tx;
    out[c] = top + (bottom - top) * ty;
  }
}

/** Crop a square portrait region and resample it to the required output size with bilinear interpolation. */
export function cropResizeRgb(rgb: Uint8Array, width: number, height: number, crop: Crop, outWidth: number, outHeight: number): Uint8Array {
  const out = new Uint8Array(outWidth * outHeight * 3);
  const pix: [number, number, number] = [0, 0, 0];
  for (let y = 0; y < outHeight; y++) {
    const sy = crop.y + ((y + 0.5) / outHeight) * crop.height - 0.5;
    for (let x = 0; x < outWidth; x++) {
      const sx = crop.x + ((x + 0.5) / outWidth) * crop.width - 0.5;
      sampleBilinear(rgb, width, height, sx, sy, pix);
      const at = (y * outWidth + x) * 3;
      out[at] = Math.max(0, Math.min(255, Math.round(pix[0])));
      out[at + 1] = Math.max(0, Math.min(255, Math.round(pix[1])));
      out[at + 2] = Math.max(0, Math.min(255, Math.round(pix[2])));
    }
  }
  return out;
}

/**
 * Gentle final grade: a warm centre-weighted vignette plus a small saturation/contrast lift.
 * The amounts are intentionally conservative so the drawing stays soft rather than filtered.
 */
export function gradePortrait(rgb: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(rgb.length);
  const cx = width / 2;
  const cy = height * 0.49;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 3;
      const nx = (x - cx) / (width * 0.54);
      const ny = (y - cy) / (height * 0.56);
      const edge = smoothstep(0.52, 1.18, Math.hypot(nx, ny));
      const shade = 1 - edge * 0.062;
      let r = rgb[at]!;
      let g = rgb[at + 1]!;
      let b = rgb[at + 2]!;
      const luma = r * 0.2126 + g * 0.7152 + b * 0.0722;
      const saturation = 1.045;
      r = luma + (r - luma) * saturation;
      g = luma + (g - luma) * saturation;
      b = luma + (b - luma) * saturation;
      r = 128 + (r - 128) * 1.018;
      g = 128 + (g - 128) * 1.018;
      b = 128 + (b - 128) * 1.018;
      r = r * shade + edge * 1.8;
      g = g * (shade - edge * 0.004);
      b = b * (shade - edge * 0.012);
      const mottle = Math.sin(x * 0.031 + y * 0.017) * 0.28 + Math.sin(y * 0.043 - x * 0.011) * 0.22;
      r += mottle;
      g += mottle;
      b += mottle;
      out[at] = Math.max(0, Math.min(255, Math.round(r)));
      out[at + 1] = Math.max(0, Math.min(255, Math.round(g)));
      out[at + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }
  return out;
}

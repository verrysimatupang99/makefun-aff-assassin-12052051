import { deflateSync } from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]!) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const name = Buffer.from(type, 'ascii');
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  name.copy(out, 4);
  out.set(data, 8);
  const crcInput = Buffer.concat([name, Buffer.from(data.buffer, data.byteOffset, data.byteLength)]);
  out.writeUInt32BE(crc32(crcInput), 8 + data.length);
  return out;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function signedByteScore(byte: number): number {
  return byte < 128 ? byte : 256 - byte;
}

/** Writes one PNG scanline using one of the five standard filters. Returns the filter's heuristic score. */
function filterRow(kind: number, row: Uint8Array, prev: Uint8Array | null, bpp: number, target: Uint8Array): number {
  const n = row.length;
  target[0] = kind;
  let score = 0;
  for (let i = 0; i < n; i++) {
    const x = row[i]!;
    const left = i >= bpp ? row[i - bpp]! : 0;
    const up = prev === null ? 0 : prev[i]!;
    const upLeft = prev !== null && i >= bpp ? prev[i - bpp]! : 0;
    let v = x;
    if (kind === 1) v = x - left;
    else if (kind === 2) v = x - up;
    else if (kind === 3) v = x - Math.floor((left + up) / 2);
    else if (kind === 4) v = x - paeth(left, up, upLeft);
    const b = v & 255;
    target[i + 1] = b;
    score += signedByteScore(b);
  }
  return score;
}

/**
 * Encodes an 8-bit RGB PNG without external dependencies. Adaptive row filtering keeps smooth painted
 * gradients small while staying byte-for-byte deterministic for a fixed input image and Node runtime.
 */
export function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
  if (rgb.length !== width * height * 3) throw new Error(`encodePng expected ${width * height * 3} bytes, got ${rgb.length}`);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 3;
  const raw = new Uint8Array((stride + 1) * height);
  let prev: Uint8Array | null = null;
  const row = new Uint8Array(stride);
  const candidates = Array.from({ length: 5 }, () => new Uint8Array(stride + 1));
  for (let y = 0; y < height; y++) {
    row.set(rgb.subarray(y * stride, (y + 1) * stride));
    let bestKind = 0;
    let bestScore = Number.POSITIVE_INFINITY;
    for (let kind = 0; kind <= 4; kind++) {
      const score = filterRow(kind, row, prev, 3, candidates[kind]!);
      if (score < bestScore) {
        bestScore = score;
        bestKind = kind;
      }
    }
    raw.set(candidates[bestKind]!, y * (stride + 1));
    prev = row.slice();
  }

  const compressed = deflateSync(Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength), { level: 9 });
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', compressed), chunk('IEND', new Uint8Array())]);
}

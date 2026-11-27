import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const W = 1024;
const H = 1024;
const CREAM: [number, number, number] = [243, 238, 233];
const CORAL: [number, number, number] = [240, 102, 74];
const PEACH: [number, number, number] = [244, 164, 126];
const LILAC: [number, number, number] = [185, 168, 214];
const INK: [number, number, number] = [32, 22, 58];
const TOP: [number, number, number] = [38, 27, 66];
const BOTTOM: [number, number, number] = [17, 10, 35];

type RGB = [number, number, number];
type Pt = [number, number];
type Glyph = { w: number; s: Pt[][] };

const GLYPHS: Record<string, Glyph> = {
  A: { w: 11, s: [[[1, 12], [5, 0], [9, 12]], [[3, 8], [7, 8]]] },
  B: { w: 11, s: [[[1, 0], [1, 12]], [[1, 0], [6, 0], [8, 1], [9, 3], [8, 5], [6, 6], [1, 6]], [[1, 6], [6, 6], [8, 7], [9, 9], [8, 11], [6, 12], [1, 12]]] },
  C: { w: 11, s: [[[9, 2], [7, 0], [3, 0], [1, 2], [1, 10], [3, 12], [7, 12], [9, 10]]] },
  D: { w: 11, s: [[[1, 0], [1, 12]], [[1, 0], [6, 0], [9, 3], [9, 9], [6, 12], [1, 12]]] },
  E: { w: 10, s: [[[1, 0], [1, 12]], [[1, 0], [9, 0]], [[1, 6], [7, 6]], [[1, 12], [9, 12]]] },
  F: { w: 10, s: [[[1, 0], [1, 12]], [[1, 0], [9, 0]], [[1, 6], [7, 6]]] },
  G: { w: 11, s: [[[9, 2], [7, 0], [3, 0], [1, 2], [1, 10], [3, 12], [7, 12], [9, 10], [9, 6], [6, 6]]] },
  H: { w: 11, s: [[[1, 0], [1, 12]], [[9, 0], [9, 12]], [[1, 6], [9, 6]]] },
  I: { w: 7, s: [[[3.5, 0], [3.5, 12]], [[1, 0], [6, 0]], [[1, 12], [6, 12]]] },
  J: { w: 10, s: [[[8, 0], [8, 10], [6, 12], [2, 12], [0.5, 10]]] },
  K: { w: 11, s: [[[1, 0], [1, 12]], [[9, 0], [2, 6]], [[4, 5], [9, 12]]] },
  L: { w: 10, s: [[[1, 0], [1, 12]], [[1, 12], [9, 12]]] },
  M: { w: 12, s: [[[1, 12], [1, 0], [6, 8], [11, 0], [11, 12]]] },
  N: { w: 11, s: [[[1, 12], [1, 0], [9, 12], [9, 0]]] },
  O: { w: 11, s: [[[5, 0], [8, 1], [9, 3], [9, 9], [8, 11], [5, 12], [2, 11], [1, 9], [1, 3], [2, 1], [5, 0]]] },
  P: { w: 11, s: [[[1, 12], [1, 0]], [[1, 0], [7, 0], [9, 2], [9, 4], [7, 6], [1, 6]]] },
  Q: { w: 11, s: [[[5, 0], [8, 1], [9, 3], [9, 9], [8, 11], [5, 12], [2, 11], [1, 9], [1, 3], [2, 1], [5, 0]], [[6, 8], [9, 12]]] },
  R: { w: 11, s: [[[1, 12], [1, 0]], [[1, 0], [7, 0], [9, 2], [9, 4], [7, 6], [1, 6]], [[4, 6], [9, 12]]] },
  S: { w: 11, s: [[[9, 2], [7, 0], [3, 0], [1, 2], [1, 4], [3, 6], [7, 6], [9, 8], [9, 10], [7, 12], [3, 12], [1, 10]]] },
  T: { w: 10, s: [[[1, 0], [9, 0]], [[5, 0], [5, 12]]] },
  U: { w: 11, s: [[[1, 0], [1, 10], [3, 12], [7, 12], [9, 10], [9, 0]]] },
  V: { w: 11, s: [[[1, 0], [5, 12], [9, 0]]] },
  W: { w: 13, s: [[[1, 0], [2.5, 12], [6.5, 7], [10.5, 12], [12, 0]]] },
  X: { w: 11, s: [[[1, 0], [9, 12]], [[9, 0], [1, 12]]] },
  Y: { w: 11, s: [[[1, 0], [5, 6], [9, 0]], [[5, 6], [5, 12]]] },
  Z: { w: 10, s: [[[1, 0], [9, 0], [1, 12], [9, 12]]] },
  a: { w: 10, s: [[[9, 5], [7, 4], [3, 4], [1, 6], [1, 9], [3, 12], [7, 12], [9, 10]], [[9, 4], [9, 12]]] },
  b: { w: 10, s: [[[1, 0], [1, 12]], [[1, 5], [3, 4], [7, 4], [9, 6], [9, 9], [7, 12], [3, 12], [1, 10]]] },
  c: { w: 10, s: [[[9, 6], [7, 4], [3, 4], [1, 6], [1, 10], [3, 12], [7, 12], [9, 10]]] },
  d: { w: 10, s: [[[9, 0], [9, 12]], [[9, 5], [7, 4], [3, 4], [1, 6], [1, 9], [3, 12], [7, 12], [9, 10]]] },
  e: { w: 10, s: [[[9, 9], [7, 12], [3, 12], [1, 10], [1, 6], [3, 4], [7, 4], [9, 6], [9, 8], [1, 8]]] },
  f: { w: 8, s: [[[7, 0], [4, 1], [3, 3], [3, 12]], [[2, 4], [7, 4]]] },
  g: { w: 10, s: [[[9, 6], [7, 4], [3, 4], [1, 6], [1, 9], [3, 12], [7, 12], [9, 10], [9, 14], [7, 16], [3, 16]]] },
  h: { w: 10, s: [[[1, 0], [1, 12]], [[1, 7], [3, 4], [7, 4], [9, 6], [9, 12]]] },
  i: { w: 6, s: [[[3, 4], [3, 12]], [[3, 0], [3, 1]]] },
  j: { w: 6, s: [[[4, 4], [4, 14], [3, 16], [1, 16]], [[4, 0], [4, 1]]] },
  k: { w: 10, s: [[[1, 0], [1, 12]], [[8, 4], [2, 8]], [[4, 7], [8, 12]]] },
  l: { w: 6, s: [[[3, 0], [3, 12]]] },
  m: { w: 13, s: [[[1, 12], [1, 4], [3, 4], [5, 7], [5, 12]], [[5, 7], [7, 4], [9, 5], [11, 6], [11, 12]]] },
  n: { w: 10, s: [[[1, 12], [1, 4], [3, 4], [7, 4], [9, 6], [9, 12]]] },
  o: { w: 10, s: [[[5, 4], [8, 5], [9, 7], [9, 10], [8, 11], [5, 12], [2, 11], [1, 10], [1, 7], [2, 5], [5, 4]]] },
  p: { w: 10, s: [[[1, 4], [1, 16]], [[1, 5], [3, 4], [7, 4], [9, 6], [9, 9], [7, 12], [3, 12], [1, 10]]] },
  q: { w: 10, s: [[[9, 4], [9, 16]], [[9, 5], [7, 4], [3, 4], [1, 6], [1, 9], [3, 12], [7, 12], [9, 10]]] },
  r: { w: 9, s: [[[1, 12], [1, 4]], [[1, 6], [4, 4], [7, 4], [8, 5]]] },
  s: { w: 10, s: [[[8, 5], [6, 4], [3, 4], [1, 6], [1, 7], [3, 8], [7, 8], [9, 10], [9, 11], [7, 12], [3, 12], [1, 11]]] },
  t: { w: 8, s: [[[4, 1], [4, 12]], [[2, 4], [7, 4]], [[3, 12], [6, 12]]] },
  u: { w: 10, s: [[[1, 4], [1, 10], [3, 12], [7, 12], [9, 10], [9, 4]]] },
  v: { w: 10, s: [[[1, 4], [5, 12], [9, 4]]] },
  w: { w: 13, s: [[[1, 4], [2.5, 12], [6.5, 8], [10.5, 12], [12, 4]]] },
  x: { w: 10, s: [[[1, 4], [9, 12]], [[9, 4], [1, 12]]] },
  y: { w: 10, s: [[[1, 4], [5, 12], [9, 4]], [[5, 12], [4, 16]]] },
  z: { w: 10, s: [[[1, 4], [9, 4], [1, 12], [9, 12]]] },
  "0": { w: 11, s: [[[5, 0], [8, 1], [9, 3], [9, 9], [8, 11], [5, 12], [2, 11], [1, 9], [1, 3], [2, 1], [5, 0]]] },
  "2": { w: 11, s: [[[1, 2], [3, 0], [7, 0], [9, 2], [9, 4], [1, 12], [9, 12]]] },
  "6": { w: 11, s: [[[9, 1], [7, 0], [3, 0], [1, 2], [1, 10], [3, 12], [7, 12], [9, 10], [9, 8], [7, 6], [3, 6], [1, 8]]] },
  "+": { w: 11, s: [[[5, 2], [5, 10]], [[1, 6], [9, 6]]] },
  ".": { w: 6, s: [[[3, 11], [3, 12]]] },
  ",": { w: 6, s: [[[3, 11], [3, 12]], [[3, 12], [1, 15]]] },
  "-": { w: 9, s: [[[1, 6], [8, 6]]] },
  " ": { w: 6, s: [] },
  "·": { w: 7, s: [[[3.5, 5], [3.5, 6]]] },
};

const buf = new Uint8Array(W * H * 4);

function blend(x: number, y: number, c: RGB, a: number): void {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || yi < 0 || xi >= W || yi >= H) return;
  const i = (yi * W + xi) * 4;
  const inv = 1 - a;
  buf[i] = Math.round(buf[i] * inv + c[0] * a);
  buf[i + 1] = Math.round(buf[i + 1] * inv + c[1] * a);
  buf[i + 2] = Math.round(buf[i + 2] * inv + c[2] * a);
  buf[i + 3] = 255;
}

function setPx(x: number, y: number, c: RGB): void {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || yi < 0 || xi >= W || yi >= H) return;
  const i = (yi * W + xi) * 4;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
  buf[i + 3] = 255;
}

function fillCircle(cx: number, cy: number, r: number, c: RGB, a: number, inside?: (x: number, y: number) => boolean): void {
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(H - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r) {
        if (inside && !inside(x + 0.5, y + 0.5)) continue;
        if (a >= 1) setPx(x, y, c);
        else blend(x, y, c, a);
      }
    }
  }
}

function fillRect(x0: number, y0: number, x1: number, y1: number, c: RGB, a: number): void {
  const xa = Math.max(0, Math.floor(x0));
  const xb = Math.min(W - 1, Math.ceil(x1));
  const ya = Math.max(0, Math.floor(y0));
  const yb = Math.min(H - 1, Math.ceil(y1));
  for (let y = ya; y <= yb; y++) {
    for (let x = xa; x <= xb; x++) {
      if (a >= 1) setPx(x, y, c);
      else blend(x, y, c, a);
    }
  }
}

function fillPolygon(pts: Pt[], c: RGB): void {
  let minY = H;
  let maxY = 0;
  for (const p of pts) {
    minY = Math.min(minY, Math.floor(p[1]));
    maxY = Math.max(maxY, Math.ceil(p[1]));
  }
  minY = Math.max(0, minY);
  maxY = Math.min(H - 1, maxY);
  for (let y = minY; y <= maxY; y++) {
    const yc = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
        const t = (yc - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.ceil(xs[k]));
      const xb = Math.min(W - 1, Math.floor(xs[k + 1]));
      for (let x = xa; x <= xb; x++) setPx(x, y, c);
    }
  }
}

function thickLine(x0: number, y0: number, x1: number, y1: number, w: number, c: RGB): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 0.001) {
    fillCircle(x0, y0, w / 2, c, 1);
    return;
  }
  const nx = (-dy / len) * (w / 2);
  const ny = (dx / len) * (w / 2);
  fillPolygon([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], c);
  fillCircle(x0, y0, w / 2, c, 1);
  fillCircle(x1, y1, w / 2, c, 1);
}

function roundRect(x: number, y: number, w: number, h: number, r: number, c: RGB, a: number): void {
  fillRect(x + r, y, x + w - r, y + h, c, a);
  fillRect(x, y + r, x + w, y + h - r, c, a);
  fillCircle(x + r, y + r, r, c, a);
  fillCircle(x + w - r, y + r, r, c, a);
  fillCircle(x + r, y + h - r, r, c, a);
  fillCircle(x + w - r, y + h - r, r, c, a);
}

function textWidth(text: string, size: number): number {
  const k = size / 12;
  let total = 0;
  for (const ch of text) {
    const g = GLYPHS[ch];
    if (!g) throw new Error("missing glyph " + ch);
    total += g.w * k;
  }
  return total;
}

function drawText(text: string, x: number, baseline: number, size: number, c: RGB): number {
  const k = size / 12;
  const sw = Math.max(2, size * 0.17);
  let cx = x;
  for (const ch of text) {
    const g = GLYPHS[ch];
    if (!g) throw new Error("missing glyph " + ch);
    for (const stroke of g.s) {
      for (let i = 0; i + 1 < stroke.length; i++) {
        const ax = cx + stroke[i][0] * k;
        const ay = baseline - 12 * k + stroke[i][1] * k;
        const bx = cx + stroke[i + 1][0] * k;
        const by = baseline - 12 * k + stroke[i + 1][1] * k;
        thickLine(ax, ay, bx, by, sw, c);
      }
      if (stroke.length === 1) {
        fillCircle(cx + stroke[0][0] * k, baseline - 12 * k + stroke[0][1] * k, sw / 2, c, 1);
      }
    }
    cx += g.w * k;
  }
  return cx - x;
}

function drawCentered(text: string, baseline: number, size: number, c: RGB): void {
  const w = textWidth(text, size);
  drawText(text, (W - w) / 2, baseline, size, c);
}

function pill(text: string, cx: number, y: number, size: number, c: RGB): number {
  const tw = textWidth(text, size);
  const pad = 20;
  const w = tw + pad * 2;
  const h = 48;
  const x0 = cx - w / 2;
  roundRect(x0, y, w, h, 24, c, 0.16);
  const r = h / 2;
  const top = y;
  const bot = y + h;
  for (let x = Math.floor(x0 + r); x <= Math.ceil(x0 + w - r); x++) {
    setPx(x, top, c);
    setPx(x, bot, c);
  }
  for (let y2 = Math.floor(top + r); y2 <= Math.ceil(bot - r); y2++) {
    setPx(x0, y2, c);
    setPx(x0 + w, y2, c);
  }
  const corners: [number, number, number][] = [
    [x0 + r, top + r, 180],
    [x0 + w - r, top + r, 270],
    [x0 + w - r, bot - r, 0],
    [x0 + r, bot - r, 90],
  ];
  for (const cc of corners) {
    for (let a = 0; a <= 90; a += 4) {
      const rad = ((cc[2] + a) * Math.PI) / 180;
      setPx(cc[0] + Math.cos(rad) * r, cc[1] + Math.sin(rad) * r, c);
    }
  }
  const base = y + h / 2 + size * 0.36;
  drawText(text, x0 + pad, base, size, c);
  return w;
}

function crcTable(): Uint32Array {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let v = n;
    for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
    t[n] = v >>> 0;
  }
  return t;
}

const CRC_T = crcTable();

function crc32(data: Buffer): number {
  let v = 0xffffffff;
  for (let i = 0; i < data.length; i++) v = CRC_T[(v ^ data[i]) & 0xff] ^ (v >>> 8);
  return (v ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0;
    Buffer.from(buf.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function render(): void {
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1);
    const r = Math.round(TOP[0] + (BOTTOM[0] - TOP[0]) * t);
    const g = Math.round(TOP[1] + (BOTTOM[1] - TOP[1]) * t);
    const b = Math.round(TOP[2] + (BOTTOM[2] - TOP[2]) * t);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
      buf[i + 3] = 255;
    }
  }
  fillCircle(905, 905, 430, CORAL, 0.10);
  fillCircle(105, 95, 300, PEACH, 0.08);
  fillCircle(512, 620, 300, [88, 62, 140], 0.25);
  fillRect(0, 0, W, 4, CORAL, 1);
  fillRect(0, H - 4, W, H, CORAL, 1);

  const logoScale = 2;
  const markCx1 = 42 * logoScale;
  const markCy1 = 46 * logoScale;
  const markR1 = 26 * logoScale;
  const markCx2 = 62 * logoScale;
  const markCy2 = 58 * logoScale;
  const markR2 = 22 * logoScale;
  const wordSize = 50 * logoScale;
  const wordX = 100 * logoScale;
  const wordBase = 68 * logoScale;
  const wordW = textWidth("Doppio", wordSize);
  const lockLeft = markCx1 - markR1;
  const lockRight = wordX + wordW;
  const lockW = lockRight - lockLeft;
  const dx = (W - lockW) / 2 - lockLeft;
  const dy = 58;
  const c1x = markCx1 + dx;
  const c1y = markCy1 + dy;
  const c2x = markCx2 + dx;
  const c2y = markCy2 + dy;
  fillCircle(c1x, c1y, markR1, CREAM, 1);
  fillCircle(c2x, c2y, markR2, CORAL, 1);
  fillCircle(c2x, c2y, markR2, PEACH, 1, (x, y) => {
    const ddx = x - c1x;
    const ddy = y - c1y;
    return ddx * ddx + ddy * ddy <= markR1 * markR1;
  });
  let tx = wordX + dx;
  tx += drawText("Do", tx, wordBase + dy, wordSize, CREAM);
  tx += drawText("p", tx, wordBase + dy, wordSize, CORAL);
  tx += drawText("pio", tx, wordBase + dy, wordSize, CREAM);

  drawCentered("EVERY WORD,", 352, 84, CREAM);
  let cx2 = (W - textWidth("CAPTURED.", 84)) / 2;
  cx2 += drawText("CAPTURED", cx2, 460, 84, CREAM);
  drawText(".", cx2, 460, 84, CORAL);

  drawCentered("AI NOTE TAKER FOR MEETINGS, CLASSES AND CALLS", 532, 25, PEACH);

  const bars = [46, 78, 104, 72, 118, 92, 60, 128, 84, 52, 96, 124, 70, 110, 58, 100, 130, 76, 112, 64, 92, 120, 68, 104, 80, 56, 116, 88, 48];
  const barColors: RGB[] = [CORAL, PEACH, CREAM, LILAC];
  const bw = 14;
  const gap = 10;
  const totalW = bars.length * bw + (bars.length - 1) * gap;
  let bx = (W - totalW) / 2;
  for (let i = 0; i < bars.length; i++) {
    const h = bars[i];
    const cy = 622;
    roundRect(bx, cy - h / 2, bw, h, 7, barColors[i % 4], 1);
    bx += bw + gap;
  }

  const pills = ["60+ LANGUAGES", "NO BOT JOINS", "AUDIO NEVER KEPT"];
  const pillWs = pills.map((t) => textWidth(t, 22) + 40);
  const pillGap = 16;
  const pillsW = pillWs.reduce((a, b) => a + b, 0) + pillGap * (pills.length - 1);
  let px = (W - pillsW) / 2;
  for (let i = 0; i < pills.length; i++) {
    const w = pill(pills[i], px + pillWs[i] / 2, 722, 22, CREAM);
    px += w + pillGap;
  }

  drawCentered("TRY FREE", 846, 26, CORAL);
  drawCentered("heydoppio.com", 912, 54, CREAM);
  fillRect((W - 260) / 2, 928, (W + 260) / 2, 932, CORAL, 1);
  drawCentered("FREE 2 HOURS A MONTH · NO CARD", 972, 23, LILAC);
}

function main(): void {
  render();
  fs.mkdirSync("/output", { recursive: true });
  fs.writeFileSync("/output/entry.png", encodePng());
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [path.join(process.cwd(), "POST.json"), path.join(here, "POST.json")];
  for (const src of candidates) {
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, "/output/POST.json");
      break;
    }
  }
}

main();

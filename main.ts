import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;
const buf = new Uint8Array(W * H * 4);

type RGB = [number, number, number];

const CREAM: RGB = [243, 238, 233];
const PLUM: RGB = [59, 44, 86];
const PLUM_DARK: RGB = [29, 18, 40];
const PLUM_TOP: RGB = [53, 36, 76];
const CORAL: RGB = [240, 102, 74];
const PEACH: RGB = [244, 164, 126];
const LAVENDER: RGB = [217, 205, 232];
const MUTED: RGB = [201, 188, 224];
const PILL: RGB = [70, 50, 95];

function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
  buf[i + 3] = 255;
}

function blendPx(x: number, y: number, c: RGB, a: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  buf[i] = Math.round(buf[i] * (1 - a) + c[0] * a);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + c[1] * a);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + c[2] * a);
  buf[i + 3] = 255;
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      setPx(xx, yy, c);
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let yy = cy - r; yy <= cy + r; yy++) {
    for (let xx = cx - r; xx <= cx + r; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      if (dx * dx + dy * dy <= r * r) setPx(xx, yy, c);
    }
  }
}

function fillCircleBlend(cx: number, cy: number, r: number, c: RGB, a: number): void {
  for (let yy = cy - r; yy <= cy + r; yy++) {
    for (let xx = cx - r; xx <= cx + r; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      if (dx * dx + dy * dy <= r * r) blendPx(xx, yy, c, a);
    }
  }
}

function fillRing(cx: number, cy: number, r: number, t: number, c: RGB, a: number): void {
  for (let yy = cy - r - t; yy <= cy + r + t; yy++) {
    for (let xx = cx - r - t; xx <= cx + r + t; xx++) {
      const d = Math.sqrt((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy));
      if (Math.abs(d - r) <= t / 2) blendPx(xx, yy, c, a);
    }
  }
}

function fillRoundRect(x: number, y: number, w: number, h: number, r: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      let dx = 0;
      let dy = 0;
      if (xx < x + r) dx = x + r - xx;
      if (xx > x + w - r - 1) dx = xx - (x + w - r - 1);
      if (yy < y + r) dy = y + r - yy;
      if (yy > y + h - r - 1) dy = yy - (y + h - r - 1);
      if (dx * dx + dy * dy <= r * r) setPx(xx, yy, c);
    }
  }
}

function fillPoly(pts: Array<[number, number]>, c: RGB, a: number): void {
  let minY = H;
  let maxY = 0;
  for (const p of pts) {
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let k = 0; k < pts.length; k++) {
      const p1 = pts[k];
      const p2 = pts[(k + 1) % pts.length];
      if ((p1[1] <= y && p2[1] > y) || (p2[1] <= y && p1[1] > y)) {
        const t = (y - p1[1]) / (p2[1] - p1[1]);
        xs.push(Math.round(p1[0] + t * (p2[0] - p1[0])));
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = xs[k]; x <= xs[k + 1]; x++) blendPx(x, y, c, a);
    }
  }
}

function drawThickLine(x0: number, y0: number, x1: number, y1: number, w: number, c: RGB): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = Math.round(x0 + (x1 - x0) * t);
    const y = Math.round(y0 + (y1 - y0) * t);
    fillCircle(x, y, Math.floor(w / 2), c);
  }
}

const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "@": ["01110", "10001", "10111", "10101", "10110", "10000", "01110"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11110", "10001", "11110", "10000", "10000"],
  i: ["00000", "00100", "00000", "01100", "00100", "00100", "01110"],
};

function textWidth(s: string, sc: number): number {
  if (s.length === 0) return 0;
  return s.length * 6 * sc - sc;
}

function drawText(s: string, x: number, y: number, sc: number, c: RGB): void {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch];
    if (g) {
      for (let r = 0; r < 7; r++) {
        for (let col = 0; col < 5; col++) {
          if (g[r][col] === "1") {
            fillRect(cx + col * sc, y + r * sc, sc, sc, c);
          }
        }
      }
    }
    cx += 6 * sc;
  }
}

function drawTextCentered(s: string, cx: number, y: number, sc: number, c: RGB): void {
  drawText(s, cx - Math.floor(textWidth(s, sc) / 2), y, sc, c);
}

const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let v = n;
  for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
  CRC_TABLE[n] = v >>> 0;
}

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function render(): void {
  for (let y = 0; y < H; y++) {
    const c = mix(PLUM_TOP, PLUM_DARK, y / (H - 1));
    for (let x = 0; x < W; x++) setPx(x, y, c);
  }
  fillPoly([[0, 0], [1024, 0], [1024, 250], [0, 640]], [69, 44, 96], 0.45);
  fillCircleBlend(170, 110, 300, CREAM, 0.07);
  fillCircleBlend(170, 110, 170, CREAM, 0.06);
  fillRing(936, 108, 150, 3, CREAM, 0.12);
  fillRing(936, 108, 118, 2, CREAM, 0.08);
  fillRing(48, 952, 120, 3, CREAM, 0.10);
  fillRing(48, 952, 88, 2, CREAM, 0.07);

  fillCircle(118, 104, 40, CREAM);
  fillCircle(144, 122, 30, CORAL);
  for (let yy = 92; yy <= 152; yy++) {
    for (let xx = 114; xx <= 174; xx++) {
      const dx = xx - 144;
      const dy = yy - 122;
      const ox = xx - 118;
      const oy = yy - 104;
      if (dx * dx + dy * dy <= 30 * 30 && ox * ox + oy * oy <= 40 * 40) {
        setPx(xx, yy, PEACH);
      }
    }
  }
  let wx = 192;
  drawText("Dop", wx, 66, 9, CREAM);
  wx += textWidth("Dop", 9) + 9;
  drawText("p", wx, 66, 9, CORAL);
  wx += textWidth("p", 9) + 9;
  drawText("io", wx, 66, 9, CREAM);

  drawTextCentered("YOUR MEETINGS,", 512, 226, 10, CREAM);
  drawTextCentered("REMEMBERED.", 512, 312, 10, CORAL);
  drawTextCentered("AI NOTE TAKER FOR MEETINGS, CLASSES AND CALLS", 512, 414, 3, LAVENDER);

  fillRoundRect(72, 452, 880, 264, 28, CREAM);
  fillCircle(116, 496, 8, CORAL);
  drawText("LIVE TRANSCRIPT", 136, 489, 2, PLUM);
  drawText("ASK DOPPIO", 786, 489, 2, CORAL);

  const wave: number[] = [0.5, 0.8, 0.35, 0.9, 0.6, 1.0, 0.45, 0.7, 0.3, 0.85, 0.55, 0.95, 0.4, 0.75, 0.5, 1.0, 0.65, 0.35, 0.8, 0.45, 0.9, 0.6, 0.7, 0.3, 0.85, 0.5, 0.95, 0.4];
  const bw = 16;
  const gap = 8;
  const totalW = wave.length * (bw + gap) - gap;
  let bx = 512 - Math.floor(totalW / 2);
  for (let k = 0; k < wave.length; k++) {
    const bh = Math.round(wave[k] * 120);
    const bc: RGB = k % 4 === 1 ? CORAL : k % 4 === 3 ? PEACH : PLUM;
    fillRoundRect(bx, 600 - Math.floor(bh / 2), bw, bh, 8, bc);
    bx += bw + gap;
  }

  drawThickLine(120, 668, 128, 676, 5, CORAL);
  drawThickLine(128, 676, 144, 656, 5, CORAL);
  drawText("SUMMARY + ACTION ITEMS RIGHT AFTER THE CALL", 156, 662, 2, PLUM);

  const chips: string[] = ["60+ LANGUAGES", "NO BOT JOINS", "AUDIO NEVER KEPT"];
  const chipWs: number[] = chips.map((s) => textWidth(s, 3) + 56);
  const chipGap = 24;
  let chipsTotal = chipGap * (chips.length - 1);
  for (const w of chipWs) chipsTotal += w;
  let chipX = 512 - Math.floor(chipsTotal / 2);
  for (let k = 0; k < chips.length; k++) {
    fillRoundRect(chipX, 752, chipWs[k], 56, 28, PILL);
    drawTextCentered(chips[k], chipX + Math.floor(chipWs[k] / 2), 771, 3, CREAM);
    chipX += chipWs[k] + chipGap;
  }

  const cta = "TRY FREE: HEYDOPPIO.COM";
  const ctaW = textWidth(cta, 4) + 72;
  const ctaX = 512 - Math.floor(ctaW / 2);
  fillRoundRect(ctaX, 844, ctaW, 72, 36, CORAL);
  drawTextCentered(cta, 512, 866, 4, CREAM);

  drawTextCentered("@HEYDOPPIO - 2 HOURS FREE A MONTH, NO CARD", 512, 946, 2, MUTED);
}

function writePng(): void {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0;
    Buffer.from(buf.buffer, buf.byteOffset + y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/entry.png", png);
}

render();
writePng();
console.log("poster written to /output/entry.png");

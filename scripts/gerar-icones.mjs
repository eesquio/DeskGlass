// Gera os ícones do DeskGlass sem dependências externas:
//   build/icon.ico        (16–256 px, PNG embutido) — instalador e executável
//   resources/icon.ico    (cópia usada pela bandeja e pelas janelas)
//   resources/icon.png    (256 px)
// Uso: npm run icons
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// ---------- PNG ----------
const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bits
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- Desenho (SDF de retângulo arredondado com antisserrilhado) ----------
function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
const clamp01 = (v) => Math.min(1, Math.max(0, v));
function blend(dst, src, a) {
  const outA = a + dst[3] * (1 - a);
  if (outA <= 0) return [0, 0, 0, 0];
  const c = (i) => (src[i] * a + dst[i] * dst[3] * (1 - a)) / outA;
  return [c(0), c(1), c(2), outA];
}

function draw(size) {
  const s = size / 256;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let p = [0, 0, 0, 0];
      // Card de trás: gradiente azul → violeta
      const d1 = sdRoundRect(px, py, 112 * s, 112 * s, 92 * s, 92 * s, 34 * s);
      const t = clamp01((px + py) / (2 * size));
      const back = [0.24 + 0.3 * t, 0.42 - 0.12 * t, 0.96, 1];
      p = blend(p, back, clamp01(0.5 - d1));
      // Card da frente: vidro branco translúcido com borda
      const d2 = sdRoundRect(px, py, 150 * s, 150 * s, 86 * s, 86 * s, 30 * s);
      p = blend(p, [0.82, 0.86, 1], clamp01(0.5 - d2) * 0.78);
      const border = clamp01(0.5 - Math.abs(d2 + 2 * s) + 1.5 * s) * 0.85;
      p = blend(p, [1, 1, 1], border);
      // Brilho: barra do "relógio" no card da frente
      const d3 = sdRoundRect(px, py, 150 * s, 150 * s, 46 * s, 9 * s, 9 * s);
      p = blend(p, [0.3, 0.38, 0.95], clamp01(0.5 - d3) * 0.95);
      const i = (y * size + x) * 4;
      buf[i] = Math.round(p[0] * 255);
      buf[i + 1] = Math.round(p[1] * 255);
      buf[i + 2] = Math.round(p[2] * 255);
      buf[i + 3] = Math.round(p[3] * 255);
    }
  }
  return encodePng(size, buf);
}

// ---------- ICO (entradas PNG) ----------
function encodeIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  for (const { size, data } of pngs) {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256];
const pngs = sizes.map((size) => ({ size, data: draw(size) }));
const ico = encodeIco(pngs);
mkdirSync(resolve(root, 'build'), { recursive: true });
mkdirSync(resolve(root, 'resources'), { recursive: true });
writeFileSync(resolve(root, 'build/icon.ico'), ico);
writeFileSync(resolve(root, 'resources/icon.ico'), ico);
writeFileSync(resolve(root, 'resources/icon.png'), pngs.at(-1).data);
console.log(`Ícones gerados (${sizes.join(', ')} px).`);

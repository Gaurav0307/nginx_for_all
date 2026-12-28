'use strict';

/**
 * Zero-dependency PNG icon generator using Node built-in zlib + CRC32.
 * Generates:
 *  - public/icons/icon-192.png
 *  - public/icons/icon-512.png
 *  - public/icons/maskable-512.png
 *  - public/icons/apple-touch-icon.png (180x180)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT_DIR = path.resolve(__dirname, '..', 'public', 'icons');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Precompute CRC32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter: None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(buf, size, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= size || y >= size || a <= 0) return;
  const idx = (y * size + x) * 4;
  const alpha = Math.min(1, Math.max(0, a));
  const inv = 1 - alpha;
  buf[idx] = Math.round(r * alpha + buf[idx] * inv);
  buf[idx + 1] = Math.round(g * alpha + buf[idx + 1] * inv);
  buf[idx + 2] = Math.round(b * alpha + buf[idx + 2] * inv);
  buf[idx + 3] = Math.round(255 * Math.min(1, alpha + (buf[idx + 3] / 255) * inv));
}

function pointInRoundedRect(px, py, size, pad, radius) {
  const minX = pad;
  const maxX = size - pad;
  const minY = pad;
  const maxY = size - pad;
  if (px < minX || px > maxX || py < minY || py > maxY) return false;
  const cx = px < minX + radius ? minX + radius : px > maxX - radius ? maxX - radius : px;
  const cy = py < minY + radius ? minY + radius : py > maxY - radius ? maxY - radius : py;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - x1, py - y1);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - x2, py - y2);
  const b = c1 / c2;
  return Math.hypot(px - (x1 + b * vx), py - (y1 + b * vy));
}

function pointInHexagon(px, py, cx, cy, r) {
  // Flat-left/right pointy-top hexagon (classic NGINX silhouette)
  const dx = Math.abs(px - cx);
  const dy = Math.abs(py - cy);
  if (dx > r * 0.8660254 || dy > r) return false;
  return (dx * 0.5773503 + dy) <= r * 1.0 && (dx / 0.8660254 + dy * 0.0) <= r;
}

function sdfRegularHex(px, py, cx, cy, r) {
  let x = Math.abs(px - cx);
  let y = Math.abs(py - cy);
  // Pointy-top hex SDF
  const k1 = -0.866025404;
  const k2 = 0.5;
  const k3 = 0.577350269;
  const dot = 2 * Math.min(k1 * x + k2 * y, 0);
  x -= dot * k1;
  y -= dot * k2;
  x -= Math.max(-k3 * r, Math.min(k3 * r, x));
  y -= r;
  return Math.hypot(x, y) * Math.sign(y);
}

function renderIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4, 0);
  const cx = size / 2;
  const cy = size / 2;
  const pad = maskable ? 0 : size * 0.04;
  const cornerR = maskable ? 0 : size * 0.22;
  const hexR = maskable ? size * 0.30 : size * 0.35;
  const strokeW = size * (maskable ? 0.068 : 0.078);

  // Inner "N" vertices
  const nx1 = cx - size * (maskable ? 0.105 : 0.12);
  const nx2 = cx + size * (maskable ? 0.105 : 0.12);
  const ny1 = cy - size * (maskable ? 0.115 : 0.13);
  const ny2 = cy + size * (maskable ? 0.115 : 0.13);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;

      // Background rounded square / full bleed maskable
      const insideBg = maskable || pointInRoundedRect(px, py, size, pad, cornerR);
      if (!insideBg) continue;

      // Smooth deep emerald -> slate diagonal gradient
      const t = (x + y) / (2 * size);
      const bgR = Math.round(6 + t * 8);
      const bgG = Math.round(28 + t * 18);
      const bgB = Math.round(24 + t * 24);
      const idx = (y * size + x) * 4;
      buf[idx] = bgR;
      buf[idx + 1] = bgG;
      buf[idx + 2] = bgB;
      buf[idx + 3] = 255;

      // Subtle top-left glow
      const glowD = Math.hypot(px - size * 0.25, py - size * 0.2);
      const glowA = Math.max(0, 1 - glowD / (size * 0.65)) * 0.28;
      blendPixel(buf, size, x, y, 16, 185, 129, glowA);

      // Hexagon badge (pointy top)
      const hd = sdfRegularHex(px, py, cx, cy, hexR);
      if (hd < 1.2) {
        const edgeA = Math.min(1, Math.max(0, (1.2 - hd) / 1.8));
        const ht = (py - (cy - hexR)) / (2 * hexR);
        const hr = Math.round(0 + ht * 16);
        const hg = Math.round(178 - ht * 32);
        const hb = Math.round(74 + ht * 22);
        blendPixel(buf, size, x, y, hr, hg, hb, edgeA);

        // Crisp inner bevel rim
        if (hd > -size * 0.02 && hd < 0) {
          blendPixel(buf, size, x, y, 167, 243, 208, 0.35 * edgeA);
        }
      }

      // Stylized white "N" inside hexagon
      const dLeft = distToSegment(px, py, nx1, ny2, nx1, ny1);
      const dDiag = distToSegment(px, py, nx1, ny1, nx2, ny2);
      const dRight = distToSegment(px, py, nx2, ny2, nx2, ny1);
      const dn = Math.min(dLeft, dDiag, dRight);
      const halfW = strokeW / 2;
      if (dn < halfW + 1.1) {
        const na = Math.min(1, Math.max(0, (halfW + 1.1 - dn) / 1.6));
        blendPixel(buf, size, x, y, 255, 255, 255, na);
      }

      // Subtle emerald accent dot on top right of bg (non-maskable)
      if (!maskable) {
        const dotD = Math.hypot(px - size * 0.80, py - size * 0.21);
        if (dotD < size * 0.038) {
          blendPixel(buf, size, x, y, 52, 211, 153, 0.9);
        }
      }
    }
  }

  return encodePng(size, size, buf);
}

const specs = [
  { name: 'icon-192.png', size: 192, maskable: false },
  { name: 'icon-512.png', size: 512, maskable: false },
  { name: 'maskable-512.png', size: 512, maskable: true },
  { name: 'apple-touch-icon.png', size: 180, maskable: true },
];

for (const spec of specs) {
  const png = renderIcon(spec.size, spec.maskable);
  const outPath = path.join(OUT_DIR, spec.name);
  fs.writeFileSync(outPath, png);
  process.stdout.write(`Generated ${spec.name} (${png.length} bytes)\n`);
}

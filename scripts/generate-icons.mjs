import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const BUILD_DIR = path.join(ROOT, 'build');
const SIZES = [16, 24, 32, 48, 64, 128, 256];

function resolveIconSource() {
  const candidates = [
    path.join(ROOT, 'assets', 'icon.png'),
    path.join(ROOT, 'assets', 'Icon.png'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('Could not find assets/icon.png or assets/Icon.png');
}

/**
 * Encodes a square RGBA raw pixel buffer into a Windows ICO DIB (BITMAPINFOHEADER + BGRA + 1bpp AND mask).
 * DIB pixel rows are stored bottom-up.
 */
function encodeBmpDib(rgbaBuffer, size) {
  const headerSize = 40;
  const xorSize = size * size * 4;
  const andRowStride = Math.ceil(size / 32) * 4;
  const andSize = andRowStride * size;

  const dib = Buffer.alloc(headerSize + xorSize + andSize);

  // BITMAPINFOHEADER
  dib.writeUInt32LE(headerSize, 0); // biSize
  dib.writeInt32LE(size, 4); // biWidth
  dib.writeInt32LE(size * 2, 8); // biHeight (doubled for XOR + AND masks)
  dib.writeUInt16LE(1, 12); // biPlanes
  dib.writeUInt16LE(32, 14); // biBitCount
  dib.writeUInt32LE(0, 16); // biCompression (BI_RGB)
  dib.writeUInt32LE(xorSize + andSize, 20); // biSizeImage
  dib.writeInt32LE(0, 24); // biXPelsPerMeter
  dib.writeInt32LE(0, 28); // biYPelsPerMeter
  dib.writeUInt32LE(0, 32); // biClrUsed
  dib.writeUInt32LE(0, 36); // biClrImportant

  const xorOffset = headerSize;
  const andOffset = headerSize + xorSize;

  for (let y = 0; y < size; y++) {
    const srcRow = size - 1 - y; // bottom-up
    for (let x = 0; x < size; x++) {
      const srcIdx = (srcRow * size + x) * 4;
      const r = rgbaBuffer[srcIdx];
      const g = rgbaBuffer[srcIdx + 1];
      const b = rgbaBuffer[srcIdx + 2];
      const a = rgbaBuffer[srcIdx + 3];

      const dstIdx = xorOffset + (y * size + x) * 4;
      dib[dstIdx] = b;
      dib[dstIdx + 1] = g;
      dib[dstIdx + 2] = r;
      dib[dstIdx + 3] = a;

      // Set AND mask bit to 1 where pixel is fully transparent
      if (a === 0) {
        const byteIndex = andOffset + y * andRowStride + (x >> 3);
        dib[byteIndex] |= 0x80 >> (x & 7);
      }
    }
  }

  return dib;
}

async function generateIcons() {
  const sourcePath = resolveIconSource();
  fs.mkdirSync(BUILD_DIR, { recursive: true });

  const entries = [];

  for (const size of SIZES) {
    const pipeline = sharp(sourcePath)
      .ensureAlpha()
      .resize(size, size, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
        kernel: sharp.kernel.lanczos3,
      });

    if (size === 256) {
      const pngBuffer = await pipeline.png({ compressionLevel: 9 }).toBuffer();
      entries.push({ size, data: pngBuffer });
      fs.writeFileSync(path.join(BUILD_DIR, 'icon.png'), pngBuffer);
    } else {
      const rawBuffer = await pipeline.raw().toBuffer();
      const dibBuffer = encodeBmpDib(rawBuffer, size);
      entries.push({ size, data: dibBuffer });
    }
  }

  // Build ICO file header (6 bytes) + directory entries (16 bytes each) + image payloads
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(entries.length, 4); // Count

  const dirEntries = Buffer.alloc(16 * entries.length);
  let dataOffset = 6 + 16 * entries.length;

  entries.forEach((entry, index) => {
    const offset = index * 16;
    const dim = entry.size >= 256 ? 0 : entry.size;
    dirEntries.writeUInt8(dim, offset + 0); // Width (0 = 256)
    dirEntries.writeUInt8(dim, offset + 1); // Height (0 = 256)
    dirEntries.writeUInt8(0, offset + 2); // ColorCount
    dirEntries.writeUInt8(0, offset + 3); // Reserved
    dirEntries.writeUInt16LE(1, offset + 4); // Planes
    dirEntries.writeUInt16LE(32, offset + 6); // BitCount
    dirEntries.writeUInt32LE(entry.data.length, offset + 8); // BytesInRes
    dirEntries.writeUInt32LE(dataOffset, offset + 12); // ImageOffset
    dataOffset += entry.data.length;
  });

  const icoBuffer = Buffer.concat([header, dirEntries, ...entries.map((e) => e.data)]);
  const icoPath = path.join(BUILD_DIR, 'icon.ico');
  fs.writeFileSync(icoPath, icoBuffer);

  console.log(
    `Generated ${icoPath} (${icoBuffer.length} bytes) with sizes: ${SIZES.join(', ')}px`
  );
}

generateIcons().catch((error) => {
  console.error('Failed to generate icons:', error);
  process.exit(1);
});

/**
 * Safe image upload validation & Canvas re-encoding.
 * - Rejects SVG (XSS risk)
 * - Verifies MIME + magic bytes (PNG, JPEG, WebP)
 * - Enforces <= 2 MB input size
 * - Re-encodes via <canvas> to strip EXIF/GPS metadata and polyglot payloads
 */

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);

export type ImageKind = 'png' | 'jpeg' | 'webp';

export function detectImageMagicBytes(bytes: Uint8Array): ImageKind | null {
  if (bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }

  return null;
}

export function isSafeImageDataUrl(url: string | undefined): boolean {
  if (!url) return false;
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
}

export async function validateAndProcessImageFile(
  file: File,
  options: { maxDimension?: number; outputMime?: 'image/webp' | 'image/png'; quality?: number } = {},
): Promise<string> {
  const { maxDimension = 400, outputMime = 'image/webp', quality = 0.86 } = options;

  if (file.size <= 0) {
    throw new Error('File gambar kosong.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Ukuran gambar maksimal 2 MB.');
  }

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.svg') || file.type === 'image/svg+xml') {
    throw new Error('Format SVG tidak diizinkan demi keamanan. Gunakan PNG, JPG, atau WebP.');
  }

  if (file.type && !ALLOWED_MIME.has(file.type)) {
    throw new Error('Format gambar harus PNG, JPG/JPEG, atau WebP.');
  }

  const headerBuf = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const detected = detectImageMagicBytes(headerBuf);
  if (!detected) {
    throw new Error('Isi file bukan gambar PNG, JPEG, atau WebP yang valid.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar.'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D tidak tersedia di browser.');
    }

    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL(outputMime, quality);
    if (!isSafeImageDataUrl(dataUrl)) {
      return canvas.toDataURL('image/png');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

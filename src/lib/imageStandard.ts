export const STANDARD_IMAGE_WIDTH = 1080;
export const STANDARD_IMAGE_HEIGHT = 810;
export const STANDARD_IMAGE_FORMAT = 'image/jpeg' as const;
export const STANDARD_IMAGE_QUALITY = 0.86;
export const MAX_RAW_IMAGE_BYTES = 12 * 1024 * 1024;
export const MIN_IMAGE_DIMENSION = 60;
export const MAX_IMAGE_DIMENSION = 10000;

export interface StandardizedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  format: 'image/jpeg';
  detectedOriginalFormat: 'jpeg' | 'png' | 'webp' | 'gif' | 'bmp';
}

const DANGEROUS_TEXT_SIGNATURES = [
  '<script',
  '</script',
  '<!doctype',
  '<html',
  '<svg',
  '<?xml',
  '<?php',
  'javascript:',
  'vbscript:',
  'onerror=',
  'onload=',
  'onclick=',
];

function detectImageSignature(bytes: Uint8Array): 'jpeg' | 'png' | 'webp' | 'gif' | 'bmp' | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }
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
  // WebP: RIFF .... WEBP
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
  // GIF: GIF87a / GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return 'gif';
  }
  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'bmp';
  }
  return null;
}

function scanBytesForThreats(bytes: Uint8Array): string | null {
  if (bytes.length < 16) {
    return 'File is empty or too small to be a valid photograph.';
  }
  if (bytes.length > MAX_RAW_IMAGE_BYTES) {
    return 'Photo is larger than 12MB. Please pick a smaller image.';
  }

  // Block Windows PE executable (MZ), Linux ELF, PDF, and ZIP/Office archives
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return 'Blocked executable file disguised as an image.';
  }
  if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return 'Blocked binary executable disguised as an image.';
  }
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'PDF files are not allowed. Please upload a real JPG, PNG, or WebP photo.';
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return 'ZIP/Archive files are not allowed. Please upload a real photo.';
  }

  // Scan leading 8 KB and trailing 4 KB for injected script/HTML/SVG/PHP payloads
  const headSlice = bytes.subarray(0, Math.min(bytes.length, 8192));
  const tailStart = Math.max(0, bytes.length - 4096);
  const tailSlice = bytes.subarray(tailStart);
  const decoder = new TextDecoder('latin1');
  const combinedProbe = (decoder.decode(headSlice) + '\n' + decoder.decode(tailSlice)).toLowerCase();

  for (const sig of DANGEROUS_TEXT_SIGNATURES) {
    if (combinedProbe.includes(sig)) {
      return 'Blocked unsafe file content (embedded script or markup detected). Please upload a clean photograph.';
    }
  }

  return null;
}

export async function scanAndStandardizeImageFile(file: File): Promise<StandardizedImageResult> {
  if (!file) {
    throw new Error('No file selected.');
  }
  if (file.size < 16) {
    throw new Error(`"${file.name || 'File'}" is empty or corrupted.`);
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error(`"${file.name || 'File'}" exceeds the 12MB upload limit.`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  const threatReason = scanBytesForThreats(bytes);
  if (threatReason) {
    throw new Error(threatReason);
  }

  const detectedFormat = detectImageSignature(bytes);
  if (!detectedFormat) {
    throw new Error(
      `"${file.name || 'File'}" failed the file content scan. Only genuine JPG, PNG, WebP, or GIF photos are allowed.`
    );
  }

  const mimeByDetected: Record<typeof detectedFormat, string> = {
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    bmp: 'image/bmp',
  };

  const objectUrl = URL.createObjectURL(new Blob([bytes], { type: mimeByDetected[detectedFormat] }));
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image could not be decoded cleanly. Please choose another photo.'));
      el.src = objectUrl;
    });

    if (
      img.naturalWidth < MIN_IMAGE_DIMENSION ||
      img.naturalHeight < MIN_IMAGE_DIMENSION ||
      img.naturalWidth > MAX_IMAGE_DIMENSION ||
      img.naturalHeight > MAX_IMAGE_DIMENSION
    ) {
      throw new Error(
        `Photo dimensions (${img.naturalWidth}×${img.naturalHeight}) are outside allowed bounds (${MIN_IMAGE_DIMENSION}px–${MAX_IMAGE_DIMENSION}px).`
      );
    }

    // Standard marketplace 4:3 frame (1080 × 810 JPEG) keeping 100% of the user's photo uncropped
    const canvas = document.createElement('canvas');
    canvas.width = STANDARD_IMAGE_WIDTH;
    canvas.height = STANDARD_IMAGE_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas unavailable to standardize image.');
    }

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, STANDARD_IMAGE_WIDTH, STANDARD_IMAGE_HEIGHT);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const scale = Math.min(
      STANDARD_IMAGE_WIDTH / img.naturalWidth,
      STANDARD_IMAGE_HEIGHT / img.naturalHeight
    );
    const drawW = Math.max(1, Math.round(img.naturalWidth * scale));
    const drawH = Math.max(1, Math.round(img.naturalHeight * scale));
    const offsetX = Math.round((STANDARD_IMAGE_WIDTH - drawW) / 2);
    const offsetY = Math.round((STANDARD_IMAGE_HEIGHT - drawH) / 2);

    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    // Export strictly in standard JPEG format at quality 0.86 (re-encoded clean pixels)
    let dataUrl = canvas.toDataURL(STANDARD_IMAGE_FORMAT, STANDARD_IMAGE_QUALITY);
    if (dataUrl.length > 900_000) {
      dataUrl = canvas.toDataURL(STANDARD_IMAGE_FORMAT, 0.76);
    }
    if (!dataUrl.startsWith('data:image/jpeg;base64,')) {
      throw new Error('Failed to standardize image to JPEG format.');
    }

    return {
      dataUrl,
      width: STANDARD_IMAGE_WIDTH,
      height: STANDARD_IMAGE_HEIGHT,
      format: STANDARD_IMAGE_FORMAT,
      detectedOriginalFormat: detectedFormat,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function scanAndValidateImageUrl(rawUrl: string): { ok: boolean; url: string; error?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, url: '', error: 'Please enter an image URL.' };
  }
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.includes('<script') ||
    lower.startsWith('data:text/html') ||
    lower.startsWith('data:image/svg+xml')
  ) {
    return { ok: false, url: '', error: 'Blocked unsafe image link.' };
  }
  if (trimmed.startsWith('data:image/')) {
    const allowedData = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
    if (!allowedData) {
      return { ok: false, url: '', error: 'Only verified JPG, PNG, WebP, or GIF image data is allowed.' };
    }
    return { ok: true, url: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, url: '', error: 'Only http:// or https:// image links are allowed.' };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, url: '', error: 'Invalid image URL.' };
  }
}

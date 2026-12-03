import { BLUEPRINT_LIMITS } from '../firebase';

const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

export function isSafeCategoryImageUrl(
  rawUrl: string,
  maxLength: number = BLUEPRINT_LIMITS.categoryImageUrlMax
): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return true;
  if (trimmed.length > maxLength) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  if (SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function computeTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDimension = 800
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  if (safeW <= maxDimension && safeH <= maxDimension) {
    return { width: safeW, height: safeH };
  }
  const scale = maxDimension / Math.max(safeW, safeH);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode selected image file.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

const SAFE_DATA_ARTWORK_RE = /^data:(?:image\/(?:png|jpeg|jpg|webp|gif)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeArtworkUrl(rawUrl: string, maxLength = 250000): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return true;
  if (trimmed.length > maxLength) return false;
  if (SAFE_DATA_ARTWORK_RE.test(trimmed)) return true;
  return isSafeCategoryImageUrl(trimmed, maxLength);
}

export async function readArtworkOrImageToDataUrl(
  file: File,
  maxChars = 220000
): Promise<{ dataUrl: string; fileName: string }> {
  const mime = (file.type || '').toLowerCase();
  if (mime === 'application/pdf') {
    if (file.size > 160 * 1024) {
      throw new Error('PDF artwork must be under 160 KB or upload a PNG/JPG/WebP label preview.');
    }
    const rawDataUrl = await readFileAsDataUrl(file);
    if (rawDataUrl.length > maxChars) {
      throw new Error('Encoded PDF exceeds limit. Please upload a PNG/JPG/WebP preview.');
    }
    return { dataUrl: rawDataUrl, fileName: file.name };
  }
  const dataUrl = await compressImageFileToDataUrl(file, maxChars);
  return { dataUrl, fileName: file.name };
}

export async function compressImageFileToDataUrl(
  file: File,
  maxChars = 220000
): Promise<string> {
  const mime = (file.type || '').toLowerCase();
  if (mime && !ALLOWED_UPLOAD_MIME_TYPES.has(mime)) {
    throw new Error('Please upload a PNG, JPG, WebP, or GIF image.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Selected image is too large (max 12 MB).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (rawDataUrl.length <= maxChars && SAFE_DATA_IMAGE_RE.test(rawDataUrl)) {
    return rawDataUrl;
  }

  const img = await loadImageElement(rawDataUrl);
  const dimensionSteps = maxChars <= 105000 ? [720, 560, 420, 320] : [800, 640, 480];
  const qualitySteps = [0.85, 0.74, 0.62, 0.48, 0.36];
  const formats = ['image/webp', 'image/jpeg'];

  for (const maxDim of dimensionSteps) {
    const { width, height } = computeTargetDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height, maxDim);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const format of formats) {
      for (const quality of qualitySteps) {
        const candidate = canvas.toDataURL(format, quality);
        if (candidate.length <= maxChars && SAFE_DATA_IMAGE_RE.test(candidate)) {
          return candidate;
        }
      }
    }
  }

  throw new Error('Image could not be compressed under the database size limit. Please choose a smaller image.');
}


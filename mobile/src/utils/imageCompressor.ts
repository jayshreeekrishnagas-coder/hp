import { Image as RNImage, Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';

export interface CompressedUploadResult {
  blob: Blob;
  mimeType: string;
  wasCompressed: boolean;
  originalSize: number;
  finalSize: number;
}

function getNativeImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    RNImage.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      (err) => reject(err)
    );
  });
}

async function compressOnWeb(
  originalBlob: Blob,
  maxDimension: number,
  quality: number
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const objectUrl = URL.createObjectURL(originalBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = (e) => reject(e);
      el.src = objectUrl;
    });

    let targetW = img.naturalWidth || img.width;
    let targetH = img.naturalHeight || img.height;

    if (!targetW || !targetH) return null;

    if (Math.max(targetW, targetH) > maxDimension) {
      if (targetW >= targetH) {
        targetH = Math.round((targetH * maxDimension) / targetW);
        targetW = maxDimension;
      } else {
        targetW = Math.round((targetW * maxDimension) / targetH);
        targetH = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function compressOnNative(
  uri: string,
  maxDimension: number,
  quality: number
): Promise<Blob | null> {
  const actions: ImageManipulator.Action[] = [];

  try {
    const { width, height } = await getNativeImageSize(uri);
    if (width && height && Math.max(width, height) > maxDimension) {
      if (width >= height) {
        actions.push({ resize: { width: maxDimension } });
      } else {
        actions.push({ resize: { height: maxDimension } });
      }
    }
  } catch {
    // If dimensions cannot be probed beforehand, still apply compression without resize
  }

  const result = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: quality,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  const resp = await fetch(result.uri);
  return await resp.blob();
}

/**
 * Automatically shrinks image file size (MB -> KB) while keeping text and faces crisp.
 * - Profile photos: max 900px, quality 0.82
 * - KYC documents: max 1600px, quality 0.82 (adaptive 0.72 pass only if still > 1MB)
 * - PDFs / non-images are returned untouched
 * - Never replaces original if compressed output isn't smaller
 */
export async function optimizeFileForUpload(params: {
  fileUri: string;
  originalBlob: Blob;
  mimeType: string;
  category: string;
}): Promise<CompressedUploadResult> {
  const { fileUri, originalBlob, mimeType, category } = params;
  const originalSize = originalBlob.size;

  // Only compress image files; leave PDFs/non-images intact
  if (!mimeType.startsWith('image/')) {
    return {
      blob: originalBlob,
      mimeType,
      wasCompressed: false,
      originalSize,
      finalSize: originalSize,
    };
  }

  const isProfile = category === 'profile';
  const maxDimension = isProfile ? 900 : 1600;
  const primaryQuality = 0.82;

  try {
    let bestBlob =
      Platform.OS === 'web'
        ? await compressOnWeb(originalBlob, maxDimension, primaryQuality)
        : await compressOnNative(fileUri, maxDimension, primaryQuality);

    // If a dense high-res document scan is still > 1 MB, do one gentle pass at 0.72
    if (bestBlob && bestBlob.size > 1024 * 1024) {
      const tighterBlob =
        Platform.OS === 'web'
          ? await compressOnWeb(originalBlob, maxDimension, 0.72)
          : await compressOnNative(fileUri, maxDimension, 0.72);
      if (tighterBlob && tighterBlob.size < bestBlob.size) {
        bestBlob = tighterBlob;
      }
    }

    if (bestBlob && bestBlob.size > 0 && bestBlob.size < originalSize) {
      return {
        blob: bestBlob,
        mimeType: 'image/jpeg',
        wasCompressed: true,
        originalSize,
        finalSize: bestBlob.size,
      };
    }
  } catch (err) {
    console.warn('[ImageCompressor] Compression skipped due to error:', err);
  }

  return {
    blob: originalBlob,
    mimeType,
    wasCompressed: false,
    originalSize,
    finalSize: originalSize,
  };
}

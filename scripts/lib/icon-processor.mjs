import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';

export const THUMB_SIZE = 128;

/**
 * Normalizes an item icon into a centered 256x256 transparent WebP (2x retina for 160px detail sheet).
 */
export async function processIconBuffer(originalBuffer) {
  const trimmed = await sharp(originalBuffer)
    .trim()
    .resize(216, 216, { fit: 'inside', withoutEnlargement: false })
    .toBuffer();

  return sharp(trimmed)
    .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 80, effort: 4, smartSubsample: true })
    .toBuffer();
}

/**
 * Generates a 128px WebP thumbnail from a 256px WebP icon buffer.
 */
export async function buildThumbnailBuffer(iconWebpBuffer) {
  return sharp(iconWebpBuffer)
    .resize(THUMB_SIZE, THUMB_SIZE, { fit: 'inside' })
    .webp({ quality: 80, effort: 4, smartSubsample: true })
    .toBuffer();
}

/**
 * Writes both `public/icons/items/<id>.webp` and `public/icons/items/sm/<id>.webp` from a source buffer.
 */
export async function writeNormalizedItemIcon(iconsDir, id, sourceBuffer) {
  const thumbsDir = join(iconsDir, 'sm');
  mkdirSync(iconsDir, { recursive: true });
  mkdirSync(thumbsDir, { recursive: true });

  const webp = await processIconBuffer(sourceBuffer);
  const thumb = await buildThumbnailBuffer(webp);
  writeFileSync(join(iconsDir, `${id}.webp`), webp);
  writeFileSync(join(thumbsDir, `${id}.webp`), thumb);
  return `icons/items/${id}.webp`;
}

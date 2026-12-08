/**
 * Offline sync for custom items: reads `scripts/data/custom-items/custom-items.json`,
 * normalizes any source icons into `public/icons/items/` (+ `sm/` thumbnails),
 * and upserts the custom items into `src/data/items.json` without calling MetaForge
 * or touching standard items/icons.
 *
 * Run with: cd scripts && node sync-custom-items.mjs
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { writeNormalizedItemIcon } from './lib/icon-processor.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

function withoutReview(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const { review: _review, ...rest } = obj;
  return rest;
}

function loadMetaForgeIds() {
  const rawCache = join(__dirname, 'metaforge-raw.json');
  if (!existsSync(rawCache)) return new Set();
  try {
    const raw = JSON.parse(readFileSync(rawCache, 'utf-8'));
    const list = Array.isArray(raw) ? raw : (raw.items ?? []);
    return new Set(list.map(i => i?.id).filter(Boolean));
  } catch {
    return new Set();
  }
}

async function main() {
  const customDir = join(__dirname, 'data', 'custom-items');
  const customPath = join(customDir, 'custom-items.json');
  const itemsPath = join(ROOT, 'src', 'data', 'items.json');
  const overridesPath = join(ROOT, 'src', 'data', 'items-overrides.json');
  const iconsDir = join(ROOT, 'public', 'icons', 'items');

  const customItems = JSON.parse(readFileSync(customPath, 'utf-8'));
  const items = JSON.parse(readFileSync(itemsPath, 'utf-8'));
  const overrides = existsSync(overridesPath)
    ? JSON.parse(readFileSync(overridesPath, 'utf-8'))
    : {};
  const metaforgeIds = loadMetaForgeIds();

  let synced = 0;
  let skipped = 0;
  let iconsWritten = 0;

  for (const [id, def] of Object.entries(customItems)) {
    if (metaforgeIds.has(id)) {
      console.warn(`⚠ Custom item "${id}" ignored: already exists in MetaForge catalog`);
      skipped++;
      continue;
    }

    let localPath = null;
    const sourceIcon = def.icon ? join(customDir, def.icon) : null;
    if (sourceIcon && existsSync(sourceIcon)) {
      localPath = await writeNormalizedItemIcon(iconsDir, id, readFileSync(sourceIcon));
      iconsWritten++;
    } else if (def.icon) {
      console.warn(`⚠ Custom item "${id}": icon source "${def.icon}" not found, falling back to category icon`);
    }

    const { review: _review, ...catalogDef } = def;
    const prevTranslations = items[id]?.translations;
    const ovr = withoutReview(overrides[id]);
    const mergedTranslations =
      catalogDef.translations || prevTranslations || ovr?.translations
        ? { ...(prevTranslations ?? {}), ...(catalogDef.translations ?? {}), ...(ovr?.translations ?? {}) }
        : undefined;

    items[id] = {
      ...catalogDef,
      ...ovr,
      id,
      icon: localPath,
      ...(mergedTranslations ? { translations: mergedTranslations } : {}),
    };
    synced++;
  }

  writeFileSync(itemsPath, JSON.stringify(items, null, 2) + '\n', 'utf-8');
  console.log(`Done: ${synced} custom item(s) synced into src/data/items.json (${iconsWritten} icon(s) processed, ${skipped} skipped).`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

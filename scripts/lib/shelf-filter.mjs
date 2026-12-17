import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function isPlainObject(val) {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function unwrapObjectMap(obj) {
  if (isPlainObject(obj.recipes)) return obj.recipes;
  return obj;
}

function isIdRecordArray(val) {
  return (
    Array.isArray(val) &&
    val.every((item) => isPlainObject(item) && (typeof item.id === 'string' || typeof item.id === 'number'))
  );
}

function defaultReadHeadFile(rootDir, relPath) {
  try {
    return execFileSync('git', ['show', `HEAD:${relPath}`], {
      cwd: rootDir,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
}

/**
 * Applies persistent shelf exclusions (`scripts/sync-shelf.json`) to dataset files
 * in `src/data/`: new parked IDs are removed, while existing IDs are kept at their
 * `HEAD` version so upstream updates do not re-introduce them until un-shelved.
 *
 * @param {{
 *   rootDir: string,
 *   shelfPath: string,
 *   readHeadFile?: (relPath: string) => string | null,
 * }} options
 * @returns {{ filesModified: number, excluded: number, restored: number }}
 */
export function applyShelfFilter({ rootDir, shelfPath, readHeadFile }) {
  if (!shelfPath || !fs.existsSync(shelfPath)) {
    return { filesModified: 0, excluded: 0, restored: 0 };
  }

  let shelfEntries;
  try {
    const parsed = JSON.parse(fs.readFileSync(shelfPath, 'utf-8'));
    shelfEntries = Array.isArray(parsed) ? parsed : [];
  } catch {
    return { filesModified: 0, excluded: 0, restored: 0 };
  }

  if (shelfEntries.length === 0) {
    return { filesModified: 0, excluded: 0, restored: 0 };
  }

  const byFile = new Map();
  for (const entry of shelfEntries) {
    if (!entry || typeof entry.file !== 'string' || typeof entry.id !== 'string') continue;
    const relFile = entry.file.replace(/\\/g, '/').trim();
    if (!relFile.startsWith('src/data/')) continue;
    if (!byFile.has(relFile)) byFile.set(relFile, new Set());
    byFile.get(relFile).add(entry.id);
  }

  const readHead = readHeadFile ?? ((relPath) => defaultReadHeadFile(rootDir, relPath));
  let filesModified = 0;
  let excluded = 0;
  let restored = 0;

  for (const [relFile, ids] of byFile.entries()) {
    const absPath = path.resolve(rootDir, relFile);
    if (!fs.existsSync(absPath)) continue;

    let currParsed;
    try {
      currParsed = JSON.parse(fs.readFileSync(absPath, 'utf-8'));
    } catch {
      continue;
    }

    let headParsed = undefined;
    const headRaw = readHead(relFile);
    if (typeof headRaw === 'string' && headRaw.trim() !== '') {
      try {
        headParsed = JSON.parse(headRaw);
      } catch {
        headParsed = undefined;
      }
    }

    let changed = false;

    if (isPlainObject(currParsed)) {
      const currMap = unwrapObjectMap(currParsed);
      const headMap = isPlainObject(headParsed) ? unwrapObjectMap(headParsed) : {};

      for (const id of ids) {
        const hasHead = Object.prototype.hasOwnProperty.call(headMap, id);
        const hasCurr = Object.prototype.hasOwnProperty.call(currMap, id);

        if (hasHead) {
          const headJson = JSON.stringify(headMap[id]);
          const currJson = hasCurr ? JSON.stringify(currMap[id]) : null;
          if (currJson !== headJson) {
            currMap[id] = headMap[id];
            restored++;
            changed = true;
          }
        } else if (hasCurr) {
          delete currMap[id];
          excluded++;
          changed = true;
        }
      }
    } else if (isIdRecordArray(currParsed)) {
      const headArr = isIdRecordArray(headParsed) ? headParsed : [];
      const headById = new Map(headArr.map((item) => [String(item.id), item]));
      const nextArr = [];
      const seenRestored = new Set();

      for (const item of currParsed) {
        const itemId = String(item.id);
        if (!ids.has(itemId)) {
          nextArr.push(item);
          continue;
        }
        if (headById.has(itemId)) {
          const headItem = headById.get(itemId);
          if (JSON.stringify(item) !== JSON.stringify(headItem)) {
            restored++;
            changed = true;
          }
          nextArr.push(headItem);
          seenRestored.add(itemId);
        } else {
          excluded++;
          changed = true;
        }
      }

      for (const id of ids) {
        if (headById.has(id) && !seenRestored.has(id)) {
          nextArr.push(headById.get(id));
          restored++;
          changed = true;
        }
      }

      if (changed) {
        currParsed = nextArr;
      }
    }

    if (changed) {
      fs.writeFileSync(absPath, `${JSON.stringify(currParsed, null, 2)}\n`, 'utf-8');
      filesModified++;
    }
  }

  return { filesModified, excluded, restored };
}

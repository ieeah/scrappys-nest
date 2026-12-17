import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyShelfFilter } from './shelf-filter.mjs';

describe('applyShelfFilter', () => {
  it('excludes new parked entries and restores modified entries to HEAD', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-filter-'));
    try {
      const dataDir = path.join(tmpRoot, 'src', 'data');
      fs.mkdirSync(dataDir, { recursive: true });

      const itemsPath = path.join(dataDir, 'items.json');
      fs.writeFileSync(
        itemsPath,
        JSON.stringify(
          {
            'existing-item': { id: 'existing-item', name: 'Updated Name' },
            'new-broken-item': { id: 'new-broken-item', name: 'Broken' },
            'new-valid-item': { id: 'new-valid-item', name: 'Valid' },
          },
          null,
          2,
        ),
      );

      const questsPath = path.join(dataDir, 'quests-source.json');
      fs.writeFileSync(
        questsPath,
        JSON.stringify(
          [
            { id: 'quest-1', title: 'Quest 1' },
            { id: 'quest-bad', title: 'Broken Quest' },
          ],
          null,
          2,
        ),
      );

      const shelfPath = path.join(tmpRoot, 'scripts', 'sync-shelf.json');
      fs.mkdirSync(path.dirname(shelfPath), { recursive: true });
      fs.writeFileSync(
        shelfPath,
        JSON.stringify([
          { file: 'src/data/items.json', id: 'existing-item', value: {}, savedAt: 1 },
          { file: 'src/data/items.json', id: 'new-broken-item', value: {}, savedAt: 2 },
          { file: 'src/data/quests-source.json', id: 'quest-bad', value: {}, savedAt: 3 },
        ]),
      );

      const result = applyShelfFilter({
        rootDir: tmpRoot,
        shelfPath,
        readHeadFile: (relPath) => {
          if (relPath === 'src/data/items.json') {
            return JSON.stringify({
              'existing-item': { id: 'existing-item', name: 'Original Name' },
            });
          }
          if (relPath === 'src/data/quests-source.json') {
            return JSON.stringify([{ id: 'quest-1', title: 'Quest 1' }]);
          }
          return null;
        },
      });

      expect(result).toEqual({ filesModified: 2, excluded: 2, restored: 1 });

      const nextItems = JSON.parse(fs.readFileSync(itemsPath, 'utf-8'));
      expect(nextItems).toEqual({
        'existing-item': { id: 'existing-item', name: 'Original Name' },
        'new-valid-item': { id: 'new-valid-item', name: 'Valid' },
      });

      const nextQuests = JSON.parse(fs.readFileSync(questsPath, 'utf-8'));
      expect(nextQuests).toEqual([{ id: 'quest-1', title: 'Quest 1' }]);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});

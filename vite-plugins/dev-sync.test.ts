import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const spawnMock = vi.fn();

vi.mock('node:child_process', () => ({
  spawn: (...args: unknown[]) => spawnMock(...args),
}));

import {
  SyncJobManager,
  computeSemanticDiff,
  parseGitStatusPorcelain,
  parseSyncStepSummaryFromOutput,
  parseValidationJson,
  resolvePostSyncPhase,
  validateDataFilePath,
} from './dev-sync.ts';

function createFakeProcess() {
  const proc = new EventEmitter() as EventEmitter & {
    stdout: EventEmitter;
    stderr: EventEmitter;
  };
  proc.stdout = new EventEmitter();
  proc.stderr = new EventEmitter();
  return proc;
}

describe('parseValidationJson', () => {
  it('parses a valid validate-dataset --json report', () => {
    const raw = JSON.stringify({
      errors: [{ rule: 'missing-item', message: 'Item X missing' }],
      warnings: [{ rule: 'unused-icon', message: 'Icon Y unused' }],
      summary: { errorCount: 1, warningCount: 1, byRule: { 'missing-item': 1, 'unused-icon': 1 } },
    });
    const parsed = parseValidationJson(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.summary.errorCount).toBe(1);
    expect(parsed?.summary.warningCount).toBe(1);
    expect(parsed?.errors).toHaveLength(1);
    expect(parsed?.warnings).toHaveLength(1);
  });

  it('returns null for empty or invalid JSON', () => {
    expect(parseValidationJson('')).toBeNull();
    expect(parseValidationJson('not json')).toBeNull();
  });
});

describe('parseGitStatusPorcelain', () => {
  it('extracts file paths from porcelain output', () => {
    const raw = [
      ' M src/data/items.json',
      '?? src/data/new-file.json',
      'R  src/data/old.json -> src/data/renamed.json',
    ].join('\n');
    expect(parseGitStatusPorcelain(raw)).toEqual([
      'src/data/items.json',
      'src/data/new-file.json',
      'src/data/renamed.json',
    ]);
  });
});

describe('SyncJobManager', () => {
  beforeEach(() => {
    spawnMock.mockReset();
  });

  it('enforces mutex while running and transitions to completed with incremental logs', async () => {
    const fetchProc = createFakeProcess();
    const validateProc = createFakeProcess();
    const gitProc = createFakeProcess();

    spawnMock
      .mockReturnValueOnce(fetchProc)
      .mockReturnValueOnce(validateProc)
      .mockReturnValueOnce(gitProc);

    const manager = new SyncJobManager();
    expect(manager.getStatus().phase).toBe('idle');

    const first = manager.start('/repo', true);
    expect(first.ok).toBe(true);
    expect(manager.isRunning()).toBe(true);

    // Second start while running must be rejected (mutex)
    const second = manager.start('/repo', false);
    expect(second.ok).toBe(false);

    // Rollback while running must be rejected
    const rbWhileRunning = await manager.rollback('/repo');
    expect(rbWhileRunning.status).toBe('conflict');

    fetchProc.stdout.emit('data', 'line 1\nline 2\n');
    const midStatus = manager.getStatus(0);
    expect(midStatus.logs.length).toBeGreaterThanOrEqual(3);

    const incremental = manager.getStatus(midStatus.totalLogs);
    expect(incremental.logs).toHaveLength(0);

    fetchProc.emit('close', 0);
    await new Promise((r) => setTimeout(r, 0));

    validateProc.stdout.emit(
      'data',
      JSON.stringify({
        errors: [],
        warnings: [{ rule: 'w1', message: 'warn' }],
        summary: { errorCount: 0, warningCount: 1, byRule: { w1: 1 } },
      }),
    );
    validateProc.emit('close', 0);
    await new Promise((r) => setTimeout(r, 0));

    gitProc.stdout.emit('data', ' M src/data/items.json\n');
    gitProc.emit('close', 0);
    await new Promise((r) => setTimeout(r, 0));

    const finalStatus = manager.getStatus(0);
    expect(finalStatus.phase).toBe('completed');
    expect(finalStatus.exitCode).toBe(0);
    expect(finalStatus.validation?.summary.warningCount).toBe(1);
    expect(finalStatus.modifiedFiles).toEqual(['src/data/items.json']);
  });
});

describe('validateDataFilePath', () => {
  it('accepts paths inside src/data/ and rejects traversal', () => {
    expect(validateDataFilePath('/repo', 'src/data/recipes.json').ok).toBe(true);
    expect(validateDataFilePath('/repo', 'src/data/../package.json').ok).toBe(false);
    expect(validateDataFilePath('/repo', 'src/other/file.json').ok).toBe(false);
    expect(validateDataFilePath('/repo', '/etc/passwd').ok).toBe(false);
  });
});

describe('computeSemanticDiff', () => {
  it('computes semantic diff for object maps', () => {
    const head = JSON.stringify({
      r1: { name: 'A', qty: 1 },
      r2: { name: 'B', qty: 2 },
    });
    const curr = JSON.stringify({
      r1: { name: 'A', qty: 3 },
      r3: { name: 'C', qty: 1 },
    });
    const diff = computeSemanticDiff('src/data/recipes.json', head, curr);
    expect(diff.format).toBe('object');
    expect(diff.summary.totalAdded).toBe(1);
    expect(diff.summary.totalRemoved).toBe(1);
    expect(diff.summary.totalModified).toBe(1);
    expect(diff.entries.added[0].id).toBe('r3');
    expect(diff.entries.removed[0].id).toBe('r2');
    expect(diff.entries.modified[0].id).toBe('r1');
    expect(diff.entries.modified[0].changedFields).toEqual(['qty']);
  });

  it('computes semantic diff for arrays of objects with id and respects cap', () => {
    const head = JSON.stringify([
      { id: 'i1', label: 'One' },
      { id: 'i2', label: 'Two' },
    ]);
    const curr = JSON.stringify([
      { id: 'i1', label: 'One-updated' },
      { id: 'i3', label: 'Three' },
      { id: 'i4', label: 'Four' },
    ]);
    const diff = computeSemanticDiff('src/data/items.json', head, curr, 1);
    expect(diff.format).toBe('array');
    expect(diff.truncated).toBe(true);
    expect(diff.summary.totalAdded).toBe(2);
    expect(diff.summary.added).toBe(1);
    expect(diff.summary.totalRemoved).toBe(1);
    expect(diff.summary.totalModified).toBe(1);
    expect(diff.entries.modified[0].changedFields).toEqual(['label']);
  });
});

describe('SyncJobManager granular entry operations', () => {
  beforeEach(() => {
    spawnMock.mockReset();
  });

  function mockCommand(stdout: string, code = 0) {
    spawnMock.mockImplementationOnce(() => {
      const proc = createFakeProcess();
      setTimeout(() => {
        if (stdout) proc.stdout.emit('data', stdout);
        proc.emit('close', code);
      }, 0);
      return proc;
    });
  }

  function mockRefreshState(errors: unknown[] = [], modified = ' M src/data/recipes.json\n') {
    mockCommand(
      JSON.stringify({
        errors,
        warnings: [],
        summary: { errorCount: errors.length, warningCount: 0, byRule: {} },
      }),
      errors.length > 0 ? 1 : 0,
    );
    mockCommand(modified, 0);
  }

  it('supports removeEntry, updateEntry, revertEntry, and revalidate', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'dev-sync-test-'));
    const dataDir = path.join(tmpRoot, 'src', 'data');
    await fs.mkdir(dataDir, { recursive: true });
    const recipesPath = path.join(dataDir, 'recipes.json');
    await fs.writeFile(
      recipesPath,
      JSON.stringify({ r1: { name: 'Valid' }, 'unknown-1': { name: 'Bad' } }, null, 2),
      'utf-8',
    );

    const manager = new SyncJobManager();

    // removeEntry
    mockRefreshState([]);
    const remRes = await manager.removeEntry(tmpRoot, 'src/data/recipes.json', 'unknown-1');
    expect(remRes.status).toBe('ok');
    const afterRemove = JSON.parse(await fs.readFile(recipesPath, 'utf-8')) as Record<string, unknown>;
    expect(afterRemove['unknown-1']).toBeUndefined();
    expect(afterRemove['r1']).toBeDefined();

    // updateEntry
    mockRefreshState([]);
    const updRes = await manager.updateEntry(tmpRoot, 'src/data/recipes.json', 'r1', { name: 'Updated' });
    expect(updRes.status).toBe('ok');
    const afterUpdate = JSON.parse(await fs.readFile(recipesPath, 'utf-8')) as Record<string, { name: string }>;
    expect(afterUpdate['r1'].name).toBe('Updated');

    // revertEntry (git show HEAD:src/data/recipes.json returns original r1)
    mockCommand(JSON.stringify({ r1: { name: 'Original' } }), 0);
    mockRefreshState([]);
    const revRes = await manager.revertEntry(tmpRoot, 'src/data/recipes.json', 'r1');
    expect(revRes.status).toBe('ok');
    const afterRevert = JSON.parse(await fs.readFile(recipesPath, 'utf-8')) as Record<string, { name: string }>;
    expect(afterRevert['r1'].name).toBe('Original');

    // revalidate
    mockRefreshState([]);
    const revalRes = await manager.revalidate(tmpRoot);
    expect(revalRes.status).toBe('ok');
    if (revalRes.status === 'ok') {
      expect(revalRes.phase).toBe('success');
    }

    await fs.rm(tmpRoot, { recursive: true, force: true });
  });

  it('supports shelf operations: park, update, apply, remove', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'dev-sync-shelf-'));
    const dataDir = path.join(tmpRoot, 'src', 'data');
    await fs.mkdir(dataDir, { recursive: true });
    const recipesPath = path.join(dataDir, 'recipes.json');
    await fs.writeFile(
      recipesPath,
      JSON.stringify({ r1: { name: 'New Value' } }, null, 2),
      'utf-8',
    );

    const mockCommand = (stdout: string, code = 0) => {
      spawnMock.mockImplementationOnce(() => {
        const proc = createFakeProcess();
        queueMicrotask(() => {
          if (stdout) proc.stdout.emit('data', stdout);
          proc.emit('close', code);
        });
        return proc;
      });
    };

    const mockRefreshState = (modified: string[]) => {
      mockCommand(JSON.stringify({ errors: [], warnings: [], summary: { errorCount: 0, warningCount: 0, byRule: {} } }), 0);
      mockCommand(modified.map((f) => ` M ${f}`).join('\n'), 0);
    };

    const manager = new SyncJobManager();

    // 1. parkEntry: saves to scripts/sync-shelf.json and reverts src/data/recipes.json to HEAD
    mockCommand(JSON.stringify({ r1: { name: 'Original' } }), 0);
    mockRefreshState([]);
    const parkRes = await manager.parkEntry(tmpRoot, 'src/data/recipes.json', 'r1');
    expect(parkRes.status).toBe('ok');
    if (parkRes.status === 'ok') {
      expect(parkRes.items).toHaveLength(1);
      expect(parkRes.items[0].id).toBe('r1');
      expect(parkRes.items[0].value).toEqual({ name: 'New Value' });
    }
    const afterPark = JSON.parse(await fs.readFile(recipesPath, 'utf-8')) as Record<string, { name: string }>;
    expect(afterPark['r1'].name).toBe('Original');

    // 2. updateShelfEntry: updates value in shelf
    const updRes = await manager.updateShelfEntry(tmpRoot, 'src/data/recipes.json', 'r1', { name: 'Edited Shelf' });
    expect(updRes.status).toBe('ok');
    if (updRes.status === 'ok') {
      expect(updRes.items[0].value).toEqual({ name: 'Edited Shelf' });
    }

    // 3. applyShelfEntry: writes shelf value back to src/data/recipes.json and removes from shelf
    mockRefreshState(['src/data/recipes.json']);
    const applyRes = await manager.applyShelfEntry(tmpRoot, 'src/data/recipes.json', 'r1');
    expect(applyRes.status).toBe('ok');
    if (applyRes.status === 'ok') {
      expect(applyRes.items).toHaveLength(0);
    }
    const afterApply = JSON.parse(await fs.readFile(recipesPath, 'utf-8')) as Record<string, { name: string }>;
    expect(afterApply['r1'].name).toBe('Edited Shelf');

    // 4. park again and removeShelfEntry
    mockCommand(JSON.stringify({ r1: { name: 'Original' } }), 0);
    mockRefreshState([]);
    await manager.parkEntry(tmpRoot, 'src/data/recipes.json', 'r1');
    const remRes = await manager.removeShelfEntry(tmpRoot, 'src/data/recipes.json', 'r1');
    expect(remRes.status).toBe('ok');
    if (remRes.status === 'ok') {
      expect(remRes.items).toHaveLength(0);
    }

    await fs.rm(tmpRoot, { recursive: true, force: true });
  });
});

describe('parseSyncStepSummaryFromOutput & resolvePostSyncPhase', () => {
  it('parses __SYNC_SUMMARY__ marker from pipeline stdout', () => {
    const raw = [
      'some log line',
      '__SYNC_SUMMARY__ {"total":8,"succeeded":7,"failed":[{"script":"fetch-skills.mjs","label":"3. Skill Tree","message":"exit 1"}]}',
    ].join('\n');

    const parsed = parseSyncStepSummaryFromOutput(raw);
    expect(parsed).toEqual({
      total: 8,
      succeeded: 7,
      failed: [{ script: 'fetch-skills.mjs', label: '3. Skill Tree', message: 'exit 1' }],
    });
  });

  it('resolves partial, validation_failed, completed and failed phases consistently', () => {
    const okValidation = { errors: [], warnings: [], summary: { errorCount: 0, warningCount: 0, byRule: {} } };
    const errValidation = {
      errors: [{ rule: 'VAL-FK-001', message: 'missing' }],
      warnings: [],
      summary: { errorCount: 1, warningCount: 0, byRule: { 'VAL-FK-001': 1 } },
    };

    expect(resolvePostSyncPhase(0, { total: 8, succeeded: 8, failed: [] }, okValidation)).toBe('completed');
    expect(resolvePostSyncPhase(0, { total: 8, succeeded: 8, failed: [] }, errValidation)).toBe('validation_failed');
    expect(
      resolvePostSyncPhase(
        1,
        { total: 8, succeeded: 7, failed: [{ script: 'a.mjs', label: 'A', message: 'fail' }] },
        okValidation,
      ),
    ).toBe('partial');
    expect(
      resolvePostSyncPhase(
        1,
        { total: 8, succeeded: 0, failed: [{ script: 'a.mjs', label: 'A', message: 'fail' }] },
        okValidation,
      ),
    ).toBe('failed');
    expect(resolvePostSyncPhase(1, null, okValidation)).toBe('failed');
  });

  it('reads a single entry via getEntry for both object map and array files', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'dev-sync-entry-'));
    try {
      const dataDir = path.join(tmpRoot, 'src', 'data');
      await fs.mkdir(dataDir, { recursive: true });
      await fs.writeFile(
        path.join(dataDir, 'items.json'),
        JSON.stringify({ 'test-item': { id: 'test-item', name: 'Test' } }),
      );
      await fs.writeFile(
        path.join(dataDir, 'quests-source.json'),
        JSON.stringify([{ id: 'q-1', title: 'Quest 1' }]),
      );

      const manager = new SyncJobManager();
      const objRes = await manager.getEntry(tmpRoot, 'src/data/items.json', 'test-item');
      expect(objRes).toEqual({
        status: 'ok',
        file: 'src/data/items.json',
        id: 'test-item',
        value: { id: 'test-item', name: 'Test' },
      });

      const arrRes = await manager.getEntry(tmpRoot, 'src/data/quests-source.json', 'q-1');
      expect(arrRes).toEqual({
        status: 'ok',
        file: 'src/data/quests-source.json',
        id: 'q-1',
        value: { id: 'q-1', title: 'Quest 1' },
      });
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });
});

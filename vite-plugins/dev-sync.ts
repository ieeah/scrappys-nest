/**
 * Plugin Vite solo per lo sviluppo: espone `<base>__dev/sync/*` per eseguire la pipeline
 * di sincronizzazione dataset (`scripts/fetch-all.mjs`), validazione (`scripts/validate-dataset.mjs --json`)
 * e rollback (`git checkout -- src/data/`) direttamente dalla UI Dev.
 *
 * Sicurezza: esiste solo nel dev server (`apply: 'serve'`) e risponde solo a richieste
 * da localhost con stessa origine.
 */
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

export type SyncJobPhase = 'idle' | 'running' | 'completed' | 'partial' | 'failed' | 'success' | 'validation_failed';

export type SyncFailedStep = {
  script: string;
  label: string;
  message: string;
};

export type SyncStepSummary = {
  total: number;
  succeeded: number;
  failed: SyncFailedStep[];
};

export interface SyncLogEntry {
  index: number;
  timestamp: number;
  stream: 'stdout' | 'stderr' | 'system';
  text: string;
}

export interface ValidationIssue {
  rule?: string;
  severity?: 'error' | 'warning';
  message: string;
  file?: string;
  id?: string;
  entityId?: string;
  field?: string;
  [key: string]: unknown;
}

export interface ValidationReport {
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  summary: {
    errorCount: number;
    warningCount: number;
    byRule: Record<string, number>;
  };
}

export interface SyncStatusResponse {
  jobId: string | null;
  phase: SyncJobPhase;
  refresh: boolean;
  startedAt: number | null;
  finishedAt: number | null;
  exitCode: number | null;
  error: string | null;
  logs: SyncLogEntry[];
  totalLogs: number;
  validation: ValidationReport | null;
  modifiedFiles: string[];
  stepSummary: SyncStepSummary | null;
}

export interface ShelfEntry {
  file: string;
  id: string;
  value: unknown;
  savedAt: number;
}

export interface DiffEntry {
  id: string;
  value: unknown;
}

export interface ModifiedDiffEntry {
  id: string;
  before: unknown;
  after: unknown;
  changedFields: string[];
}

export interface SemanticDiffResponse {
  file: string;
  format: 'object' | 'array' | 'raw';
  summary: {
    added: number;
    removed: number;
    modified: number;
    totalAdded: number;
    totalRemoved: number;
    totalModified: number;
  };
  entries: {
    added: DiffEntry[];
    removed: DiffEntry[];
    modified: ModifiedDiffEntry[];
  };
  truncated: boolean;
}

export type FileDiffSummaryItem = {
  file: string;
  format: 'object' | 'array' | 'raw';
  added: number;
  removed: number;
  modified: number;
  addedEntries: DiffEntry[];
};

export type GlobalDiffSummaryResponse = {
  totals: {
    added: number;
    removed: number;
    modified: number;
    files: number;
  };
  files: FileDiffSummaryItem[];
};

export function parseValidationJson(raw: string): ValidationReport | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed) as Partial<ValidationReport>;
    if (!parsed || typeof parsed !== 'object') return null;
    const errors = Array.isArray(parsed.errors) ? parsed.errors : [];
    const warnings = Array.isArray(parsed.warnings) ? parsed.warnings : [];
    const summary = parsed.summary && typeof parsed.summary === 'object'
      ? {
          errorCount: typeof parsed.summary.errorCount === 'number' ? parsed.summary.errorCount : errors.length,
          warningCount: typeof parsed.summary.warningCount === 'number' ? parsed.summary.warningCount : warnings.length,
          byRule: parsed.summary.byRule && typeof parsed.summary.byRule === 'object' ? parsed.summary.byRule : {},
        }
      : { errorCount: errors.length, warningCount: warnings.length, byRule: {} };
    return { errors, warnings, summary };
  } catch {
    return null;
  }
}

export function parseSyncStepSummaryFromOutput(raw: string): SyncStepSummary | null {
  const prefix = '__SYNC_SUMMARY__ ';
  const lines = raw.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (!line.startsWith(prefix)) continue;
    try {
      const parsed = JSON.parse(line.slice(prefix.length)) as Partial<SyncStepSummary>;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        typeof parsed.total !== 'number' ||
        typeof parsed.succeeded !== 'number' ||
        !Array.isArray(parsed.failed)
      ) {
        return null;
      }
      const failed: SyncFailedStep[] = parsed.failed
        .filter((f): f is SyncFailedStep =>
          Boolean(f) &&
          typeof f === 'object' &&
          typeof f.script === 'string' &&
          typeof f.label === 'string' &&
          typeof f.message === 'string',
        );
      return { total: parsed.total, succeeded: parsed.succeeded, failed };
    } catch {
      return null;
    }
  }
  return null;
}

export function resolvePostSyncPhase(
  code: number | null,
  stepSummary: SyncStepSummary | null,
  validation: ValidationReport | null,
): SyncJobPhase {
  if (stepSummary && stepSummary.failed.length > 0) {
    return stepSummary.succeeded > 0 ? 'partial' : 'failed';
  }
  if (code !== 0) {
    return 'failed';
  }
  return (validation?.summary.errorCount ?? 0) > 0 ? 'validation_failed' : 'completed';
}

export function parseGitStatusPorcelain(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 3)
    .map((line) => {
      const filePart = line.slice(3).trim();
      const arrowIdx = filePart.indexOf(' -> ');
      return arrowIdx !== -1 ? filePart.slice(arrowIdx + 4) : filePart;
    });
}

function runCommandCapture(
  command: string,
  args: string[],
  cwd: string,
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (chunk: Buffer | string) => {
      stdout += chunk.toString();
    });
    child.stderr?.on('data', (chunk: Buffer | string) => {
      stderr += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

export function validateDataFilePath(
  root: string,
  relPath: string,
): { ok: true; relPath: string; absPath: string } | { ok: false; message: string } {
  if (typeof relPath !== 'string' || !relPath.trim()) {
    return { ok: false, message: 'Parametro file mancante o non valido.' };
  }
  const normalized = relPath.replace(/\\/g, '/').trim();
  if (normalized.includes('\0') || path.isAbsolute(normalized)) {
    return { ok: false, message: 'Percorso file non consentito.' };
  }
  if (!normalized.startsWith('src/data/') || normalized === 'src/data/') {
    return { ok: false, message: 'Il file deve trovarsi dentro src/data/.' };
  }
  const segments = normalized.split('/');
  if (segments.some((s) => s === '..' || s === '.')) {
    return { ok: false, message: 'Path traversal non consentito.' };
  }
  const dataRoot = path.resolve(root, 'src', 'data');
  const absPath = path.resolve(root, normalized);
  if (!absPath.startsWith(dataRoot + path.sep)) {
    return { ok: false, message: 'Percorso fuori da src/data/.' };
  }
  return { ok: true, relPath: normalized, absPath };
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Some dataset files (e.g. recipes.json) wrap the entity map under a top-level
 * property alongside metadata fields. Return the inner map when present so
 * entry-level diff/park/revert/remove operations target actual records.
 */
function unwrapObjectMap(obj: Record<string, unknown>): Record<string, unknown> {
  if (isPlainObject(obj.recipes)) return obj.recipes;
  return obj;
}

function isIdRecordArray(val: unknown): val is Array<Record<string, unknown> & { id: string | number }> {
  return (
    Array.isArray(val) &&
    val.every((item) => isPlainObject(item) && (typeof item.id === 'string' || typeof item.id === 'number'))
  );
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, idx) => deepEqual(item, b[idx]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
  }
  return false;
}

function getChangedFields(before: unknown, after: unknown): string[] {
  if (!isPlainObject(before) || !isPlainObject(after)) return ['value'];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed: string[] = [];
  for (const key of keys) {
    if (!deepEqual(before[key], after[key])) {
      changed.push(key);
    }
  }
  return changed;
}

export function computeSemanticDiff(
  file: string,
  headContent: string | null,
  currentContent: string | null,
  maxEntries = 100,
): SemanticDiffResponse {
  const emptyResult = (format: SemanticDiffResponse['format']): SemanticDiffResponse => ({
    file,
    format,
    summary: { added: 0, removed: 0, modified: 0, totalAdded: 0, totalRemoved: 0, totalModified: 0 },
    entries: { added: [], removed: [], modified: [] },
    truncated: false,
  });

  let headParsed: unknown = undefined;
  let currParsed: unknown = undefined;

  try {
    if (headContent !== null) headParsed = JSON.parse(headContent);
    if (currentContent !== null) currParsed = JSON.parse(currentContent);
  } catch {
    return emptyResult('raw');
  }

  if (headParsed === undefined && currParsed === undefined) {
    return emptyResult('raw');
  }

  const refSample = currParsed !== undefined ? currParsed : headParsed;
  const addedAll: DiffEntry[] = [];
  const removedAll: DiffEntry[] = [];
  const modifiedAll: ModifiedDiffEntry[] = [];
  let format: SemanticDiffResponse['format'];

  if (isPlainObject(refSample) && (headParsed === undefined || isPlainObject(headParsed)) && (currParsed === undefined || isPlainObject(currParsed))) {
    format = 'object';
    const headObj = headParsed ? unwrapObjectMap(headParsed as Record<string, unknown>) : {};
    const currObj = currParsed ? unwrapObjectMap(currParsed as Record<string, unknown>) : {};
    for (const id of Object.keys(currObj)) {
      if (!Object.prototype.hasOwnProperty.call(headObj, id)) {
        addedAll.push({ id, value: currObj[id] });
      } else if (!deepEqual(headObj[id], currObj[id])) {
        modifiedAll.push({
          id,
          before: headObj[id],
          after: currObj[id],
          changedFields: getChangedFields(headObj[id], currObj[id]),
        });
      }
    }
    for (const id of Object.keys(headObj)) {
      if (!Object.prototype.hasOwnProperty.call(currObj, id)) {
        removedAll.push({ id, value: headObj[id] });
      }
    }
  } else if (
    isIdRecordArray(refSample) &&
    (headParsed === undefined || isIdRecordArray(headParsed)) &&
    (currParsed === undefined || isIdRecordArray(currParsed))
  ) {
    format = 'array';
    const headMap = new Map<string, Record<string, unknown>>();
    for (const item of (headParsed ?? []) as Array<Record<string, unknown> & { id: string | number }>) {
      headMap.set(String(item.id), item);
    }
    const currMap = new Map<string, Record<string, unknown>>();
    for (const item of (currParsed ?? []) as Array<Record<string, unknown> & { id: string | number }>) {
      currMap.set(String(item.id), item);
    }
    for (const [id, currItem] of currMap.entries()) {
      const headItem = headMap.get(id);
      if (!headItem) {
        addedAll.push({ id, value: currItem });
      } else if (!deepEqual(headItem, currItem)) {
        modifiedAll.push({
          id,
          before: headItem,
          after: currItem,
          changedFields: getChangedFields(headItem, currItem),
        });
      }
    }
    for (const [id, headItem] of headMap.entries()) {
      if (!currMap.has(id)) {
        removedAll.push({ id, value: headItem });
      }
    }
  } else {
    return emptyResult('raw');
  }

  const cap = Math.max(1, maxEntries);
  const added = addedAll.slice(0, cap);
  const removed = removedAll.slice(0, cap);
  const modified = modifiedAll.slice(0, cap);
  const truncated = addedAll.length > cap || removedAll.length > cap || modifiedAll.length > cap;

  return {
    file,
    format,
    summary: {
      added: added.length,
      removed: removed.length,
      modified: modified.length,
      totalAdded: addedAll.length,
      totalRemoved: removedAll.length,
      totalModified: modifiedAll.length,
    },
    entries: { added, removed, modified },
    truncated,
  };
}

export class SyncJobManager {
  private jobId: string | null = null;
  private phase: SyncJobPhase = 'idle';
  private refresh = false;
  private startedAt: number | null = null;
  private finishedAt: number | null = null;
  private exitCode: number | null = null;
  private error: string | null = null;
  private logs: SyncLogEntry[] = [];
  private validation: ValidationReport | null = null;
  private modifiedFiles: string[] = [];
  private stepSummary: SyncStepSummary | null = null;
  private initializedFromDisk = false;

  private appendLog(stream: SyncLogEntry['stream'], text: string) {
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (i === lines.length - 1 && line === '') continue;
      if (line.startsWith('__SYNC_SUMMARY__ ')) continue;
      this.logs.push({
        index: this.logs.length,
        timestamp: Date.now(),
        stream,
        text: line,
      });
    }
  }

  async ensureInitializedFromDisk(root: string): Promise<void> {
    if (this.initializedFromDisk || this.phase !== 'idle') return;
    this.initializedFromDisk = true;
    await this.revalidate(root);
  }

  getStatus(since = 0): SyncStatusResponse {
    const safeSince = Number.isFinite(since) && since > 0 ? Math.floor(since) : 0;
    return {
      jobId: this.jobId,
      phase: this.phase,
      refresh: this.refresh,
      startedAt: this.startedAt,
      finishedAt: this.finishedAt,
      exitCode: this.exitCode,
      error: this.error,
      logs: this.logs.slice(safeSince),
      totalLogs: this.logs.length,
      validation: this.validation,
      modifiedFiles: [...this.modifiedFiles],
      stepSummary: this.stepSummary,
    };
  }

  isRunning(): boolean {
    return this.phase === 'running';
  }

  start(root: string, refresh: boolean): { ok: true; jobId: string } | { ok: false; message: string } {
    if (this.phase === 'running') {
      return { ok: false, message: 'Un job di sincronizzazione è già in esecuzione.' };
    }

    const jobId = crypto.randomUUID();
    this.jobId = jobId;
    this.phase = 'running';
    this.refresh = refresh;
    this.startedAt = Date.now();
    this.finishedAt = null;
    this.exitCode = null;
    this.error = null;
    this.logs = [];
    this.validation = null;
    this.modifiedFiles = [];
    this.stepSummary = null;

    this.appendLog('system', `Avvio sync (${refresh ? '--refresh' : 'cache locale'})...`);

    const args = ['scripts/fetch-all.mjs'];
    if (refresh) args.push('--refresh');

    const child = spawn('node', args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    let rawStdout = '';

    child.stdout?.on('data', (chunk: Buffer | string) => {
      const text = chunk.toString();
      rawStdout += text;
      this.appendLog('stdout', text);
    });
    child.stderr?.on('data', (chunk: Buffer | string) => {
      this.appendLog('stderr', chunk.toString());
    });

    child.on('error', (err) => {
      this.appendLog('system', `Errore avvio processo: ${err.message}`);
      this.exitCode = -1;
      this.error = err.message;
      this.phase = 'failed';
      this.finishedAt = Date.now();
    });

    child.on('close', async (code) => {
      this.exitCode = code;
      try {
        const valRes = await runCommandCapture('node', ['scripts/validate-dataset.mjs', '--json'], root);
        this.validation = parseValidationJson(valRes.stdout);
        if (!this.validation && valRes.stderr) {
          this.appendLog('stderr', valRes.stderr);
        }
      } catch (err) {
        this.appendLog('system', `Errore validazione: ${err instanceof Error ? err.message : String(err)}`);
      }

      try {
        const gitRes = await runCommandCapture('git', ['status', '--porcelain', '--', 'src/data/'], root);
        this.modifiedFiles = parseGitStatusPorcelain(gitRes.stdout);
      } catch (err) {
        this.appendLog('system', `Errore controllo git status: ${err instanceof Error ? err.message : String(err)}`);
      }

      this.stepSummary = parseSyncStepSummaryFromOutput(rawStdout);
      this.phase = resolvePostSyncPhase(code, this.stepSummary, this.validation);

      if (this.phase === 'completed') {
        this.appendLog('system', 'Sincronizzazione completata.');
      } else if (this.phase === 'validation_failed') {
        const errCount = this.validation?.summary.errorCount ?? 0;
        this.appendLog('system', `Sincronizzazione completata con ${errCount} errori di validazione.`);
      } else if (this.phase === 'partial' && this.stepSummary) {
        this.appendLog(
          'system',
          `Sincronizzazione parziale: ${this.stepSummary.succeeded}/${this.stepSummary.total} step riusciti.`,
        );
      } else {
        this.error = `fetch-all.mjs terminato con codice ${code ?? 'sconosciuto'}`;
        this.appendLog('system', this.error);
      }
      this.finishedAt = Date.now();
    });

    return { ok: true, jobId };
  }

  async rollback(root: string): Promise<{ status: 'ok'; reverted: string[] } | { status: 'conflict' | 'error'; message: string }> {
    if (this.phase === 'running') {
      return { status: 'conflict', message: 'Impossibile eseguire il rollback mentre un job è in esecuzione.' };
    }
    try {
      const statusRes = await runCommandCapture('git', ['status', '--porcelain', '--', 'src/data/'], root);
      const toRevert = parseGitStatusPorcelain(statusRes.stdout);
      const checkoutRes = await runCommandCapture('git', ['checkout', '--', 'src/data/'], root);
      if (checkoutRes.code !== 0) {
        return { status: 'error', message: checkoutRes.stderr.trim() || `git checkout fallito (code ${checkoutRes.code})` };
      }
      this.modifiedFiles = [];
      await this.refreshState(root);
      this.appendLog('system', `Rollback eseguito su ${toRevert.length} file in src/data/.`);
      return { status: 'ok', reverted: toRevert };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }

  private async refreshState(root: string): Promise<void> {
    try {
      const valRes = await runCommandCapture('node', ['scripts/validate-dataset.mjs', '--json'], root);
      const parsed = parseValidationJson(valRes.stdout);
      if (parsed) {
        this.validation = parsed;
        const errCount = parsed.summary.errorCount;
        if (this.phase === 'validation_failed' && errCount === 0) {
          this.phase = 'completed';
        } else if ((this.phase === 'completed' || this.phase === 'success') && errCount > 0) {
          this.phase = 'validation_failed';
        }
      }
    } catch (err) {
      this.appendLog('system', `Errore validazione: ${err instanceof Error ? err.message : String(err)}`);
    }
    try {
      const gitRes = await runCommandCapture('git', ['status', '--porcelain', '--', 'src/data/'], root);
      this.modifiedFiles = parseGitStatusPorcelain(gitRes.stdout);
    } catch (err) {
      this.appendLog('system', `Errore controllo git status: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async getGlobalDiffSummary(root: string): Promise<GlobalDiffSummaryResponse> {
    const gitRes = await runCommandCapture('git', ['status', '--porcelain', '--', 'src/data/'], root);
    const filesList = gitRes.code === 0 ? parseGitStatusPorcelain(gitRes.stdout) : this.modifiedFiles;
    const files: FileDiffSummaryItem[] = [];
    let totalAdded = 0;
    let totalRemoved = 0;
    let totalModified = 0;

    for (const file of filesList) {
      const diffRes = await this.getDiff(root, file, 50);
      if (diffRes.status !== 'ok') continue;
      const { format, summary, entries } = diffRes.diff;
      totalAdded += summary.totalAdded;
      totalRemoved += summary.totalRemoved;
      totalModified += summary.totalModified;
      files.push({
        file,
        format,
        added: summary.totalAdded,
        removed: summary.totalRemoved,
        modified: summary.totalModified,
        addedEntries: entries.added,
      });
    }

    return {
      totals: {
        added: totalAdded,
        removed: totalRemoved,
        modified: totalModified,
        files: files.length,
      },
      files,
    };
  }

  async getEntry(
    root: string,
    relPath: string,
    id: string,
  ): Promise<{ status: 'ok'; file: string; id: string; value: unknown } | { status: 'bad_request' | 'error'; message: string }> {
    if (!id) return { status: 'bad_request', message: 'Parametro id mancante.' };
    const check = validateDataFilePath(root, relPath);
    if (!check.ok) return { status: 'bad_request', message: check.message };

    try {
      const currRaw = await fs.readFile(check.absPath, 'utf-8');
      const currParsed: unknown = JSON.parse(currRaw);
      if (isPlainObject(currParsed)) {
        const map = unwrapObjectMap(currParsed);
        if (!Object.prototype.hasOwnProperty.call(map, id)) {
          return { status: 'bad_request', message: `Entry "${id}" non trovata in ${check.relPath}.` };
        }
        return { status: 'ok', file: check.relPath, id, value: map[id] };
      }
      if (isIdRecordArray(currParsed)) {
        const found = currParsed.find((item) => String(item.id) === id);
        if (!found) {
          return { status: 'bad_request', message: `Entry "${id}" non trovata in ${check.relPath}.` };
        }
        return { status: 'ok', file: check.relPath, id, value: found };
      }
      return { status: 'bad_request', message: 'Formato file non supportato.' };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }

  async getDiff(
    root: string,
    relPath: string,
    maxEntries = 100,
  ): Promise<{ status: 'ok'; diff: SemanticDiffResponse } | { status: 'bad_request' | 'error'; message: string }> {
    const check = validateDataFilePath(root, relPath);
    if (!check.ok) return { status: 'bad_request', message: check.message };

    try {
      const headRes = await runCommandCapture('git', ['show', `HEAD:${check.relPath}`], root);
      const headContent = headRes.code === 0 ? headRes.stdout : null;

      let currentContent: string | null = null;
      try {
        currentContent = await fs.readFile(check.absPath, 'utf-8');
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      }

      return {
        status: 'ok',
        diff: computeSemanticDiff(check.relPath, headContent, currentContent, maxEntries),
      };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }

  async revertFile(
    root: string,
    relPath: string,
  ): Promise<{ status: 'ok'; file: string } | { status: 'conflict' | 'bad_request' | 'error'; message: string }> {
    if (this.phase === 'running') {
      return { status: 'conflict', message: 'Impossibile ripristinare il file mentre un job è in esecuzione.' };
    }
    const check = validateDataFilePath(root, relPath);
    if (!check.ok) return { status: 'bad_request', message: check.message };

    try {
      const statusRes = await runCommandCapture('git', ['status', '--porcelain', '--', check.relPath], root);
      const isUntracked = statusRes.stdout.trimStart().startsWith('??');
      if (isUntracked) {
        await fs.rm(check.absPath, { force: true });
      } else {
        const checkoutRes = await runCommandCapture('git', ['checkout', '--', check.relPath], root);
        if (checkoutRes.code !== 0) {
          return {
            status: 'error',
            message: checkoutRes.stderr.trim() || `git checkout fallito (code ${checkoutRes.code})`,
          };
        }
      }
      await this.refreshState(root);
      this.appendLog('system', `File ripristinato: ${check.relPath}`);
      return { status: 'ok', file: check.relPath };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }

  async revertEntry(
    root: string,
    relPath: string,
    id: string,
  ): Promise<{ status: 'ok'; file: string; id: string } | { status: 'conflict' | 'bad_request' | 'error'; message: string }> {
    if (this.phase === 'running') {
      return { status: 'conflict', message: 'Impossibile ripristinare la entry mentre un job è in esecuzione.' };
    }
    if (!id) return { status: 'bad_request', message: 'Parametro id mancante.' };
    const check = validateDataFilePath(root, relPath);
    if (!check.ok) return { status: 'bad_request', message: check.message };

    try {
      const headRes = await runCommandCapture('git', ['show', `HEAD:${check.relPath}`], root);
      const headParsed: unknown = headRes.code === 0 ? JSON.parse(headRes.stdout) : null;
      const currRaw = await fs.readFile(check.absPath, 'utf-8');
      const currParsed: unknown = JSON.parse(currRaw);

      if (isPlainObject(currParsed)) {
        const currMap = unwrapObjectMap(currParsed);
        const headMap = isPlainObject(headParsed) ? unwrapObjectMap(headParsed) : undefined;
        if (headMap && Object.prototype.hasOwnProperty.call(headMap, id)) {
          currMap[id] = headMap[id];
        } else {
          delete currMap[id];
        }
      } else if (isIdRecordArray(currParsed)) {
        const headItem = isIdRecordArray(headParsed)
          ? headParsed.find((item) => String(item.id) === id)
          : undefined;
        const idx = currParsed.findIndex((item) => String(item.id) === id);
        if (headItem) {
          if (idx !== -1) currParsed[idx] = headItem;
          else currParsed.push(headItem);
        } else if (idx !== -1) {
          currParsed.splice(idx, 1);
        }
      } else {
        return { status: 'bad_request', message: 'Formato file non supportato per revert-entry.' };
      }

      await fs.writeFile(check.absPath, `${JSON.stringify(currParsed, null, 2)}\n`, 'utf-8');
      await this.refreshState(root);
      this.appendLog('system', `Entry ${id} ripristinata in ${check.relPath}`);
      return { status: 'ok', file: check.relPath, id };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }

  async removeEntry(
    root: string,
    relPath: string,
    id: string,
  ): Promise<{ status: 'ok'; file: string; id: string } | { status: 'conflict' | 'bad_request' | 'error'; message: string }> {
    if (this.phase === 'running') {
      return { status: 'conflict', message: 'Impossibile rimuovere la entry mentre un job è in esecuzione.' };
    }
    if (!id) return { status: 'bad_request', message: 'Parametro id mancante.' };
    const check = validateDataFilePath(root, relPath);
    if (!check.ok) return { status: 'bad_request', message: check.message };

    try {
      const currRaw = await fs.readFile(check.absPath, 'utf-8');
      const currParsed: unknown = JSON.parse(currRaw);

      if (isPlainObject(currParsed)) {
        delete unwrapObjectMap(currParsed)[id];
        await fs.writeFile(check.absPath, `${JSON.stringify(currParsed, null, 2)}\n`, 'utf-8');
      } else if (isIdRecordArray(currParsed)) {
        const next = currParsed.filter((item) => String(item.id) !== id);
        await fs.writeFile(check.absPath, `${JSON.stringify(next, null, 2)}\n`, 'utf-8');
      } else {
        return { status: 'bad_request', message: 'Formato file non supportato per remove-entry.' };
      }

      await this.refreshState(root);
      this.appendLog('system', `Entry ${id} rimossa da ${check.relPath}`);
      return { status: 'ok', file: check.relPath, id };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }

  async updateEntry(
    root: string,
    relPath: string,
    id: string,
    value: unknown,
  ): Promise<{ status: 'ok'; file: string; id: string } | { status: 'conflict' | 'bad_request' | 'error'; message: string }> {
    if (this.phase === 'running') {
      return { status: 'conflict', message: 'Impossibile aggiornare la entry mentre un job è in esecuzione.' };
    }
    if (!id) return { status: 'bad_request', message: 'Parametro id mancante.' };
    const check = validateDataFilePath(root, relPath);
    if (!check.ok) return { status: 'bad_request', message: check.message };

    try {
      const currRaw = await fs.readFile(check.absPath, 'utf-8');
      const currParsed: unknown = JSON.parse(currRaw);

      if (isPlainObject(currParsed)) {
        unwrapObjectMap(currParsed)[id] = value;
      } else if (isIdRecordArray(currParsed)) {
        if (!isPlainObject(value)) {
          return { status: 'bad_request', message: 'Il valore deve essere un oggetto per i file array.' };
        }
        const idx = currParsed.findIndex((item) => String(item.id) === id);
        if (idx !== -1) {
          currParsed[idx] = value as Record<string, unknown> & { id: string | number };
        } else {
          currParsed.push(value as Record<string, unknown> & { id: string | number });
        }
      } else {
        return { status: 'bad_request', message: 'Formato file non supportato per update-entry.' };
      }

      await fs.writeFile(check.absPath, `${JSON.stringify(currParsed, null, 2)}\n`, 'utf-8');
      await this.refreshState(root);
      this.appendLog('system', `Entry ${id} aggiornata in ${check.relPath}`);
      return { status: 'ok', file: check.relPath, id };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }

  async revalidate(
    root: string,
  ): Promise<{ status: 'ok'; phase: SyncJobPhase } | { status: 'conflict' | 'error'; message: string }> {
    if (this.phase === 'running') {
      return { status: 'conflict', message: 'Impossibile rivalidare mentre un job è in esecuzione.' };
    }
    await runCommandCapture(
      'node',
      [
        '--input-type=module',
        '-e',
        "import { applyShelfFilter } from './scripts/lib/shelf-filter.mjs'; applyShelfFilter({ rootDir: '.', shelfPath: 'scripts/sync-shelf.json' });",
      ],
      root,
    );
    await this.refreshState(root);
    this.phase = (this.validation?.summary.errorCount ?? 0) === 0 ? 'success' : 'validation_failed';
    this.appendLog('system', `Rivalidazione completata (${this.phase}).`);
    return { status: 'ok', phase: this.phase };
  }

  private getShelfPath(root: string): string {
    return path.join(root, 'scripts', 'sync-shelf.json');
  }

  private async readShelf(root: string): Promise<ShelfEntry[]> {
    try {
      const raw = await fs.readFile(this.getShelfPath(root), 'utf-8');
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ShelfEntry[]) : [];
    } catch {
      return [];
    }
  }

  private async writeShelf(root: string, items: ShelfEntry[]): Promise<void> {
    const shelfPath = this.getShelfPath(root);
    await fs.mkdir(path.dirname(shelfPath), { recursive: true });
    await fs.writeFile(shelfPath, `${JSON.stringify(items, null, 2)}\n`, 'utf-8');
  }

  async getShelf(root: string): Promise<{ items: ShelfEntry[] }> {
    const items = await this.readShelf(root);
    return { items };
  }

  async parkEntry(
    root: string,
    relPath: string,
    id: string,
  ): Promise<{ status: 'ok'; items: ShelfEntry[]; file: string; id: string } | { status: 'conflict' | 'bad_request' | 'error'; message: string }> {
    if (this.phase === 'running') {
      return { status: 'conflict', message: 'Impossibile parcheggiare la entry mentre un job è in esecuzione.' };
    }
    if (!id) return { status: 'bad_request', message: 'Parametro id mancante.' };
    const check = validateDataFilePath(root, relPath);
    if (!check.ok) return { status: 'bad_request', message: check.message };

    try {
      const currRaw = await fs.readFile(check.absPath, 'utf-8');
      const currParsed: unknown = JSON.parse(currRaw);
      let value: unknown;

      if (isPlainObject(currParsed)) {
        const currMap = unwrapObjectMap(currParsed);
        if (!Object.prototype.hasOwnProperty.call(currMap, id)) {
          return { status: 'bad_request', message: `Entry "${id}" non trovata in ${check.relPath}.` };
        }
        value = currMap[id];
      } else if (isIdRecordArray(currParsed)) {
        const found = currParsed.find((item) => String(item.id) === id);
        if (!found) {
          return { status: 'bad_request', message: `Entry "${id}" non trovata in ${check.relPath}.` };
        }
        value = found;
      } else {
        return { status: 'bad_request', message: 'Formato file non supportato per shelf/park.' };
      }

      const items = await this.readShelf(root);
      const nextEntry: ShelfEntry = { file: check.relPath, id, value, savedAt: Date.now() };
      const idx = items.findIndex((item) => item.file === check.relPath && item.id === id);
      if (idx !== -1) items[idx] = nextEntry;
      else items.push(nextEntry);
      await this.writeShelf(root, items);

      const revertRes = await this.revertEntry(root, check.relPath, id);
      if (revertRes.status !== 'ok') {
        return revertRes;
      }
      this.appendLog('system', `Entry ${id} spostata nello scaffale da ${check.relPath}`);
      return { status: 'ok', items, file: check.relPath, id };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }

  async applyShelfEntry(
    root: string,
    relPath: string,
    id: string,
  ): Promise<{ status: 'ok'; items: ShelfEntry[]; file: string; id: string } | { status: 'conflict' | 'bad_request' | 'error'; message: string }> {
    if (this.phase === 'running') {
      return { status: 'conflict', message: 'Impossibile applicare dallo scaffale mentre un job è in esecuzione.' };
    }
    if (!id) return { status: 'bad_request', message: 'Parametro id mancante.' };
    const check = validateDataFilePath(root, relPath);
    if (!check.ok) return { status: 'bad_request', message: check.message };

    try {
      const items = await this.readShelf(root);
      const entry = items.find((item) => item.file === check.relPath && item.id === id);
      if (!entry) {
        return { status: 'bad_request', message: `Entry "${id}" non trovata nello scaffale.` };
      }

      const updateRes = await this.updateEntry(root, check.relPath, id, entry.value);
      if (updateRes.status !== 'ok') {
        return updateRes;
      }

      const nextItems = items.filter((item) => !(item.file === check.relPath && item.id === id));
      await this.writeShelf(root, nextItems);
      this.appendLog('system', `Entry ${id} applicata dallo scaffale in ${check.relPath}`);
      return { status: 'ok', items: nextItems, file: check.relPath, id };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }

  async updateShelfEntry(
    root: string,
    relPath: string,
    id: string,
    value: unknown,
  ): Promise<{ status: 'ok'; items: ShelfEntry[] } | { status: 'conflict' | 'bad_request' | 'error'; message: string }> {
    if (this.phase === 'running') {
      return { status: 'conflict', message: 'Impossibile modificare lo scaffale mentre un job è in esecuzione.' };
    }
    if (!id) return { status: 'bad_request', message: 'Parametro id mancante.' };
    const check = validateDataFilePath(root, relPath);
    if (!check.ok) return { status: 'bad_request', message: check.message };

    try {
      const items = await this.readShelf(root);
      const idx = items.findIndex((item) => item.file === check.relPath && item.id === id);
      if (idx === -1) {
        return { status: 'bad_request', message: `Entry "${id}" non trovata nello scaffale.` };
      }
      items[idx] = { ...items[idx], value, savedAt: Date.now() };
      await this.writeShelf(root, items);
      return { status: 'ok', items };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }

  async removeShelfEntry(
    root: string,
    relPath: string,
    id: string,
  ): Promise<{ status: 'ok'; items: ShelfEntry[] } | { status: 'conflict' | 'bad_request' | 'error'; message: string }> {
    if (this.phase === 'running') {
      return { status: 'conflict', message: 'Impossibile rimuovere dallo scaffale mentre un job è in esecuzione.' };
    }
    if (!id) return { status: 'bad_request', message: 'Parametro id mancante.' };
    const check = validateDataFilePath(root, relPath);
    if (!check.ok) return { status: 'bad_request', message: check.message };

    try {
      const items = await this.readShelf(root);
      const nextItems = items.filter((item) => !(item.file === check.relPath && item.id === id));
      await this.writeShelf(root, nextItems);
      return { status: 'ok', items: nextItems };
    } catch (err) {
      return { status: 'error', message: err instanceof Error ? err.message : String(err) };
    }
  }
}

const GLOBAL_MANAGER_KEY = '__ARC_BENCHES_DEV_SYNC_MANAGER__';

function getGlobalManager(): SyncJobManager {
  const g = globalThis as Record<string, unknown>;
  if (!(g[GLOBAL_MANAGER_KEY] instanceof SyncJobManager)) {
    g[GLOBAL_MANAGER_KEY] = new SyncJobManager();
  }
  return g[GLOBAL_MANAGER_KEY] as SyncJobManager;
}

const LOCAL_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function isSameOriginLocal(req: IncomingMessage): boolean {
  if (!LOCAL_ADDRESSES.has(req.socket.remoteAddress ?? '')) return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

export function devSyncPlugin(): Plugin {
  return {
    name: 'arc-benches-dev-sync',
    apply: 'serve',
    configureServer(server) {
      const base = server.config.base.endsWith('/') ? server.config.base : `${server.config.base}/`;
      const prefix = `${base}__dev/sync/`;
      const root = server.config.root;
      const manager = getGlobalManager();

      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url ?? '';
        if (!reqUrl.startsWith(prefix)) return next();
        if (!isSameOriginLocal(req)) return send(res, 403, { status: 'error', message: 'Forbidden' });

        const urlObj = new URL(reqUrl, 'http://localhost');
        const subPath = urlObj.pathname.slice(prefix.length);

        if (req.method === 'GET' && subPath === 'status') {
          await manager.ensureInitializedFromDisk(root);
          const sinceParam = urlObj.searchParams.get('since');
          const since = sinceParam ? Number.parseInt(sinceParam, 10) : 0;
          return send(res, 200, manager.getStatus(since));
        }

        if (req.method === 'POST' && subPath === 'start') {
          let body: Record<string, unknown>;
          try {
            body = await readJsonBody(req);
          } catch {
            return send(res, 400, { status: 'error', message: 'JSON non valido' });
          }
          const refresh = Boolean(body.refresh);
          const result = manager.start(root, refresh);
          if (!result.ok) {
            return send(res, 409, { status: 'error', message: result.message });
          }
          return send(res, 202, { jobId: result.jobId });
        }

        if (req.method === 'POST' && subPath === 'rollback') {
          const result = await manager.rollback(root);
          if (result.status === 'conflict') return send(res, 409, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        if (req.method === 'GET' && subPath === 'diff-summary') {
          const result = await manager.getGlobalDiffSummary(root);
          return send(res, 200, result);
        }

        if (req.method === 'GET' && subPath === 'entry') {
          const fileParam = urlObj.searchParams.get('file') ?? '';
          const idParam = urlObj.searchParams.get('id') ?? '';
          const result = await manager.getEntry(root, fileParam, idParam);
          if (result.status === 'bad_request') return send(res, 400, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        if (req.method === 'GET' && subPath === 'diff') {
          const file = urlObj.searchParams.get('file') ?? '';
          const maxParam = urlObj.searchParams.get('max');
          const maxEntries = maxParam ? Number.parseInt(maxParam, 10) : 100;
          const result = await manager.getDiff(root, file, Number.isFinite(maxEntries) ? maxEntries : 100);
          if (result.status !== 'ok') {
            return send(res, result.status === 'bad_request' ? 400 : 500, { status: 'error', message: result.message });
          }
          return send(res, 200, result.diff);
        }

        if (req.method === 'POST' && subPath === 'revert-file') {
          let body: Record<string, unknown>;
          try {
            body = await readJsonBody(req);
          } catch {
            return send(res, 400, { status: 'error', message: 'JSON non valido' });
          }
          const result = await manager.revertFile(root, String(body.file ?? ''));
          if (result.status === 'conflict') return send(res, 409, { status: 'error', message: result.message });
          if (result.status === 'bad_request') return send(res, 400, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        if (req.method === 'POST' && subPath === 'revert-entry') {
          let body: Record<string, unknown>;
          try {
            body = await readJsonBody(req);
          } catch {
            return send(res, 400, { status: 'error', message: 'JSON non valido' });
          }
          const result = await manager.revertEntry(root, String(body.file ?? ''), String(body.id ?? ''));
          if (result.status === 'conflict') return send(res, 409, { status: 'error', message: result.message });
          if (result.status === 'bad_request') return send(res, 400, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        if (req.method === 'POST' && subPath === 'remove-entry') {
          let body: Record<string, unknown>;
          try {
            body = await readJsonBody(req);
          } catch {
            return send(res, 400, { status: 'error', message: 'JSON non valido' });
          }
          const result = await manager.removeEntry(root, String(body.file ?? ''), String(body.id ?? ''));
          if (result.status === 'conflict') return send(res, 409, { status: 'error', message: result.message });
          if (result.status === 'bad_request') return send(res, 400, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        if (req.method === 'POST' && subPath === 'update-entry') {
          let body: Record<string, unknown>;
          try {
            body = await readJsonBody(req);
          } catch {
            return send(res, 400, { status: 'error', message: 'JSON non valido' });
          }
          const result = await manager.updateEntry(root, String(body.file ?? ''), String(body.id ?? ''), body.value);
          if (result.status === 'conflict') return send(res, 409, { status: 'error', message: result.message });
          if (result.status === 'bad_request') return send(res, 400, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        if (req.method === 'POST' && subPath === 'revalidate') {
          const result = await manager.revalidate(root);
          if (result.status === 'conflict') return send(res, 409, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        if (req.method === 'GET' && subPath === 'shelf') {
          const result = await manager.getShelf(root);
          return send(res, 200, result);
        }

        if (req.method === 'POST' && subPath === 'shelf/park') {
          let body: Record<string, unknown>;
          try {
            body = await readJsonBody(req);
          } catch {
            return send(res, 400, { status: 'error', message: 'JSON non valido' });
          }
          const result = await manager.parkEntry(root, String(body.file ?? ''), String(body.id ?? ''));
          if (result.status === 'conflict') return send(res, 409, { status: 'error', message: result.message });
          if (result.status === 'bad_request') return send(res, 400, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        if (req.method === 'POST' && subPath === 'shelf/apply') {
          let body: Record<string, unknown>;
          try {
            body = await readJsonBody(req);
          } catch {
            return send(res, 400, { status: 'error', message: 'JSON non valido' });
          }
          const result = await manager.applyShelfEntry(root, String(body.file ?? ''), String(body.id ?? ''));
          if (result.status === 'conflict') return send(res, 409, { status: 'error', message: result.message });
          if (result.status === 'bad_request') return send(res, 400, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        if (req.method === 'POST' && subPath === 'shelf/update') {
          let body: Record<string, unknown>;
          try {
            body = await readJsonBody(req);
          } catch {
            return send(res, 400, { status: 'error', message: 'JSON non valido' });
          }
          const result = await manager.updateShelfEntry(root, String(body.file ?? ''), String(body.id ?? ''), body.value);
          if (result.status === 'conflict') return send(res, 409, { status: 'error', message: result.message });
          if (result.status === 'bad_request') return send(res, 400, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        if (req.method === 'POST' && subPath === 'shelf/remove') {
          let body: Record<string, unknown>;
          try {
            body = await readJsonBody(req);
          } catch {
            return send(res, 400, { status: 'error', message: 'JSON non valido' });
          }
          const result = await manager.removeShelfEntry(root, String(body.file ?? ''), String(body.id ?? ''));
          if (result.status === 'conflict') return send(res, 409, { status: 'error', message: result.message });
          if (result.status === 'bad_request') return send(res, 400, { status: 'error', message: result.message });
          if (result.status === 'error') return send(res, 500, result);
          return send(res, 200, result);
        }

        return send(res, 404, { status: 'error', message: 'Not found' });
      });
    },
  };
}

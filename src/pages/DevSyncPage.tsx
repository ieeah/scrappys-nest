import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  FileDiff,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react';
import { DevStudioLayout } from '@/components/DevStudioLayout';
import { ConfirmActionModal } from '@/components/ConfirmActionModal';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import type {
  ModifiedDiffEntry,
  SemanticDiffResponse,
  ShelfEntry,
  SyncJobPhase,
  SyncLogEntry,
  SyncStatusResponse,
  ValidationIssue,
} from '../../vite-plugins/dev-sync';

type DevSyncPageProps = {
  onBack: () => void;
};

type IssueFilter = 'all' | 'errors' | 'warnings';
type DiffTab = 'modified' | 'added' | 'removed';

const SYNC_BASE = `${import.meta.env.BASE_URL}__dev/sync`;
const POLL_INTERVAL_MS = 700;

function formatCompactValue(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'â€”';
  if (typeof value === 'string') return value.length > 80 ? `"${value.slice(0, 77)}..."` : `"${value}"`;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `[${value.length} elementi]`;
  if (typeof value === 'object') {
    const keys = Object.keys(value as Record<string, unknown>);
    return `{${keys.slice(0, 4).join(', ')}${keys.length > 4 ? ', ...' : ''}}`;
  }
  return String(value);
}

function extractIssueTarget(
  issue: ValidationIssue,
  modifiedFiles: string[],
): { file: string | null; id: string | null } {
  let file: string | null = typeof issue.file === 'string' && issue.file ? issue.file : null;
  if (!file) {
    const fileMatch = issue.message.match(/\(([a-zA-Z0-9._-]+\.json)\)/);
    if (fileMatch) {
      const baseName = fileMatch[1];
      file = modifiedFiles.find((f) => f.endsWith(`/${baseName}`) || f === `src/data/${baseName}`) ?? `src/data/${baseName}`;
    }
  } else if (!file.startsWith('src/data/')) {
    file = modifiedFiles.find((f) => f.endsWith(`/${file}`) || f === `src/data/${file}`) ?? `src/data/${file}`;
  }

  let id: string | null = typeof issue.id === 'string' && issue.id ? issue.id : null;
  if (!id) {
    const idMatch = issue.message.match(/["']([^"']+)["']/);
    if (idMatch) id = idMatch[1];
  }
  return { file, id };
}

function formatDuration(startedAt: number | null, finishedAt: number | null): string | null {
  if (!startedAt) return null;
  const end = finishedAt ?? Date.now();
  const seconds = Math.max(0, (end - startedAt) / 1000);
  return `${seconds.toFixed(1)}s`;
}

function PhaseBadge({ phase }: { phase: SyncJobPhase }) {
  if (phase === 'running') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300">
        <Loader2 size={13} className="animate-spin" />
        In esecuzione
      </span>
    );
  }
  if (phase === 'completed' || phase === 'success') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 size={13} />
        {phase === 'success' ? 'Valido' : 'Completato'}
      </span>
    );
  }
  if (phase === 'failed' || phase === 'validation_failed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300">
        <XCircle size={13} />
        {phase === 'validation_failed' ? 'Validazione fallita' : 'Fallito'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
      Inattivo
    </span>
  );
}

export function DevSyncPage({ onBack }: DevSyncPageProps) {
  const [refresh, setRefresh] = useState(false);
  const [status, setStatus] = useState<SyncStatusResponse | null>(null);
  const [logs, setLogs] = useState<SyncLogEntry[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rollbackMessage, setRollbackMessage] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isRollingBack, setIsRollingBack] = useState(false);
  const [confirmRollback, setConfirmRollback] = useState(false);
  const [issueFilter, setIssueFilter] = useState<IssueFilter>('all');
  const [issueSearch, setIssueSearch] = useState('');
  const [selectedDiffFile, setSelectedDiffFile] = useState<string | null>(null);
  const [diffData, setDiffData] = useState<SemanticDiffResponse | null>(null);
  const [isLoadingDiff, setIsLoadingDiff] = useState(false);
  const [diffTab, setDiffTab] = useState<DiffTab>('modified');
  const [busyActionKey, setBusyActionKey] = useState<string | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingEntryJson, setEditingEntryJson] = useState('');
  const [shelfItems, setShelfItems] = useState<ShelfEntry[]>([]);
  const [viewMode, setViewMode] = useState<'inspect' | 'shelf'>('inspect');
  const [editingShelfKey, setEditingShelfKey] = useState<string | null>(null);
  const [editingShelfJson, setEditingShelfJson] = useState('');

  const nextLogIndexRef = useRef(0);
  const lastJobIdRef = useRef<string | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  const fetchStatus = useCallback(async (since?: number) => {
    const querySince = since ?? nextLogIndexRef.current;
    const res = await fetch(`${SYNC_BASE}/status?since=${querySince}`);
    if (!res.ok) {
      throw new Error(`Errore lettura stato (${res.status})`);
    }
    const data = (await res.json()) as SyncStatusResponse;
    if (data.jobId !== lastJobIdRef.current) {
      lastJobIdRef.current = data.jobId;
      nextLogIndexRef.current = 0;
      if (querySince > 0) {
        // Job cambiato tra due poll: rilegge i log dall'inizio.
        const fullRes = await fetch(`${SYNC_BASE}/status?since=0`);
        if (fullRes.ok) {
          const fullData = (await fullRes.json()) as SyncStatusResponse;
          setStatus(fullData);
          setLogs(fullData.logs);
          nextLogIndexRef.current = fullData.totalLogs;
          return fullData;
        }
      }
    }

    setStatus(data);
    if (data.logs.length > 0) {
      setLogs((prev) => (querySince === 0 ? data.logs : [...prev, ...data.logs]));
      nextLogIndexRef.current = data.totalLogs;
    }
    return data;
  }, []);

  const fetchShelf = useCallback(async () => {
    try {
      const res = await fetch(`${SYNC_BASE}/shelf`);
      if (!res.ok) return;
      const data = (await res.json()) as { items?: ShelfEntry[] };
      if (Array.isArray(data.items)) {
        setShelfItems(data.items);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchStatus(0).catch((err) => {
        setActionError(err instanceof Error ? err.message : String(err));
      });
      void fetchShelf();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchStatus, fetchShelf]);

  useEffect(() => {
    if (status?.phase !== 'running') return;
    const timer = window.setInterval(() => {
      fetchStatus().catch((err) => {
        setActionError(err instanceof Error ? err.message : String(err));
      });
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [status?.phase, fetchStatus]);

  useEffect(() => {
    if (!logContainerRef.current) return;
    logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
  }, [logs]);

  const handleStart = async () => {
    setActionError(null);
    setRollbackMessage(null);
    setIsStarting(true);
    try {
      const res = await fetch(`${SYNC_BASE}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      });
      const body = (await res.json()) as { jobId?: string; message?: string };
      if (!res.ok) {
        setActionError(body.message || `Avvio fallito (${res.status})`);
        return;
      }
      setLogs([]);
      nextLogIndexRef.current = 0;
      lastJobIdRef.current = body.jobId ?? null;
      await fetchStatus(0);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsStarting(false);
    }
  };

  const handleRollback = async () => {
    setConfirmRollback(false);
    setActionError(null);
    setRollbackMessage(null);
    setIsRollingBack(true);
    try {
      const res = await fetch(`${SYNC_BASE}/rollback`, { method: 'POST' });
      const body = (await res.json()) as { status: string; reverted?: string[]; message?: string };
      if (!res.ok || body.status !== 'ok') {
        setActionError(body.message || `Rollback fallito (${res.status})`);
        return;
      }
      const count = body.reverted?.length ?? 0;
      setRollbackMessage(`Rollback completato: ${count} file ripristinati in src/data/.`);
      await fetchStatus(nextLogIndexRef.current);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsRollingBack(false);
    }
  };

  const loadDiff = useCallback(async (file: string) => {
    setSelectedDiffFile(file);
    setIsLoadingDiff(true);
    setEditingEntryId(null);
    setActionError(null);
    try {
      const res = await fetch(`${SYNC_BASE}/diff?file=${encodeURIComponent(file)}`);
      const body = (await res.json()) as SemanticDiffResponse & { message?: string };
      if (!res.ok) {
        setActionError(body.message || `Errore caricamento diff (${res.status})`);
        setDiffData(null);
        return;
      }
      setDiffData(body);
      if (body.summary.totalModified > 0) setDiffTab('modified');
      else if (body.summary.totalAdded > 0) setDiffTab('added');
      else setDiffTab('removed');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
      setDiffData(null);
    } finally {
      setIsLoadingDiff(false);
    }
  }, []);

  const runSyncAction = useCallback(
    async (
      key: string,
      endpoint: string,
      payload: Record<string, unknown>,
      successMsg: string,
      refreshDiffFile?: string,
    ) => {
      setActionError(null);
      setRollbackMessage(null);
      setBusyActionKey(key);
      try {
        const res = await fetch(`${SYNC_BASE}/${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = (await res.json()) as { status?: string; message?: string };
        if (!res.ok || body.status !== 'ok') {
          setActionError(body.message || `Operazione fallita (${res.status})`);
          return;
        }
        setRollbackMessage(successMsg);
        await fetchStatus(nextLogIndexRef.current);
        if (refreshDiffFile && selectedDiffFile === refreshDiffFile) {
          await loadDiff(refreshDiffFile);
        }
      } catch (err) {
        setActionError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusyActionKey(null);
      }
    },
    [fetchStatus, loadDiff, selectedDiffFile],
  );

  const handleRevalidate = async () => {
    await runSyncAction('revalidate', 'revalidate', {}, 'Rivalidazione dataset completata.');
  };

  const handleSaveEditEntry = async (entry: ModifiedDiffEntry) => {
    if (!selectedDiffFile) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(editingEntryJson);
    } catch {
      setActionError('JSON non valido per la modifica inline.');
      return;
    }
    await runSyncAction(
      `update:${selectedDiffFile}:${entry.id}`,
      'update-entry',
      { file: selectedDiffFile, id: entry.id, value: parsed },
      `Entry "${entry.id}" aggiornata in ${selectedDiffFile}.`,
      selectedDiffFile,
    );
    setEditingEntryId(null);
  };

  const runShelfAction = useCallback(
    async (
      actionKey: string,
      endpoint: string,
      payload: Record<string, unknown>,
      successMsg: string,
      refreshFile?: string | null,
    ) => {
      setActionError(null);
      setRollbackMessage(null);
      setBusyActionKey(actionKey);
      try {
        const res = await fetch(`${SYNC_BASE}/${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = (await res.json()) as { status?: string; items?: ShelfEntry[]; message?: string };
        if (!res.ok || body.status !== 'ok') {
          setActionError(body.message || `Operazione scaffale fallita (${res.status})`);
          return false;
        }
        if (Array.isArray(body.items)) {
          setShelfItems(body.items);
        } else {
          await fetchShelf();
        }
        setRollbackMessage(successMsg);
        await fetchStatus(nextLogIndexRef.current);
        if (refreshFile && selectedDiffFile === refreshFile) {
          await loadDiff(refreshFile);
        }
        return true;
      } catch (err) {
        setActionError(err instanceof Error ? err.message : String(err));
        return false;
      } finally {
        setBusyActionKey(null);
      }
    },
    [fetchShelf, fetchStatus, loadDiff, selectedDiffFile],
  );

  const handleParkEntry = (file: string, id: string) =>
    runShelfAction(
      `park:${file}:${id}`,
      'shelf/park',
      { file, id },
      `Entry "${id}" spostata nello scaffale.`,
      file,
    );

  const handleApplyShelfEntry = (file: string, id: string) =>
    runShelfAction(
      `shelf-apply:${file}:${id}`,
      'shelf/apply',
      { file, id },
      `Entry "${id}" applicata in ${file}.`,
      file,
    );

  const handleRemoveShelfEntry = (file: string, id: string) =>
    runShelfAction(
      `shelf-remove:${file}:${id}`,
      'shelf/remove',
      { file, id },
      `Entry "${id}" rimossa dallo scaffale.`,
    );

  const handleSaveShelfEdit = async (item: ShelfEntry) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(editingShelfJson);
    } catch {
      setActionError('JSON non valido per la modifica nello scaffale.');
      return;
    }
    const ok = await runShelfAction(
      `shelf-update:${item.file}:${item.id}`,
      'shelf/update',
      { file: item.file, id: item.id, value: parsed },
      `Entry "${item.id}" aggiornata nello scaffale.`,
    );
    if (ok) {
      setEditingShelfKey(null);
    }
  };

  const phase: SyncJobPhase = status?.phase ?? 'idle';
  const isRunning = phase === 'running';
  const modifiedFiles = status?.modifiedFiles ?? [];
  const validation = status?.validation ?? null;
  const duration = formatDuration(status?.startedAt ?? null, status?.finishedAt ?? null);

  const filteredIssues = useMemo(() => {
    if (!validation) return [] as Array<{ kind: 'error' | 'warning'; issue: ValidationIssue }>;
    const all: Array<{ kind: 'error' | 'warning'; issue: ValidationIssue }> = [
      ...(issueFilter !== 'warnings' ? validation.errors.map((issue) => ({ kind: 'error' as const, issue })) : []),
      ...(issueFilter !== 'errors' ? validation.warnings.map((issue) => ({ kind: 'warning' as const, issue })) : []),
    ];
    const q = issueSearch.trim().toLowerCase();
    if (!q) return all;
    return all.filter(({ issue }) => JSON.stringify(issue).toLowerCase().includes(q));
  }, [validation, issueFilter, issueSearch]);

  const sidebarContent = (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <PhaseBadge phase={phase} />
          <div className="flex items-center gap-2 text-[11px] font-mono text-gray-500 dark:text-gray-400">
            {duration && <span>{duration}</span>}
            {status?.exitCode !== null && status?.exitCode !== undefined && (
              <span>exit {status.exitCode}</span>
            )}
          </div>
        </div>

        {validation && (
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 flex items-center justify-between">
              <span className="text-rose-700 dark:text-rose-300 font-medium">Errori</span>
              <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                {validation.summary.errorCount}
              </span>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex items-center justify-between">
              <span className="text-amber-700 dark:text-amber-300 font-medium">Warning</span>
              <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                {validation.summary.warningCount}
              </span>
            </div>
          </div>
        )}

        <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-medium cursor-pointer select-none">
          <input
            type="checkbox"
            checked={refresh}
            onChange={(e) => setRefresh(e.target.checked)}
            disabled={isRunning}
            className="rounded border-gray-300 dark:border-gray-600"
          />
          <span>Forza download (--refresh)</span>
        </label>

        <div className="flex flex-col gap-2">
          <Button
            variant="primary"
            onClick={handleStart}
            disabled={isRunning || isStarting}
            className="w-full inline-flex items-center justify-center gap-2"
          >
            {isRunning || isStarting ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
            <span>{refresh ? 'Avvia Sync (--refresh)' : 'Avvia Sync (cache)'}</span>
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={handleRevalidate}
              disabled={isRunning || busyActionKey === 'revalidate'}
              className="inline-flex items-center justify-center gap-1.5 text-xs"
            >
              {busyActionKey === 'revalidate' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              <span>Rivalida</span>
            </Button>

            <Button
              variant="secondary"
              onClick={() => setConfirmRollback(true)}
              disabled={isRunning || isRollingBack || modifiedFiles.length === 0}
              className="inline-flex items-center justify-center gap-1.5 text-xs"
            >
              {isRollingBack ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
              <span>Rollback</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="border-t border-gray-200 dark:border-gray-800 pt-4 space-y-2">
        <button
          type="button"
          onClick={() => setViewMode('shelf')}
          className={cn(
            'w-full px-3 py-2 rounded-xl flex items-center justify-between text-xs font-bold transition-colors cursor-pointer border',
            viewMode === 'shelf'
              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200'
              : 'bg-gray-50 dark:bg-gray-800/60 border-transparent hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200',
          )}
        >
          <span className="inline-flex items-center gap-2">
            <Archive size={15} className="text-amber-500" />
            Scaffale
          </span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/15 text-amber-700 dark:text-amber-300">
            {shelfItems.length}
          </span>
        </button>
      </div>

      <div className="border-t border-gray-200 dark:border-gray-800 pt-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-gray-700 dark:text-gray-200">
          <span className="inline-flex items-center gap-1.5">
            <FileDiff size={14} className="text-amber-500" />
            File modificati
          </span>
          <span className="font-mono text-[11px] text-gray-500">{modifiedFiles.length}</span>
        </div>

        {modifiedFiles.length === 0 ? (
          <p className="text-xs text-gray-500 dark:text-gray-400">Nessun file modificato.</p>
        ) : (
          <ul className="space-y-1.5 font-mono text-xs">
            {modifiedFiles.map((file) => {
              const isSelected = viewMode === 'inspect' && selectedDiffFile === file;
              const isBusy = busyActionKey === `revert-file:${file}`;
              return (
                <li
                  key={file}
                  className={cn(
                    'px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 border transition-colors',
                    isSelected
                      ? 'bg-sky-50 dark:bg-sky-950/30 border-sky-300 dark:border-sky-800'
                      : 'bg-gray-50 dark:bg-gray-800/70 border-transparent hover:border-gray-200 dark:hover:border-gray-700',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('inspect');
                      void loadDiff(file);
                    }}
                    disabled={isRunning}
                    className="truncate flex-1 text-left cursor-pointer disabled:opacity-50"
                    title={file}
                  >
                    {file.replace(/^src\/data\//, '')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runSyncAction(
                        `revert-file:${file}`,
                        'revert-file',
                        { file },
                        `File ${file} ripristinato.`,
                      )
                    }
                    disabled={isRunning || isBusy}
                    title="Scarta modifiche al file"
                    className="px-1.5 py-0.5 rounded-lg text-[10px] font-sans font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {isBusy ? '...' : 'Scarta'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );

  const logPreviewContent = (
    <div
      ref={logContainerRef}
      className="h-full min-h-[240px] overflow-y-auto px-3 py-2.5 bg-gray-950 text-gray-100 font-mono text-xs space-y-1 rounded-xl"
    >
      {logs.length === 0 ? (
        <div className="text-gray-500">Nessun log disponibile.</div>
      ) : (
        logs.map((entry) => (
          <div
            key={entry.index}
            className={cn(
              'whitespace-pre-wrap break-words leading-relaxed',
              entry.stream === 'stderr' && 'text-rose-400',
              entry.stream === 'system' && 'text-sky-400 font-semibold',
            )}
          >
            {entry.text}
          </div>
        ))
      )}
    </div>
  );

  return (
    <DevStudioLayout
      title="Sync Dataset"
      subtitle="Esegue scripts/fetch-all.mjs, valida il dataset con validate-dataset.mjs e gestisce il rollback di src/data/"
      icon={<RefreshCw size={20} className="text-sky-500" />}
      onBack={onBack}
      sidebar={sidebarContent}
      previewTitle="Log"
      previewIcon={<Terminal size={16} className="text-sky-500" />}
      previewBadge={
        <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
          {logs.length}
        </span>
      }
      previewContent={logPreviewContent}
    >
      <div className="space-y-4">
        {(actionError || status?.error) && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {actionError || status?.error}
          </div>
        )}

        {rollbackMessage && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
            {rollbackMessage}
          </div>
        )}

        {viewMode === 'shelf' ? (
          <section className="p-4 rounded-[24px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Archive size={16} className="text-amber-500" />
                <h2 className="text-sm font-bold">Scaffale temporaneo ({shelfItems.length})</h2>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('inspect')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer"
              >
                Torna a ispezione
              </button>
            </div>

            {shelfItems.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Nessuna entry parcheggiata nello scaffale. Usa &quot;Sposta nello scaffale&quot; da un errore o dal diff per parcheggiare temporaneamente una modifica.
              </p>
            ) : (
              <div className="space-y-3">
                {shelfItems.map((item) => {
                  const key = `${item.file}:${item.id}`;
                  const isEditing = editingShelfKey === key;
                  const applyKey = `shelf-apply:${key}`;
                  const updateKey = `shelf-update:${key}`;
                  const removeKey = `shelf-remove:${key}`;
                  return (
                    <div
                      key={key}
                      className="p-3 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/10 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-bold truncate">{item.id}</div>
                          <div className="font-mono text-[11px] text-gray-500 dark:text-gray-400 truncate">
                            {item.file}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => void handleApplyShelfEntry(item.file, item.id)}
                            disabled={isRunning || busyActionKey === applyKey}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50"
                          >
                            {busyActionKey === applyKey ? '...' : 'Applica'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingShelfKey(null);
                              } else {
                                setEditingShelfKey(key);
                                setEditingShelfJson(JSON.stringify(item.value, null, 2));
                              }
                            }}
                            disabled={isRunning}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-500/25 cursor-pointer disabled:opacity-50"
                          >
                            {isEditing ? 'Annulla' : 'Modifica'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRemoveShelfEntry(item.file, item.id)}
                            disabled={isRunning || busyActionKey === removeKey}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25 cursor-pointer disabled:opacity-50"
                          >
                            {busyActionKey === removeKey ? '...' : 'Elimina'}
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="space-y-2 pt-1">
                          <textarea
                            value={editingShelfJson}
                            onChange={(e) => setEditingShelfJson(e.target.value)}
                            rows={8}
                            className="w-full p-2.5 rounded-xl font-mono text-xs bg-white dark:bg-gray-950 border border-gray-300 dark:border-gray-700"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => void handleSaveShelfEdit(item)}
                              disabled={isRunning || busyActionKey === updateKey}
                              className="px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                            >
                              {busyActionKey === updateKey ? 'Salvataggio...' : 'Salva nello scaffale'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="font-mono text-[11px] text-gray-600 dark:text-gray-400 truncate">
                          {formatCompactValue(item.value)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <>
            <section className="p-4 rounded-[24px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <AlertTriangle size={16} className="text-rose-500" />
                  Validazione dataset
                </h2>
                {validation && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded-full font-semibold bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300">
                      Errori: {validation.summary.errorCount}
                    </span>
                    <span className="px-2 py-0.5 rounded-full font-semibold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                      Warning: {validation.summary.warningCount}
                    </span>
                  </div>
                )}
              </div>

              {!validation ? (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Nessun report di validazione disponibile. Avvia un sync o clicca Rivalida.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {(['all', 'errors', 'warnings'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setIssueFilter(f)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                          issueFilter === f
                            ? 'bg-sky-500 text-white'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300',
                        )}
                      >
                        {f === 'all' ? 'Tutti' : f === 'errors' ? 'Errori' : 'Warning'}
                      </button>
                    ))}
                    <input
                      type="search"
                      value={issueSearch}
                      onChange={(e) => setIssueSearch(e.target.value)}
                      placeholder="Filtra per testo o regola..."
                      className="flex-1 min-w-[140px] px-2.5 py-1 rounded-lg text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
                    />
                  </div>

                  {filteredIssues.length === 0 ? (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                      Nessuna segnalazione per il filtro corrente.
                    </p>
                  ) : (
                    <ul className="space-y-2 max-h-72 overflow-y-auto text-xs">
                      {filteredIssues.map(({ kind, issue }, idx) => {
                        const target = extractIssueTarget(issue, modifiedFiles);
                        const removeKey = target.file && target.id ? `remove:${target.file}:${target.id}` : '';
                        const parkKey = target.file && target.id ? `park:${target.file}:${target.id}` : '';
                        const revertFileKey = target.file ? `revert-file:${target.file}` : '';
                        return (
                          <li
                            key={`${kind}-${idx}`}
                            className={cn(
                              'p-2.5 rounded-xl border space-y-2',
                              kind === 'error'
                                ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
                                : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200',
                            )}
                          >
                            <div>
                              {issue.rule && (
                                <span className="font-mono font-bold mr-1.5">[{issue.rule}]</span>
                              )}
                              <span>{issue.message}</span>
                            </div>
                            {(target.file || target.id) && (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {target.file && target.id && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        runSyncAction(
                                          removeKey,
                                          'remove-entry',
                                          { file: target.file, id: target.id },
                                          `Entry "${target.id}" rimossa da ${target.file}.`,
                                          target.file ?? undefined,
                                        )
                                      }
                                      disabled={isRunning || busyActionKey === removeKey}
                                      className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25 cursor-pointer disabled:opacity-50"
                                    >
                                      {busyActionKey === removeKey ? '...' : `Rimuovi "${target.id}"`}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleParkEntry(target.file!, target.id!)}
                                      disabled={isRunning || busyActionKey === parkKey}
                                      className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 cursor-pointer disabled:opacity-50"
                                    >
                                      {busyActionKey === parkKey ? '...' : 'Sposta nello scaffale'}
                                    </button>
                                  </>
                                )}
                                {target.file && (
                                  <button
                                    type="button"
                                    onClick={() => loadDiff(target.file!)}
                                    disabled={isRunning}
                                    className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-500/25 cursor-pointer disabled:opacity-50"
                                  >
                                    Ispeziona {target.file.replace(/^src\/data\//, '')}
                                  </button>
                                )}
                                {target.file && modifiedFiles.includes(target.file) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      runSyncAction(
                                        revertFileKey,
                                        'revert-file',
                                        { file: target.file },
                                        `File ${target.file} ripristinato.`,
                                      )
                                    }
                                    disabled={isRunning || busyActionKey === revertFileKey}
                                    className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600 cursor-pointer disabled:opacity-50"
                                  >
                                    Scarta file
                                  </button>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </section>
            {selectedDiffFile && (
          <section className="p-4 rounded-[24px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <FileDiff size={16} className="text-sky-500" />
                <h2 className="text-sm font-bold font-mono">{selectedDiffFile}</h2>
                {diffData && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                    formato: {diffData.format}
                  </span>
                )}
                {diffData?.truncated && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                    Elenco troncato (max 100 per categoria)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedDiffFile(null);
                  setDiffData(null);
                  setEditingEntryId(null);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer"
              >
                Chiudi
              </button>
            </div>

            {isLoadingDiff ? (
              <div className="flex items-center gap-2 text-xs text-gray-500 py-4">
                <Loader2 size={14} className="animate-spin" />
                Calcolo diff semantico in corso...
              </div>
            ) : !diffData ? (
              <p className="text-xs text-gray-500">Nessun diff disponibile.</p>
            ) : diffData.format === 'raw' ? (
              <p className="text-xs text-gray-500">
                Formato non strutturato o non JSON: usa &quot;Scarta file&quot; per ripristinare l&apos;intero file.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {(
                    [
                      { key: 'modified', label: `Modificati (${diffData.summary.totalModified})` },
                      { key: 'added', label: `Aggiunti (${diffData.summary.totalAdded})` },
                      { key: 'removed', label: `Rimossi (${diffData.summary.totalRemoved})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setDiffTab(tab.key)}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors',
                        diffTab === tab.key
                          ? 'bg-sky-500 text-white'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300',
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {diffTab === 'modified' && (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {diffData.entries.modified.length === 0 ? (
                      <p className="text-xs text-gray-500">Nessuna entry modificata.</p>
                    ) : (
                      diffData.entries.modified.map((entry) => {
                        const revertKey = `revert-entry:${selectedDiffFile}:${entry.id}`;
                        const isEditing = editingEntryId === entry.id;
                        const beforeObj =
                          typeof entry.before === 'object' && entry.before !== null
                            ? (entry.before as Record<string, unknown>)
                            : null;
                        const afterObj =
                          typeof entry.after === 'object' && entry.after !== null
                            ? (entry.after as Record<string, unknown>)
                            : null;

                        return (
                          <div
                            key={entry.id}
                            className="p-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold">{entry.id}</span>
                                <span className="text-[11px] text-gray-500">
                                  Campi: {entry.changedFields.join(', ')}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isEditing) {
                                      setEditingEntryId(null);
                                    } else {
                                      setEditingEntryId(entry.id);
                                      setEditingEntryJson(JSON.stringify(entry.after, null, 2));
                                    }
                                  }}
                                  disabled={isRunning}
                                  className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-500/25 cursor-pointer"
                                >
                                  {isEditing ? 'Chiudi editor' : 'Modifica'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleParkEntry(selectedDiffFile, entry.id)}
                                  disabled={isRunning || busyActionKey === `park:${selectedDiffFile}:${entry.id}`}
                                  className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 cursor-pointer disabled:opacity-50"
                                >
                                  {busyActionKey === `park:${selectedDiffFile}:${entry.id}` ? '...' : 'Sposta nello scaffale'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    runSyncAction(
                                      revertKey,
                                      'revert-entry',
                                      { file: selectedDiffFile, id: entry.id },
                                      `Modifica a "${entry.id}" annullata.`,
                                      selectedDiffFile,
                                    )
                                  }
                                  disabled={isRunning || busyActionKey === revertKey}
                                  className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25 cursor-pointer disabled:opacity-50"
                                >
                                  Annulla modifica
                                </button>
                              </div>
                            </div>

                            {isEditing ? (
                              <div className="space-y-2">
                                <textarea
                                  value={editingEntryJson}
                                  onChange={(e) => setEditingEntryJson(e.target.value)}
                                  rows={6}
                                  className="w-full p-2 rounded-lg font-mono text-[11px] bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEditEntry(entry)}
                                    disabled={isRunning || busyActionKey === `update:${selectedDiffFile}:${entry.id}`}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                                  >
                                    Salva
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingEntryId(null)}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gray-200 dark:bg-gray-700 cursor-pointer"
                                  >
                                    Annulla
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                {entry.changedFields.map((field) => {
                                  const bVal = beforeObj ? beforeObj[field] : entry.before;
                                  const aVal = afterObj ? afterObj[field] : entry.after;
                                  return (
                                    <div key={field} className="grid grid-cols-1 sm:grid-cols-3 gap-1 font-mono text-[11px]">
                                      <span className="font-semibold text-gray-600 dark:text-gray-300">{field}</span>
                                      <span className="text-rose-600 dark:text-rose-400 truncate" title={String(bVal)}>
                                        - {formatCompactValue(bVal)}
                                      </span>
                                      <span className="text-emerald-600 dark:text-emerald-400 truncate" title={String(aVal)}>
                                        + {formatCompactValue(aVal)}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {diffTab === 'added' && (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {diffData.entries.added.length === 0 ? (
                      <p className="text-xs text-gray-500">Nessuna entry aggiunta.</p>
                    ) : (
                      diffData.entries.added.map((entry) => {
                        const revertKey = `revert-entry:${selectedDiffFile}:${entry.id}`;
                        return (
                          <div
                            key={entry.id}
                            className="p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-bold truncate">{entry.id}</div>
                              <div className="font-mono text-[11px] text-gray-600 dark:text-gray-400 truncate">
                                {formatCompactValue(entry.value)}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleParkEntry(selectedDiffFile, entry.id)}
                                disabled={isRunning || busyActionKey === `park:${selectedDiffFile}:${entry.id}`}
                                className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 cursor-pointer disabled:opacity-50"
                              >
                                {busyActionKey === `park:${selectedDiffFile}:${entry.id}` ? '...' : 'Sposta nello scaffale'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  runSyncAction(
                                    revertKey,
                                    'revert-entry',
                                    { file: selectedDiffFile, id: entry.id },
                                    `Entry aggiunta "${entry.id}" rimossa.`,
                                    selectedDiffFile,
                                  )
                                }
                                disabled={isRunning || busyActionKey === revertKey}
                                className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25 cursor-pointer shrink-0 disabled:opacity-50"
                              >
                                Annulla modifica
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {diffTab === 'removed' && (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {diffData.entries.removed.length === 0 ? (
                      <p className="text-xs text-gray-500">Nessuna entry rimossa.</p>
                    ) : (
                      diffData.entries.removed.map((entry) => {
                        const revertKey = `revert-entry:${selectedDiffFile}:${entry.id}`;
                        return (
                          <div
                            key={entry.id}
                            className="p-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-bold truncate">{entry.id}</div>
                              <div className="font-mono text-[11px] text-gray-600 dark:text-gray-400 truncate">
                                {formatCompactValue(entry.value)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                runSyncAction(
                                  revertKey,
                                  'revert-entry',
                                  { file: selectedDiffFile, id: entry.id },
                                  `Entry "${entry.id}" ripristinata.`,
                                  selectedDiffFile,
                                )
                              }
                              disabled={isRunning || busyActionKey === revertKey}
                              className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 cursor-pointer shrink-0 disabled:opacity-50"
                            >
                              Ripristina
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
          </>
        )}
      </div>

      {confirmRollback && (
        <ConfirmActionModal
          title="Conferma rollback"
          message={`Ripristinare ${modifiedFiles.length} file modificati in src/data/?`}
          description="VerrÃ  eseguito git checkout -- src/data/. Tutte le modifiche non committate nella cartella andranno perse."
          confirmText="Ripristina"
          onConfirm={handleRollback}
          onClose={() => setConfirmRollback(false)}
        />
      )}
    </DevStudioLayout>
  );
}

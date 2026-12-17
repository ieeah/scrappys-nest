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
import { SyncDiffTab } from '@/components/dev-sync/SyncDiffTab';
import { SyncValidationTab } from '@/components/dev-sync/SyncValidationTab';
import { SyncShelfTab } from '@/components/dev-sync/SyncShelfTab';
import { extractIssueTarget, formatDuration, type SyncTab } from '@/components/dev-sync/syncUtils';
import type {
  GlobalDiffSummaryResponse,
  SemanticDiffResponse,
  ShelfEntry,
  SyncJobPhase,
  SyncLogEntry,
  SyncStatusResponse,
  SyncStepSummary,
} from '../../vite-plugins/dev-sync';

type DevSyncPageProps = {
  onBack: () => void;
};

const SYNC_BASE = `${import.meta.env.BASE_URL}__dev/sync`;
const POLL_INTERVAL_MS = 700;

function PhaseBadge({
  phase,
  stepSummary,
}: {
  phase: SyncJobPhase;
  stepSummary?: SyncStepSummary | null;
}) {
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
  if (phase === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300">
        <AlertTriangle size={13} />
        {stepSummary ? `Parziale (${stepSummary.succeeded}/${stepSummary.total})` : 'Parziale'}
      </span>
    );
  }
  if (phase === 'failed' || phase === 'validation_failed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300">
        <XCircle size={13} />
        {phase === 'validation_failed' ? 'Completato con errori' : 'Fallito'}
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
  const [activeTab, setActiveTab] = useState<SyncTab>('diff');
  const [actionError, setActionError] = useState<string | null>(null);
  const [rollbackMessage, setRollbackMessage] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isRollingBack, setIsRollingBack] = useState(false);
  const [confirmRollback, setConfirmRollback] = useState(false);

  const [diffSummary, setDiffSummary] = useState<GlobalDiffSummaryResponse | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [selectedDiffFile, setSelectedDiffFile] = useState<string | null>(null);
  const [diffData, setDiffData] = useState<SemanticDiffResponse | null>(null);
  const [isLoadingDiff, setIsLoadingDiff] = useState(false);
  const [busyActionKey, setBusyActionKey] = useState<string | null>(null);
  const [shelfItems, setShelfItems] = useState<ShelfEntry[]>([]);

  const nextLogIndexRef = useRef(0);
  const lastJobIdRef = useRef<string | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  const fetchStatus = useCallback(async (since?: number) => {
    const querySince = since ?? nextLogIndexRef.current;
    const res = await fetch(`${SYNC_BASE}/status?since=${querySince}`);
    if (!res.ok) throw new Error(`Errore lettura stato (${res.status})`);
    const data = (await res.json()) as SyncStatusResponse;
    if (data.jobId !== lastJobIdRef.current) {
      lastJobIdRef.current = data.jobId;
      nextLogIndexRef.current = 0;
      if (querySince > 0) {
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
      if (Array.isArray(data.items)) setShelfItems(data.items);
    } catch {
      // ignore
    }
  }, []);

  const fetchDiffSummary = useCallback(async () => {
    setIsLoadingSummary(true);
    try {
      const res = await fetch(`${SYNC_BASE}/diff-summary`);
      if (!res.ok) return;
      const data = (await res.json()) as GlobalDiffSummaryResponse;
      setDiffSummary(data);
    } finally {
      setIsLoadingSummary(false);
    }
  }, []);

  const loadDiff = useCallback(async (file: string) => {
    setSelectedDiffFile(file);
    setIsLoadingDiff(true);
    try {
      const res = await fetch(`${SYNC_BASE}/diff?file=${encodeURIComponent(file)}`);
      if (!res.ok) {
        setDiffData(null);
        return;
      }
      const body = (await res.json()) as SemanticDiffResponse;
      setDiffData(body);
    } catch {
      setDiffData(null);
    } finally {
      setIsLoadingDiff(false);
    }
  }, []);

  const refreshAllInspectors = useCallback(async () => {
    const nextStatus = await fetchStatus(nextLogIndexRef.current);
    await Promise.all([fetchShelf(), fetchDiffSummary()]);
    const files = nextStatus?.modifiedFiles ?? [];
    if (selectedDiffFile && files.includes(selectedDiffFile)) {
      await loadDiff(selectedDiffFile);
    } else if (files.length > 0) {
      await loadDiff(files[0]);
    } else {
      setSelectedDiffFile(null);
      setDiffData(null);
    }
  }, [fetchDiffSummary, fetchShelf, fetchStatus, loadDiff, selectedDiffFile]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await fetchStatus(0);
        if (!active) return;
        await Promise.all([fetchShelf(), fetchDiffSummary()]);
        if (data.modifiedFiles.length > 0) {
          await loadDiff(data.modifiedFiles[0]);
        }
      } catch (err) {
        if (active) {
          setActionError(err instanceof Error ? err.message : 'Impossibile leggere stato sync');
        }
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const phase = status?.phase ?? 'idle';

  useEffect(() => {
    if (phase !== 'running') return;
    const timer = window.setInterval(() => {
      void fetchStatus()
        .then((data) => {
          if (data.phase !== 'running') {
            void Promise.all([fetchShelf(), fetchDiffSummary()]);
            if (data.modifiedFiles.length > 0) {
              void loadDiff(data.modifiedFiles[0]);
            }
          }
        })
        .catch(() => {});
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [phase, fetchStatus, fetchShelf, fetchDiffSummary, loadDiff]);

  useEffect(() => {
    if (activeTab === 'logs' && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs.length, activeTab]);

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
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setActionError(body.message ?? `Impossibile avviare il sync (${res.status})`);
        return;
      }
      nextLogIndexRef.current = 0;
      setLogs([]);
      await fetchStatus(0);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Errore di rete');
    } finally {
      setIsStarting(false);
    }
  };

  const handleRollback = async () => {
    setActionError(null);
    setRollbackMessage(null);
    setIsRollingBack(true);
    try {
      const res = await fetch(`${SYNC_BASE}/rollback`, { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as { message?: string; reverted?: string[] };
      if (!res.ok) {
        setActionError(body.message ?? `Errore rollback (${res.status})`);
        return;
      }
      const count = body.reverted?.length ?? 0;
      setRollbackMessage(`Rollback completato: ${count} file ripristinati in src/data/.`);
      await refreshAllInspectors();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Errore di rete durante rollback');
    } finally {
      setIsRollingBack(false);
      setConfirmRollback(false);
    }
  };

  const handleRevalidate = async () => {
    setActionError(null);
    setBusyActionKey('revalidate');
    try {
      const res = await fetch(`${SYNC_BASE}/revalidate`, { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setActionError(body.message ?? `Errore rivalidazione (${res.status})`);
        return;
      }
      await refreshAllInspectors();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Errore di rete');
    } finally {
      setBusyActionKey(null);
    }
  };

  const runMutation = async (
    key: string,
    endpoint: string,
    payload: Record<string, unknown>,
  ): Promise<boolean> => {
    setActionError(null);
    setBusyActionKey(key);
    try {
      const res = await fetch(`${SYNC_BASE}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setActionError(body.message ?? `Operazione fallita (${res.status})`);
        return false;
      }
      await refreshAllInspectors();
      return true;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Errore di rete');
      return false;
    } finally {
      setBusyActionKey(null);
    }
  };

  const handleParkEntry = (file: string, id: string) => {
    void runMutation(`park:${file}:${id}`, 'shelf/park', { file, id });
  };

  const handleRevertEntry = (file: string, id: string) => {
    void runMutation(`revert:${file}:${id}`, 'revert-entry', { file, id });
  };

  const handleSaveEditEntry = async (file: string, id: string, rawJson: string) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      setActionError('JSON non valido: controlla la sintassi prima di salvare.');
      return false;
    }
    return runMutation(`update:${file}:${id}`, 'update-entry', { file, id, value: parsed });
  };

  const handleLoadEntry = async (file: string, id: string): Promise<unknown> => {
    setActionError(null);
    try {
      const res = await fetch(
        `${SYNC_BASE}/entry?file=${encodeURIComponent(file)}&id=${encodeURIComponent(id)}`,
      );
      const body = (await res.json().catch(() => ({}))) as { value?: unknown; message?: string };
      if (!res.ok) {
        setActionError(body.message ?? `Impossibile leggere ${id} da ${file}`);
        return undefined;
      }
      return body.value;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Errore lettura entry');
      return undefined;
    }
  };

  const handleApplyShelfEntry = (file: string, id: string) => {
    void runMutation(`shelf-apply:${file}:${id}`, 'shelf/apply', { file, id });
  };

  const handleRemoveShelfEntry = (file: string, id: string) => {
    void runMutation(`shelf-remove:${file}:${id}`, 'shelf/remove', { file, id });
  };

  const handleUpdateShelfEntry = async (file: string, id: string, rawJson: string) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      setActionError('JSON non valido nello scaffale.');
      return false;
    }
    return runMutation(`shelf-update:${file}:${id}`, 'shelf/update', { file, id, value: parsed });
  };

  const modifiedFiles = useMemo(() => status?.modifiedFiles ?? [], [status?.modifiedFiles]);
  const validation = status?.validation ?? null;
  const errorCount = useMemo(() => {
    const errors = validation?.errors ?? [];
    if (errors.length === 0) return 0;
    const shelfKeys = new Set(shelfItems.map((s) => `${s.file}:${s.id}`));
    return errors.filter((err) => {
      const target = extractIssueTarget(err, modifiedFiles);
      return !(target.file && target.id && shelfKeys.has(`${target.file}:${target.id}`));
    }).length;
  }, [modifiedFiles, shelfItems, validation?.errors]);
  const totals = diffSummary?.totals ?? { added: 0, modified: 0, removed: 0, files: modifiedFiles.length };
  const duration = formatDuration(status?.startedAt ?? null, status?.finishedAt ?? null);

  const sidebarContent = (
    <div className="flex flex-col h-full space-y-4">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <PhaseBadge phase={phase} stepSummary={status?.stepSummary} />
          {duration && (
            <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400">{duration}</span>
          )}
        </div>

        <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={refresh}
            disabled={phase === 'running'}
            onChange={(e) => setRefresh(e.target.checked)}
            className="mt-0.5 rounded text-sky-600"
          />
          <div className="text-xs">
            <div className="font-semibold text-gray-900 dark:text-white">Refresh da API (--refresh)</div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400">
              Scarica dati freschi da MetaForge, RaidTheory e ARC Tracker
            </div>
          </div>
        </label>

        <Button
          variant="primary"
          size="md"
          disabled={phase === 'running' || isStarting}
          onClick={handleStart}
          className="w-full"
        >
          {phase === 'running' || isStarting ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              Sync in corso...
            </>
          ) : (
            <>
              <Play size={15} />
              Avvia Sync
            </>
          )}
        </Button>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={phase === 'running' || busyActionKey !== null}
            onClick={handleRevalidate}
          >
            <RefreshCw size={13} />
            Rivalida
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={phase === 'running' || isRollingBack || modifiedFiles.length === 0}
            onClick={() => setConfirmRollback(true)}
          >
            <RotateCcw size={13} />
            Rollback
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col border-t border-gray-200 dark:border-gray-800 pt-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
          File modificati ({modifiedFiles.length})
        </div>
        {modifiedFiles.length === 0 ? (
          <p className="text-xs text-gray-500 dark:text-gray-400">Nessun file modificato in src/data/.</p>
        ) : (
          <ul className="space-y-1 overflow-y-auto pr-1 text-xs font-mono">
            {modifiedFiles.map((file) => (
              <li key={file}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('diff');
                    void loadDiff(file);
                  }}
                  className={cn(
                    'w-full text-left px-2 py-1 rounded-lg truncate transition-colors cursor-pointer',
                    selectedDiffFile === file && activeTab === 'diff'
                      ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-bold'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800',
                  )}
                >
                  {file.replace(/^src\/data\//, '')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );

  return (
    <DevStudioLayout
      title="Sync Dati"
      subtitle="Aggiornamento dataset, gestione anomalie e Scaffale persistente"
      icon={<RefreshCw size={17} className="text-sky-500" />}
      onBack={onBack}
      sidebar={sidebarContent}
    >
      {/* Dashboard KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-3.5">
          <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Nuovi elementi</div>
          <div className={cn('text-2xl font-black mt-0.5', totals.added > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-white')}>
            +{totals.added}
          </div>
        </div>
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-3.5">
          <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Modificati</div>
          <div className={cn('text-2xl font-black mt-0.5', totals.modified > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-900 dark:text-white')}>
            ~{totals.modified}
          </div>
        </div>
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-3.5">
          <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Rimossi</div>
          <div className={cn('text-2xl font-black mt-0.5', totals.removed > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-gray-900 dark:text-white')}>
            -{totals.removed}
          </div>
        </div>
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-3.5">
          <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Errori bloccanti</div>
          <div className={cn('text-2xl font-black mt-0.5', errorCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400')}>
            {errorCount}
          </div>
        </div>
      </div>

      {/* Avvisi di stato / errori azione */}
      {actionError && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="underline cursor-pointer">
            Chiudi
          </button>
        </div>
      )}

      {rollbackMessage && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
          {rollbackMessage}
        </div>
      )}

      {status?.stepSummary && status.stepSummary.failed.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle size={14} className="shrink-0" />
            <span>
              Pipeline completata parzialmente ({status.stepSummary.succeeded}/{status.stepSummary.total} step riusciti)
            </span>
          </div>
          <ul className="space-y-1 pl-5 list-disc">
            {status.stepSummary.failed.map((step) => (
              <li key={step.script}>
                <span className="font-semibold">{step.label}</span>: {step.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Barra 4 Tab */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-800 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('diff')}
          className={cn(
            'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0',
            activeTab === 'diff'
              ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900'
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800',
          )}
        >
          <FileDiff size={14} />
          Novità & Diff
          {(totals.added > 0 || totals.modified > 0 || totals.removed > 0) && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
              +{totals.added}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('validation')}
          className={cn(
            'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0',
            activeTab === 'validation'
              ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900'
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800',
          )}
        >
          <AlertTriangle size={14} />
          Errori & Warning
          {errorCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500 text-white">
              {errorCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('shelf')}
          className={cn(
            'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0',
            activeTab === 'shelf'
              ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900'
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800',
          )}
        >
          <Archive size={14} />
          Scaffale ({shelfItems.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('logs')}
          className={cn(
            'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0',
            activeTab === 'logs'
              ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900'
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800',
          )}
        >
          <Terminal size={14} />
          Log ({logs.length})
        </button>
      </div>

      {/* Contenuto Tab attiva */}
      {activeTab === 'diff' && (
        <SyncDiffTab
          diffSummary={diffSummary}
          isLoadingSummary={isLoadingSummary}
          modifiedFiles={modifiedFiles}
          selectedDiffFile={selectedDiffFile}
          onSelectDiffFile={(file) => void loadDiff(file)}
          diffData={diffData}
          isLoadingDiff={isLoadingDiff}
          busyActionKey={busyActionKey}
          onParkEntry={handleParkEntry}
          onRevertEntry={handleRevertEntry}
          onSaveEditEntry={handleSaveEditEntry}
        />
      )}

      {activeTab === 'validation' && (
        <SyncValidationTab
          validation={validation}
          modifiedFiles={modifiedFiles}
          shelfItems={shelfItems}
          busyActionKey={busyActionKey}
          onParkEntry={handleParkEntry}
          onRevertEntry={handleRevertEntry}
          onLoadEntry={handleLoadEntry}
          onSaveEditEntry={handleSaveEditEntry}
        />
      )}

      {activeTab === 'shelf' && (
        <SyncShelfTab
          items={shelfItems}
          busyActionKey={busyActionKey}
          onApplyEntry={handleApplyShelfEntry}
          onRemoveEntry={handleRemoveShelfEntry}
          onUpdateEntry={handleUpdateShelfEntry}
        />
      )}

      {activeTab === 'logs' && (
        <div
          ref={logContainerRef}
          className="rounded-2xl border border-gray-800 bg-gray-950 text-gray-200 p-4 font-mono text-[11px] leading-relaxed h-[540px] overflow-y-auto space-y-0.5"
        >
          {logs.length === 0 ? (
            <div className="text-gray-500">Nessun log disponibile.</div>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.index}
                className={cn(
                  'whitespace-pre-wrap break-words',
                  entry.stream === 'stderr' && 'text-rose-400',
                  entry.stream === 'system' && 'text-sky-400 font-semibold',
                )}
              >
                {entry.text}
              </div>
            ))
          )}
        </div>
      )}

      {confirmRollback && (
        <ConfirmActionModal
          onClose={() => setConfirmRollback(false)}
          onConfirm={() => void handleRollback()}
          title="Conferma rollback dati"
          message={`Ripristinare tutti i ${modifiedFiles.length} file modificati in src/data/ alla versione HEAD? Le modifiche locali non committate verranno perse.`}
          confirmText="Ripristina tutto"
          variant="danger"
        />
      )}
    </DevStudioLayout>
  );
}

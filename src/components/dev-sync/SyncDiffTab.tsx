import { useState } from 'react';
import { Archive, CheckCircle2, FileDiff, Loader2, Pencil, PlusCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import type {
  GlobalDiffSummaryResponse,
  ModifiedDiffEntry,
  SemanticDiffResponse,
} from '../../../vite-plugins/dev-sync';
import { formatCompactValue } from './syncUtils';

type DiffSubTab = 'added' | 'modified' | 'removed';

type SyncDiffTabProps = {
  diffSummary: GlobalDiffSummaryResponse | null;
  isLoadingSummary: boolean;
  modifiedFiles: string[];
  selectedDiffFile: string | null;
  onSelectDiffFile: (file: string) => void;
  diffData: SemanticDiffResponse | null;
  isLoadingDiff: boolean;
  busyActionKey: string | null;
  onParkEntry: (file: string, id: string) => void;
  onRevertEntry: (file: string, id: string) => void;
  onSaveEditEntry: (file: string, id: string, rawJson: string) => Promise<boolean>;
};

export function SyncDiffTab({
  diffSummary,
  isLoadingSummary,
  modifiedFiles,
  selectedDiffFile,
  onSelectDiffFile,
  diffData,
  isLoadingDiff,
  busyActionKey,
  onParkEntry,
  onRevertEntry,
  onSaveEditEntry,
}: SyncDiffTabProps) {
  const [subTab, setSubTab] = useState<DiffSubTab>('added');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editingJson, setEditingJson] = useState('');

  const startEdit = (file: string, id: string, value: unknown) => {
    setEditingKey(`${file}:${id}`);
    setEditingJson(JSON.stringify(value, null, 2));
  };

  const handleSave = async (file: string, id: string) => {
    const ok = await onSaveEditEntry(file, id, editingJson);
    if (ok) {
      setEditingKey(null);
      setEditingJson('');
    }
  };

  const totals = diffSummary?.totals ?? { added: 0, removed: 0, modified: 0, files: modifiedFiles.length };
  const hasAnyChanges = totals.added > 0 || totals.modified > 0 || totals.removed > 0 || modifiedFiles.length > 0;
  const filesWithAdded = (diffSummary?.files ?? []).filter((f) => f.addedEntries.length > 0);

  return (
    <div className="space-y-5">
      {/* Riepilogo immediato elementi nuovi */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <PlusCircle size={16} className="text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">
              Novità nel dataset
            </h3>
          </div>
          {isLoadingSummary && (
            <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
              <Loader2 size={12} className="animate-spin" />
              Calcolo diff...
            </span>
          )}
        </div>

        {!isLoadingSummary && !hasAnyChanges && (
          <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3">
            <CheckCircle2 size={15} />
            <span>Nessuna novità o modifica rispetto al repository.</span>
          </div>
        )}

        {!isLoadingSummary && hasAnyChanges && totals.added === 0 && (
          <div className="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-800 rounded-xl p-3">
            Nessun elemento nuovo aggiunto. Ci sono solo{' '}
            <span className="font-bold">{totals.modified}</span> modifiche e{' '}
            <span className="font-bold">{totals.removed}</span> rimozioni su{' '}
            <span className="font-bold">{totals.files}</span> file.
          </div>
        )}

        {filesWithAdded.length > 0 && (
          <div className="space-y-3">
            {filesWithAdded.map((fileItem) => (
              <div
                key={fileItem.file}
                className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/15 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-gray-900 dark:text-white">
                    {fileItem.file}
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    +{fileItem.added} nuovi
                  </span>
                </div>
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {fileItem.addedEntries.map((entry) => {
                    const key = `${fileItem.file}:${entry.id}`;
                    const isEditing = editingKey === key;
                    return (
                      <div
                        key={key}
                        className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-2.5 text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                              + {entry.id}
                            </span>
                            <span className="ml-2 text-[11px] text-gray-500 dark:text-gray-400">
                              {formatCompactValue(entry.value)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busyActionKey !== null}
                              onClick={() => onParkEntry(fileItem.file, entry.id)}
                              title="Esclude dal dataset e salva nello scaffale"
                            >
                              <Archive size={12} />
                              Scaffale
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busyActionKey !== null}
                              onClick={() => startEdit(fileItem.file, entry.id, entry.value)}
                            >
                              <Pencil size={12} />
                              Modifica JSON
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busyActionKey !== null}
                              onClick={() => onRevertEntry(fileItem.file, entry.id)}
                              title="Scarta l'elemento nuovo"
                            >
                              <RotateCcw size={12} />
                              Scarta
                            </Button>
                          </div>
                        </div>
                        {isEditing && (
                          <div className="space-y-2 pt-1">
                            <textarea
                              value={editingJson}
                              onChange={(e) => setEditingJson(e.target.value)}
                              rows={8}
                              className="w-full p-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 font-mono text-[11px] text-gray-900 dark:text-gray-100"
                            />
                            <div className="flex items-center gap-2">
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={busyActionKey !== null}
                                onClick={() => void handleSave(fileItem.file, entry.id)}
                              >
                                Salva JSON
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditingKey(null)}
                              >
                                Annulla
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ispettore dettaglio per file */}
      {modifiedFiles.length > 0 && (
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <FileDiff size={16} className="text-sky-600 dark:text-sky-400" />
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                Dettaglio per file
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(diffSummary?.files ?? modifiedFiles.map((f) => ({
                file: f,
                added: 0,
                modified: 0,
                removed: 0,
              }))).map((item) => {
                const active = selectedDiffFile === item.file;
                return (
                  <button
                    key={item.file}
                    type="button"
                    onClick={() => onSelectDiffFile(item.file)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer',
                      active
                        ? 'bg-sky-600 text-white border-sky-600 font-bold'
                        : 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700',
                    )}
                  >
                    {item.file.replace(/^src\/data\//, '')}
                    {(item.added > 0 || item.modified > 0 || item.removed > 0) && (
                      <span className="ml-1.5 opacity-80">
                        +{item.added} ~{item.modified} -{item.removed}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {isLoadingDiff && (
            <div className="flex items-center gap-2 text-xs text-gray-500 py-4">
              <Loader2 size={14} className="animate-spin" />
              Caricamento diff di {selectedDiffFile}...
            </div>
          )}

          {!isLoadingDiff && diffData && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-800 pb-2">
                {(['added', 'modified', 'removed'] as DiffSubTab[]).map((tab) => {
                  const count =
                    tab === 'added'
                      ? diffData.summary.totalAdded
                      : tab === 'modified'
                        ? diffData.summary.totalModified
                        : diffData.summary.totalRemoved;
                  const label = tab === 'added' ? 'Nuovi' : tab === 'modified' ? 'Modificati' : 'Rimossi';
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setSubTab(tab)}
                      className={cn(
                        'px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                        subTab === tab
                          ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900'
                          : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800',
                      )}
                    >
                      {label} ({count})
                    </button>
                  );
                })}
              </div>

              {subTab === 'added' && (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {diffData.entries.added.length === 0 ? (
                    <p className="text-xs text-gray-500 py-2">Nessun elemento aggiunto in questo file.</p>
                  ) : (
                    diffData.entries.added.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 text-xs flex items-center justify-between gap-2 flex-wrap"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                            + {entry.id}
                          </span>
                          <span className="ml-2 text-gray-500 dark:text-gray-400">
                            {formatCompactValue(entry.value)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyActionKey !== null}
                            onClick={() => onParkEntry(diffData.file, entry.id)}
                          >
                            <Archive size={12} />
                            Scaffale
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyActionKey !== null}
                            onClick={() => onRevertEntry(diffData.file, entry.id)}
                          >
                            <RotateCcw size={12} />
                            Scarta
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {subTab === 'modified' && (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {diffData.entries.modified.length === 0 ? (
                    <p className="text-xs text-gray-500 py-2">Nessun elemento modificato in questo file.</p>
                  ) : (
                    diffData.entries.modified.map((entry: ModifiedDiffEntry) => {
                      const key = `mod:${diffData.file}:${entry.id}`;
                      const isEditing = editingKey === key;
                      return (
                        <div
                          key={entry.id}
                          className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div>
                              <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                                ~ {entry.id}
                              </span>
                              <span className="ml-2 text-[11px] text-gray-500 dark:text-gray-400">
                                Campi: {entry.changedFields.join(', ')}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={busyActionKey !== null}
                                onClick={() => onParkEntry(diffData.file, entry.id)}
                              >
                                <Archive size={12} />
                                Scaffale
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={busyActionKey !== null}
                                onClick={() => startEdit(`mod:${diffData.file}`, entry.id, entry.after)}
                              >
                                <Pencil size={12} />
                                Modifica JSON
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={busyActionKey !== null}
                                onClick={() => onRevertEntry(diffData.file, entry.id)}
                              >
                                <RotateCcw size={12} />
                                Scarta
                              </Button>
                            </div>
                          </div>
                          {isEditing && (
                            <div className="space-y-2 pt-1">
                              <textarea
                                value={editingJson}
                                onChange={(e) => setEditingJson(e.target.value)}
                                rows={8}
                                className="w-full p-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 font-mono text-[11px] text-gray-900 dark:text-gray-100"
                              />
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={busyActionKey !== null}
                                  onClick={() => void handleSave(diffData.file, entry.id)}
                                >
                                  Salva JSON
                                </Button>
                                <Button variant="ghost" size="sm" onClick={() => setEditingKey(null)}>
                                  Annulla
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {subTab === 'removed' && (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {diffData.entries.removed.length === 0 ? (
                    <p className="text-xs text-gray-500 py-2">Nessun elemento rimosso in questo file.</p>
                  ) : (
                    diffData.entries.removed.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 text-xs flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                            - {entry.id}
                          </span>
                          <span className="ml-2 text-gray-500 dark:text-gray-400">
                            {formatCompactValue(entry.value)}
                          </span>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyActionKey !== null}
                          onClick={() => onRevertEntry(diffData.file, entry.id)}
                        >
                          <RotateCcw size={12} />
                          Ripristina
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

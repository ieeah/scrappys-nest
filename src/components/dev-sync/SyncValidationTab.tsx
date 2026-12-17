import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Link2,
  Pencil,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui';
import type { ShelfEntry, ValidationIssue, ValidationReport } from '../../../vite-plugins/dev-sync';
import { extractIssueTarget, findReferencedShelfIds } from './syncUtils';

type SyncValidationTabProps = {
  validation: ValidationReport | null;
  modifiedFiles: string[];
  shelfItems: ShelfEntry[];
  busyActionKey: string | null;
  onParkEntry: (file: string, id: string) => void;
  onRevertEntry: (file: string, id: string) => void;
  onLoadEntry: (file: string, id: string) => Promise<unknown>;
  onSaveEditEntry: (file: string, id: string, rawJson: string) => Promise<boolean>;
};

export function SyncValidationTab({
  validation,
  modifiedFiles,
  shelfItems,
  busyActionKey,
  onParkEntry,
  onRevertEntry,
  onLoadEntry,
  onSaveEditEntry,
}: SyncValidationTabProps) {
  const [search, setSearch] = useState('');
  const [showI18nWarnings, setShowI18nWarnings] = useState(false);
  const [showShelvedErrors, setShowShelvedErrors] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editingJson, setEditingJson] = useState('');
  const [loadingEditKey, setLoadingEditKey] = useState<string | null>(null);

  const shelfIds = useMemo(() => new Set(shelfItems.map((s) => s.id)), [shelfItems]);
  const shelfKeys = useMemo(() => new Set(shelfItems.map((s) => `${s.file}:${s.id}`)), [shelfItems]);

  const errors = useMemo(() => validation?.errors ?? [], [validation?.errors]);
  const { activeErrors, shelvedErrors } = useMemo(() => {
    const active: ValidationIssue[] = [];
    const shelved: ValidationIssue[] = [];
    for (const err of errors) {
      const target = extractIssueTarget(err, modifiedFiles);
      if (target.file && target.id && shelfKeys.has(`${target.file}:${target.id}`)) {
        shelved.push(err);
      } else {
        active.push(err);
      }
    }
    return { activeErrors: active, shelvedErrors: shelved };
  }, [errors, modifiedFiles, shelfKeys]);

  const allWarnings = useMemo(() => validation?.warnings ?? [], [validation?.warnings]);
  const i18nWarnings = useMemo(() => allWarnings.filter((w) => w.rule === 'VAL-I18N-001'), [allWarnings]);
  const structuralWarnings = useMemo(() => allWarnings.filter((w) => w.rule !== 'VAL-I18N-001'), [allWarnings]);

  const query = search.trim().toLowerCase();

  const matchesQuery = (issue: ValidationIssue) => {
    if (!query) return true;
    return (
      issue.message.toLowerCase().includes(query) ||
      (issue.rule ?? '').toLowerCase().includes(query) ||
      (issue.file ?? '').toLowerCase().includes(query) ||
      (issue.entityId ?? '').toLowerCase().includes(query)
    );
  };

  const filteredErrors = activeErrors.filter(matchesQuery);
  const filteredShelvedErrors = shelvedErrors.filter(matchesQuery);
  const filteredStructuralWarnings = structuralWarnings.filter(matchesQuery);
  const filteredI18nWarnings = i18nWarnings.filter(matchesQuery);

  const handleOpenEdit = async (key: string, file: string, id: string) => {
    setLoadingEditKey(key);
    try {
      const value = await onLoadEntry(file, id);
      if (value !== undefined) {
        setEditingKey(key);
        setEditingJson(JSON.stringify(value, null, 2));
      }
    } finally {
      setLoadingEditKey(null);
    }
  };

  const handleSave = async (file: string, id: string) => {
    const ok = await onSaveEditEntry(file, id, editingJson);
    if (ok) {
      setEditingKey(null);
      setEditingJson('');
    }
  };

  const renderIssueCard = (issue: ValidationIssue, idx: number, severity: 'error' | 'warning') => {
    const target = extractIssueTarget(issue, modifiedFiles);
    const canAct = Boolean(target.file && target.id);
    const isAlreadyShelved = canAct && shelfKeys.has(`${target.file}:${target.id}`);
    const refShelfIds = findReferencedShelfIds(issue, target.id, shelfIds);
    const cardKey = `${severity}:${idx}:${issue.rule ?? ''}:${target.file ?? ''}:${target.id ?? ''}`;
    const isEditing = editingKey === cardKey;

    return (
      <div
        key={cardKey}
        className={
          severity === 'error'
            ? 'rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-3 space-y-2'
            : 'rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-3 space-y-2'
        }
      >
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              {severity === 'error' ? (
                <XCircle size={14} className="text-rose-600 dark:text-rose-400 shrink-0" />
              ) : (
                <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              {issue.rule && (
                <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-white/80 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200">
                  {issue.rule}
                </span>
              )}
              {target.file && (
                <span className="font-mono text-[11px] text-gray-600 dark:text-gray-300">
                  {target.file.replace(/^src\/data\//, '')}
                </span>
              )}
              {target.id && (
                <span className="font-mono text-[11px] font-bold text-gray-900 dark:text-white">
                  #{target.id}
                </span>
              )}
              {refShelfIds.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">
                  <Link2 size={11} />
                  Punta a {refShelfIds.map((id) => `"${id}"`).join(', ')} (nello scaffale)
                </span>
              )}
            </div>
            <p className="text-xs text-gray-800 dark:text-gray-200 break-words">{issue.message}</p>
          </div>

          {canAct && target.file && target.id && (
            <div className="flex items-center gap-1.5 shrink-0">
              {!isAlreadyShelved && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyActionKey !== null}
                  onClick={() => onParkEntry(target.file!, target.id!)}
                  title="Esclude dal dataset, salva nello scaffale e rivalida"
                >
                  <Archive size={12} />
                  Scaffale
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={busyActionKey !== null || loadingEditKey === cardKey}
                onClick={() => void handleOpenEdit(cardKey, target.file!, target.id!)}
              >
                <Pencil size={12} />
                Modifica JSON
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busyActionKey !== null}
                onClick={() => onRevertEntry(target.file!, target.id!)}
                title="Scarta le modifiche locali e torna a HEAD"
              >
                <RotateCcw size={12} />
                Scarta
              </Button>
            </div>
          )}
        </div>

        {isEditing && target.file && target.id && (
          <div className="space-y-2 pt-1">
            <textarea
              value={editingJson}
              onChange={(e) => setEditingJson(e.target.value)}
              rows={9}
              className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 font-mono text-[11px] text-gray-900 dark:text-gray-100"
            />
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={busyActionKey !== null}
                onClick={() => void handleSave(target.file!, target.id!)}
              >
                Salva e rivalida
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setEditingKey(null)}>
                Annulla
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (!validation) {
    return (
      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 text-xs text-gray-500 dark:text-gray-400">
        Nessun report di validazione disponibile. Avvia il sync o clicca su Rivalida.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Barra ricerca */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filtra per regola, file, ID o testo..."
          className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
        />
      </div>

      {/* Errori bloccanti */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <XCircle size={15} className="text-rose-600 dark:text-rose-400" />
            Errori bloccanti ({filteredErrors.length})
          </h3>
        </div>

        {filteredErrors.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 size={15} />
            <span>Nessun errore bloccante rilevato.</span>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredErrors.map((err, idx) => renderIssueCard(err, idx, 'error'))}
          </div>
        )}
      </div>

      {/* Errori ignorati perché nello scaffale */}
      {shelvedErrors.length > 0 && (
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowShelvedErrors((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {showShelvedErrors ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              Errori ignorati perché già nello scaffale — {filteredShelvedErrors.length}
            </span>
            <span className="text-[11px] text-amber-600 dark:text-amber-400">
              Rivalida per rimuovere i residui dal JSON
            </span>
          </button>
          {showShelvedErrors && (
            <div className="p-3 pt-0 space-y-2 border-t border-gray-100 dark:border-gray-800">
              {filteredShelvedErrors.map((err, idx) => renderIssueCard(err, idx, 'error'))}
            </div>
          )}
        </div>
      )}

      {/* Warning strutturali (non i18n) */}
      {filteredStructuralWarnings.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400" />
            Warning strutturali ({filteredStructuralWarnings.length})
          </h3>
          <div className="space-y-2">
            {filteredStructuralWarnings.map((w, idx) => renderIssueCard(w, idx, 'warning'))}
          </div>
        </div>
      )}

      {/* Warning traduzioni (VAL-I18N-001) raggruppati e collassati */}
      {i18nWarnings.length > 0 && (
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowI18nWarnings((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {showI18nWarnings ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              Traduzioni mancanti (`VAL-I18N-001`) — {filteredI18nWarnings.length} elementi
            </span>
            <span className="text-[11px] text-gray-500">Non bloccanti</span>
          </button>
          {showI18nWarnings && (
            <div className="p-3 pt-0 space-y-1.5 max-h-80 overflow-y-auto border-t border-gray-100 dark:border-gray-800">
              {filteredI18nWarnings.slice(0, 150).map((w, idx) => (
                <div key={idx} className="text-[11px] font-mono text-gray-600 dark:text-gray-400 py-1 border-b border-gray-100 dark:border-gray-800/60 last:border-0">
                  {w.file ? `${w.file}: ` : ''}{w.message}
                </div>
              ))}
              {filteredI18nWarnings.length > 150 && (
                <p className="text-[11px] text-gray-500 pt-1">
                  Mostrati i primi 150 di {filteredI18nWarnings.length}. Usa il filtro sopra per cercare un ID specifico.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Archive, Check, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui';
import type { ShelfEntry } from '../../../vite-plugins/dev-sync';

type SyncShelfTabProps = {
  items: ShelfEntry[];
  busyActionKey: string | null;
  onApplyEntry: (file: string, id: string) => void;
  onRemoveEntry: (file: string, id: string) => void;
  onUpdateEntry: (file: string, id: string, rawJson: string) => Promise<boolean>;
};

export function SyncShelfTab({
  items,
  busyActionKey,
  onApplyEntry,
  onRemoveEntry,
  onUpdateEntry,
}: SyncShelfTabProps) {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editingJson, setEditingJson] = useState('');

  const handleSave = async (file: string, id: string) => {
    const ok = await onUpdateEntry(file, id, editingJson);
    if (ok) {
      setEditingKey(null);
      setEditingJson('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3 text-xs text-amber-800 dark:text-amber-200">
        Gli elementi nello scaffale vengono esclusi dai file di <code className="font-mono">src/data/</code> anche ai sync successivi finché non li applichi o li rimuovi da qui.
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-8 text-center text-xs text-gray-500 dark:text-gray-400 space-y-2">
          <Archive size={24} className="mx-auto text-gray-400" />
          <p>Lo scaffale è vuoto.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((entry) => {
            const key = `${entry.file}:${entry.id}`;
            const isEditing = editingKey === key;
            return (
              <div
                key={key}
                className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span className="font-mono font-bold text-gray-900 dark:text-white">{entry.id}</span>
                    <span className="ml-2 font-mono text-[11px] text-gray-500 dark:text-gray-400">
                      {entry.file}
                    </span>
                    <span className="ml-2 text-[11px] text-gray-400">
                      ({new Date(entry.savedAt).toLocaleString('it-IT')})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busyActionKey !== null}
                      onClick={() => onApplyEntry(entry.file, entry.id)}
                    >
                      <Check size={12} />
                      Applica nel dataset
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busyActionKey !== null}
                      onClick={() => {
                        setEditingKey(key);
                        setEditingJson(JSON.stringify(entry.value, null, 2));
                      }}
                    >
                      <Pencil size={12} />
                      Modifica JSON
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busyActionKey !== null}
                      onClick={() => onRemoveEntry(entry.file, entry.id)}
                      title="Rimuove dallo scaffale (tornerà disponibile al prossimo sync)"
                    >
                      <Trash2 size={12} />
                      Rimuovi
                    </Button>
                  </div>
                </div>

                {isEditing && (
                  <div className="space-y-2">
                    <textarea
                      value={editingJson}
                      onChange={(e) => setEditingJson(e.target.value)}
                      rows={10}
                      className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 font-mono text-[11px] text-gray-900 dark:text-gray-100"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busyActionKey !== null}
                        onClick={() => void handleSave(entry.file, entry.id)}
                      >
                        Salva nello scaffale
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setEditingKey(null)}>
                        Annulla
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Lock, Check, CheckCheck } from 'lucide-react';
import { useTranslation } from '@/i18n';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui';
import { ConfirmActionModal } from '@/components/ConfirmActionModal';
import type { RequirementStatus } from '@/lib/lists';

export type RequirementChipItem = Pick<RequirementStatus, 'name' | 'level' | 'met'> &
  Partial<Pick<RequirementStatus, 'listId' | 'completable'>>;

/**
 * Requisiti di un livello su altre liste («Richiede Outpost Lvl 2»): ambra finché non sono soddisfatti,
 * verdi quando lo sono. Sono condizioni derivate, non azioni da spuntare; fa eccezione il caso di una lista
 * richiesta scaduta (#186): sotto i chip compare un pulsante per dichiararla completata, che dopo conferma
 * porta davvero quella lista al livello richiesto (`onComplete`).
 */
export const RequirementChips = ({
  requirements,
  onComplete,
  className,
}: {
  requirements: RequirementChipItem[];
  onComplete?: (requirement: { listId: string; level: number }) => void;
  className?: string;
}) => {
  const { t } = useTranslation();
  const [pending, setPending] = useState<RequirementChipItem | null>(null);
  if (requirements.length === 0) return null;
  const completable = onComplete ? requirements.filter((req) => req.completable && req.listId) : [];
  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex flex-wrap gap-1.5">
        {requirements.map((req) => (
          <span
            key={`${req.name}-${req.level}`}
            className={cn(
              'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold',
              req.met
                ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300',
            )}
          >
            {req.met ? <Check size={10} strokeWidth={3} /> : <Lock size={10} />}
            {t('requires.chip', { name: req.name, level: String(req.level) })}
          </span>
        ))}
      </div>
      {completable.map((req) => (
        <div key={`${req.name}-${req.level}-complete`} className="space-y-1">
          <Button
            variant="secondary"
            fullWidth
            className="min-h-11"
            leftIcon={<CheckCheck size={14} />}
            onClick={() => setPending(req)}
          >
            {t('requires.markCompleted', { name: req.name, level: String(req.level) })}
          </Button>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">
            {t('requires.expiredHint', { name: req.name })}
          </p>
        </div>
      ))}
      {pending?.listId && (
        <ConfirmActionModal
          title={t('requires.completeTitle')}
          message={t('requires.completeMessage', { name: pending.name, level: String(pending.level) })}
          description={t('requires.completeDescription')}
          confirmText={t('requires.completeConfirm')}
          variant="primary"
          onConfirm={() => {
            onComplete?.({ listId: pending.listId!, level: pending.level });
            setPending(null);
          }}
          onClose={() => setPending(null)}
        />
      )}
    </div>
  );
};

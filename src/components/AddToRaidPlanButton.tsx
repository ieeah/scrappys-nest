import { Radar, Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/i18n';
import { Button } from '@/components/ui';
import { useRaidPlanTarget } from '@/hooks/useRaidPlanTarget';
import type { RaidPlanTarget } from '@/engine/raidPlan';

export type AddToRaidPlanButtonProps = {
  /** Cosa pianificare: oggetti con la quantità mancante oppure un'azione di lista. */
  target: RaidPlanTarget;
  /** Nome dell'elemento, usato nelle etichette di accessibilità. */
  name: string;
  /** `icon`: pulsante tondo 44px per le righe; `block`: pulsante a tutta larghezza con testo; `chip`: pillola compatta da inserire nell'header di una card (area di tocco estesa a 44px). */
  variant?: 'icon' | 'block' | 'chip';
  className?: string;
};

/**
 * Pulsante «Aggiungi alla pianificazione» (Pianificazione Raid): compare solo se la sezione è attiva,
 * mostra lo stato «già in pianificazione» e al tocco successivo rimuove. Nessun duplicato.
 */
export const AddToRaidPlanButton = ({ target, name, variant = 'icon', className }: AddToRaidPlanButtonProps) => {
  const { t } = useTranslation();
  const { available, isPlanned, toAddCount, add, remove } = useRaidPlanTarget(target);
  if (!available) return null;

  const onClick = isPlanned ? remove : add;
  const ariaLabel = isPlanned
    ? t('raid.planRemoveAria', { name })
    : t('raid.planAddAria', { name });

  if (variant === 'chip') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isPlanned}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={cn(
          // l'area di tocco arriva a 44px con lo pseudo-elemento, senza gonfiare l'header della card
          'relative inline-flex items-center gap-1 h-6 px-2 rounded-full border text-[10px] font-bold uppercase tracking-wider shrink-0 cursor-pointer transition-colors active:scale-95',
          'before:absolute before:-inset-y-2.5 before:-inset-x-1 before:content-[""]',
          isPlanned
            ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400'
            : 'bg-transparent border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-500/40',
          className,
        )}
      >
        {isPlanned ? <Check size={11} strokeWidth={3} aria-hidden /> : <Radar size={11} aria-hidden />}
        {isPlanned ? t('raid.plannedChip') : t('raid.planChip')}
      </button>
    );
  }

  if (variant === 'icon') {
    return (
      <Button
        variant="outline"
        onClick={onClick}
        aria-pressed={isPlanned}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={cn(
          'size-11 min-w-11 p-0! rounded-full shrink-0',
          isPlanned
            ? 'bg-amber-500/15! border-amber-500/40! text-amber-600! dark:text-amber-400!'
            : 'text-gray-400! hover:text-amber-500!',
          className,
        )}
      >
        {isPlanned ? <Check size={18} strokeWidth={3} /> : <Radar size={18} />}
      </Button>
    );
  }

  const label = isPlanned
    ? t('raid.planned')
    : target.kind === 'items' && target.items.length > 1
      ? t('raid.planAddMissing', { count: toAddCount })
      : t('raid.planAdd');

  return (
    <Button
      variant="outline"
      fullWidth
      onClick={onClick}
      aria-pressed={isPlanned}
      aria-label={ariaLabel}
      leftIcon={isPlanned ? <Check size={16} strokeWidth={3} /> : <Radar size={16} />}
      className={cn(
        'min-h-11 rounded-[18px]',
        isPlanned
          ? 'bg-amber-500/15! border-amber-500/40! text-amber-600! dark:text-amber-400!'
          : 'border-amber-500/30! text-amber-600! dark:text-amber-400!',
        className,
      )}
    >
      {label}
    </Button>
  );
};

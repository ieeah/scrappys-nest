import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, X } from 'lucide-react';
import { IconButton } from '@/components/IconButton';
import { Button } from '@/components/ui';
import { useScrollLock } from '@/hooks/useScrollLock';
import { useDialog } from '@/hooks/useDialog';
import { useTranslation } from '@/i18n';

export type DrawerFrom = 'bottom' | 'top' | 'left' | 'right';

const DURATION_IN  = 280;
const DURATION_OUT = 200;

const panelClass: Record<DrawerFrom, string> = {
  bottom: 'bottom-0 left-0 right-0 rounded-t-[28px] max-h-[85dvh]',
  top:    'top-0 left-0 right-0 rounded-b-[28px] max-h-[85dvh]',
  left:   'top-0 bottom-0 left-0 rounded-r-[28px] w-72',
  right:  'top-0 bottom-0 right-0 rounded-l-[28px] w-72',
};

const enterAnim: Record<DrawerFrom, string> = {
  top:    `drawer-slide-in-top    ${DURATION_IN}ms cubic-bezier(0.22,1,0.36,1) both`,
  bottom: `drawer-slide-in-bottom ${DURATION_IN}ms cubic-bezier(0.22,1,0.36,1) both`,
  left:   `drawer-slide-in-left   ${DURATION_IN}ms cubic-bezier(0.22,1,0.36,1) both`,
  right:  `drawer-slide-in-right  ${DURATION_IN}ms cubic-bezier(0.22,1,0.36,1) both`,
};

const exitAnim: Record<DrawerFrom, string> = {
  top:    `drawer-slide-out-top    ${DURATION_OUT}ms ease-in both`,
  bottom: `drawer-slide-out-bottom ${DURATION_OUT}ms ease-in both`,
  left:   `drawer-slide-out-left   ${DURATION_OUT}ms ease-in both`,
  right:  `drawer-slide-out-right  ${DURATION_OUT}ms ease-in both`,
};

export const Drawer = ({
  from = 'bottom',
  onClose,
  title,
  titleSlot,
  onBack,
  backLabel,
  scrollBody = true,
  children,
}: {
  from?: DrawerFrom;
  onClose: () => void;
  /** Titolo testuale (`<h2>`); con `titleSlot` resta solo come `aria-label` del dialog. */
  title?: string;
  /** Intestazione custom: sostituisce l'`<h2>` di `title`. */
  titleSlot?: React.ReactNode;
  /** Se presente mostra «Indietro» a sinistra dell'intestazione (navigazione interna al Drawer, ADR 011). */
  onBack?: () => void;
  /** Etichetta accessibile del pulsante indietro (default `common.back`). */
  backLabel?: string;
  /** `false`: il corpo non scorre da solo (overflow nascosto, `flex-col`) e le viste interne hanno il proprio scroller. */
  scrollBody?: boolean;
  children: React.ReactNode;
}) => {
  const { t } = useTranslation();
  useScrollLock();
  const [isClosing, setIsClosing] = useState(false);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(onClose, DURATION_OUT - 10);
  };

  const panelRef = useDialog(handleClose);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-black/60 overscroll-contain touch-none"
      style={{ animation: `${isClosing ? 'drawer-fade-out' : 'drawer-fade-in'} ${isClosing ? DURATION_OUT : DURATION_IN}ms ease both` }}
      onClick={handleClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`fixed bg-white dark:bg-gray-900 flex flex-col overflow-hidden focus:outline-none touch-auto ${panelClass[from]}`}
        style={{ animation: isClosing ? exitAnim[from] : enterAnim[from] }}
        onClick={e => e.stopPropagation()}
      >
        {/* Con `onBack` l'header è su due righe: [← Indietro … X] poi il titolo a tutta larghezza */}
        <div
          className={
            onBack
              ? 'flex flex-col gap-1 p-4 pb-2 shrink-0'
              : 'flex justify-between items-center gap-2 p-4 pb-2 shrink-0'
          }
        >
          {onBack ? (
            <div key="nav" className="flex justify-between items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={onBack}
                aria-label={backLabel ?? t('common.back')}
                leftIcon={<ArrowLeft size={16} aria-hidden />}
                className="min-h-11 min-w-11 -ml-2 shrink-0"
              >
                {t('common.back')}
              </Button>
              <IconButton onClick={handleClose} title={t('common.close')}>
                <X size={16} />
              </IconButton>
            </div>
          ) : null}
          <div key="title" className="flex items-center gap-2 min-w-0 flex-1">
            {titleSlot ?? (title ? <h2 className="text-base font-bold truncate">{title}</h2> : <div />)}
          </div>
          {!onBack && (
            <IconButton onClick={handleClose} title={t('common.close')}>
              <X size={16} />
            </IconButton>
          )}
        </div>
        <div
          className={
            scrollBody
              ? 'px-4 pb-6 flex-1 min-h-0 overflow-y-auto overscroll-contain'
              : 'flex-1 min-h-0 flex flex-col overflow-hidden'
          }
        >
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};

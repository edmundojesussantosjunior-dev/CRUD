import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

/* Peças comuns às telas (saíram de App.tsx sem mudança de comportamento). */

export type ToastKind = 'success' | 'error' | 'warning' | 'info';
export interface ToastAction {
  label: string;
  onClick: () => void;
}
export type PushToast = (kind: ToastKind, message: string, action?: ToastAction) => void;

export interface AccordionProps {
  id: string;
  title: string;
  count?: number;
  badge?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
}

export function Accordion({ id, title, count, badge, defaultOpen = false, open: controlledOpen, onOpenChange, triggerRef, children }: AccordionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const panelId = `${id}-panel`;
  const triggerId = `${id}-trigger`;
  const toggle = () => {
    if (controlledOpen !== undefined) onOpenChange?.(!controlledOpen);
    else setInternalOpen((v) => !v);
  };
  return (
    <section className="accordion">
      <h3 className="accordion__heading">
        <button
          type="button"
          id={triggerId}
          ref={triggerRef}
          className="accordion__trigger"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={toggle}
        >
          <span className="accordion__title">
            {title}
            {count != null ? <span className="accordion__count"> ({count})</span> : null}
            {badge ? (
              <span className={`accordion__badge accordion__badge--${badge === 'concluído' ? 'done' : 'pending'}`}>{badge}</span>
            ) : null}
          </span>
          <span className="accordion__chevron" aria-hidden="true">
            {open ? '▾' : '▸'}
          </span>
        </button>
      </h3>
      <div
        id={panelId}
        role="region"
        aria-labelledby={triggerId}
        className="accordion__panel"
        hidden={!open}
      >
        {children}
      </div>
    </section>
  );
}

export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/*
 * Canal único de erro (IMP-011/F8): erro de LEITURA (carregar lista, abrir
 * edição, carregar auditoria) → bloco inline na própria região, com
 * "Tentar novamente". Toast fica só para erro de ação do usuário/servidor
 * em mutação (e sucesso das mutações).
 */
export function InlineReadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="inline-error" role="alert">
      <p>{message}</p>
      <button
        type="button"
        className="btn btn--secondary"
        onClick={onRetry}
      >
        Tentar novamente
      </button>
    </div>
  );
}
/*
 * Foco em modal (IMP-014/F12): Tab cicla só entre os focáveis do diálogo aberto,
 * Esc fecha e, ao fechar por qualquer caminho, o foco volta ao elemento gatilho.
 * `captureTrigger` deve ser chamado no clique/tecla que abre o modal (antes do
 * autoFocus do primeiro botão roubar o foco). Usado pelos dois modais (exclusão
 * e descarte), sem duplicar a lógica.
 */
export function useModalFocusTrap(open: boolean, onClose: () => void) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const captureTrigger = useCallback(() => {
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, []);

  useEffect(() => {
    if (!open) return;
    const trapTab = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', trapTab, true);
    return () => {
      window.removeEventListener('keydown', trapTab, true);
      const trigger = triggerRef.current;
      if (trigger?.isConnected) trigger.focus();
    };
  }, [open]);

  return { dialogRef, captureTrigger };
}

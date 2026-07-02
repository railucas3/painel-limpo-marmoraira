import React from 'react';
import { cn } from '../../utils/cn';

/** Mapa de status de orçamento → rótulo + classes de cor (tokens do tema). */
export const QUOTE_STATUS = {
  PENDENTE: { label: 'Pendente', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
  APROVADO: { label: 'Aprovado', cls: 'bg-success/10 text-success', dot: 'bg-success' },
  NEGOCIANDO: { label: 'Negociando', cls: 'bg-accent/10 text-accent', dot: 'bg-accent' },
  FINALIZADO: { label: 'Finalizado', cls: 'bg-foreground/10 text-foreground', dot: 'bg-foreground' },
  CANCELADO: { label: 'Cancelado', cls: 'bg-destructive/10 text-destructive', dot: 'bg-destructive' },
};

export const QUOTE_STATUS_LIST = Object.keys(QUOTE_STATUS);

export default function StatusBadge({ status, withDot = true, className }) {
  const s = QUOTE_STATUS[status] || QUOTE_STATUS.PENDENTE;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
        s.cls,
        className
      )}
    >
      {withDot && <span className={cn('size-1.5 rounded-full', s.dot)} />}
      {s.label}
    </span>
  );
}

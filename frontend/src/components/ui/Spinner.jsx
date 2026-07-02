import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

/** Spinner de carregamento padrão (centralizado opcional). */
export default function Spinner({ size = 24, className, label, center = false }) {
  const spinner = (
    <div className={cn('flex items-center gap-3 text-muted-foreground', className)}>
      <Loader2 className="animate-spin text-accent" size={size} />
      {label && <span className="text-sm font-medium">{label}</span>}
    </div>
  );
  if (!center) return spinner;
  return <div className="flex flex-col items-center justify-center py-20">{spinner}</div>;
}

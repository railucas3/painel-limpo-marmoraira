import React, { useState, useEffect } from 'react';
import { Minus, Square, X, Globe } from 'lucide-react';
import ZettoMark from './brand/ZettoMark';

export default function CustomTitlebar() {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    const checkMaximized = async () => {
      if (window.electronAPI) {
        try {
          const maximized = await window.electronAPI.isMaximized();
          setIsMaximized(maximized);
        } catch (e) {
          console.error('Error checking maximized:', e);
        }
      }
    };
    checkMaximized();
  }, []);

  const handleMinimize = () => window.electronAPI?.minimize();
  const handleToggleMaximize = () => window.electronAPI?.toggleMaximize();
  const handleClose = () => window.electronAPI?.close();
  const handleOpenWebsite = () => window.open('https://marmorariacantodapedra.com.br', '_blank');

  return (
    <div
      className="h-10 bg-surface border-b border-border flex items-center justify-between px-3 select-none"
      style={{ WebkitAppRegion: 'drag' }}
    >
      <div className="flex items-center gap-2">
        <ZettoMark className="size-5 text-foreground" />
        <span className="font-semibold text-[13px] tracking-tight text-foreground">zetto</span>
        <span className="hidden sm:inline text-xs text-muted-foreground">· Orçamentos de Marmoraria</span>
      </div>

      <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' }}>
        <button
          onClick={handleOpenWebsite}
          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-surface-muted rounded-md transition-all"
          title="Abrir site da marmoraria"
        >
          <Globe size={15} />
        </button>
        <button
          onClick={handleMinimize}
          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-surface-muted rounded-md transition-all"
          title="Minimizar"
        >
          <Minus size={15} />
        </button>
        <button
          onClick={handleToggleMaximize}
          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-surface-muted rounded-md transition-all"
          title={isMaximized ? 'Restaurar' : 'Maximizar'}
        >
          <Square size={15} />
        </button>
        <button
          onClick={handleClose}
          className="p-1.5 text-muted-foreground hover:text-destructive-foreground hover:bg-destructive rounded-md transition-all"
          title="Fechar"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Palette, Sun, Moon, Sliders } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { cn } from '../../utils/cn';

/** Trio de controles de tema reutilizável (acento + claro/escuro + clean). */
export default function ThemeControls({ size = 'md' }) {
  const { dark, setDark, clean, setClean, accent, setAccent, accents } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const btn = size === 'sm' ? 'size-8' : 'size-9';
  const icon = size === 'sm' ? 'size-3.5' : 'size-4';

  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <button
          onClick={() => setPaletteOpen((o) => !o)}
          className={cn(btn, 'grid place-items-center rounded-full bg-surface-muted text-muted-foreground hover:text-foreground transition-colors')}
          aria-label="Trocar cor de acento"
          title="Cor de acento"
        >
          <Palette className={icon} />
        </button>
        {paletteOpen && (
          <>
            <button aria-label="Fechar" onClick={() => setPaletteOpen(false)} className="fixed inset-0 z-30" />
            <div className="absolute right-0 mt-2 w-56 bg-popover border border-border rounded-xl shadow-lg p-2 z-40">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground px-2 py-1.5">
                Cor de acento
              </p>
              {accents.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    setAccent(a.id);
                    setPaletteOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center gap-3 px-2 py-2 rounded-md text-sm hover:bg-surface-muted transition-colors',
                    accent === a.id && 'bg-surface-muted font-semibold'
                  )}
                >
                  <span className="size-4 rounded-full border border-border" style={{ background: a.swatch }} />
                  <span className="flex-1 text-left">{a.label}</span>
                  {accent === a.id && <span className="size-1.5 rounded-full bg-accent" />}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <button
        onClick={() => setDark((d) => !d)}
        className={cn(btn, 'grid place-items-center rounded-full bg-surface-muted text-muted-foreground hover:text-foreground transition-colors')}
        aria-label="Alternar modo escuro"
        title={dark ? 'Modo claro' : 'Modo escuro'}
      >
        {dark ? <Sun className={icon} /> : <Moon className={icon} />}
      </button>

      <button
        onClick={() => setClean((c) => !c)}
        className={cn(
          btn,
          'grid place-items-center rounded-full transition-colors',
          clean ? 'bg-accent/15 text-accent' : 'bg-surface-muted text-muted-foreground hover:text-foreground'
        )}
        aria-label="Alternar modo clean"
        title={clean ? 'Modo clean ativo' : 'Ativar modo clean'}
      >
        <Sliders className={icon} />
      </button>
    </div>
  );
}

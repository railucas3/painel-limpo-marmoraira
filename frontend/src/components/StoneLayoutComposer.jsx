import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Move, RefreshCcw, RotateCw } from 'lucide-react';
import StonePieceFigure from './StonePieceFigure';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export default function StoneLayoutComposer({
  quoteItems = [],
  layoutPieces = [],
  onChange,
  onSyncPieces,
  onConfirmLayout,
  layoutConfirmed = false,
  readOnly = false,
}) {
  const [draggingId, setDraggingId] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const boardRef = useRef(null);

  const piecesById = useMemo(
    () => new Map(quoteItems.map((item) => [item.id, item])),
    [quoteItems],
  );

  const commit = (nextPieces) => {
    if (onChange) onChange(nextPieces);
  };

  const handleMouseDown = (event, piece) => {
    if (readOnly || !boardRef.current) return;

    const rect = boardRef.current.getBoundingClientRect();
    setDraggingId(piece.quoteItemId);
    setDragOffset({
      x: event.clientX - rect.left - piece.x,
      y: event.clientY - rect.top - piece.y,
    });
  };

  const handleMouseMove = (event) => {
    if (!draggingId || !boardRef.current || readOnly) return;
    const rect = boardRef.current.getBoundingClientRect();

    const nextPieces = layoutPieces.map((piece) =>
      piece.quoteItemId === draggingId
        ? {
            ...piece,
            x: clamp(event.clientX - rect.left - dragOffset.x, -400, 1600),
            y: clamp(event.clientY - rect.top - dragOffset.y, -240, 1400),
            arranged: true,
          }
        : piece,
    );

    commit(nextPieces);
  };

  const handleMouseUp = () => {
    setDraggingId(null);
  };

  const rotatePiece = (quoteItemId) => {
    if (readOnly) return;
    const nextPieces = layoutPieces.map((piece) =>
      piece.quoteItemId === quoteItemId
        ? { ...piece, rotation: ((piece.rotation || 0) + 90) % 360, arranged: true }
        : piece,
    );
    commit(nextPieces);
  };

  const resetLayout = () => {
    if (readOnly) return;
    const nextPieces = layoutPieces.map((piece, index) => ({
      ...piece,
      x: 60 + index * 320,
      y: 80,
      rotation: 0,
      arranged: false,
    }));
    commit(nextPieces);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">Compositor de Layout das Pedras</h3>
          <p className="text-sm text-muted-foreground">
            Junte as peças do orçamento e mova cada pedra inteira para montar cozinhas em L ou qualquer outro formato.
          </p>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onSyncPieces}
              className="rounded-md bg-accent/10 px-4 py-2 text-sm font-semibold text-accent transition-all hover:bg-accent/20"
            >
              Sincronizar Pedras
            </button>
            <button
              onClick={resetLayout}
              className="rounded-md border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground transition-all hover:bg-surface-muted"
            >
              <span className="inline-flex items-center gap-2">
                <RefreshCcw size={14} />
                Resetar Layout
              </span>
            </button>
            <button
              onClick={onConfirmLayout}
              disabled={!layoutPieces.length}
              className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 disabled:opacity-40"
            >
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 size={14} />
                Confirmar Layout Final
              </span>
            </button>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-dashed border-border bg-surface-muted p-4">
        <div
          ref={boardRef}
          className="relative overflow-auto rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white"
          style={{ minHeight: 560 }}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <div
            className="relative"
            style={{
              width: Math.max(1400, layoutPieces.length * 340),
              height: 900,
            }}
          >
            {layoutPieces.map((piece) => {
              const item = piecesById.get(piece.quoteItemId);
              if (!item) return null;

              return (
                <div
                  key={piece.quoteItemId}
                  className={`absolute ${readOnly ? '' : 'cursor-grab active:cursor-grabbing'}`}
                  style={{
                    left: piece.x,
                    top: piece.y,
                    transform: `rotate(${piece.rotation || 0}deg)`,
                    transformOrigin: 'center',
                  }}
                  onMouseDown={(event) => handleMouseDown(event, piece)}
                >
                  {!readOnly && (
                    <div className="mb-3 flex items-center justify-between rounded-2xl border border-slate-200 bg-white/90 px-3 py-2 shadow-sm">
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-slate-500">
                        <Move size={12} />
                        Peça {item.id}
                      </div>
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          rotatePiece(piece.quoteItemId);
                        }}
                        className="rounded-lg bg-slate-100 p-2 text-slate-700 transition-all hover:bg-slate-200"
                        title="Girar peça"
                      >
                        <RotateCw size={14} />
                      </button>
                    </div>
                  )}

                  <StonePieceFigure item={item} width={280} mode="bare" />
                </div>
              );
            })}

            {!layoutPieces.length && (
              <div className="absolute inset-0 flex items-center justify-center px-6 text-center">
                <div>
                  <p className="text-base font-black text-slate-700">Nenhuma pedra sincronizada no layout</p>
                  <p className="mt-2 text-sm font-medium text-slate-500">
                    Clique em `Sincronizar Pedras` para montar a composição final com todas as peças do orçamento.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {!readOnly && quoteItems.length > 1 && (
        <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
          layoutConfirmed ? 'border-success/30 bg-success/10 text-success' : 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
        }`}>
          {layoutConfirmed
            ? 'Layout final confirmado. O orçamento final vai incluir o desenho consolidado de todas as pedras.'
            : 'Com mais de uma pedra, confirme o layout final antes de gerar o orçamento.'}
        </div>
      )}
    </div>
  );
}

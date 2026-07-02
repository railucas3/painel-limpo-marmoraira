import React from 'react';
import { migrateServices } from '../utils/services';

const ELEMENT_CONFIG = {
  cuba: {
    label: 'Cuba',
    accent: '#ef4444',
    fill: 'rgba(254, 226, 226, 0.92)',
  },
  cooktop: {
    label: 'Cooktop',
    accent: '#10b981',
    fill: 'rgba(209, 250, 229, 0.96)',
  },
  areaMolhada: {
    label: 'Área Molhada',
    accent: '#3b82f6',
    fill: 'rgba(219, 234, 254, 0.88)',
  },
  areaSeca: {
    label: 'Área Seca',
    accent: '#f59e0b',
    fill: 'rgba(254, 243, 199, 0.88)',
  },
};

const SERVICE_COLORS = {
  filete: '#10b981',
  tira: '#14b8a6',
  borda: '#8b5cf6',
  frontao: '#2563eb',
  saia: '#f59e0b',
  rodapia: '#06b6d4',
  rebaixoItaliano: '#475569',
  furos: '#ef4444',
  recorteCanto: '#f97316',
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

function getServiceDrawingSize(serviceKey, service) {
  switch (serviceKey) {
    case 'filete':
      return { widthCm: Number(service?.comprimento || 60), heightCm: Number(service?.altura || 3) };
    case 'tira':
      return { widthCm: Number(service?.comprimento || 100), heightCm: Number(service?.altura || 4) };
    case 'borda':
      return { widthCm: Number(service?.comprimento || 80), heightCm: 6 };
    case 'frontao':
      return { widthCm: Number(service?.comprimento || 80), heightCm: Number(service?.altura || 10) };
    case 'saia':
      return { widthCm: Number(service?.comprimento || 80), heightCm: Number(service?.altura || 10) };
    case 'rodapia':
      return { widthCm: Number(service?.comprimento || 80), heightCm: Number(service?.altura || 7) };
    case 'rebaixoItaliano':
      return { widthCm: Number(service?.comprimento || 60), heightCm: 5 };
    case 'furos':
      return { widthCm: Math.max(16, Number(service?.quantidade || 1) * 10), heightCm: 14 };
    case 'recorteCanto':
      return { widthCm: 18, heightCm: 18 };
    default:
      return { widthCm: 20, heightCm: 20 };
  }
}

function renderElementVisual(element, scale) {
  const config = ELEMENT_CONFIG[element.type] || {
    accent: '#64748b',
    fill: 'rgba(226, 232, 240, 0.95)',
  };

  const borderRadius = element.type === 'areaMolhada' || element.type === 'areaSeca' ? 0 : 16;
  const areaDesnivel = clamp(Number(element.desnivelCm || 4) * scale * 1.2, 6, 20);

  return (
    <div
      key={element.id}
      className="absolute overflow-hidden border-2 shadow-sm"
      style={{
        left: element.x || 0,
        top: element.y || 0,
        width: (Number(element.widthCm || 1) * scale),
        height: (Number(element.heightCm || 1) * scale),
        borderColor: config.accent,
        backgroundColor: config.fill,
        borderRadius,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        transformOrigin: '0 0', // gira pelo canto sup-esq (igual ao canvas Konva)
      }}
    >
      {element.type === 'cuba' && (
        <>
          <div className="absolute inset-[6%] rounded-[14px] border border-white/90 bg-gradient-to-br from-white to-rose-50 shadow-sm" />
          <div className="absolute inset-x-[16%] inset-y-[15%] rounded-[16px] border-[2.5px] border-rose-400 bg-slate-100 shadow-inner" />
          <div className="absolute inset-x-[24%] top-[24%] h-[10%] rounded-full border border-rose-200 bg-white/90" />
          <div className="absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-rose-500 bg-slate-300" />
        </>
      )}

      {element.type === 'cooktop' && (
        <>
          <div className="absolute inset-[6%] rounded-[14px] bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 shadow-inner" />
          <div className="absolute inset-[10%] rounded-[12px] border border-white/10" />
          <div className="absolute inset-x-[10%] top-[12%] bottom-[24%] grid grid-cols-2 gap-[10%]">
            {[0, 1, 2, 3].map((burner) => (
              <div key={burner} className="relative">
                <div className="absolute inset-[7%] rounded-full border border-slate-500/90" />
                <div className="absolute inset-[20%] rounded-full border border-slate-300/90" />
                <div className="absolute inset-[35%] rounded-full bg-slate-500/80" />
              </div>
            ))}
          </div>
          <div className="absolute inset-x-[14%] bottom-[10%] flex items-center justify-between">
            {[0, 1, 2, 3].map((knob) => (
              <span key={knob} className="h-2.5 w-2.5 rounded-full border border-emerald-300/70 bg-slate-300/90" />
            ))}
          </div>
        </>
      )}

      {(element.type === 'areaMolhada' || element.type === 'areaSeca') && (
        <>
          <div
            className="absolute inset-[6%] border bg-white/30"
            style={{
              borderColor: `${config.accent}55`,
              backgroundImage:
                element.type === 'areaMolhada'
                  ? 'repeating-linear-gradient(135deg, rgba(59,130,246,0.12) 0 8px, rgba(59,130,246,0.02) 8px 16px)'
                  : 'repeating-linear-gradient(45deg, rgba(245,158,11,0.12) 0 10px, rgba(245,158,11,0.03) 10px 20px)',
            }}
          />
          {/* Desnível desenhado para AMBAS as áreas (molhada em azul, seca em âmbar). */}
          {Number(element.desnivelCm || 0) > 0 && (
            <div
              className="absolute bottom-[6%] left-[6%] right-[6%]"
              style={{
                height: areaDesnivel,
                background: element.type === 'areaMolhada'
                  ? 'linear-gradient(to bottom, rgba(59,130,246,0.18), rgba(15,23,42,0.22))'
                  : 'linear-gradient(to bottom, rgba(245,158,11,0.20), rgba(120,53,15,0.22))',
                borderTop: '1px solid rgba(255,255,255,0.65)',
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function renderServiceDrawing(drawing, service, scale) {
  if (drawing?.visible === false) return null;

  const color = SERVICE_COLORS[drawing.serviceKey] || '#64748b';
  const { widthCm, heightCm } = getServiceDrawingSize(drawing.serviceKey, service);

  return (
    <div
      key={drawing.id}
      className="absolute border-2 bg-white/90 shadow-sm backdrop-blur-[1px]"
      style={{
        left: drawing.x || 0,
        top: drawing.y || 0,
        width: widthCm * scale,
        height: Math.max(12, heightCm * scale),
        borderColor: color,
        transform: `rotate(${drawing.rotation || 0}deg)`,
        transformOrigin: 'center',
      }}
    >
      {drawing.serviceKey === 'furos' && (
        <div className="absolute inset-0 flex items-center justify-evenly px-1">
          {Array.from({ length: Math.max(1, Number(service.quantidade || 1)) }).map((_, index) => (
            <span
              key={index}
              className="h-2.5 w-2.5 rounded-full border-2 bg-white"
              style={{ borderColor: color }}
            />
          ))}
        </div>
      )}

      {drawing.serviceKey === 'recorteCanto' && (
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(135deg, transparent 48%, ${color} 49%, ${color} 51%, transparent 52%)`,
          }}
        />
      )}

      {drawing.serviceKey !== 'furos' && drawing.serviceKey !== 'recorteCanto' && (
        <div
          className="absolute inset-[12%]"
          style={{
            background:
              drawing.serviceKey === 'borda'
                ? `linear-gradient(90deg, transparent 0%, ${color}33 20%, ${color}55 50%, ${color}33 80%, transparent 100%)`
                : `repeating-linear-gradient(135deg, ${color}22 0 8px, transparent 8px 16px)`,
          }}
        />
      )}
    </div>
  );
}

export default function StonePieceFigure({
  item,
  width = 360,
  showTitle = false,
  mode = 'card',
}) {
  const pieceWidthCm = Number(item?.largura || 0);
  const pieceHeightCm = Number(item?.altura || 0);

  if (!pieceWidthCm || !pieceHeightCm) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-border bg-card text-sm font-semibold text-muted-foreground">
        Peça sem medidas
      </div>
    );
  }

  const padding = 28;
  const boardScale = Math.min((width - padding * 2) / pieceWidthCm, 1.6);
  const boardWidth = Math.max(width, pieceWidthCm * boardScale + padding * 2);
  const boardHeight = Math.max(220, pieceHeightCm * boardScale + padding * 2);
  const stoneLeft = padding;
  const stoneTop = padding;
  const isBare = mode === 'bare';

  return (
    <div className={isBare ? '' : 'rounded-xl border border-border bg-card p-4 shadow-sm'}>
      {showTitle && (
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold">Peça {item.id}</p>
            <p className="text-xs font-semibold text-muted-foreground">
              {pieceWidthCm} x {pieceHeightCm} cm
            </p>
          </div>
        </div>
      )}

      <div
        className={`relative overflow-hidden ${isBare ? '' : 'rounded-2xl border border-slate-200 bg-slate-50'}`}
        style={{ width: boardWidth, height: boardHeight }}
      >
        <div
          className="absolute border-2 border-slate-800 bg-slate-50 shadow-sm"
          style={{
            left: stoneLeft,
            top: stoneTop,
            width: pieceWidthCm * boardScale,
            height: pieceHeightCm * boardScale,
            backgroundImage:
              'linear-gradient(to right, rgba(226,232,240,0.7) 1px, transparent 1px), linear-gradient(to bottom, rgba(226,232,240,0.7) 1px, transparent 1px)',
            backgroundSize: `${Math.max(8, boardScale * 5)}px ${Math.max(8, boardScale * 5)}px`,
          }}
        />

        {/* Posições em cm relativas à pedra → multiplicadas pelo MESMO boardScale do tamanho */}
        {(item.canvasElements || []).map((element) =>
          renderElementVisual(
            {
              ...element,
              x: stoneLeft + Number(element.x || 0) * boardScale,
              y: stoneTop + Number(element.y || 0) * boardScale,
            },
            boardScale,
          ),
        )}

        {migrateServices(item).map((svc) =>
          renderServiceDrawing(
            {
              ...svc,
              x: stoneLeft + Number(svc.x || 0) * boardScale,
              y: stoneTop + Number(svc.y || 0) * boardScale,
            },
            svc,
            boardScale,
          ),
        )}
      </div>
    </div>
  );
}
